import { Window } from 'happy-dom'
import type { Document, Element } from 'happy-dom'

import type { Entry } from './catalog.ts'

/** A Japanese name of an entry, with the entry and the address of the page that is said to hold it. */
interface NameToCheck {
  /** The id of the entry that holds the name. */
  readonly entry: string
  /** The name as the entry writes it. */
  readonly name: string
  /** The address of the page that holds it, with the fragment of the section that names the thing, if any. */
  readonly url: string
}

/** A page as its server answered: the HTML, and the address that served it once every HTTP redirect was followed. */
export interface ServedPage {
  /** The page's HTML; the empty string when the address never answered. */
  readonly html: string
  /** The address the answer came from. */
  readonly served: string
}

/** Where a page names a thing: its title, its first heading, its lead, or the section the address's fragment names. */
export type NamePlace = 'title' | 'first heading' | 'lead' | 'section'

/**
 * Why a page does not stand for a name:
 * - `redirect`: the page is another page's, served under the name (its canonical address, on the same site, is not the
 *   one that served it);
 * - `list of meanings`: the page only lists the meanings of a word;
 * - `missing fragment`: the address's fragment names no element of the page;
 * - `elsewhere`: the page holds the name only outside its title, first heading, lead and named section (a menu, a
 *   footnote, script data);
 * - `absent`: the page does not hold the name, or never answered.
 */
type NameFault =
  'redirect' | 'list of meanings' | 'missing fragment' | 'elsewhere' | 'absent'

/** What the check finds for one name on its page: the place that names the thing, or the fault. */
type NameVerdict =
  | { readonly holds: true; readonly place: NamePlace }
  | { readonly holds: false; readonly fault: NameFault }

/**
 * The settings of the window whose parser reads a page: it runs no script and loads no file of the page. Each page gets
 * a window of its own, closed once the page is judged: a window keeps every document its parser made, about 23 MB for a
 * page of Wikipedia, and one window for 300 pages ran out of memory.
 */
const PARSING_SETTINGS = {
  disableJavaScriptFileLoading: true,
  handleDisabledFileLoadingAsSuccess: true,
}

/** The headings, highest first. */
const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

/** The elements whose text a section is read from, the headings among them. */
const BLOCKS = [
  ...HEADINGS,
  'p',
  'li',
  'dt',
  'dd',
  'th',
  'td',
  'pre',
  'blockquote',
  'figcaption',
  'caption',
].join(', ')

/** The parts of a page beside its text: the menus, the sidebars and the foot, whose words are no part of a section. */
const BESIDE_THE_TEXT =
  'nav, aside, footer, [role="navigation"], [role="complementary"], [role="contentinfo"]'

/** The marks of a page of MediaWiki that only lists the meanings of a word (a disambiguation page). */
const LIST_OF_MEANINGS =
  'meta[property="mw:PageProp/disambiguation"], #disambigbox'

/** Anything a name is written without when it is compared: the spaces. */
const SPACING = /[\s　]+/gu

/**
 * Folds a text for comparison: the width of the letters folded (NFKC), the letters lowercased and the spaces removed, so
 * that "ナビゲーション バー" and "ナビゲーションバー" are one name.
 *
 * @param text - A text of the page, or a name.
 * @returns The folded text.
 *
 * @example
 * ```ts
 * folded('ナビゲーション　バー') // => 'ナビゲーションバー'
 * ```
 */
function folded(text: string): string {
  return text.normalize('NFKC').toLowerCase().replaceAll(SPACING, '')
}

/**
 * Reads the level of a heading.
 *
 * @param element - An element.
 * @returns 1 to 6 for a heading; 7, below every heading, for any other element.
 *
 * @example
 * ```ts
 * levelOf(h3) // => 3
 * ```
 */
function levelOf(element: Element): number {
  const level = HEADINGS.findIndex((heading) => heading === element.localName)
  return level === -1 ? HEADINGS.length + 1 : level + 1
}

/**
 * Gives an address as the check compares it: the host and the decoded path, without a trailing slash, a query or a
 * fragment.
 *
 * @param address - An address.
 * @returns The key.
 *
 * @example
 * ```ts
 * addressKey('https://ja.wikipedia.org/wiki/%E3%82%BF%E3%83%96/?x=1') // => 'ja.wikipedia.org/wiki/タブ'
 * ```
 */
function addressKey(address: string): string {
  const { host, pathname } = new URL(address)
  return `${host.toLowerCase()}${decodeURIComponent(pathname).replace(/\/$/u, '')}`
}

