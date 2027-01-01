#!/usr/bin/env python3
"""Fetch the world's interface names and merge them into design-world's inventory, lib/inventory.json.

Run from the checkout, after `pnpm install` (the pages that only a browser draws are read with the repo's Playwright):

    python3 -I scripts/sources/build-inventory.py [--work <folder>] [--refresh]

What it does (PRODUCT_GOAL.md, "載せるもの 3"):
  1. Reads the index of each source (curl through subprocess; Refero's lists and Dribbble's tags in headless
     Chromium) and keeps names and URLs only: no definition, no sentence of any source is stored.
  2. Fetches the page of every (name, URL) pair and records its status and whether the name occurs in the page text.
     A pair whose page does not answer 200, or does not hold the name, is dropped and the record says why.
  3. Keeps only names a source gives to an interface thing or to a moment a reader meets: no DOM event, no media
     feature, no element of MDN's groups that name no part a reader meets, no abstract ARIA role, no attribute that names
     no state or part a reader meets, no gallery heading left with its marketing words.
  4. Merges the spellings of one thing (same name once case, punctuation and plurals are folded; an alias that names
     another source's entry), but never a name written as code with another thing that only folds alike, gives each
     row one category of the goal's list, and orders the rows by the count of distinct sources, then by name.
  5. Writes the repo's inventory file (formatted by the repo's Prettier) and a record outside the repo.

The work folder (default ~/.cache/design-world/inventory, never inside the repository) keeps every page fetched, in
cache/, so a rerun costs only what changed and writes the same rows (--refresh drops the cache), and the record of the
last run, record.json. The day of the run and the check of the unreadable galleries are live.
"""

from __future__ import annotations

import argparse
import concurrent.futures as futures
import datetime
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import threading
import time
import unicodedata
import urllib.parse
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

USER_AGENT = 'Mozilla/5.0 (compatible; site-check)'
BROWSER_USER_AGENT = (
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 '
    'Safari/537.36'
)
REPO = Path(__file__).resolve().parent.parent
# The work folder and its cache are set by --work in main()
RUN = Path.home() / '.cache' / 'design-world' / 'inventory'
CACHE = RUN / 'cache'

# The goal's list of what the inventory holds: one category for each row.
CATEGORIES = [
    'techniques',
    'components',
    'patterns',
    'colour',
    'device-optimisation',
    'interaction-moments',
    'layout',
    'typography',
    'css-effects',
    'animation',
    'page-types',
    'ux-laws',
    'accessibility',
]

# The sources, in the order a row's display name and category are taken from. `index` is the address the names were
# read from.
SOURCES = [
    ('namethatui', 'NameThatUI', 'https://namethatui.com/llms.txt'),
    ('vocab-design', 'vocab.design', 'https://vocab.design/terms.json'),
    ('component-gallery', 'The Component Gallery', 'https://component.gallery/components/'),
    ('material-3', 'Material Design 3', 'https://m3.material.io/sitemap.xml'),
    ('apple-hig', 'Apple Human Interface Guidelines', 'https://developer.apple.com/design/human-interface-guidelines/'),
    ('primer', 'Primer', 'https://primer.style/product/components/'),
    ('atlassian', 'Atlassian Design System', 'https://atlassian.design/components'),
    ('bootstrap', 'Bootstrap', 'https://getbootstrap.com/docs/5.3/getting-started/introduction/'),
    ('wai-aria-apg', 'WAI-ARIA Authoring Practices', 'https://www.w3.org/WAI/ARIA/apg/patterns/'),
    ('laws-of-ux', 'Laws of UX', 'https://lawsofux.com/'),
    ('mdn', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web'),
    ('wcag-2-2', 'WCAG 2.2', 'https://www.w3.org/TR/WCAG22/'),
    ('mobbin', 'Mobbin', 'https://mobbin.com/sitemap.xml'),
    ('page-flows', 'Page Flows', 'https://pageflows.com/web/screens/'),
    ('twenty-first-dev', '21st.dev', 'https://21st.dev/community/components'),
    ('land-book', 'Land-book', 'https://land-book.com/llms.txt'),
    ('layers', 'Layers', 'https://layers.to/topics'),
    ('v0-templates', 'v0 templates', 'https://v0.app/templates'),
    ('refero', 'Refero', 'https://refero.design/elements'),
    ('dribbble', 'Dribbble', 'https://dribbble.com/tags'),
    ('mui-storybook', 'mui-storybook', 'https://github.com/laststance/mui-storybook'),
    ('entries-cited', 'Pages the live entries cite', 'https://design-world-two.vercel.app/atlas/'),
]
SOURCE_ORDER = {source: position for position, (source, _, _) in enumerate(SOURCES)}

HOST_LIMITS = {
    'developer.mozilla.org': 5,
    'primer.style': 4,
    'atlassian.design': 4,
    'mobbin.com': 4,
    'pageflows.com': 4,
    '21st.dev': 4,
    'layers.to': 4,
    'v0.app': 4,
    'github.com': 4,
}
DEFAULT_HOST_LIMIT = 8
PLAIN_CURL_HOSTS = {'v0.app'}


# --------------------------------------------------------------------------------------------------------------------
# Fetching
# --------------------------------------------------------------------------------------------------------------------

_host_gates: dict[str, threading.Semaphore] = {}
_gate_lock = threading.Lock()
_refresh = False


def _gate(host: str) -> threading.Semaphore:
    """One semaphore per host, so that no site gets more than its share of parallel requests."""
    with _gate_lock:
        if host not in _host_gates:
            _host_gates[host] = threading.Semaphore(HOST_LIMITS.get(host, DEFAULT_HOST_LIMIT))
        return _host_gates[host]


def _curl(url: str) -> tuple[int, str, bytes]:
    """Runs curl once (following redirects): status, final address and body. Retries a busy server."""
    host = urllib.parse.urlsplit(url).netloc
    status, final, body = 0, url, b''
    for attempt in range(4):
        with _gate(host):
            cmd = ['curl', '-sL', '--compressed', '-m', '60']
            if host not in PLAIN_CURL_HOSTS:
                cmd += ['-A', USER_AGENT]
            cmd += ['-w', '\n%{http_code}\t%{url_effective}', url]
            run = subprocess.run(cmd, capture_output=True)
        raw = run.stdout
        cut = raw.rfind(b'\n')
        body, tail = raw[:cut], raw[cut + 1:].decode('utf8', 'ignore')
        code, _, final = tail.partition('\t')
        status = int(code) if code.isdigit() else 0
        # A busy or failing server is asked again after a pause; anything else is the answer
        if status in (0, 429) or status >= 500:
            time.sleep(1.5 * (attempt + 1))
            continue
        break
    return status, final or url, body


def fetch_raw(url: str) -> tuple[int, bytes]:
    """The status and the body of an address, from the cache when it holds one."""
    CACHE.mkdir(parents=True, exist_ok=True)
    name = CACHE / (hashlib.sha256(url.encode()).hexdigest() + '.raw')
    meta = name.with_suffix('.meta')
    if not _refresh and name.exists() and meta.exists():
        return int(meta.read_text()), name.read_bytes()
    status, _, body = _curl(url)
    # Only an answer is cached: a failure to connect is asked again on the next run
    if status:
        name.write_bytes(body)
        meta.write_text(str(status))
    return status, body


def fetch_text(url: str) -> tuple[int, str]:
    status, body = fetch_raw(url)
    return status, body.decode('utf8', 'ignore')


# Draws each address of argv in headless Chromium (the repo's Playwright) and prints one JSON line per address: its
# status and the HTML the browser built. A page whose list is built by its script is read this way, slowly, one at a
# time.
RENDER_JS = '''
import { createRequire } from 'node:module'
const require = createRequire(process.cwd() + '/package.json')
const { chromium } = require('@playwright/test')
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ userAgent: process.env.BROWSER_USER_AGENT })
const page = await context.newPage()
for (const url of process.argv.slice(1)) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(2000)
  console.log(JSON.stringify({ url, status: response?.status() ?? 0, html: await page.content() }))
}
await browser.close()
'''


def fetch_rendered(urls: list[str]) -> dict[str, tuple[int, str]]:
    """The status and the HTML a browser builds for each address, from the cache when it holds one.

    Refero's lists and Dribbble's tags are built by their pages' scripts (curl gets a shell or a bot challenge), so they
    are read in headless Chromium, with no sign-in. A 202 is Dribbble's answer to a browser that passed its challenge.
    """
    CACHE.mkdir(parents=True, exist_ok=True)
    found: dict[str, tuple[int, str]] = {}
    missing = []
    for url in urls:
        name = CACHE / (hashlib.sha256(url.encode()).hexdigest() + '.rendered')
        meta = name.with_suffix('.rendered-meta')
        # A page drawn before is read from the cache unless the run asks for fresh pages
        if not _refresh and name.exists() and meta.exists():
            found[url] = int(meta.read_text()), name.read_text(encoding='utf8')
        else:
            missing.append(url)
    if missing:
        run = subprocess.run(['node', '--input-type=module', '-e', RENDER_JS, *missing], cwd=REPO, capture_output=True,
                             text=True, check=True, env={**os.environ, 'BROWSER_USER_AGENT': BROWSER_USER_AGENT})
        for line in run.stdout.splitlines():
            page = json.loads(line)
            name = CACHE / (hashlib.sha256(page['url'].encode()).hexdigest() + '.rendered')
            name.write_text(page['html'], encoding='utf8')
            name.with_suffix('.rendered-meta').write_text(str(page['status']))
            found[page['url']] = page['status'], page['html']
    return found


def pmap(function, items):
    """`function` over `items` in parallel (a few pages at a time), in the order of `items`."""
    with futures.ThreadPoolExecutor(max_workers=8) as pool:
        return list(pool.map(function, items))


TAG = re.compile(r'<[^>]+>')
DROPPED_BLOCKS = re.compile(r'<(script|style|svg|noscript)\b.*?</\1>', re.S | re.I)
SPACE = re.compile(r'\s+')


def visible_text(markup: str) -> str:
    """The text a reader of the page would meet: scripts, styles and tags removed, entities decoded."""
    return SPACE.sub(' ', html.unescape(TAG.sub(' ', DROPPED_BLOCKS.sub(' ', markup)))).strip()


def title_of(markup: str) -> str:
    match = re.search(r'<title[^>]*>(.*?)</title>', markup, re.S | re.I)
    return SPACE.sub(' ', html.unescape(match.group(1))).strip() if match else ''


def page_text(url: str) -> tuple[int, str]:
    """Status and visible text of a page. The text is cut at 400 kB: the name is in its first screens."""
    status, markup = fetch_text(url)
    return status, (title_of(markup) + ' ' + visible_text(markup))[:400_000]


# --------------------------------------------------------------------------------------------------------------------
# Names
# --------------------------------------------------------------------------------------------------------------------

def _singular(token: str) -> str:
    """Folds the plural of a word away, so that "Buttons" and "Button" are one key."""
    if len(token) > 4 and token.endswith('ies'):
        return token[:-3] + 'y'
    if len(token) > 4 and token.endswith(('xes', 'ches', 'shes', 'sses')):
        return token[:-2]
    if len(token) > 3 and token.endswith('s') and not token.endswith(('ss', 'us', 'is')):
        return token[:-1]
    return token


def key_of(name: str) -> str:
    """The key by which spellings of one name meet: accents, case, punctuation, spaces and plurals folded away."""
    text = unicodedata.normalize('NFKD', name)
    text = ''.join(c for c in text if not unicodedata.combining(c)).lower()
    text = text.replace("'", '').replace('’', '').replace('&', ' and ')
    return ''.join(_singular(t) for t in re.split(r'[^a-z0-9]+', text) if t)


def fold(text: str) -> str:
    """Letters and digits only, for the check that a page holds a name."""
    text = unicodedata.normalize('NFKD', text)
    text = ''.join(c for c in text if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '', text)


def is_all_caps_acronym(name: str) -> bool:
    """Two or more uppercase letters and nothing else (e.g. CART, RTE, FAB)."""
    stripped = name.strip()
    return len(stripped) >= 2 and stripped.isalpha() and stripped.isupper()


def split_parenthetical(name: str) -> tuple[str, str]:
    """"Accordion (Disclosure)" is the name "Accordion" and the other name "Disclosure"."""
    match = re.fullmatch(r'(.+?)\s*\(([^()]+)\)\s*', name)
    if match and len(match.group(2)) > 1:
        return match.group(1).strip(), match.group(2).strip()
    return name.strip(), ''


def split_list(text: str) -> list[str]:
    """The names in a parenthesis: "Backdrop / Overlay" is two, "Ellipsis & Line Clamp" is two."""
    return [part.strip() for part in re.split(r'\s+/\s+|\s+&\s+|/', text) if part.strip()]


def clean(text: str) -> str:
    """One line of text with the entities decoded and no tags."""
    return SPACE.sub(' ', html.unescape(TAG.sub(' ', text))).strip()


# --------------------------------------------------------------------------------------------------------------------
# Mentions: one name as one source writes it
# --------------------------------------------------------------------------------------------------------------------

@dataclass
class Mention:
    source: str
    collection: str  # a source can hold several collections (MDN: elements, roles, properties ...)
    name: str  # as the source writes it
    url: str
    hint: str  # the category this source's own grouping points to
    aliases: list[str] = field(default_factory=list)  # other names the source gives it (names only)
    verify: str = 'page'  # page: the page holds the name; index: the index held it and the address answers
    verify_url: str | None = None  # where the check reads, when that is not the address itself
    primary: str = ''  # the name without its parenthesis (what rows are keyed and shown by); `name` stays as written
    status: int | None = None
    on_page: bool | None = None
    kept: bool = False
    reason: str = ''
    # A label such as "Sidebar & Drawer" that a gallery gives a group of two things: split into its parts when the
    # inventory holds each part as a name (split_labels)
    split_at_and: bool = False
    # The fuller forms of a name a gallery's heading gives (gallery_names), the fullest first; settled by
    # settle_heading_names
    heading_forms: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        # A name with a parenthesis ("Accordion (Disclosure)") is the name and another name
        if not self.primary:
            self.primary, inside = split_parenthetical(self.name)
            self.aliases = list(dict.fromkeys(split_list(inside) + self.aliases))
        # A source that writes names in prose may begin one in lower case ("approval workflow"): a row begins with a
        # capital, as the site's titles do. A name written as code keeps its letters (MDN's, "color-mix()", "sRGB").
        if self.source != 'mdn':
            self.primary = sentence_start(self.primary)


def sentence_start(name: str) -> str:
    """A prose name with its first letter a capital; a name whose first word is written as code stays as it is."""
    first = name.split(' ', 1)[0]
    # A hyphen, a bracket, a dot or a capital inside the first word marks it as code ("aria-hidden", "currentColor")
    if not first[:1].islower() or re.search(r'[-().<>:@]|.[A-Z]', first):
        return name
    return name[:1].upper() + name[1:]


# The words a gallery's heading wraps a name in to sell its pages ("Mobile Tooltip Design", "Refresh Button UI for Web
# Apps"): taken off the ends of the heading, one at a time, never out of its middle.
HEADING_LEAD = re.compile(r'^(?:Web|Mobile|iOS|Android|App|Website|UI|UX)\s+', re.I)
HEADING_TAIL = re.compile(
    r'\s+(?:for\s+(?:Websites?|Web\s+Apps?|Mobile\s+Apps?|Mobile|Web|Apps?|iOS)|in\s+(?:Mobile\s+)?Apps?|'
    r'Designs?|Examples?|Inspiration|Ideas?|Patterns?(?:\s+and\s+Screens)?|Screens?|User\s+Flows?|Flows?|UI|UX|'
    r'Mobile|Web|Apps?|&\s+(?:UI\s+)?Inspiration)$',
    re.I,
)
# A word that a name a gallery gives still holds only when the heading is no name: a heading of an agency or a service
# ("Restaurant Website Design Agency", "UX Design Services") or a heading with its decoration inside ("Rating UI
# Controls")
HEADING_WORDS_NO_NAME_HOLDS = re.compile(r'\b(?:Designs?|Designers?|UI|UX|Apps?|Websites?|Agency|Services)\b', re.I)
# A little word that begins no name: a heading that begins with one lost its first words ("or Log Dashboard")
LITTLE_FIRST_WORD = re.compile(r'(?:or|and|for|in|of|the|a|an|to|with)\b', re.I)


def heading_forms(text: str) -> list[str]:
    """A gallery's heading and each form of it with one more marketing word taken off an end, the fullest first."""
    forms = [text]
    while True:
        # The lead word comes off first, then the tail, one per step
        trimmed = HEADING_LEAD.sub('', forms[-1], count=1).strip()
        if trimmed == forms[-1]:
            trimmed = HEADING_TAIL.sub('', forms[-1], count=1).strip()
        if trimmed == forms[-1] or not trimmed:
            return forms
        forms.append(trimmed)


def gallery_names(heading: str, title: str, slug: str) -> list[str]:
    """The names a gallery's page may give its kind of screen, element or flow, the fullest first; [] when none.

    The heading wraps the name in marketing words ("Mobile App Bar", "Tooltip Design"). Its barest form, with every
    marketing word off its ends, is the name when the page's title or address holds each of its words and it holds no
    marketing word inside; settle_heading_names keeps a fuller form instead when another source gives it as a name
    ("App Bar"). A heading that holds a word neither the title nor the address holds (Mobbin's typo "Mobilr Toggle
    Login") or begins with a little word ("Web or Log Dashboard Designs") is no name: the title, stripped alike, is.
    """
    def words(text: str) -> set[str]:
        return {word.lower() for word in re.findall(r'[A-Za-z0-9]+', text)}

    def bare_name(forms: list[str], evidence: set[str]) -> str:
        bare = forms[-1]
        # The barest form is a name when the page holds each of its words elsewhere and no marketing word is left in it
        if words(bare) <= evidence and not HEADING_WORDS_NO_NAME_HOLDS.search(bare) and not LITTLE_FIRST_WORD.match(bare):
            return bare
        return ''

    forms = heading_forms(heading)
    bare = bare_name(forms, words(title) | words(slug))
    if bare:
        return [*forms[1:-1], bare] if len(forms) > 1 else [bare]
    title_forms = heading_forms(re.split(r'\s+[|–-]\s+', title)[0])
    bare = bare_name(title_forms, words(heading) | words(slug))
    return [bare] if bare else []


def namethatui() -> list[Mention]:
    """NameThatUI's llms.txt lists each entry with a link; llms-full.txt adds its "Also called" names."""
    status, listing = fetch_text('https://namethatui.com/llms.txt')
    if status != 200:
        return []
    status, full = fetch_text('https://namethatui.com/llms-full.txt')
    also: dict[str, list[str]] = {}
    current = ''
    for line in full.splitlines():
        found = re.search(r'UI reference from NameThatUI \((https://namethatui\.com/[^)]+)\)', line)
        if found:
            current = found.group(1)
        elif line.startswith('**Also called:**') and current:
            also[current] = [n.strip() for n in line.split(':**', 1)[1].split(',') if n.strip()]
    hints = {'Web elements': 'components', 'macOS elements': 'components', 'Visual styles': 'techniques'}
    section_hint = lambda title: next((h for prefix, h in hints.items() if title.startswith(prefix)), None)
    mentions, section = [], ''
    for line in listing.splitlines():
        if line.startswith('## '):
            section = line[3:].strip()
            continue
        entry = re.match(r'- \[(.+?)\]\((https://namethatui\.com/[^)]+)\)', line)
        if not (entry and section_hint(section)):
            continue
        written, url = entry.group(1), entry.group(2)
        # "Divider vs. Separator vs. Rule" compares things that are each a name of their own
        parts = re.split(r'\s+vs\.\s+', written)
        for position, part in enumerate(parts):
            primary, inside = split_parenthetical(part)
            # The "Also called" names of a comparison belong to no single part, so they are kept out
            others = split_list(inside) + (also.get(url, []) if len(parts) == 1 else [])
            mentions.append(Mention('namethatui', 'namethatui', written if position == 0 else part, url,
                                    section_hint(section), others, primary=primary))
    return mentions


VOCAB_HINTS = {
    'component': 'components', 'pattern': 'patterns', 'layout': 'layout', 'accessibility': 'accessibility',
    'typography': 'typography', 'motion': 'animation', 'color': 'colour', 'interaction': 'interaction-moments',
    'aesthetic': 'techniques', 'surface': 'css-effects',
}


def vocab_design() -> list[Mention]:
    status, body = fetch_raw('https://vocab.design/terms.json')
    if status != 200:
        return []
    document = json.loads(body)
    terms = document['terms'] if isinstance(document, dict) else document
    mentions = []
    for term in terms:
        if term.get('status') != 'published':
            continue
        hint = VOCAB_HINTS[term['category']]
        # Terms about screen sizes are about devices, not about layout in the page
        if term['category'] == 'layout' and 'screen-size' in (term.get('tags') or []):
            hint = 'device-optimisation'
        aliases = [a['name'] for a in term.get('aliases') or [] if a.get('name')]
        mentions.append(
            Mention('vocab-design', 'vocab-design', term['name'], 'https://vocab.design/' + term['slug'], hint, aliases)
        )
    return mentions


def component_gallery() -> list[Mention]:
    status, index = fetch_text('https://component.gallery/components/')
    if status != 200:
        return []
    slugs = list(dict.fromkeys(re.findall(r'<a[^>]*href="/components/([a-z0-9\-]+)/?"', index)))
    def one(slug: str) -> Mention:
        url = f'https://component.gallery/components/{slug}/'
        status, page = fetch_text(url)
        if status != 200:
            return Mention('component-gallery', 'component-gallery', slug, url, 'components')
        heading = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S)
        others = re.search(r'data-other-names>(.*?)</span>', page, re.S)
        names = [n.strip() for n in clean(others.group(1)).split(',') if n.strip()] if others else []
        return Mention('component-gallery', 'component-gallery', clean(heading.group(1)) if heading else slug, url,
                       'components', names)

    return pmap(one, slugs)


def titled_pages(source: str, collection: str, urls: list[str], strip: str, hint) -> list[Mention]:
    """One mention for each address, named by its page's title with `strip` (a regex) taken off its end."""
    def one(url: str) -> Mention:
        status, markup = fetch_text(url)
        title = re.sub(strip, '', title_of(markup)).strip() if status == 200 else ''
        return Mention(source, collection, title or url.rstrip('/').rsplit('/', 1)[-1], url, hint(url))

    return pmap(one, urls)