/**
 * Tells whether a page is another page's, served under the cited name: its canonical address, which the page itself
 * gives, is another address of the same site than the one that served it (Wikipedia's "（○○から転送）"). A canonical
 * address on another site is the original of a translation or a copy (WAIC's translation of WCAG names the W3C's
 * text), and says nothing of a redirect.
 *
 * @param document - The page.
 * @param served - The address that served it.
 * @returns Whether the page is a redirect.
 */
function isRedirect(document: Document, served: string): boolean {
  const canonical = document
    .querySelector('link[rel="canonical"]')
    ?.getAttribute('href')
  // A page that gives no canonical address says nothing of another page
  if (canonical === undefined || canonical === null || canonical === '') {
    return false
  }
  const canonicalAddress = new URL(canonical, served)
  return (
    canonicalAddress.host === new URL(served).host &&
    addressKey(canonicalAddress.href) !== addressKey(served)
  )
}

/**
 * Reads the fragment of an address as the id it names.
 *
 * @param url - The cited address.
 * @returns The decoded id; `undefined` when the address has no fragment.
 *
 * @example
 * ```ts
 * fragmentOf('https://developer.mozilla.org/ja/docs/Web/CSS/position#%E5%9B%BA') // => '固'
 * ```
 */
function fragmentOf(url: string): string | undefined {
  const { hash } = new URL(url)
  return hash.length > 1 ? decodeURIComponent(hash.slice(1)) : undefined
}

/**
 * Lists the blocks of a page's text in their order, without those of its menus, sidebars and foot.
 *
 * @param document - The page.
 * @returns The headings, paragraphs, items and cells of the text.
 */
function blocksOf(document: Document): Element[] {
  return [...document.querySelectorAll(BLOCKS)].filter(
    (block) => block.closest(BESIDE_THE_TEXT) === null,
  )
}

/**
 * Reads the text of a section: its heading, and every block after it up to the next heading of the same level or a
 * higher one.
 *
 * @param blocks - The page's blocks ({@link blocksOf}).
 * @param heading - The heading of the section.
 * @returns The section's text, the heading's own text when the heading stands beside the page's text.
 */
function sectionText(blocks: readonly Element[], heading: Element): string {
  const start = blocks.indexOf(heading)
  const texts = [heading.textContent]
  // The section runs from its heading to the next heading of its level or a higher one
  for (const block of blocks.slice(start === -1 ? blocks.length : start + 1)) {
    // A heading as high as the section's own ends it
    if (levelOf(block) <= levelOf(heading)) {
      break
    }
    texts.push(block.textContent)
  }
  return texts.join(' ')
}

/**
 * Reads the text of the section an address's fragment names: the section a heading opens (the fragment names the
 * heading, an element inside it, or an element that wraps it, such as a `<section>`), or the element itself when it
 * holds no heading (a glossary row). A fragment that names a menu, a sidebar or the foot, or the page's first heading
 * or a part that holds it (`#content`), names no section: the title, the first heading and the lead are judged on their
 * own.
 *
 * @param document - The page.
 * @param blocks - The page's blocks ({@link blocksOf}).
 * @param id - The fragment.
 * @param firstHeading - The page's first heading ({@link firstHeadingOf}).
 * @returns The section's text, the empty string for no section; `undefined` when no element has the id or the name.
 */
function fragmentText(
  document: Document,
  blocks: readonly Element[],
  id: string,
  firstHeading: Element | undefined,
): string | undefined {
  const target =
    document.getElementById(id) ??
    [...document.querySelectorAll('a[name]')].find(
      (anchor) => anchor.getAttribute('name') === id,
    )
  // An address whose fragment names nothing cites no section
  if (target === undefined || target === null) {
    return undefined
  }
  const headings = HEADINGS.join(', ')
  const heading = target.closest(headings) ?? target.querySelector(headings)
  // A menu, a sidebar, the foot or the whole text is no section of the page
  if (target.closest(BESIDE_THE_TEXT) !== null || heading === firstHeading) {
    return ''
  }
  return heading === null ? target.textContent : sectionText(blocks, heading)
}

/**
 * Reads the first heading of a page, the one of its main part when it has one.
 *
 * @param document - The page.
 * @param blocks - The page's blocks ({@link blocksOf}).
 * @returns The heading; `undefined` when the page has no first-level heading.
 */
function firstHeadingOf(
  document: Document,
  blocks: readonly Element[],
): Element | undefined {
  return (
    document.querySelector('main h1, [role="main"] h1') ??
    blocks.find((block) => block.localName === 'h1')
  )
}