def material_3() -> list[Mention]:
    status, sitemap = fetch_text('https://m3.material.io/sitemap.xml')
    if status != 200:
        return []
    urls = sorted({u for u in re.findall(r'<loc>([^<]+)</loc>', sitemap)
                   if re.fullmatch(r'https://m3\.material\.io/(?:components|styles|foundations)/[a-z0-9\-]+/overview', u)})
    styles = {'color': 'colour', 'typography': 'typography', 'motion': 'animation', 'elevation': 'css-effects',
              'shape': 'css-effects', 'icons': 'techniques'}

    def hint(url: str) -> str:
        section, slug = url.split('/')[3:5]
        if section == 'components':
            return 'components'
        if section == 'styles':
            return styles.get(slug, 'techniques')
        return {'accessibility': 'accessibility', 'layout': 'layout', 'adaptive-design': 'device-optimisation'}.get(
            slug, 'techniques')

    return titled_pages('material-3', 'material-3', urls, r'\s+[–\-]\s+Material Design 3$', hint)


def apple_hig() -> list[Mention]:
    base = 'https://developer.apple.com/tutorials/data/design/human-interface-guidelines/'

    def children(slug: str) -> list[tuple[str, str]]:
        status, body = fetch_raw(base + slug + '.json')
        if status != 200:
            return []
        document = json.loads(body)
        references = document.get('references', {})
        found = []
        for section in document.get('topicSections', []):
            for identifier in section.get('identifiers', []):
                reference = references.get(identifier, {})
                if reference.get('title'):
                    found.append((identifier.rsplit('/', 1)[-1].lower(), reference['title']))
        return found

    mentions = []
    foundation_hints = {'color': 'colour', 'dark-mode': 'colour', 'typography': 'typography', 'motion': 'animation',
                        'accessibility': 'accessibility', 'layout': 'layout', 'spatial-layout': 'layout',
                        'right-to-left': 'device-optimisation'}
    groups = [(slug, title, 'components') for slug, title in children('components')]
    pages = []  # (slug, title, hint)
    for slug, title, hint in groups:
        pages += [(s, t, hint) for s, t in children(slug)]
    pages += [(s, t, foundation_hints.get(s, 'techniques')) for s, t in children('foundations')]
    pages += [(s, t, 'patterns') for s, t in children('patterns')]
    pages += [(s, t, 'device-optimisation') for s, t in children('inputs')]
    for slug, title, hint in pages:
        mentions.append(
            Mention('apple-hig', 'apple-hig', title,
                    f'https://developer.apple.com/design/human-interface-guidelines/{slug}', hint,
                    verify='data', verify_url=base + slug + '.json')
        )
    return mentions


def primer() -> list[Mention]:
    mentions: list[Mention] = []
    status, index = fetch_text('https://primer.style/product/components/')
    if status == 200:
        slugs = sorted(set(re.findall(r'href="/product/components/([a-z0-9\-]+)/?"', index)))
        urls = [f'https://primer.style/product/components/{slug}/' for slug in slugs]
        mentions += titled_pages('primer', 'primer', urls, r'\s*\|\s*Primer$', lambda url: 'components')
    status, patterns_index = fetch_text('https://primer.style/product/ui-patterns/')
    if status == 200:
        slugs = sorted(set(re.findall(r'href="/product/ui-patterns/([a-z0-9\-]+)/?"', patterns_index)))
        urls = [f'https://primer.style/product/ui-patterns/{slug}/' for slug in slugs]
        mentions += titled_pages('primer', 'primer-patterns', urls, r'\s*\|\s*Primer$', lambda url: 'patterns')
    return mentions


def atlassian() -> list[Mention]:
    mentions: list[Mention] = []
    status, index = fetch_text('https://atlassian.design/components')
    if status == 200:
        found: dict[str, str] = {}
        for slug, text in re.findall(r'<a[^>]*href="/components/([a-z0-9\-]+)/?"[^>]*>(.*?)</a>', index, re.S):
            label = clean(text)
            # A link that holds a card's whole text is no name: the name is a few words
            if label and len(label) <= 40 and slug not in found:
                found[slug] = label
        mentions += [
            Mention('atlassian', 'atlassian', label, f'https://atlassian.design/components/{slug}', 'components',
                    verify='index')
            for slug, label in sorted(found.items())
        ]
    status, fnd_index = fetch_text('https://atlassian.design/foundations')
    if status == 200:
        fnd_hints = {
            'accessibility': 'accessibility', 'color': 'colour', 'spacing': 'layout', 'grid': 'layout',
            'typography': 'typography', 'motion': 'animation', 'elevation': 'css-effects',
            'border': 'css-effects', 'radius': 'css-effects',
        }
        found_fnd: dict[str, str] = {}
        for slug, text in re.findall(r'<a[^>]*href="/foundations/([a-z0-9\-]+)/?"[^>]*>(.*?)</a>', fnd_index, re.S):
            label = clean(text)
            if label and len(label) <= 40 and slug not in found_fnd:
                found_fnd[slug] = label
        mentions += [
            Mention('atlassian', 'atlassian-foundations', label, f'https://atlassian.design/foundations/{slug}',
                    fnd_hints.get(slug, 'techniques'), verify='index')
            for slug, label in sorted(found_fnd.items())
        ]
    return mentions


def bootstrap() -> list[Mention]:
    status, page = fetch_text('https://getbootstrap.com/docs/5.3/getting-started/introduction/')
    if status != 200:
        return []
    paths = sorted(set(re.findall(r'href="(/docs/5\.3/(?:components|forms|layout|content|helpers|utilities)/[a-z0-9\-]+)/?"', page)))
    hints = {'components': 'components', 'forms': 'components', 'layout': 'layout', 'content': 'techniques',
             'helpers': 'techniques', 'utilities': 'techniques'}
    urls = ['https://getbootstrap.com' + path + '/' for path in paths]
    return titled_pages('bootstrap', 'bootstrap', urls, r'\s*·\s*Bootstrap v5\.3$',
                        lambda url: hints[url.split('/')[5]])


def wai_aria_apg() -> list[Mention]:
    mentions: list[Mention] = []
    status, index = fetch_text('https://www.w3.org/WAI/ARIA/apg/patterns/')
    if status == 200:
        slugs = list(dict.fromkeys(re.findall(r'href="([a-z0-9\-]+)/"', index)))

        def one_pattern(slug: str) -> Mention:
            url = f'https://www.w3.org/WAI/ARIA/apg/patterns/{slug}/'
            st, page = fetch_text(url)
            heading = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S) if st == 200 else None
            name = re.sub(r'\s+Pattern$', '', clean(heading.group(1))) if heading else slug
            return Mention('wai-aria-apg', 'wai-aria-apg', name, url, 'accessibility')

        mentions += pmap(one_pattern, slugs)
    status, p_index = fetch_text('https://www.w3.org/WAI/ARIA/apg/practices/')
    if status == 200:
        p_slugs = list(dict.fromkeys(re.findall(r'href="([a-z0-9\-]+)/"', p_index)))

        def one_practice(slug: str) -> Mention:
            url = f'https://www.w3.org/WAI/ARIA/apg/practices/{slug}/'
            st, page = fetch_text(url)
            heading = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S) if st == 200 else None
            name = clean(heading.group(1)) if heading else slug
            return Mention('wai-aria-apg', 'wai-aria-apg-practices', name, url, 'accessibility')

        mentions += pmap(one_practice, p_slugs)
    return mentions


def laws_of_ux() -> list[Mention]:
    status, page = fetch_text('https://lawsofux.com/')
    if status != 200:
        return []
    found = re.findall(r'<a href=["\']?(https://lawsofux\.com/[^\s"\'<>]+/)["\']? data-page-link>([^<]+)</a>', page)
    seen: dict[str, str] = {}
    for url, text in found:
        seen.setdefault(url, clean(text))
    return [Mention('laws-of-ux', 'laws-of-ux', name, url, 'ux-laws') for url, name in seen.items()]


# MDN is read from the reference indexes. A name is the last part of the address (what MDN calls the page).
MDN = 'https://developer.mozilla.org'
INTERACTION_STATES = {
    'hover', 'focus', 'focus-visible', 'focus-within', 'active', 'disabled', 'enabled', 'checked', 'indeterminate',
    'invalid', 'valid', 'user-invalid', 'user-valid', 'required', 'optional', 'read-only', 'read-write',
    'placeholder-shown', 'target', 'visited', 'link', 'any-link', 'open', 'popover-open', 'modal', 'fullscreen',
    'selection', 'playing', 'paused', 'seeking', 'muted', 'default', 'in-range', 'out-of-range', 'autofill',
    'target-within', 'drag',
}
PROPERTY_RULES = [
    ('animation', r'^(animation|transition|offset|scroll-timeline|view-timeline|timeline-scope|will-change|transform|translate|rotate|scale|perspective|motion)'),
    ('typography', r'^(font|text-(?!shadow)|letter-spacing|line-height|line-break|word-|white-space|hyphen|hanging|initial-letter|tab-size|quotes|direction|writing-mode|unicode-bidi|ruby|vertical-align|orphans|widows|math-)'),
    ('css-effects', r'^(filter|backdrop-filter|box-shadow|text-shadow|mix-blend-mode|background-blend-mode|clip|mask|shape-|border-image|isolation|image-rendering|drop-shadow|opacity|corner|border-.*radius)'),
    ('colour', r'^color($|-)|-color$|^fill$|^stroke$|^(fill|stroke|stop|flood)-opacity$|^forced-color|^print-color|^lighting'),
    ('interaction-moments', r'^(pointer-events|cursor|user-select|touch-action|resize|scroll-behavior|overscroll|scroll-snap|interactivity)'),
    ('device-optimisation', r'^(zoom|orientation|viewport|safe-area|text-size-adjust|-webkit-text-size|dynamic-range|min-zoom|max-zoom)'),
    ('layout', r'^(display|position|top$|right$|bottom$|left$|inset|float|clear|z-index|flex|grid|align|justify|place|gap|row-gap|column|margin|padding|width|height|min-|max-|aspect-ratio|box-sizing|overflow|order|contain|container|object|scroll-margin|scroll-padding|columns|block-size|inline-size|anchor|position-|masonry|empty-cells|table-layout|border-spacing|caption-side)'),
]
FUNCTION_RULES = [
    ('css-effects', r'gradient|blur|brightness|contrast|drop-shadow|grayscale|hue-rotate|invert|saturate|sepia|filter|image|cross-fade|element|paint'),
    ('colour', r'^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|contrast-color|device-cmyk)\('),
    ('animation', r'^(cubic-bezier|steps|linear|ease|translate|rotate|scale|skew|matrix|perspective|animation|scroll|view)'),
    ('layout', r'^(calc|min|max|clamp|minmax|repeat|fit-content|anchor|round|mod|rem|sin|cos|tan|pow|sqrt|hypot|log|exp|abs|sign)\('),
]
GUIDE_RULES = [
    ('animation', r'animation|transition|transform|easing|motion|view_transitions|scroll-driven|will_change'),
    ('typography', r'font|text|ruby|writing|counter_styles'),
    ('colour', r'^colou?rs?|color_adjustment'),
    ('device-optimisation', r'media_queries|viewport|round_display|environment'),
    ('css-effects', r'filter|masking|shapes|compositing|backgrounds|borders|images|scrollbars'),
    ('layout', r'box|flex|grid|multicol|positioned|inline_layout|overflow|display|gaps|anchor|containment|logical|table|scroll_snap|fragmentation|paged'),
]
AT_RULE_HINTS = {'@keyframes': 'animation', '@font-face': 'typography', '@media': 'device-optimisation',
                 '@container': 'layout', '@view-transition': 'animation', '@starting-style': 'animation',
                 '@font-feature-values': 'typography', '@font-palette-values': 'typography',
                 '@color-profile': 'colour', '@page': 'page-types', '@position-try': 'layout'}


def _first_rule(rules, text: str, default: str) -> str:
    return next((category for category, pattern in rules if re.search(pattern, text)), default)


def mdn() -> list[Mention]:
    mentions: list[Mention] = []

    def paths(index_url: str, pattern: str) -> list[str]:
        status, page = fetch_text(index_url)
        if status != 200:
            return []
        return sorted(set(re.findall(pattern, page)))

    def add(collection: str, path: str, name: str, hint: str) -> None:
        mentions.append(Mention('mdn', collection, name, MDN + path, hint))

    docs = '/en-US/docs/Web'
    # HTML elements: /HTML/Reference/Elements/<tag>, less those of MDN's groups that name no part a reader meets
    elements_no_reader_meets = mdn_group_members(f'{MDN}{docs}/HTML/Reference/Elements', ELEMENT_GROUPS_NO_READER_MEETS,
                                                 rf'<tr>\s*<td>\s*<a href="{docs}/HTML/Reference/Elements/([a-z0-9]+)"')
    for path in paths(f'{MDN}{docs}/HTML/Reference/Elements', rf'href="({docs}/HTML/Reference/Elements/[a-z0-9]+)"'):
        # An element of the page's head, of its scripts or of web components, or an obsolete one, is no interface name
        if path.rsplit('/', 1)[-1] not in elements_no_reader_meets:
            add('mdn-html-elements', path, '<' + path.rsplit('/', 1)[-1] + '>', 'components')
    # ARIA roles: /Accessibility/ARIA/Reference/Roles/<role>_role, less the abstract roles, which no page may use
    abstract_roles = mdn_group_members(f'{MDN}{docs}/Accessibility/ARIA/Reference/Roles', ['6._abstract_roles'],
                                       rf'href="{docs}/Accessibility/ARIA/Reference/Roles/([a-z]+)_role"')
    for path in paths(f'{MDN}{docs}/Accessibility/ARIA/Reference/Roles',
                      rf'href="({docs}/Accessibility/ARIA/Reference/Roles/[a-z]+_role)"'):
        role = path.rsplit('/', 1)[-1].removesuffix('_role')
        # An abstract role only sorts the other roles: no element takes it
        if role not in abstract_roles:
            add('mdn-aria-roles', path, role, 'accessibility')
    # CSS properties
    for path in paths(f'{MDN}{docs}/CSS/Reference/Properties', rf'href="({docs}/CSS/Reference/Properties/[a-z][a-z\-]*)"'):
        name = path.rsplit('/', 1)[-1]
        add('mdn-css-properties', path, name, _first_rule(PROPERTY_RULES, name, 'techniques'))
    # Pseudo-classes and pseudo-elements (vendor prefixes are no web design name)
    for path in paths(f'{MDN}{docs}/CSS/Reference/Selectors',
                      rf'href="({docs}/CSS/Reference/Selectors/::?[a-z][a-z\-]*)"'):
        name = path.rsplit('/', 1)[-1]
        hint = 'interaction-moments' if name.lstrip(':') in INTERACTION_STATES else 'techniques'
        add('mdn-css-selectors', path, name, hint)
    # At-rules: /CSS/Reference/At-rules/@name (not the descriptors inside them), less those that only encode or load a
    # style sheet and the obsolete @document
    for path in paths(f'{MDN}{docs}/CSS/Reference/At-rules', rf'href="({docs}/CSS/Reference/At-rules/@[a-z][a-z\-]*)"'):
        name = path.rsplit('/', 1)[-1]
        if name not in AT_RULES_NO_READER_MEETS:
            add('mdn-css-at-rules', path, name, AT_RULE_HINTS.get(name, 'techniques'))
    # The CSS modules ("CSS box model", "CSS flexible box layout"): named by the title of their page
    guide_paths = paths(f'{MDN}{docs}/CSS/Guides', rf'href="({docs}/CSS/Guides/[A-Za-z][A-Za-z_\-]*)"')
    mentions += titled_pages('mdn', 'mdn-css-guides', [MDN + path for path in guide_paths],
                             r'\s+-\s+CSS\s*\|\s*MDN$', lambda url: _first_rule(GUIDE_RULES, url.rsplit('/', 1)[-1].lower(), 'techniques'))
    # Functions: the page lists `name()` as the link text
    status, page = fetch_text(f'{MDN}{docs}/CSS/Reference/Values/Functions')
    if status == 200:
        seen = set()
        for path, text in re.findall(rf'<a[^>]*href="({docs}/CSS/Reference/Values/[a-z][a-zA-Z\-]*)"[^>]*><code>([a-zA-Z\-]+\(\))</code></a>', page):
            if path not in seen:
                seen.add(path)
                add('mdn-css-functions', path, text, _first_rule(FUNCTION_RULES, text, 'techniques'))
    # ARIA states and properties: the ones MDN groups as a control's (widget) or what a screen reader announces (live
    # region), and the global ones that tie no element to another; never a relationship or the deprecated drag-and-drop
    for path in aria_attributes_a_reader_meets():
        add('mdn-aria-attributes', path, path.rsplit('/', 1)[-1], 'accessibility')
    # HTML attributes: only those that name a state or a part a reader meets (no DOM event, no media feature either:
    # the moments and the settings a reader meets stand as rows by their own names, "Hover", "Reduced motion")
    for path in paths(f'{MDN}{docs}/HTML/Reference/Attributes',
                      rf'href="({docs}/HTML/Reference/(?:Global_attributes|Attributes)/[a-z][a-z0-9\-]*)"'):
        raw_name = path.rsplit('/', 1)[-1]
        # An attribute that only wires the page together (class, rel, integrity) is no name a reader meets
        if raw_name in HTML_ATTRIBUTES_A_READER_MEETS:
            add('mdn-html-attributes', path, f'{raw_name} attribute', HTML_ATTRIBUTES_A_READER_MEETS[raw_name])
    return mentions


# MDN's groups of elements that name no part a reader meets: the root, the page's head (base, link, meta, script,
# style, title), the body itself, the scripts (canvas, noscript, script), web components (slot, template) and the
# obsolete and deprecated elements (center, font, marquee, xmp).
ELEMENT_GROUPS_NO_READER_MEETS = [
    'main_root', 'document_metadata', 'sectioning_root', 'scripting', 'web_components',
    'obsolete_and_deprecated_elements',
]
# The at-rules that only encode or load a style sheet, and the one MDN lists as obsolete
AT_RULES_NO_READER_MEETS = {'@charset', '@import', '@namespace', '@document'}


def mdn_group_members(url: str, heading_ids: list[str], member: str) -> set[str]:
    """The names MDN's index lists under some of its headings (by the heading's id), each matched by `member`.

    `member` matches the first cell of a row of the group's table, so that a name a description links to is not
    counted as a member of the group.
    """
    status, page = fetch_text(url)
    if status != 200:
        return set()
    found: set[str] = set()
    for heading_id in heading_ids:
        part = re.split(rf'<h[23] id="{re.escape(heading_id)}"', page, maxsplit=1)
        # The members stand between this heading and the next heading
        if len(part) == 2:
            found |= set(re.findall(member, re.split(r'<h[23] id=', part[1], maxsplit=1)[0]))
    return found


# The HTML attributes that set a state a reader meets or make the browser draw a part for the reader, with the
# category of what they name. The other attributes MDN lists wire the page (class, id, rel, integrity, slot, item*),
# constrain a value (min, max, pattern, step) or set the device's keyboard (inputmode, enterkeyhint).
HTML_ATTRIBUTES_A_READER_MEETS = {
    'accesskey': 'accessibility',  # the key that reaches the control
    'autocomplete': 'interaction-moments',  # the browser's list of suggestions
    'autofocus': 'interaction-moments',  # where the focus starts
    'contenteditable': 'interaction-moments',  # text the reader edits in place
    'disabled': 'interaction-moments',
    'draggable': 'interaction-moments',
    'hidden': 'accessibility',
    'inert': 'accessibility',
    'multiple': 'components',  # choosing more than one
    'placeholder': 'components',  # the hint in an empty field
    'popover': 'components',  # the popover the browser draws
    'readonly': 'interaction-moments',
    'required': 'interaction-moments',
    'spellcheck': 'interaction-moments',  # the marks under a misspelt word
    'tabindex': 'accessibility',  # the order of the Tab key
    'title': 'components',  # the tooltip the browser shows
}


def aria_attributes_a_reader_meets() -> list[str]:
    """The addresses of the ARIA attributes that name a state or a property a reader meets, by MDN's own groups.

    MDN's index of ARIA attributes sorts them under "Widget attributes" (the states of a control: checked, expanded,
    pressed), "Live region attributes" (what a screen reader announces), "Drag-and-Drop attributes" (deprecated) and
    "Relationship attributes" (one element pointing at another), then lists the global ones. Kept: the widget, live
    region and global attributes, less the relationship and drag-and-drop ones.
    """
    docs = '/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes'
    status, page = fetch_text(MDN + docs)
    if status != 200:
        return []
    link = re.compile(rf'href="({docs}/aria-[a-z]+)"')

    def group(heading_id: str) -> set[str]:
        # The links between this heading and the next heading
        part = re.split(rf'<h[23] id="{heading_id}"', page, maxsplit=1)
        return set(link.findall(re.split(r'<h[23] id=', part[1], maxsplit=1)[0])) if len(part) == 2 else set()

    kept = group('widget_attributes') | group('live_region_attributes') | group('global_aria_attributes')
    left_out = group('relationship_attributes') | group('drag-and-drop_attributes')
    return sorted(kept - left_out)


def wcag_2_2() -> list[Mention]:
    """WCAG 2.2 official Success Criteria from https://www.w3.org/TR/WCAG22/."""
    base = 'https://www.w3.org/TR/WCAG22/'
    status, page = fetch_text(base)
    if status != 200:
        return []
    mentions: list[Mention] = []
    pattern = re.compile(
        r'<section[^>]*id="([a-z0-9\-]+)"[^>]*>[\s\S]{0,600}?<h4[^>]*>([\s\S]*?)</h4>',
        re.I,
    )
    seen: set[str] = set()
    for sec_id, heading_html in pattern.findall(page):
        heading = clean(heading_html)
        m = re.match(r'^Success Criterion\s+\d+\.\d+\.\d+\s+(.+?)(?:\s*\(Level\s+A+\))?$', heading)
        if not m or sec_id in seen:
            continue
        seen.add(sec_id)
        name = m.group(1).strip()
        mentions.append(
            Mention('wcag-2-2', 'wcag-2-2', name, f'{base}#{sec_id}', 'accessibility', verify_url=base)
        )
    return mentions