/**
 * Reads the lead of a page: the paragraphs after its first heading, up to the next heading.
 *
 * @param blocks - The page's blocks ({@link blocksOf}).
 * @param firstHeading - The first heading ({@link firstHeadingOf}).
 * @returns The lead's text.
 */
function leadText(blocks: readonly Element[], firstHeading: Element): string {
  const start = blocks.indexOf(firstHeading)
  const texts: string[] = []
  // The lead runs from the first heading to the next one
  for (const block of blocks.slice(start + 1)) {
    // Any heading ends the lead
    if (levelOf(block) <= HEADINGS.length) {
      break
    }
    // Only paragraphs are the lead: a list or a cell is a menu or a table of the page
    if (block.localName === 'p') {
      texts.push(block.textContent)
    }
  }
  return texts.join(' ')
}

/**
 * Judges a parsed page ({@link verdictOf}).
 *
 * @param item - The name and its address.
 * @param page - The page at the address, as it was served.
 * @param document - The page, parsed.
 * @returns The place that names the thing, or why the page does not.
 */
function verdictOfDocument(
  item: NameToCheck,
  page: ServedPage,
  document: Document,
): NameVerdict {
  const name = folded(item.name)
  const blocks = blocksOf(document)
  // A page that only lists meanings names no one thing
  if (document.querySelector(LIST_OF_MEANINGS) !== null) {
    return { holds: false, fault: 'list of meanings' }
  }
  // A redirect names the thing only in its notice
  if (isRedirect(document, page.served)) {
    return { holds: false, fault: 'redirect' }
  }
  const firstHeading = firstHeadingOf(document, blocks)
  const fragment = fragmentOf(item.url)
  const section =
    fragment === undefined
      ? ''
      : fragmentText(document, blocks, fragment, firstHeading)
  // A fragment that names nothing on the page cites no section
  if (section === undefined) {
    return { holds: false, fault: 'missing fragment' }
  }
  const places: readonly [NamePlace, string][] = [
    ['title', document.title],
    ['first heading', firstHeading?.textContent ?? ''],
    ['lead', firstHeading === undefined ? '' : leadText(blocks, firstHeading)],
    ['section', section],
  ]
  const place = places.find(([, text]) => folded(text).includes(name))
  // The first place that holds the name is where the page names the thing
  if (place !== undefined) {
    return { holds: true, place: place[0] }
  }
  return {
    holds: false,
    fault: folded(document.body.textContent).includes(name)
      ? 'elsewhere'
      : 'absent',
  }
}

/**
 * Judges whether a page names a thing by a name: the name stands in the page's title, its first heading, its lead or
 * the section the address's fragment names, on a page that is no redirect and no list of meanings (#513). A name that
 * stands only in a menu, a footnote or the data of a script is no name the page gives the thing.
 *
 * `scripts/sources/check-japanese-names.ts` (`pnpm names:check`) calls it for every `namesJa` of the catalog with the page at
 * its address.
 *
 * @param item - The name and its address.
 * @param page - The page at the address, as it was served.
 * @returns The place that names the thing, or why the page does not.
 *
 * @example
 * ```ts
 * await verdictOf(
 *   { entry: 'tooltip', name: 'ツールチップ', url: 'https://ja.wikipedia.org/wiki/ツールチップ' },
 *   { html: '<title>ツールチップ - Wikipedia</title>', served: 'https://ja.wikipedia.org/wiki/ツールチップ' },
 * ) // => { holds: true, place: 'title' }
 * ```
 */
export async function verdictOf(
  item: NameToCheck,
  page: ServedPage,
): Promise<NameVerdict> {
  const window = new Window({ settings: PARSING_SETTINGS })
  try {
    return verdictOfDocument(
      item,
      page,
      new window.DOMParser().parseFromString(page.html, 'text/html'),
    )
  } finally {
    await window.happyDOM.close()
  }
}

/**
 * Lists every name of every entry with its address, in the order of the catalog.
 *
 * @param entries - The entries of the catalog.
 * @returns One item for each name.
 *
 * @example
 * ```ts
 * namesToCheck([drawer])[0] // => { entry: 'drawer', name: 'ドロワー', url: 'https://design.digital.go.jp/dads/components/drawer/' }
 * ```
 */
export function namesToCheck(
  entries: readonly Pick<Entry, 'id' | 'namesJa'>[],
): NameToCheck[] {
  return entries.flatMap((entry) =>
    entry.namesJa.map(({ name, url }) => ({ entry: entry.id, name, url })),
  )
}