MOBBIN_SEO_NOISE = re.compile(
    r'(?:^best-|examples?$|ideas?$|designs?$|redesign|wireframes?$|templates?$|software|websites?$|apps?$|'
    r'for-|inspiration$|other-content|miscellaneous|^ui-|-ui$|^web-interface$|^components-examples$|'
    r'^animation-for-apps$|^ux-buttons$|^checklist-design$|^data-visualization-design$|^mobile-responsive-design$|'
    r'^layout-app$|^preppy-designs$|^schedule-design$|^bank-app$|^game-ui$|^tailwind-)',
    re.I,
)


def mobbin() -> list[Mention]:
    """Mobbin: curated glossary plus clean canonical web/mobile screens, UI elements and flows from sitemap.xml."""
    status, sitemap = fetch_text('https://mobbin.com/sitemap.xml')
    if status != 200:
        return []
    locs = re.findall(r'<loc>([^<]+)</loc>', sitemap)
    specs: list[tuple[str, str, str]] = []  # (collection, url, hint)
    seen_slugs: dict[str, set[str]] = defaultdict(set)
    for url in locs:
        if re.fullmatch(r'https://mobbin\.com/glossary/[a-z0-9\-]+', url):
            specs.append(('mobbin-glossary', url, 'components'))
            continue
        m = re.fullmatch(r'https://mobbin\.com/explore/(web|mobile)/(screens|ui-elements|flows)/([a-z0-9\-]+)', url)
        if not m:
            continue
        platform, section, slug = m.groups()
        if MOBBIN_SEO_NOISE.search(slug) or len(slug.split('-')) > 4:
            continue
        # Prefer the web URL when both web and mobile hold the same canonical slug
        if slug in seen_slugs[section]:
            continue
        seen_slugs[section].add(slug)
        hint = {'screens': 'page-types', 'ui-elements': 'components', 'flows': 'patterns'}[section]
        specs.append((f'mobbin-{section}', url, hint))

    def one(spec: tuple[str, str, str]) -> Mention | None:
        collection, url, hint = spec
        st, page = fetch_text(url)
        if st != 200:
            return None
        heading = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S)
        raw = clean(heading.group(1)) if heading else ''
        title = title_of(page)
        if collection == 'mobbin-glossary':
            # The glossary names a part as "Accordion UI"; a page whose title is no UI design guide ("What Is MCP Used
            # For?") names no part of an interface
            name = re.sub(r'\s+UI$', '', raw) if re.search(r'\bUI\b|Best Practices|Definition', title) else ''
        else:
            # The explore pages' headings and titles carry marketing words around the name
            forms = gallery_names(raw, title, url.rsplit('/', 1)[-1].replace('-', ' '))
            name = forms[-1] if forms else ''
        if not name or len(name) > 50 or re.search(r'\b(?:examples?|ideas?|inspiration)\b', name, re.I):
            return None
        mention = Mention('mobbin', collection, name, url, hint)
        mention.heading_forms = forms[:-1] if collection != 'mobbin-glossary' else []
        return mention

    return [m for m in pmap(one, specs) if m is not None]


def page_flows() -> list[Mention]:
    """Page Flows: curated web and iOS screen types."""
    mentions: list[Mention] = []
    seen_slugs: set[str] = set()
    urls_to_read: list[tuple[str, str]] = []
    for platform in ('web', 'ios'):
        index_url = f'https://pageflows.com/{platform}/screens/'
        st, page = fetch_text(index_url)
        if st != 200:
            continue
        for slug in dict.fromkeys(re.findall(rf'href="/{platform}/screens/([a-z0-9\-]+)/"', page)):
            if slug in seen_slugs:
                continue
            seen_slugs.add(slug)
            urls_to_read.append((platform, f'https://pageflows.com/{platform}/screens/{slug}/'))

    def one(item: tuple[str, str]) -> Mention | None:
        _, url = item
        st, page = fetch_text(url)
        if st != 200:
            return None
        heading = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S)
        raw = clean(heading.group(1)) if heading else ''
        name = re.sub(r'^(?:iOS|Web)\s+', '', raw)
        name = re.sub(r'\s+Screens?\b.*$', '', name, flags=re.I).strip()
        if not name or len(name) > 45:
            return None
        return Mention('page-flows', 'page-flows-screens', name, url, 'page-types')

    return [m for m in pmap(one, urls_to_read) if m is not None]


def twenty_first_dev() -> list[Mention]:
    """21st.dev: curated component and section categories from /community/components."""
    st, page = fetch_text('https://21st.dev/community/components')
    if st != 200:
        return []
    slugs = list(dict.fromkeys(re.findall(r'href="/community/components/s/([a-z0-9\-]+)"', page)))
    urls = [f'https://21st.dev/community/components/s/{slug}' for slug in slugs]

    def one(url: str) -> Mention | None:
        code, html_page = fetch_text(url)
        if code != 200:
            return None
        heading = re.search(r'<h1[^>]*>(.*?)</h1>', html_page, re.S)
        raw = clean(heading.group(1)) if heading else ''
        name = re.sub(
            r'\s+(?:(?:UI|Design)\s+Examples\s*&.*|Components?\s+for\s+React.*|React\s+Components.*)$',
            '',
            raw,
            flags=re.I,
        ).strip()
        if not name or len(name) > 40:
            return None
        slug = url.rsplit('/', 1)[-1]
        hint = 'animation' if 'animat' in slug or slug in ('motion', 'shader') else (
            'page-types' if slug in ('landing-page', 'dashboard', 'sign-in') else 'components'
        )
        return Mention('twenty-first-dev', 'twenty-first-dev', name, url, hint)

    return [m for m in pmap(one, urls) if m is not None]


def land_book() -> list[Mention]:
    """Land-book: website categories and page section names from its HTTP 200 llms.txt."""
    url = 'https://land-book.com/llms.txt'
    st, text = fetch_text(url)
    if st != 200:
        return []
    mentions: list[Mention] = []
    section = ''
    for line in text.splitlines():
        if line.startswith('## '):
            section = line[3:].strip()
            continue
        m = re.match(r'^-\s+\[([^\]]+)\]\((https://land-book\.com/[^)]*)\)', line)
        if not m or section not in ('Design inspiration', 'Page section examples'):
            continue
        label = m.group(1).strip()
        if label in ('Website gallery', 'Other designs', 'All sections'):
            continue
        if section == 'Design inspiration':
            name = re.sub(r'\s+(?:designs|examples)$', '', label, flags=re.I).strip()
            hint = 'animation' if 'motion' in name.lower() else 'page-types'
            mentions.append(Mention('land-book', 'land-book-pages', name, url, hint))
        else:
            name = re.sub(r'\s+sections$', ' section', label, flags=re.I).strip()
            mentions.append(Mention('land-book', 'land-book-sections', name, url, 'layout'))
    return mentions


LAYERS_UI_TOPICS = {
    'saas-dashboard': ('page-types', 'SaaS dashboard'),
    'editorial-layout': ('layout', 'Editorial layout'),
    'kpi-card': ('components', 'KPI card'),
    'profile-settings': ('page-types', 'Profile settings'),
    'hero-section': ('layout', 'Hero section'),
    'navigation-bar': ('components', 'Navigation bar'),
    'sidebar': ('components', 'Sidebar'),
    'kanban-board': ('patterns', 'Kanban board'),
    'task-list': ('patterns', 'Task list'),
    'login-page': ('page-types', 'Login page'),
    'social-feed': ('patterns', 'Social feed'),
    'services-section': ('layout', 'Services section'),
    'toggle': ('components', 'Toggle'),
    'dynamic-island': ('components', 'Dynamic Island'),
    'skeuomorphic': ('techniques', 'Skeuomorphism'),
    'neubrutalism': ('techniques', 'Neobrutalism'),
    'shader': ('css-effects', 'Shader'),
    'scroll-animation': ('animation', 'Scroll animation'),
    'glassmorphism': ('techniques', 'Glassmorphism'),
    'ai-chat': ('patterns', 'AI chat'),
    'pricing': ('page-types', 'Pricing page'),
    'bento-grid': ('layout', 'Bento grid'),
    'swiss-design': ('techniques', 'Swiss design'),
    'bottom-sheet': ('components', 'Bottom sheet'),
    'onboarding': ('patterns', 'Onboarding'),
    'modal': ('components', 'Modal'),
    'calendar': ('components', 'Calendar'),
    'streaks': ('patterns', 'Streaks'),
}


def layers() -> list[Mention]:
    """Layers: curated UI and design topics from /sitemap.xml."""
    st, sitemap = fetch_text('https://layers.to/sitemap.xml')
    if st != 200:
        return []
    urls = [u for u in re.findall(r'<loc>([^<]+)</loc>', sitemap) if '/topics/' in u]
    mentions: list[Mention] = []
    for url in urls:
        slug = url.rsplit('/', 1)[-1]
        if slug not in LAYERS_UI_TOPICS:
            continue
        hint, name = LAYERS_UI_TOPICS[slug]
        mentions.append(Mention('layers', 'layers-topics', name, url, hint, verify='index'))
    return mentions


# v0's template categories and the kind of name each gathers. The names are read from v0's own links ("Blog &
# Portfolio", "E-commerce"), never written here.
V0_CATEGORIES = {
    'landing-pages': 'page-types',
    'dashboards': 'page-types',
    'login-and-sign-up': 'page-types',
    'blog-and-portfolio': 'page-types',
    'ecommerce': 'page-types',
    'animations': 'animation',
    'design-systems': 'techniques',
    'layouts': 'layout',
}


def v0_templates() -> list[Mention]:
    """v0 templates: the template categories of https://v0.app/templates, named as the page's links name them."""
    st, page = fetch_text('https://v0.app/templates')
    if st != 200:
        return []
    mentions: list[Mention] = []
    for slug, hint in sorted(V0_CATEGORIES.items()):
        labels = [clean(text) for text in re.findall(rf'<a[^>]*href="/templates/{slug}"[^>]*>(.*?)</a>', page, re.S)]
        label = next((text for text in labels if text), '')
        # A category the page no longer links is no name of v0's any more
        if label:
            mentions.append(Mention('v0-templates', 'v0-templates', label, f'https://v0.app/templates/{slug}', hint,
                                    verify='index', split_at_and=True))
    return mentions


# Refero's three lists, which its llms.txt points a reader to ("Use browse pages to learn Refero's vocabulary"): the
# address, the key of its search links and the kind of name each list holds. The page's script builds each list, so it
# is read in headless Chromium.
REFERO_LISTS = [
    ('refero-pagetypes', 'https://refero.design/pagetypes', 'page_types', 'page-types'),
    ('refero-patterns', 'https://refero.design/patterns', 'design_patterns', 'patterns'),
    ('refero-elements', 'https://refero.design/elements', 'page_elements', 'components'),
]


def refero() -> list[Mention]:
    """Refero: the names of its page types, patterns and elements, as its browse pages list them (no sign-in)."""
    pages = fetch_rendered([url for _, url, _, _ in REFERO_LISTS])
    mentions: list[Mention] = []
    for collection, url, key, hint in REFERO_LISTS:
        status, markup = pages[url]
        # A list that did not load names nothing
        if status != 200:
            continue
        for text in re.findall(rf'<a[^>]*href="/search\?{key}\[id\]\[\]=\d+"[^>]*>(.*?)</a>', markup, re.S):
            # Each link is the name and the count of its pages ("404 Page 547 Pages")
            label = re.sub(r'\s+[\d,]+\s+Pages?$', '', clean(text)).strip()
            if label:
                mentions.append(Mention('refero', collection, label, url, hint, verify='rendered', split_at_and=True))
    return mentions


def dribbble() -> list[Mention]:
    """Dribbble: the interface tags the site's own picks send a reader to (content/galleries), read in headless Chromium.

    Dribbble keeps no list of interface tags. Its /tags page lists its 300 most used tags of any kind ("beer",
    "watercolor", "logo"), and a tag that is also a word of an interface ("label", "banner", "page") files print work as
    often, so a join by the word alone would add a source to a row on no evidence. A tag page a pick cites is an
    interface tag the site chose, named by the page's heading ("Command Palette").
    """
    galleries = ''.join(path.read_text(encoding='utf8') for path in sorted((REPO / 'content' / 'galleries').rglob('*.mdx')))
    cited = sorted(set(re.findall(r'https://dribbble\.com/tags/[a-z0-9_]+', galleries)))
    pages = fetch_rendered(cited)
    mentions: list[Mention] = []
    for url in cited:
        status, markup = pages[url]
        heading = re.search(r'<h1[^>]*>(.*?)</h1>', markup, re.S)
        # Dribbble answers a browser that passed its bot check with 200 or 202
        if 200 <= status < 300 and heading:
            mentions.append(Mention('dribbble', 'dribbble-tags', clean(heading.group(1)), url, 'patterns',
                                    verify='rendered'))
    return mentions


# The items of the public repository laststance/mui-storybook that name a layout, a design token or a kind of page:
# its stories' names and files, as the repository held them at its commit 3e11395 (the 52 items of lib/source-ledger.json).
MUI_STORYBOOK = {
    'layouts': [
        ('Single Column', 'src/components/LayoutComplete/layouts/SingleColumnLayout.stories.tsx'),
        ('Two Column', 'src/components/LayoutComplete/layouts/TwoColumnLayout.stories.tsx'),
        ('Three Column', 'src/components/LayoutComplete/layouts/ThreeColumnLayout.stories.tsx'),
        ('Left Right (sidebar plus main)', 'src/components/LayoutComplete/layouts/LeftRightLayout.stories.tsx'),
        ('Multi Column (CSS columns)', 'src/components/LayoutComplete/layouts/MultiColumnLayout.stories.tsx'),
        ('Grid', 'src/components/LayoutComplete/layouts/GridLayout.stories.tsx'),
        ('Masonry', 'src/components/LayoutComplete/layouts/MasonryLayout.stories.tsx'),
        ('Broken Grid', 'src/components/LayoutComplete/layouts/BrokenGridLayout.stories.tsx'),
        ('Non-Grid (free positioning)', 'src/components/LayoutComplete/layouts/NonGridLayout.stories.tsx'),
        ('Full Screen (snap sections)', 'src/components/LayoutComplete/layouts/FullScreenLayout.stories.tsx'),
        ('Card Based', 'src/components/LayoutComplete/layouts/CardBasedLayout.stories.tsx'),
        ('Infinite Scroll', 'src/components/LayoutComplete/layouts/InfiniteScrollLayout.stories.tsx'),
        ('Parallax', 'src/components/LayoutComplete/layouts/ParallaxLayout.stories.tsx'),
        ('Stack', 'src/components/LayoutComplete/layouts/StackLayout.stories.tsx'),
        ('Ribbon', 'src/components/LayoutComplete/layouts/RibbonLayout.stories.tsx'),
        ('Split Screen', 'src/components/LayoutComplete/layouts/SplitScreenLayout.stories.tsx'),
        ('Off Canvas (drawer)', 'src/components/LayoutComplete/layouts/OffCanvasLayout.stories.tsx'),
        ('Liquid Responsive', 'src/components/LayoutComplete/layouts/LiquidResponsiveLayout.stories.tsx'),
        ('Tabbed', 'src/components/LayoutComplete/layouts/TabbedLayout.stories.tsx'),
        ('Multi Panel', 'src/components/LayoutComplete/layouts/MultiPanelLayout.stories.tsx'),
        ('Timeline', 'src/components/LayoutComplete/layouts/TimelineLayout.stories.tsx'),
        ('Catalog', 'src/components/LayoutComplete/layouts/CatalogLayout.stories.tsx'),
        ('Comparison', 'src/components/LayoutComplete/layouts/ComparisonLayout.stories.tsx'),
        ('Form Based', 'src/components/LayoutComplete/layouts/FormBasedLayout.stories.tsx'),
        ('FAB (floating action button)', 'src/components/LayoutComplete/layouts/FABLayout.stories.tsx'),
        ('Overlay (lightbox)', 'src/components/LayoutComplete/layouts/OverlayLayout.stories.tsx'),
        ('Circular (radial menu)', 'src/components/LayoutComplete/layouts/CircularLayout.stories.tsx'),
        ('Canvas (sticky notes)', 'src/components/LayoutComplete/layouts/CanvasLayout.stories.tsx'),
        ('Hierarchical (file tree)', 'src/components/LayoutComplete/layouts/HierarchicalLayout.stories.tsx'),
        ('Scattered (freeform event page)', 'src/components/LayoutComplete/layouts/ScatteredLayout.stories.tsx'),
    ],
    'tokens': [
        ('Spacing (8px scale)', 'src/components/DesignTokens/SpacingVisualizer.tsx'),
        ('Palette', 'src/components/DesignTokens/PaletteVisualizer.tsx'),
        ('Typography', 'src/components/DesignTokens/TypographyShowcase.tsx'),
        ('Breakpoints', 'src/components/DesignTokens/BreakpointsDemo.tsx'),
        ('Shadows and Elevation', 'src/components/DesignTokens/ShadowsElevation.tsx'),
        ('Z-Index layers', 'src/components/DesignTokens/ZIndexVisualizer.tsx'),
        ('Transitions (duration and easing)', 'src/components/DesignTokens/TransitionsDemo.tsx'),
        ('Theme Explorer', 'src/components/DesignTokens/ThemeExplorer.tsx'),
    ],
    'pages': [
        ('Admin Dashboard', 'src/examples/Dashboard.stories.tsx'),
        ('Mobile Landing Page', 'src/examples/MobileLanding.stories.tsx'),
        ('Payment Management', 'src/examples/PaymentManagement.stories.tsx'),
        ('Twitter Clone', 'src/examples/TwitterClone/TwitterClone.stories.tsx'),
    ],
}


def mui_storybook() -> list[Mention]:
    """Public repository laststance/mui-storybook: 30 layout patterns, 8 design tokens and generic page examples."""
    base = 'https://github.com/laststance/mui-storybook/blob/main/'
    mentions: list[Mention] = []
    for story, file in MUI_STORYBOOK['layouts']:
        raw_name = story.split('(', 1)[0].strip()
        name = raw_name if raw_name.lower().endswith('layout') else f'{raw_name} layout'
        url = base + file
        mentions.append(Mention('mui-storybook', 'mui-storybook-layouts', name, url, 'layout', verify='index'))
    token_hints = {
        'Spacing (8px scale)': ('layout', 'Spacing scale'),
        'Palette': ('colour', 'Color palette'),
        'Typography': ('typography', 'Typography'),
        'Breakpoints': ('device-optimisation', 'Breakpoints'),
        'Shadows and Elevation': ('css-effects', 'Elevation'),
        'Z-Index layers': ('layout', 'Z-index'),
        'Transitions (duration and easing)': ('animation', 'Transitions'),
        'Theme Explorer': ('techniques', 'Design tokens'),
    }
    for story, file in MUI_STORYBOOK['tokens']:
        mapped = token_hints.get(story)
        if mapped:
            hint, name = mapped
            mentions.append(Mention('mui-storybook', 'mui-storybook-tokens', name, base + file, hint, verify='index'))
    for story, file in MUI_STORYBOOK['pages']:
        # Skip product-named example ("Twitter Clone") so no third-party product name enters the inventory
        if 'twitter' in story.lower():
            continue
        mentions.append(Mention('mui-storybook', 'mui-storybook-pages', story, base + file, 'page-types', verify='index'))
    return mentions


# The galleries of /galleries whose pages give no list of interface names to read, with the reason. Refero and
# Dribbble stood here until 2026-12-11, on a fetch without a browser: a browser reads both.
UNREADABLE_CANDIDATES = [
    (
        'godly',
        'Godly (Recent)',
        'https://recent.design/websites',
        'Redirect target of godly.website; /sitemap.xml lists individual showcase items (/i/...) with no UI pattern or component name taxonomy.',
    ),
    (
        'web-motion-catalog',
        'Web Motion Catalog',
        'https://web-motion-catalog.com/',
        '29 Japanese-only motion sample pages titled with Japanese effect descriptions and no English interface-name taxonomy.',
    ),
    (
        'land-book-html',
        'Land-book (HTML pages)',
        'https://land-book.com/',
        'Cloudflare bot challenge (cf-mitigated: challenge) blocks non-browser fetches of HTML pages including /sections/pricing; readable names were collected from https://land-book.com/llms.txt (HTTP 200).',
    ),
]


def probe_unreadable_sources(checked_on: str) -> list[dict]:
    """Checks each unreadable gallery URL live so its HTTP status is recorded with concrete evidence."""
    recorded: list[dict] = []
    for source_id, label, url, reason in UNREADABLE_CANDIDATES:
        status, _, _ = _curl(url)
        recorded.append({
            'id': source_id,
            'label': label,
            'url': url,
            'checkedOn': checked_on,
            'status': status,
            'reason': reason,
        })
    return recorded


AREA_HINTS = {
    'components': 'components', 'patterns': 'patterns', 'interactions': 'interaction-moments', 'layout': 'layout',
    'typography': 'typography', 'color': 'colour', 'motion': 'animation', 'effects': 'css-effects',
    'styles': 'techniques', 'pages': 'page-types', 'ux': 'ux-laws', 'accessibility': 'accessibility',
    'devices': 'device-optimisation', 'systems': 'techniques',
}
ENTRIES_JS = '''
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from 'yaml'
const entries = []
for (const area of readdirSync('content/atlas', { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const file of readdirSync(`content/atlas/${area.name}`).filter((f) => f.endsWith('.mdx') && f !== 'index.mdx')) {
    const text = readFileSync(`content/atlas/${area.name}/${file}`, 'utf8')
    const data = parse(text.split(/^---\\s*$/mu)[1])
    entries.push({ area: area.name, title: data.title, otherNames: data.otherNames ?? [], kinds: data.kinds ?? [], urls: [...(data.read ?? []), ...(data.see ?? [])].map((s) => s.url) })
  }
}
console.log(JSON.stringify(entries))
'''


def live_entries(repo: Path) -> list[dict]:
    """The live entries of the checkout: title, other names and the pages they cite (read with the repo's `yaml`)."""
    run = subprocess.run(['node', '--input-type=module', '-e', ENTRIES_JS], cwd=repo, capture_output=True, text=True,
                         check=True)
    return json.loads(run.stdout)


def writing_of(name: str) -> str:
    """How a name is written, as lib/inventory.ts's writingOf says: an acronym, code or a word; only alike ones match."""
    stripped = name.strip()
    if is_all_caps_acronym(stripped):
        return 'acronym'
    if re.search(r'^(?:<[^<>]+>|::?[a-z]|@[a-z])|\(\)$', stripped):
        return 'code'
    return 'word'


def entries_cited(repo: Path, rows: list[dict]) -> tuple[list[Mention], list[str]]:
    """For each live entry no row names yet: its name, as one of the pages the entry cites holds it.

    The entry's own `read` and `see` pages are sources the entry stands on. The page has to hold the name (the check
    every other source passes too). A name matches a row's name only when both are written alike (writing_of): an
    all-caps acronym (such as CART) covers only an all-caps entry name and code (such as <em>) only code, matching
    the rule of entriesCalled in lib/inventory.ts. An entry none of its pages holds a name of stays unnamed and is reported."""
    known = {(writing_of(name), fold(name)) for row in rows for name in [row['name'], *row['spellings']]}

    def covered(name: str) -> bool:
        return (writing_of(name), fold(name)) in known

    found, unnamed = [], []
    for entry in live_entries(repo):
        names = [entry['title'], *entry['otherNames']]
        # A kind points to its entry as an other name does (lib/inventory.ts, nameIndexOf)
        if any(covered(name) for name in [*names, *entry['kinds']]):
            continue
        hit = next(((name, url) for url in entry['urls']
                    for status, text in [page_text(url)] if status == 200
                    for name in names if fold(name) and fold(name) in fold(text)), None)
        if hit:
            found.append(Mention('entries-cited', 'entries-cited', hit[0], hit[1], AREA_HINTS[entry['area']]))
        else:
            unnamed.append(entry['title'])
    return found, unnamed


ADAPTERS = [
    namethatui, vocab_design, component_gallery, material_3, apple_hig, primer, atlassian, bootstrap,
    wai_aria_apg, laws_of_ux, mdn, wcag_2_2, mobbin, page_flows, twenty_first_dev, land_book, layers,
    v0_templates, refero, dribbble, mui_storybook,
]


# --------------------------------------------------------------------------------------------------------------------
# Verification: status and whether the name is on the page
# --------------------------------------------------------------------------------------------------------------------

def name_candidates(mention: Mention) -> list[str]:
    """The folded forms a page may hold the name in: as written, without a parenthesis, singular."""
    forms = {fold(mention.name), fold(mention.primary)}
    forms |= {f[:-1] for f in list(forms) if len(f) > 4 and f.endswith('s')}
    return [f for f in forms if f]


_rendered_texts: dict[str, tuple[int, str]] = {}


def rendered_text(url: str) -> tuple[int, str]:
    """Status and visible text of a page as a browser drew it (fetch_rendered), read once for all its names."""
    if url not in _rendered_texts:
        status, markup = fetch_rendered([url])[url]
        _rendered_texts[url] = status, (title_of(markup) + ' ' + visible_text(markup))[:400_000]
    return _rendered_texts[url]


def verify(mention: Mention) -> Mention:
    if mention.verify == 'rendered':
        # A page a browser draws (Refero, Dribbble) holds the name once its script has run; a 202 is Dribbble's answer
        # to a browser that passed its bot check
        status, text = rendered_text(mention.verify_url or mention.url)
        mention.status = 200 if 200 <= status < 300 else status
        mention.on_page = mention.status == 200 and any(candidate in fold(text) for candidate in name_candidates(mention))
    elif mention.verify == 'index':
        # The page is built in the browser: the address has to answer, and the index held the name
        status, _ = fetch_raw(mention.url)
        mention.status, mention.on_page = status, True
    else:
        target = mention.verify_url or mention.url
        if mention.verify == 'data':
            status, body = fetch_raw(target)
            text = body.decode('utf8', 'ignore')[:400_000]
        else:
            status, text = page_text(target)
        mention.status = status
        folded = fold(text)
        mention.on_page = status == 200 and any(candidate in folded for candidate in name_candidates(mention))
    mention.kept = mention.status == 200 and bool(mention.on_page)
    if not mention.kept:
        mention.reason = f'status {mention.status}' if mention.status != 200 else 'name not on the page'
    return mention


# --------------------------------------------------------------------------------------------------------------------
# Merging
# --------------------------------------------------------------------------------------------------------------------

PAGE_TYPE = re.compile(
    r'^(landing|pricing|login|log-in|sign-in|signin|sign-up|signup|checkout|dashboard|error|404|not found|about|contact|'
    r'blog|portfolio|product|thank-you|thank you|confirmation|settings|profile|search results|home|index|faq|'
    r'documentation|changelog|status|careers|team|testimonial|coming soon|maintenance|offline|empty|onboarding|'
    r'account|cart|order|invoice|terms|privacy)\s+page$', re.I)
UX_LAW = re.compile(r"(\blaws?\b|\bprinciple\b|\brazor\b|\bheuristics?\b)", re.I)


def category_of(row_name: str, mentions: list[Mention]) -> str:
    """One category: Laws of UX is the UX laws, a name that says page or law is that, else the first source's hint."""
    if any(m.source == 'laws-of-ux' for m in mentions):
        return 'ux-laws'
    if UX_LAW.search(row_name) and not re.search(r'\blawn\b', row_name, re.I):
        return 'ux-laws'
    if PAGE_TYPE.search(row_name):
        return 'page-types'
    ranked = sorted(mentions, key=lambda m: (SOURCE_ORDER[m.source], m.name))
    return ranked[0].hint


# A name written as code: a pseudo-class, a pseudo-element, an at-rule or an element
CODE_NAME = re.compile(r'^[:@<]')

# What kind of thing a name of MDN's references names: a part of a page (an element, an ARIA role), a CSS name (a
# property, a selector, an at-rule, a function) or an attribute.
CODE_KINDS = {
    'mdn-html-elements': 'code-part',
    'mdn-aria-roles': 'code-part',
    'mdn-css-properties': 'code-css',
    'mdn-css-selectors': 'code-css',
    'mdn-css-at-rules': 'code-css',
    'mdn-css-functions': 'code-css',
    'mdn-aria-attributes': 'code-attribute',
    'mdn-html-attributes': 'code-attribute',
}
# The collections that name a kind of screen, a flow, a template or a tag of a gallery: never a piece of code
SCREEN_COLLECTIONS = {
    'mobbin-screens', 'mobbin-flows', 'page-flows-screens', 'land-book-pages', 'land-book-sections', 'v0-templates',
    'refero-pagetypes', 'refero-patterns', 'dribbble-tags',
}
# Names MDN writes as code that another source gives to another thing, read on both pages: never one row by the fold
SAME_WORD_OTHER_THING = {
    '<caption>': "a table's title; Captions (vocab.design, WCAG 2.2) are the text of a video's speech",
    '<em>': 'emphasis; Em (vocab.design) is the unit of the font size',
    '<map>': "an image's clickable areas; Map (21st.dev) shows places",
    '<object>': 'an embedded resource; Object (Atlassian) is the icon of a content type',
    '<track>': "a video's timed text; Track (vocab.design) is the groove a slider's thumb runs in",
    'content': 'the generated content of CSS; Content (Atlassian) is the guide to the words of an interface',
    'white-space': 'how text wraps; Whitespace (vocab.design) is the empty space of a layout',
}


def kind_of(mention: Mention) -> str:
    """The kind of thing a name names, for the joins by a folded name: code of one kind, a screen, a part or other."""
    if mention.collection in CODE_KINDS:
        return CODE_KINDS[mention.collection]
    if mention.collection in SCREEN_COLLECTIONS:
        return 'screen'
    # A design system's or a gallery's component, and an APG widget pattern, name a part of an interface
    return 'part' if mention.hint == 'components' or mention.collection == 'wai-aria-apg' else 'other'


def one_by_fold(first: Mention, second: Mention) -> str:
    """Why two names that fold alike are two things, or '' when they are one.

    Two sources' prose names that fold alike are one thing ("Buttons", "Button"). A name MDN writes as code is one thing
    with another name that folds alike only when both name the same kind of thing: never a gallery's screen, flow or
    tag ("<address>" and Mobbin's "Address" screen), never a CSS name and a part (the property "overlay" and Primer's
    Overlay), never an element and a CSS name ("<progress>" and "progress()"), and never a pair read as two things.
    """
    kinds = sorted([kind_of(first), kind_of(second)])
    code = [mention for mention in (first, second) if mention.collection in CODE_KINDS]
    # Two prose names are one thing
    if not code:
        return ''
    # Two code names are one thing when they are code of one kind
    if len(code) == 2:
        return '' if kinds[0] == kinds[1] else 'code of two kinds'
    # A code name and a prose name: the same word, another thing
    if code[0].primary in SAME_WORD_OTHER_THING:
        return SAME_WORD_OTHER_THING[code[0].primary]
    if 'screen' in kinds:
        return "a gallery's screen, flow or tag is no code"
    if kinds == ['code-css', 'part']:
        return 'a CSS name is no part of an interface'
    return ''


class Merger:
    """Union-find over mentions: the same key, or an alias that is another source's name."""

    def __init__(self, mentions: list[Mention]) -> None:
        self.mentions = mentions
        self.parent = list(range(len(mentions)))
        self.collections: list[set[str]] = [{m.collection} for m in mentions]
        self.alias_merges: list[tuple[str, str]] = []
        self.refused: dict[tuple[str, str], str] = {}

    def find(self, i: int) -> int:
        while self.parent[i] != i:
            self.parent[i] = self.parent[self.parent[i]]
            i = self.parent[i]
        return i

    def union(self, a: int, b: int, forced: bool = False) -> bool:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return True
        # Two entries of one collection are two things of that source: they are never made one by an alias
        if not forced and self.collections[ra] & self.collections[rb]:
            return False
        self.parent[rb] = ra
        self.collections[ra] |= self.collections[rb]
        return True

    def run(self) -> None:
        by_key: dict[str, list[int]] = defaultdict(list)
        by_fold: dict[str, list[int]] = defaultdict(list)
        for i, mention in enumerate(self.mentions):
            by_key[key_of(mention.primary)].append(i)
            by_fold[fold(mention.primary)].append(i)
        # The same key, or the same folded alphanumeric form, is one thing whatever the source, unless the two names
        # are two kinds of thing (one_by_fold): then they stand in two rows
        refusals: list[tuple[int, int, str]] = []
        for table in (by_key, by_fold):
            for indexes in table.values():
                for position, first in enumerate(indexes):
                    for second in indexes[position + 1:]:
                        reason = one_by_fold(self.mentions[first], self.mentions[second])
                        if reason:
                            refusals.append((first, second, reason))
                        else:
                            self.union(first, second, forced=True)
        # A refusal is recorded only where the two names did not meet through another name
        for first, second, reason in refusals:
            if self.find(first) != self.find(second):
                self.refused[(self.mentions[first].primary, self.mentions[second].primary)] = reason
        # Two groups are one thing when two sources say so (each lists the other's name as its own other name), or two
        # sources each list the other group's name. An alias alone is not enough: "Alert, also known as Banner" does
        # not make an Alert a Banner.
        hits: dict[tuple[int, int], set[str]] = defaultdict(set)
        for i, mention in enumerate(self.mentions):
            for alias in mention.aliases:
                target = by_key.get(key_of(alias))
                if not target or self.find(i) == self.find(target[0]):
                    continue
                # An all-caps acronym alias (such as CART) merges only with an all-caps target name
                if is_all_caps_acronym(alias) and not any(is_all_caps_acronym(self.mentions[t].primary) for t in target):
                    continue
                # MDN names an element, a property or a function: an alias that is a plain word ("anchor", "picture")
                # is no sign that a component is that element; a code name (":focus-visible", "<dialog>") is
                if any(self.mentions[t].source == 'mdn' for t in target) and not CODE_NAME.match(alias):
                    continue
                hits[(self.find(i), self.find(target[0]))].add(mention.source)
        for (first, second), sources in sorted(hits.items()):
            agreed = len(sources) >= 2 or (second, first) in hits
            if agreed and self.find(first) != self.find(second) and self.union(first, second):
                self.alias_merges.append((self.mentions[first].primary, self.mentions[second].primary))


def merge(mentions: list[Mention]) -> tuple[list[dict], dict]:
    merger = Merger(mentions)
    merger.run()
    groups: dict[int, list[Mention]] = defaultdict(list)
    for i, mention in enumerate(mentions):
        groups[merger.find(i)].append(mention)

    rows = []
    for members in groups.values():
        ranked = sorted(members, key=lambda m: (SOURCE_ORDER[m.source], m.collection, m.name))
        name = ranked[0].primary
        forms: list[str] = []
        for m in ranked:
            forms.append(m.primary)
            forms += m.aliases
        rows.append({
            'name': name,
            'category': category_of(name, members),
            'primary_keys': {key_of(m.primary) for m in ranked},
            'forms': forms,
            'mentions': ranked,
            'count': len({m.source for m in members}),
        })
    rows.sort(key=lambda r: (-r['count'], r['name'].casefold(), r['name']))

    # A spelling belongs to one row. The names the sources give an entry as its own are claimed first, then the other
    # names in the order of the rows (the most seen first): a name two rows could carry stays with the first.
    claimed: dict[str, int] = {}
    claimed_fold: dict[str, int] = {}
    for position, row in enumerate(rows):
        for k in row['primary_keys']:
            claimed[k] = position
        for m in row['mentions']:
            f = fold(m.primary)
            if f:
                claimed_fold[f] = position
        claimed_fold[fold(row['name'])] = position
    dropped_spellings = []
    for position, row in enumerate(rows):
        spellings, held_k, held_f = [], {key_of(row['name'])}, {fold(row['name'])}
        for form in row['forms']:
            k, f = key_of(form), fold(form)
            if not k or not f or k in held_k or f in held_f:
                continue
            owner_k = claimed.get(k)
            owner_f = claimed_fold.get(f)
            if (owner_k is not None and owner_k != position) or (owner_f is not None and owner_f != position):
                dropped_spellings.append((row['name'], form))
                continue
            claimed.setdefault(k, position)
            claimed_fold.setdefault(f, position)
            held_k.add(k)
            held_f.add(f)
            spellings.append(form)
        row['spellings'] = list(dict.fromkeys(spellings))
    refused = [{'names': list(pair), 'reason': reason} for pair, reason in sorted(merger.refused.items())]
    return rows, {'aliasMerges': merger.alias_merges, 'droppedSpellings': dropped_spellings, 'refusedJoins': refused}


# --------------------------------------------------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------------------------------------------------

def inventory_document(rows: list[dict], generated_on: str, unreadable_sources: list[dict]) -> dict:
    document_rows = []
    for row in rows:
        sources = []
        for m in row['mentions']:
            entry = {'source': m.source}
            # The name is written only where the source writes it otherwise than the row does
            if m.name != row['name']:
                entry['name'] = m.name
            entry['url'] = m.url
            sources.append(entry)
        document_rows.append({
            'name': row['name'],
            'category': row['category'],
            'spellings': row['spellings'],
            'sources': sources,
        })
    return {
        'generatedOn': generated_on,
        'sources': [{'id': i, 'label': label, 'index': index} for i, label, index in SOURCES],
        'unreadableSources': unreadable_sources,
        'capturesAndTrials': CAPTURES_AND_TRIALS,
        'rows': document_rows,
    }


# Why the owner's captures and trials (PRODUCT_GOAL.md, "載せるもの 1" and "2") are no source of this file: their names
# are the rows of the entries they became. lib/inventory.test.ts holds the claim.
CAPTURES_AND_TRIALS = (
    "The owner's captures and trials are read for names through lib/source-ledger.json, not here: each file or session "
    'brought in went into a variant, a check or an entry, every live entry is named by a row of this file, so their '
    'names are the rows of those entries. Their files never enter the repository.'
)


def names_sources_give(mentions: list[Mention]) -> set[str]:
    """The keys of the prose names that sources give on their own: no code, no gallery's heading, label or screen."""
    return {key_of(m.primary) for m in mentions
            if not (m.split_at_and or m.heading_forms or m.collection in SCREEN_COLLECTIONS or m.collection in CODE_KINDS)}


def split_labels(mentions: list[Mention]) -> list[Mention]:
    """A gallery's label of two things ("Sidebar & Drawer", "Login & Sign Up") as one mention for each part.

    A label is split only when each of its parts is a name another source gives on its own, as the same kind of thing
    (the same category): "Terms & Conditions" and "Line & Bar Chart" stay whole. Each part keeps the label as the name
    the source writes.
    """
    known_by_source: dict[str, set[tuple[str, str]]] = defaultdict(set)
    for m in mentions:
        # A prose name that is no label of two things is a name its source gives on its own, as a kind of thing
        if not (m.split_at_and and re.search(r'\s&\s', m.primary)) and m.collection not in CODE_KINDS:
            known_by_source[m.source].add((key_of(m.primary), m.hint))
    found: list[Mention] = []
    for mention in mentions:
        parts = [part.strip() for part in re.split(r'\s+&\s+', mention.primary)] if mention.split_at_and else []
        known = set().union(*(keys for source, keys in known_by_source.items() if source != mention.source))
        # A label whose every part another source gives as a name of the same kind names those things ("Sidebar &
        # Drawer"); any other stays one name ("Flag & Report": Atlassian's Flag is a message, not a pattern)
        if len(parts) > 1 and all((key_of(part), mention.hint) in known for part in parts):
            found += [Mention(mention.source, mention.collection, mention.name, mention.url, mention.hint,
                              verify=mention.verify, verify_url=mention.verify_url, primary=part) for part in parts]
        else:
            found.append(mention)
    return found


def settle_heading_names(mentions: list[Mention]) -> None:
    """Gives a gallery's heading the fullest form of it that another source gives as a name ("App Bar", not "Bar").

    A heading's barest form stands unless a fuller one, with fewer marketing words taken off, is a name of a source
    that writes no headings.
    """
    known = names_sources_give(mentions)
    for mention in mentions:
        fuller = next((form for form in mention.heading_forms if key_of(form) in known), '')
        # A fuller form some source gives as a name wins over the barest form, and is the name the source writes
        if fuller:
            mention.name = fuller
            mention.primary = sentence_start(fuller)


def main() -> int:
    global _refresh, RUN, CACHE
    parser = argparse.ArgumentParser()
    parser.add_argument('--work', default=str(RUN),
                        help='the folder outside the repository that keeps the fetched pages and the record of the run')
    parser.add_argument('--refresh', action='store_true', help='drop the cache and fetch everything again')
    parser.add_argument('--only', help='comma list of adapters to run (for a trial)')
    args = parser.parse_args()
    _refresh = args.refresh
    RUN = Path(args.work).expanduser().resolve()
    CACHE = RUN / 'cache'
    # The pages and the record never go into the repository
    if RUN == REPO or REPO in RUN.parents:
        parser.error('--work must be a folder outside the repository')
    repo = REPO
    RUN.mkdir(parents=True, exist_ok=True)

    wanted = set(args.only.split(',')) if args.only else None
    mentions: list[Mention] = []
    index_report = []
    for adapter in ADAPTERS:
        if wanted and adapter.__name__ not in wanted:
            continue
        found = adapter()
        print(f'index {adapter.__name__}: {len(found)} names', flush=True)
        index_report.append({'adapter': adapter.__name__, 'names': len(found), 'ok': len(found) > 0})
        mentions += found
    mentions = split_labels(mentions)
    settle_heading_names(mentions)

    # Drop what has no key (a name made of symbols alone) and the same address named twice by one source
    seen: set[tuple[str, str, str]] = set()
    unique = []
    for m in mentions:
        if not key_of(m.primary) or (m.collection, m.url, key_of(m.primary)) in seen:
            continue
        seen.add((m.collection, m.url, key_of(m.primary)))
        unique.append(m)
    mentions = unique

    print(f'verifying {len(mentions)} pages ...', flush=True)
    with futures.ThreadPoolExecutor(max_workers=24) as pool:
        for done, _ in enumerate(pool.map(verify, mentions), 1):
            if done % 300 == 0:
                print(f'  {done}/{len(mentions)}', flush=True)

    kept = [m for m in mentions if m.kept]
    rows, merge_report = merge(kept)
    # A live entry no row names yet is named by a page it cites, when that page holds its name
    cited, unnamed_entries = entries_cited(repo, rows)
    for mention in pmap(verify, cited):
        mentions.append(mention)
        if mention.kept:
            kept.append(mention)
    if cited:
        rows, merge_report = merge(kept)
    dropped = [m for m in mentions if not m.kept]

    today = datetime.date.today().isoformat()
    unreadable_sources = probe_unreadable_sources(today)
    document = inventory_document(rows, today, unreadable_sources)
    target = repo / 'lib' / 'inventory.json'
    target.write_text(json.dumps(document, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    subprocess.run(['pnpm', 'exec', 'prettier', '--write', str(target)], cwd=repo, check=True,
                   capture_output=True)

    per_category = Counter(r['category'] for r in rows)
    per_source_kept = Counter(m.source for m in kept)
    per_source_all = Counter(m.source for m in mentions)
    record = {
        'generatedOn': today,
        'indexes': index_report,
        'sources': [
            {'id': i, 'label': label, 'index': index, 'names': per_source_all[i], 'kept': per_source_kept[i],
             'dropped': per_source_all[i] - per_source_kept[i]}
            for i, label, index in SOURCES
        ],
        'rows': len(rows),
        'entriesNamedByTheirOwnPages': [m.primary for m in cited],
        'entriesNoPageNames': unnamed_entries,
        'perCategory': {c: per_category[c] for c in CATEGORIES},
        'perSourceCount': dict(sorted(Counter(r['count'] for r in rows).items())),
        'aliasMerges': merge_report['aliasMerges'],
        'refusedJoins': merge_report['refusedJoins'],
        'droppedSpellings': merge_report['droppedSpellings'],
        'pages': [
            {'source': m.source, 'collection': m.collection, 'name': m.name, 'url': m.url, 'verify': m.verify,
             'status': m.status, 'nameOnPage': m.on_page, 'kept': m.kept, 'reason': m.reason}
            for m in mentions
        ],
    }
    (RUN / 'record.json').write_text(json.dumps(record, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    print(json.dumps({k: record[k] for k in ('rows', 'perCategory', 'perSourceCount')}, indent=1))
    for source in record['sources']:
        print(source)
    return 0


if __name__ == '__main__':
    sys.exit(main())
