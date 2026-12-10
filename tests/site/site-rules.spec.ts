import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { unfinishedAnimationsOf } from './animation-end.ts'
import { axeResultsOf } from './axe-results.ts'
import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { PAGE_TREE_SELECTOR, walksPageTree } from './page-tree.ts'
import { waitForScrollToSettle } from './scroll-settled.ts'
import { pressTab } from './tab-key.ts'

/**
 * The rules that stand on every page, whatever the step of the plan that added the page: each test here takes its
 * pages from the build's own files, so a page is under them from the build that first writes it.
 *
 * One sweep opens each page and reads every rule of it ({@link RULES_OF_EVERY_PAGE}), each rule under its own name: a
 * test that opened every page again for each rule spent 14.9 % of the Chromium project's test time on loads of the same
 * pages (#623). Each rule is proved on a page built wrong for it alone ({@link WRONG_PAGES}).
 *
 * No trace is kept for these tests. Each one walks pages and reports the list of faults it found, which a trace of
 * thousands of steps does not explain better, and the walk of the focus mark presses Tab at every stop of every page (664
 * times on the Variants index): the trace records each press and each read of the page, which WebKit on the Linux runner
 * pays for on the page's own thread. The walk of the Variants index took 59 s there with the trace (56 ms for a press and
 * 32 ms for the read after it) and 22 s without it (30 ms and 3 ms; run 47599530809).
 */
test.use({ viewport: { width: 1280, height: 720 }, trace: 'off' })

/** The time a sweep allows for each load of a page: the load, its islands and the checks of the rules that read it. */
const MS_PER_LOAD = 5_000

/** The longest an animation of a page may take to end, by its own timing, before the axe rule names it. */
const ANIMATION_END_MS = 2_000

/** The time one Tab stop of the focus test allows: the key, the browser's round trip and the read of the ring. */
const MS_PER_TAB_STOP = 40

/** The specimens' pages: bare documents of a fake application, without the site's top bar, type and focus mark. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** Every page of the build, the specimens' pages too. The sweep reads them in parts, one test for each. */
const PAGES = withOpenStates(builtAddresses('.html'))

/** The site's own pages: every page of the build but the specimens' pages. */
const SITE_PAGES = PAGES.filter((address) => !SPECIMEN_PAGE.test(address))

/**
 * The pages of each part of the site's own pages, by each page: the walk of the focus mark goes through the page tree
 * on the first page of each such part ({@link walksPageTree}), as it did when the rule read those parts itself.
 */
const SITE_PART_OF = new Map(
  pagesInParts(SITE_PAGES).flatMap(({ addresses }) =>
    addresses.map((address): [string, readonly string[]] => [
      address,
      addresses,
    ]),
  ),
)

/** The address of an entry's page: `/atlas/<area>/<entry>`. */
const ENTRY_PAGE = /^\/atlas\/[^/]+\/[^/]+$/u

/**
 * The most Tab stops a page of the site has: the page tree lists every entry (one link each), and the largest index
 * adds a row for each, with a hundred more for the top bar, the page's own links and the footer. It grows with the
 * entries, so the time a test has for each page grows with them.
 */
const TAB_STOPS_PER_PAGE =
  SITE_PAGES.filter((address) => ENTRY_PAGE.test(address)).length + 150

/** The time a test that asks for every file of a kind allows for each file: the request and the read of its text. */
const MS_PER_FILE = 1_000

/** The pages of the Atlas that the rule of "Report a problem" must tell as entry pages, where its part opens them. */
const TOLD_ENTRY_PAGES = ['/atlas/components/drawer', '/atlas/components/modal']

/** The look of the site for every reader: a dark scheme, white text on black. */
const SITE_LOOK = 'dark, rgb(255, 255, 255) on rgb(0, 0, 0)'

/** A link of the page tree, in the tree's order, as the rule of the same page tree compares it with the home page's. */
interface TreeLink {
  /** Where the link leads. */
  readonly href: string
  /** The name of the group the link stands in: the text of its disclosure's summary. */
  readonly group: string
  /** Whether the link is the own page of a group of the first level, an "Overview of ..." that every page lists. */
  readonly isOverview: boolean
  /** Whether the link is an entry of a group that is open, which a page shows only where the group holds it. */
  readonly isEntryOfOpenGroup: boolean
}

/** What the sweep of a part reads of the home page before the part's own pages: what two rules hold the pages to. */
interface HomeReading {
  /** The links of the home page's tree, which every page of the site lists but for its own group's entries. */
  readonly tree: readonly TreeLink[]
  /** The home page's look for a reader whose system asks for a light scheme. */
  readonly look: string
}

/** What a rule reads of one page beside the page itself: what the sweep read before the page's load. */
interface PageContext {
  /** The home page, as the sweep read it before the part. */
  readonly home: HomeReading
  /** The page's look under a dark system, from the sweep's first load of the page. */
  readonly lookUnderDark: string
  /** Whether the walk of the Tab stops goes through the page tree here: the first page of a part of the site's pages. */
  readonly walksTheTree: boolean
}

/**
 * The load of a page that a rule reads. `arrived` is the page as it arrives for a reader whose system asks for a light
 * scheme and allows motion, as a test's page opens it by default, which the rules that only read share; `arrived alone`
 * is the same page opened anew for one rule that changes it as it reads (axe ends the animations and adds its script,
 * and reads the animations at once, as the page arrives); `reduced motion` is the page opened anew for a reader who
 * asks for reduced motion.
 */
type PageLoad = 'arrived' | 'arrived alone' | 'reduced motion'

/** A rule that stands on every page: the name a failure gives it, the pages it holds and what it finds on one page. */
interface PageRule {
  /** What the rule says, which names it in a failure. */
  readonly name: string
  /** The pages the rule holds: the specimens' pages too, or only the site's own. */
  readonly holds: 'every page' | 'the pages of the site'
  /** The load of the page the rule reads. */
  readonly load: PageLoad
  /** What the rule finds wrong with the home page, which it holds other pages to: one line each, none when right. */
  readonly faultsOfHome?: (home: HomeReading) => string[]
  /** What the rule finds wrong with one page, loaded as {@link PageRule.load} says: one line each, `<address>: ...`. */
  readonly faultsOn: (
    page: Page,
    address: string,
    context: PageContext,
  ) => Promise<string[]>
}

/** The faults each rule found, under the rule's name, in the order of {@link RULES_OF_EVERY_PAGE}. */
type FaultsByRule = Record<string, string[]>

/**
 * Opens a page of the build and waits until it is whole: its islands run, and a specimen's page shows its
 * specimen. A rule read before that would pass on a page that is not there yet.
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // An exhibition's pieces load once their islands have hydrated: a piece that is not there yet is no piece to scan
  await expect(
    page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
  ).toHaveCount(0)
  // A specimen's page says when its specimen runs
  if (SPECIMEN_PAGE.test(address)) {
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
  }
}

/**
 * Lists the elements of the page that are a label of the words asked for: an element whose whole text is those
 * words, with a colon or without, or that gives itself those words as its name.
 *
 * Words inside a sentence are no label: a page may say them.
 *
 * @param page - The page, loaded.
 * @param words - The label's words, as a regular expression's source, matched whatever the case of their letters.
 * @returns Each such element, as its tag and its text.
 */
async function labelsOn(page: Page, words: string): Promise<string[]> {
  return page.evaluate((labelWords) => {
    const label = new RegExp(`^(?:${labelWords}):?$`, 'iu')
    const found: string[] = []
    // Each element of the body is tried, since a label can be any element
    for (const element of document.body.querySelectorAll(
      '*:not(script, style, template)',
    )) {
      const names = [
        element.textContent,
        element.getAttribute('aria-label'),
        element.getAttribute('title'),
        element.getAttribute('placeholder'),
        element.getAttribute('alt'),
      ]
      // The element's text or one of the names it gives itself is the label
      if (names.some((name) => name !== null && label.test(name.trim()))) {
        found.push(`<${element.localName}> ${element.textContent.trim()}`)
      }
    }
    return found
  }, words)
}

/**
 * Lists the lines of a Markdown copy that are a label of the words asked for: a line that is those words alone, as
 * a heading, in bold or in a list too, or that begins with them and a colon. A list item of the copy's front matter is
 * left out: the entry's other names and search keywords are listed there, and a keyword is a word of a description
 * (a description may say "say"), no label.
 *
 * @param markdown - The copy's text.
 * @param words - The label's words, as a regular expression's source, matched whatever the case of their letters.
 * @returns Each such line.
 */
function labelLinesOf(markdown: string, words: string): string[] {
  const label = new RegExp(
    String.raw`^\s*(?:(?:[-*+]|\d+\.|>)\s+)*(?:#{1,6}\s+)?(?:\*\*|__)?(?:${words})(?:\*\*|__)?\s*(?::|$)`,
    'iu',
  )
  const lines = markdown.split('\n')
  // The front matter ends at its second rule; a copy that has none starts with its body
  const frontMatterEnd = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  return lines.filter((line, index) => {
    // A list item of the front matter is a name or a search keyword (a word of a description), never a label
    if (index <= frontMatterEnd && /^\s*-\s/u.test(line)) {
      return false
    }
    return label.test(line)
  })
}

/**
 * Takes the focus from the stop it is on in the page tree to the last stop of the tree, so that the next Tab is the first
 * stop after the tree: a rule that goes through every Tab stop of a page uses it on the pages where it does not walk
 * the tree (the page tree is the same list on every page, and the first page of each part walks it).
 *
 * Called by the focus mark rule after each stop, with the answer of its look at the stop.
 *
 * @param page - The page, with the focus on one of its Tab stops.
 * @param isInPageTree - Whether that stop lies in the page tree.
 * @param isTreeWalked - Whether the rule walks the tree on this page, stop by stop.
 * @returns How many stops of the tree the focus passed over: none when the stop is outside the tree or the tree is walked.
 */
async function skipPageTree(
  page: Page,
  isInPageTree: boolean,
  isTreeWalked: boolean,
): Promise<number> {
  // A stop outside the tree, or a tree that is walked, has nothing to pass over
  if (!isInPageTree || isTreeWalked) {
    return 0
  }
  return page.evaluate((treeSelector) => {
    const tree = document.querySelector(treeSelector)
    const treeStops = [
      ...(tree?.querySelectorAll(
        'a[href], button, input, select, textarea, summary, [tabindex]',
      ) ?? []),
    ].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        element.tabIndex >= 0 &&
        element.checkVisibility(),
    )
    // The stops that lie after the one the focus is on
    const stopsAfter = treeStops.slice(
      treeStops.findIndex((element) => element === document.activeElement) + 1,
    )
    stopsAfter.at(-1)?.focus()
    return stopsAfter.length
  }, PAGE_TREE_SELECTOR)
}

/**
 * Lists the controls of the page with the name each bears: its text and the names it gives itself (its label for
 * assistive technology, its title, the words a field shows while it is empty).
 *
 * @param page - The page, loaded.
 * @param controls - The selector of the controls to list.
 * @returns Each control's name, on one line.
 */
async function controlNamesOn(page: Page, controls: string): Promise<string[]> {
  return page.locator(controls).evaluateAll((elements) =>
    elements.map((element) =>
      [
        element.textContent,
        element.getAttribute('aria-label'),
        element.getAttribute('title'),
        element.getAttribute('placeholder'),
      ]
        .filter((name) => name !== null)
        .join(' ')
        .replaceAll(/\s+/gu, ' ')
        .trim(),
    ),
  )
}

/**
 * Reads the look of the page that a reader's system scheme could change: the scheme the page says it is in, and the
 * colours of its text and its ground.
 *
 * Called by the sweep on the home page and on each page under a dark system, and by the rule of the dark scheme on the
 * page as it arrived under a light one.
 *
 * @param page - The page, loaded.
 * @returns The look, as `<color-scheme>, <text colour> on <ground colour>`.
 */
async function lookOf(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const body = getComputedStyle(document.body)
    return `${root.colorScheme}, ${body.color} on ${body.backgroundColor}`
  })
}

/**
 * Lists the links of the page tree in order, each with the group it stands in, and told apart by whether it is an
 * entry of an open group: every group of the tree is a disclosure, which holds the page on screen and so shows its
 * entries, while the own page of a group of the first level ("Overview of ...") stands in every page. The Atlas is open
 * on the pages of the Atlas alone: there its entries are the areas' own pages, each an "Overview of ..." of a group
 * that stands in the Atlas, and so an entry of the open Atlas and no page of a group of the first level. A group with
 * no page of its own (About) has all its links in home's tree, where it is closed.
 *
 * Called by the sweep on the home page, and by the rule of the same page tree on each page of the site.
 *
 * @param page - The page, loaded.
 * @returns The links of the tree, in order.
 */
async function treeLinksOf(page: Page): Promise<TreeLink[]> {
  return page.locator(`${PAGE_TREE_SELECTOR} a[href]`).evaluateAll((links) =>
    links.map((link) => {
      const group = link.closest('details')
      // The own page of a group of the first level: an "Overview of ..." whose group stands in no other group
      const isOverview =
        (link.getAttribute('aria-label') ?? '').startsWith('Overview of ') &&
        group?.parentElement?.closest('details') === null
      return {
        href: link.getAttribute('href') ?? '',
        group: group?.querySelector('summary')?.textContent?.trim() ?? '',
        isOverview,
        isEntryOfOpenGroup:
          link.closest('details[open]') !== null && !isOverview,
      }
    }),
  )
}

/**
 * Goes Tab by Tab through a page until the focus leaves it, and names each stop where the focus mark is not the double
 * ring (2 px of black against the control and then 2 px of white) or where a frame clips the ring.
 *
 * Called by the rule of the focus mark on each page of the site, opened anew under reduced motion: the ring is read as
 * it stands, since for this reader no colour eases in over a moment.
 *
 * @param page - The page, loaded, with the focus at its start.
 * @param address - The page's address, which each fault names.
 * @param walksTheTree - Whether the walk goes through the page tree stop by stop, or passes over it.
 * @returns One line for each problem of a stop, and one for a page with fewer than five stops.
 */
async function focusMarkFaultsOn(
  page: Page,
  address: string,
  walksTheTree: boolean,
): Promise<string[]> {
  const found: string[] = []
  let stops = 0
  // Tab by Tab through the page, until the focus leaves it
  for (;;) {
    await pressTab(page)
    const lookAtTheStop = async () =>
      page.evaluate((treeSelector) => {
        const control = document.activeElement
        // The focus has left the page
        if (control === null || control === document.body) {
          return null
        }
        const style = getComputedStyle(control)
        // Round the control, or inside it where the control fills its frame (the stage's own button)
        const isInside = style.outlineOffset === '-4px'
        const box = control.getBoundingClientRect()
        // A frame on the way up that cuts what reaches out of it must hold the whole ring
        const reachPx = isInside ? 0 : 4
        const ringProblems = (): string[] => {
          const whiteRing = `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`
          const blackRing = isInside
            ? 'rgb(0, 0, 0) 0px 0px 0px 2px inset'
            : 'rgb(0, 0, 0) 0px 0px 0px 2px'
          const firstShadow = style.boxShadow.split(/,(?![^(]*\))/u)[0] ?? ''
          return [
            // The outer ring is the outline: 2 px of solid white
            ...(whiteRing === '2px solid rgb(255, 255, 255)'
              ? []
              : [`the outer ring is ${whiteRing}`]),
            // The outer ring stands 2 px off the control, except inside a control that fills its frame
            ...(isInside || style.outlineOffset === '2px'
              ? []
              : [`the outer ring stands ${style.outlineOffset} off`]),
            // The inner ring is the first box shadow: 2 px of black against the control, inset where the ring is inside
            ...(firstShadow.includes(blackRing)
              ? []
              : [`the inner ring is ${style.boxShadow}`]),
          ]
        }
        // A frame cuts the ring along one axis when it cuts what overflows it there and the ring reaches past an edge
        const cutsAlong = (
          overflow: string,
          ringStart: number,
          ringEnd: number,
          frameStart: number,
          frameEnd: number,
        ): boolean =>
          overflow !== 'visible' &&
          (ringStart - reachPx < frameStart - 0.5 ||
            ringEnd + reachPx > frameEnd + 0.5)
        const clipsRing = (frame: Element): boolean => {
          const frameStyle = getComputedStyle(frame)
          const frameBox = frame.getBoundingClientRect()
          return (
            cutsAlong(
              frameStyle.overflowX,
              box.left,
              box.right,
              frameBox.left,
              frameBox.right,
            ) ||
            cutsAlong(
              frameStyle.overflowY,
              box.top,
              box.bottom,
              frameBox.top,
              frameBox.bottom,
            )
          )
        }
        const frames: Element[] = []
        // Each ancestor is a frame that may cut the ring where it reaches past the control
        for (
          let frame = control.parentElement;
          frame !== null;
          frame = frame.parentElement
        ) {
          frames.push(frame)
        }
        return {
          name: `<${control.localName}> ${control.textContent.trim() || control.getAttribute('aria-label')}`,
          isInPageTree: control.closest(treeSelector) !== null,
          problems: [
            ...ringProblems(),
            ...frames
              .filter(clipsRing)
              .map(
                (frame) =>
                  `<${frame.localName} class="${frame.className}"> clips the ring`,
              ),
          ],
        }
      }, PAGE_TREE_SELECTOR)
    const firstLook = await lookAtTheStop()
    const isProblemSeen = firstLook !== null && firstLook.problems.length > 0
    // WebKit on Linux eases the scroll to a focused control, which a loaded machine shows in the middle, with the
    // control against the edge of a scrolling area: a problem is judged again once the scroll has come to rest, and
    // only one that stays is a problem of the page
    if (isProblemSeen) {
      await waitForScrollToSettle(page)
    }
    const stop = isProblemSeen ? await lookAtTheStop() : firstLook
    // Focus that has left the page for the browser ends the walk through the page's Tab stops
    if (stop === null) {
      break
    }
    stops += 1
    found.push(
      ...stop.problems.map((problem) => `${address}, ${stop.name}: ${problem}`),
    )
    // The page tree is the same list of links on every page (the rule of the same page tree holds each page to
    // that), so only the first page of the part is walked through it
    stops += await skipPageTree(page, stop.isInPageTree, walksTheTree)
  }
  // A page with fewer than five stops was not walked: the top bar alone has more
  return stops < 5
    ? [...found, `${address}: ${String(stops)} Tab stops`]
    : found
}

/**
 * The rules that stand on every page, in the order the sweep reads them on a page that has arrived. Axe reads a load of
 * its own, since it takes the page's animations to their end and adds its own script, which no other rule may read,
 * and judges the animations as the page arrives.
 *
 * Read by the sweep of every part ({@link sweepOf}), and by the proofs that build a page wrong for each rule.
 */
const RULES_OF_EVERY_PAGE: readonly PageRule[] = [
  {
    name: 'no page bears the label or the heading "Say"',
    holds: 'every page',
    load: 'arrived',
    faultsOn: async (page, address) =>
      (await labelsOn(page, 'say')).map((label) => `${address}: ${label}`),
  },
  {
    name: 'no page bears the label or the heading "Prompt": the site says what a thing is used for',
    holds: 'every page',
    load: 'arrived',
    faultsOn: async (page, address) => [
      // An element that is the word alone
      ...(await labelsOn(page, 'prompts?')).map(
        (label) => `${address}: ${label}`,
      ),
      // A control named after it ("Copy prompt")
      ...(await controlNamesOn(page, 'a, button, summary'))
        .filter((name) => /prompt/iu.test(name))
        .map((name) => `${address}: a control named "${name}"`),
    ],
  },
  {
    name: 'no page uses "For your agent" as a label',
    holds: 'every page',
    load: 'arrived',
    faultsOn: async (page, address) =>
      (await labelsOn(page, 'for your agents?')).map(
        (label) => `${address}: ${label}`,
      ),
  },
  {
    name: 'no page has an "Ask the atlas" control: the search field of the top bar is the one place to ask',
    holds: 'every page',
    load: 'arrived',
    faultsOn: async (page, address) => {
      const asking = (
        await controlNamesOn(
          page,
          'a, button, input, textarea, select, summary, form, [role]',
        )
      )
        .filter((name) => /ask the atlas/iu.test(name))
        .map((name) => `${address}: ${name}`)
      // A page of the site's own has the search field in its top bar
      const searchFields = await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .count()
      // A specimen's page has no top bar, so only the site's own pages are held to exactly one search field
      return !SPECIMEN_PAGE.test(address) && searchFields !== 1
        ? [...asking, `${address}: ${String(searchFields)} search fields`]
        : asking
    },
  },
  {
    name: 'no page of the site has an announcement banner: nothing stands above the top bar, and no other bar lies across the window',
    holds: 'the pages of the site',
    load: 'arrived',
    faultsOn: async (page, address) => {
      const bars = await page.evaluate(() => {
        const topBar = document.querySelector('[data-blume-header]')
        // The top bar begins at the window's top edge: nothing is above it
        const topBarTop = topBar?.getBoundingClientRect().top
        const isKeptInWindow = (element: Element): boolean =>
          ['fixed', 'sticky'].includes(getComputedStyle(element).position)
        const isStripAcrossWindow = (element: Element): boolean => {
          const box = element.getBoundingClientRect()
          return (
            box.width >= window.innerWidth &&
            box.height > 0 &&
            box.height < window.innerHeight / 2
          )
        }
        const isShownOutsideTopBar = (element: Element): boolean =>
          element.checkVisibility() && topBar?.contains(element) !== true
        // Whatever else stays in the window from edge to edge while the page scrolls: a strip across the window that
        // shows and is no part of the top bar is a bar of its own
        const ownStrips = [...document.body.querySelectorAll('*')]
          .filter(isKeptInWindow)
          .filter(isStripAcrossWindow)
          .filter(isShownOutsideTopBar)
          .map(
            (element) => `<${element.localName} class="${element.className}">`,
          )
        return [
          // Blume's own banner, which its configuration can turn on
          ...(document.querySelector('[data-blume-banner]') === null
            ? []
            : ["Blume's banner"]),
          // A page with no top bar, or one that begins below the edge, has room for something above it
          ...(topBarTop === 0 ? [] : [`the top bar begins at ${topBarTop}`]),
          ...ownStrips,
        ]
      })
      return bars.map((bar) => `${address}: ${bar}`)
    },
  },
  {
    name: 'no page offers "Suggest a source": an entry page offers "Report a problem", which a suggestion goes through',
    holds: 'every page',
    load: 'arrived',
    faultsOn: async (page, address) => {
      const suggesting = (
        await controlNamesOn(
          page,
          'a, button, input, textarea, select, summary, form, [role]',
        )
      )
        .filter((name) => /suggest(?:ing)? a source/iu.test(name))
        .map((name) => `${address}: ${name}`)
      const isEntryPage = (await page.locator('[data-entry-page]').count()) > 0
      // The drawer's and the modal's pages are told as entry pages: a rule that told none would hold no page to it
      if (TOLD_ENTRY_PAGES.includes(address) && !isEntryPage) {
        return [...suggesting, `${address}: not told as an entry page`]
      }
      // A page that is no entry page has no link of its own to report a problem
      if (!isEntryPage) {
        return suggesting
      }
      const reportLinks = await page
        .getByRole('link', { name: 'Report a problem' })
        .count()
      // An entry page with no link to report a problem, or with more than one, does not give the one way
      return reportLinks === 1
        ? suggesting
        : [
            ...suggesting,
            `${address}: ${String(reportLinks)} links to report a problem`,
          ]
    },
  },
  {
    name: 'every page keeps its dark scheme for a reader whose system asks for a light one, and no page of the site has a control that changes the theme',
    holds: 'every page',
    load: 'arrived',
    faultsOfHome: (home) =>
      home.look === SITE_LOOK
        ? []
        : [
            `/: ${home.look} for a light system, where the site is ${SITE_LOOK}`,
          ],
    faultsOn: async (page, address, { lookUnderDark }) => {
      const underLight = await lookOf(page)
      // The page says it is dark, and a light system changes neither its ground nor its text
      const changed =
        lookUnderDark.startsWith('dark, ') && underLight === lookUnderDark
          ? []
          : [
              `${address}: ${lookUnderDark} for a dark system, ${underLight} for a light one`,
            ]
      // A specimen may show a switch of its look as its subject
      if (SPECIMEN_PAGE.test(address)) {
        return changed
      }
      // A page of the site's own has no switch of its look
      const toggles = (
        await controlNamesOn(
          page,
          'button, select, input, [role="switch"], [role="radio"], [role="menuitemradio"]',
        )
      )
        .filter((name) =>
          /theme|appearance|colou?r scheme|(?:light|dark) mode/iu.test(name),
        )
        .map((name) => `${address}: ${name}`)
      return [...changed, ...toggles]
    },
  },
  {
    name: 'no page of the site asks for an account, a key or a sign-in',
    holds: 'the pages of the site',
    load: 'arrived',
    faultsOn: async (page, address) => {
      // A field for a password or a key
      const secretFields = await page
        .locator(
          'input[type="password"], input[autocomplete*="password"], input[autocomplete="username"], input[name*="key" i], input[name*="token" i]',
        )
        .count()
      // A control that leads to an account
      const accountControls = (
        await controlNamesOn(
          page,
          'a, button, input, summary, form, [role="button"], [role="link"]',
        )
      )
        .filter((name) =>
          /^(?:sign ?in|sign ?up|sign ?out|log ?in|log ?out|register|(?:create|my|your) account|account|get (?:an? )?api key|api keys?)$/iu.test(
            name,
          ),
        )
        .map((name) => `${address}: ${name}`)
      // A page with such a field asks the reader for a password or a key, which the site never does
      return secretFields > 0
        ? [
            `${address}: ${String(secretFields)} fields for a password or a key`,
            ...accountControls,
          ]
        : accountControls
    },
  },
  {
    name: 'no text on any page of the site is set smaller than the smallest label, 13 px',
    holds: 'the pages of the site',
    load: 'arrived',
    faultsOn: async (page, address) => {
      const smallTexts = await page.evaluate(() => {
        const small: string[] = []
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        )
        // Every visible run of text, with the size it is set at
        while (walker.nextNode()) {
          const element = walker.currentNode.parentElement
          const text = walker.currentNode.textContent?.trim() ?? ''
          // Only text a reader can see has a size to judge: the walker also meets empty runs and hidden ones
          if (element && text !== '' && element.checkVisibility()) {
            const fontSizePx = Number.parseFloat(
              getComputedStyle(element).fontSize,
            )
            // A text under 13 px, the smallest label, is set smaller than the site allows
            if (fontSizePx < 13) {
              small.push(`${fontSizePx}px: ${text}`)
            }
          }
        }
        return small
      })
      return smallTexts.map((text) => `${address}: ${text}`)
    },
  },
  {
    name: 'every sentence on a page of the site is set at 16 px or more, the code and the links inside it too',
    holds: 'the pages of the site',
    load: 'arrived',
    faultsOn: async (page, address) => {
      const reading = await page.evaluate(() => {
        // A sentence ends in a full stop, a question mark or an exclamation mark, and where more follows, the next
        // sentence begins with a capital letter. A label or a meta line does not end so, and neither does a name that
        // holds an abbreviation ("Rec. 2020"), whose full stop is followed by a number or a lower-case word
        const sentenceEnd = /[.!?…]["'”’)\]]*(?:\s+\p{Lu}|\s*$)/u
        const blockOf = (element: Element): Element => {
          let block = element
          // Code, a link or emphasis inside a sentence flows in the lines of the block around it
          while (
            block.parentElement &&
            ['inline', 'contents'].includes(getComputedStyle(block).display)
          ) {
            block = block.parentElement
          }
          return block
        }
        const visibleRuns = (): { element: Element; text: string }[] => {
          const runs: { element: Element; text: string }[] = []
          const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
          )
          // Every run of text of the page is looked at
          while (walker.nextNode()) {
            const element = walker.currentNode.parentElement
            const text = walker.currentNode.textContent?.trim() ?? ''
            // Empty and hidden runs are left out: a reader never reads them as part of a sentence
            if (element && text !== '' && element.checkVisibility()) {
              runs.push({ element, text })
            }
          }
          return runs
        }
        const lines = new Map<Element, { text: string; fontSizePx: number }[]>()
        // Every visible run of text is gathered under the block whose lines it flows in
        for (const { element, text } of visibleRuns()) {
          const block = blockOf(element)
          const fontSizePx = Number.parseFloat(
            getComputedStyle(element).fontSize,
          )
          lines.set(block, [...(lines.get(block) ?? []), { text, fontSizePx }])
        }
        // Each block is judged as a whole, since code, a link or emphasis cuts a sentence into several runs
        const blocks = [...lines.values()].map((runs) => ({
          runs,
          whole: runs.map(({ text }) => text).join(' '),
        }))
        // Text to read: three words or more that end as a sentence does
        const sentences = blocks.filter(
          ({ whole }) =>
            sentenceEnd.test(whole) && whole.split(/\s+/u).length >= 3,
        )
        const small = sentences.flatMap(({ runs, whole }) =>
          runs
            .filter(({ fontSizePx }) => fontSizePx < 16)
            .map(
              ({ text, fontSizePx }) =>
                `${fontSizePx}px: "${text}" in "${whole}"`,
            ),
        )
        return { small, sentences: sentences.length }
      })
      const small = reading.small.map((text) => `${address}: ${text}`)
      // A page where no sentence was read gives the rule nothing to hold
      return reading.sentences === 0
        ? [...small, `${address}: no sentence read`]
        : small
    },
  },
  {
    name: "every page of the site lists the same page tree as the home page, but for the entries of the group the page is in: the same links in the same order, which is what lets the rules that walk the tree's controls walk it on one page of each part",
    holds: 'the pages of the site',
    load: 'arrived',
    faultsOfHome: (home) => {
      const links = home.tree.map(({ href }) => href)
      return [
        // The Atlas's own page is in the home page's tree, and so is a page of the About group: both are closed there
        ...(links.includes('/atlas') ? [] : ['/: the tree lists no /atlas']),
        ...(links.includes('/licence')
          ? []
          : ['/: the tree lists no /licence']),
        // The Atlas is shut on the home page, so that none of the areas' own pages is in its tree
        ...(links.includes('/atlas/components')
          ? ['/: the tree lists /atlas/components']
          : []),
      ]
    },
    faultsOn: async (page, address, { home }) => {
      const tree = await treeLinksOf(page)
      // The areas' own pages are the entries of the open Atlas: a page outside the Atlas has the Atlas shut
      const areasOutsideTheAtlas =
        !address.startsWith('/atlas') &&
        tree.some(({ href }) => href === '/atlas/components')
          ? [`${address}: the tree lists the areas outside the Atlas`]
          : []
      const openGroups = new Set(
        tree
          .filter(({ isEntryOfOpenGroup }) => isEntryOfOpenGroup)
          .map(({ group }) => group),
      )
      const linksOfPage = tree
        .filter(({ isEntryOfOpenGroup }) => !isEntryOfOpenGroup)
        .map(({ href }) => href)
      // Home's links, but the entries of the group the page is in, which home shows where that group is closed
      const linksOfHome = home.tree
        .filter(
          ({ group, isOverview, isEntryOfOpenGroup }) =>
            !isEntryOfOpenGroup && (isOverview || !openGroups.has(group)),
        )
        .map(({ href }) => href)
      // The links of a page's tree, in order, are the home page's
      return linksOfPage.join(' ') === linksOfHome.join(' ')
        ? areasOutsideTheAtlas
        : [
            ...areasOutsideTheAtlas,
            `${address}: the tree is not the home page's`,
          ]
    },
  },
  {
    name: 'every page of the build has no accessibility violations that axe finds',
    holds: 'every page',
    load: 'arrived alone',
    faultsOn: async (page, address) => {
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      const unsettled = await unfinishedAnimationsOf(page, ANIMATION_END_MS)
      const results = await axeResultsOf(page)
      return [
        ...unsettled.map(
          (animation) => `${address}: an animation does not end: ${animation}`,
        ),
        ...results.violations.map(
          (violation) =>
            `${address}: ${violation.id} (${violation.nodes.length} elements)`,
        ),
      ]
    },
  },
  {
    name: 'the focus mark is the double ring at every Tab stop of every page of the site, 2 px of black against the control and then 2 px of white, and nothing clips it',
    holds: 'the pages of the site',
    load: 'reduced motion',
    faultsOn: async (page, address, { walksTheTree }) =>
      focusMarkFaultsOn(page, address, walksTheTree),
  },
]

/**
 * Lists the rules that hold a page: every rule holds the site's own pages, and the rules of every page hold the
 * specimens' pages too.
 *
 * @param address - The page's address.
 * @returns The rules, in the order of {@link RULES_OF_EVERY_PAGE}.
 */
function rulesOf(address: string): PageRule[] {
  return RULES_OF_EVERY_PAGE.filter(
    (rule) => rule.holds === 'every page' || !SPECIMEN_PAGE.test(address),
  )
}

/**
 * Counts the loads the sweep makes of a page: one under a dark system, one as it arrives for the rules that only read
 * it, one more for each rule that reads a load of its own, and one under reduced motion where a rule reads it.
 *
 * @param address - The page's address.
 * @returns The number of loads.
 */
function loadsOf(address: string): number {
  const loads = rulesOf(address).map(({ load }) => load)
  return (
    1 +
    (loads.includes('arrived') ? 1 : 0) +
    loads.filter((load) => load === 'arrived alone').length +
    (loads.includes('reduced motion') ? 1 : 0)
  )
}

/**
 * The time a sweep of some pages allows: each load of each page and of the home page, and each Tab stop of a page that
 * the focus mark is walked on. It grows with the pages, and with the entries, which the page tree lists.
 *
 * @param addresses - The pages the sweep reads.
 * @returns The time, in milliseconds.
 */
function timeOfASweep(addresses: readonly string[]): number {
  const loads = addresses.reduce((sum, address) => sum + loadsOf(address), 1)
  const walked = addresses.filter((address) =>
    rulesOf(address).some((rule) => rule.load === 'reduced motion'),
  )
  return (
    loads * MS_PER_LOAD + walked.length * TAB_STOPS_PER_PAGE * MS_PER_TAB_STOP
  )
}

/**
 * Has one rule read one page, and names the rule and the page in any error that stops it, so that a sweep stopped by a
 * rule's own read (axe rejects its run, a page closes) says which rule and which page as a failed assertion does.
 *
 * @param rule - The rule.
 * @param page - The browser's page, loaded as the rule reads it.
 * @param address - The page's address.
 * @param context - What the sweep read before the page's load.
 * @returns The rule's faults on the page.
 * @throws The rule's own error, with the rule's name and the page's address before its message.
 */
async function faultsOfRuleOn(
  rule: PageRule,
  page: Page,
  address: string,
  context: PageContext,
): Promise<string[]> {
  try {
    return await rule.faultsOn(page, address, context)
  } catch (error) {
    throw new Error(
      `${rule.name}, ${address}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    )
  }
}

/** What one rule found on one load of a page, or on the home page. */
interface RuleFaults {
  readonly rule: PageRule
  readonly faults: readonly string[]
}

/**
 * Has each of some rules read the page as it is loaded now, one after another.
 *
 * @param page - The browser's page, loaded as the rules read it.
 * @param address - The page's address.
 * @param rules - The rules that read this load, in the order of {@link RULES_OF_EVERY_PAGE}.
 * @param context - What the sweep read before the page's load.
 * @returns What each rule found.
 */
async function faultsOnLoad(
  page: Page,
  address: string,
  rules: readonly PageRule[],
  context: PageContext,
): Promise<RuleFaults[]> {
  const found: RuleFaults[] = []
  // Each rule reads the same load in turn
  for (const rule of rules) {
    found.push({
      rule,
      faults: await faultsOfRuleOn(rule, page, address, context),
    })
  }
  return found
}

/**
 * Opens one page once for each load its rules read and has each rule read its load: a load under a dark system, whose
 * look the rule of the dark scheme compares; a load as the page arrives for a light system with motion on, which every
 * rule that only reads it reads; a load of its own for axe, which changes the page as it reads; and a load under
 * reduced motion for the walk of the focus mark, where a rule reads it.
 *
 * @param page - The browser's page.
 * @param address - The page's address.
 * @param home - The home page, as the sweep read it before the part.
 * @returns What each rule that holds the page found on it.
 */
async function faultsOnPage(
  page: Page,
  address: string,
  home: HomeReading,
): Promise<RuleFaults[]> {
  const rules = rulesOf(address)
  const reading = (load: PageLoad): PageRule[] =>
    rules.filter((rule) => rule.load === load)
  await page.emulateMedia({ colorScheme: 'dark' })
  await openWhole(page, address)
  const context = {
    home,
    lookUnderDark: await lookOf(page),
    walksTheTree: walksPageTree(SITE_PART_OF.get(address) ?? [], address),
  }
  await page.emulateMedia({ colorScheme: 'light' })
  await openWhole(page, address)
  const found = await faultsOnLoad(page, address, reading('arrived'), context)
  // Each rule that changes the page as it reads it, on a load of its own
  for (const rule of reading('arrived alone')) {
    await openWhole(page, address)
    found.push(...(await faultsOnLoad(page, address, [rule], context)))
  }
  const underReducedMotion = reading('reduced motion')
  // A specimen's page is not walked: no rule of it reads a load under reduced motion
  if (underReducedMotion.length > 0) {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openWhole(page, address)
    found.push(
      ...(await faultsOnLoad(page, address, underReducedMotion, context)),
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }
  return found
}

/**
 * Opens each page once for each load its rules read, and has every rule that holds the page read it: a rule of every
 * page that opened every page again for itself spent most of its time on the load (#623). First the home page, which
 * two rules hold the others to; then each page in turn ({@link faultsOnPage}).
 *
 * Called by the test of each part of the build's pages, and by the proofs on the pages built wrong for one rule each.
 *
 * @param page - The browser's page.
 * @param addresses - The pages of a part, in the build's order.
 * @returns The faults of each rule under its name, every rule there (with no fault, an empty list).
 */
async function sweepOf(
  page: Page,
  addresses: readonly string[],
): Promise<FaultsByRule> {
  await openWhole(page, '/')
  const home = { tree: await treeLinksOf(page), look: await lookOf(page) }
  const found: RuleFaults[] = RULES_OF_EVERY_PAGE.map((rule) => ({
    rule,
    faults: rule.faultsOfHome?.(home) ?? [],
  }))
  // Each page, once for each load its rules read
  for (const address of addresses) {
    found.push(...(await faultsOnPage(page, address, home)))
  }
  return Object.fromEntries(
    RULES_OF_EVERY_PAGE.map((rule) => [
      rule.name,
      found
        .filter((each) => each.rule === rule)
        .flatMap(({ faults }) => faults),
    ]),
  )
}

/**
 * Keeps the rules that found a fault, so that a proof says which rules a wrong page breaks.
 *
 * @param faults - The faults of every rule, as {@link sweepOf} gives them.
 * @returns The same, without the rules that found none.
 */
function rulesBroken(faults: FaultsByRule): FaultsByRule {
  return Object.fromEntries(
    Object.entries(faults).filter(([, found]) => found.length > 0),
  )
}

/**
 * Serves one page of the build with a change made to its document, so that a proof reads a page that is wrong in one
 * way: every load of that address gets the changed document, and every other request goes to the build.
 *
 * @param page - The browser's page.
 * @param address - The page to change.
 * @param change - What to make of the page's document.
 */
async function serveChanged(
  page: Page,
  address: string,
  change: (document: string) => string,
): Promise<void> {
  await page.route(
    (url) => url.pathname === address,
    async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, body: change(await response.text()) })
    },
  )
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`every page of the build keeps each rule that stands on every page, and a failure names the rule and the page (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The sweep opens each page of its part once for each load its rules read, so the time it has grows with the part
    test.setTimeout(timeOfASweep(part.addresses))

    // Act
    const faults = await sweepOf(page, part.addresses)

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/atlas/components/modal',
        '/licence',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/licence',
      ]),
    )
    // Each rule is judged on its own, so that a failure names each rule that found a fault, with the pages it found
    for (const rule of RULES_OF_EVERY_PAGE) {
      expect.soft(faults[rule.name], rule.name).toEqual([])
    }
  })
}

/** The opening tag of the main part of a page of the site, after which a proof puts what makes the page wrong. */
const MAIN_OPENING = /<main\b[^>]*\bid="blume-content"[^>]*>/u

/**
 * Puts some markup at the start of the main part of a page of the site.
 *
 * @param markup - What to put there.
 * @returns The change, for {@link serveChanged}.
 */
function withInMain(markup: string): (document: string) => string {
  return (document) => document.replace(MAIN_OPENING, `$&${markup}`)
}

/**
 * The pages that the sweep must find wrong, one for each rule, each under that rule alone: the licence page with one
 * thing added or taken away, or a specimen's page with a label put in it, which shows that the rules of every page read
 * the specimens' pages too. The licence page as it is breaks no rule.
 */
const WRONG_PAGES: readonly {
  readonly rule: string
  readonly address: string
  readonly wrongIn: string
  readonly change: (document: string) => string
  readonly faults: readonly string[]
}[] = [
  {
    rule: 'no page bears the label or the heading "Say"',
    address: '/licence',
    wrongIn: 'a paragraph that is the word "Say" alone',
    change: withInMain('<p>Say</p>'),
    faults: ['/licence: <p> Say'],
  },
  {
    rule: 'no page bears the label or the heading "Say"',
    address: '/specimens/drawer--overlay',
    wrongIn: 'a paragraph of a specimen that is the word "Say" alone',
    change: (document) =>
      document.replace(/<body\b[^>]*>/u, '$&<p hidden>Say</p>'),
    faults: ['/specimens/drawer--overlay: <p> Say'],
  },
  {
    rule: 'no page bears the label or the heading "Prompt": the site says what a thing is used for',
    address: '/licence',
    wrongIn: 'a paragraph that is the word "Prompt" alone',
    change: withInMain('<p>Prompt</p>'),
    faults: ['/licence: <p> Prompt'],
  },
  {
    rule: 'no page uses "For your agent" as a label',
    address: '/licence',
    wrongIn: 'a paragraph that is the words "For your agent" alone',
    change: withInMain('<p>For your agent</p>'),
    faults: ['/licence: <p> For your agent'],
  },
  {
    rule: 'no page has an "Ask the atlas" control: the search field of the top bar is the one place to ask',
    address: '/licence',
    wrongIn: 'a link named "Ask the atlas"',
    change: withInMain('<a href="/">Ask the atlas</a>'),
    faults: ['/licence: Ask the atlas'],
  },
  {
    rule: 'no page of the site has an announcement banner: nothing stands above the top bar, and no other bar lies across the window',
    address: '/licence',
    wrongIn: 'a bar fixed across the foot of the window',
    change: withInMain(
      '<div style="position: fixed; inset: auto 0 0 0; height: 40px; background: rgb(0, 0, 0)"></div>',
    ),
    faults: ['/licence: <div class="">'],
  },
  {
    rule: 'no page offers "Suggest a source": an entry page offers "Report a problem", which a suggestion goes through',
    address: '/licence',
    wrongIn: 'a link named "Suggest a source"',
    change: withInMain('<a href="/">Suggest a source</a>'),
    faults: ['/licence: Suggest a source'],
  },
  {
    rule: 'every page keeps its dark scheme for a reader whose system asks for a light one, and no page of the site has a control that changes the theme',
    address: '/licence',
    wrongIn: 'a light scheme for a reader whose system asks for one',
    change: withInMain(
      '<style>@media (prefers-color-scheme: light) { :root { color-scheme: light !important } }</style>',
    ),
    faults: [
      '/licence: dark, rgb(255, 255, 255) on rgb(0, 0, 0) for a dark system, light, rgb(255, 255, 255) on rgb(0, 0, 0) for a light one',
    ],
  },
  {
    rule: 'no page of the site asks for an account, a key or a sign-in',
    address: '/licence',
    wrongIn: 'a link named "Sign in"',
    change: withInMain('<a href="/">Sign in</a>'),
    faults: ['/licence: Sign in'],
  },
  {
    rule: 'no text on any page of the site is set smaller than the smallest label, 13 px',
    address: '/licence',
    wrongIn: 'words set at 12 px',
    change: withInMain('<p style="font-size: 12px">Fine print</p>'),
    faults: ['/licence: 12px: Fine print'],
  },
  {
    rule: 'every sentence on a page of the site is set at 16 px or more, the code and the links inside it too',
    address: '/licence',
    wrongIn: 'a sentence set at 15 px',
    change: withInMain(
      '<p style="font-size: 15px">This sentence is set too small to read.</p>',
    ),
    faults: [
      '/licence: 15px: "This sentence is set too small to read." in "This sentence is set too small to read."',
    ],
  },
  {
    rule: "every page of the site lists the same page tree as the home page, but for the entries of the group the page is in: the same links in the same order, which is what lets the rules that walk the tree's controls walk it on one page of each part",
    address: '/licence',
    wrongIn: 'a page tree without the Variants index',
    change: (document) =>
      document.replaceAll(
        /<a class="blume-nav-link[^"]*" href="\/variants">[\s\S]*?<\/a>/gu,
        '',
      ),
    faults: ["/licence: the tree is not the home page's"],
  },
  {
    rule: 'every page of the build has no accessibility violations that axe finds',
    address: '/licence',
    wrongIn: 'a picture without an alternative text',
    change: withInMain(
      '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="10" height="10">',
    ),
    faults: ['/licence: image-alt (1 elements)'],
  },
  {
    rule: 'the focus mark is the double ring at every Tab stop of every page of the site, 2 px of black against the control and then 2 px of white, and nothing clips it',
    address: '/licence',
    wrongIn: 'a link whose focus shows a red dotted line and no black ring',
    change: withInMain(
      '<a href="/" style="outline: 1px dotted rgb(255, 0, 0) !important; box-shadow: none !important">Plain link</a>',
    ),
    faults: [
      '/licence, <a> Plain link: the outer ring is 1px dotted rgb(255, 0, 0)',
      '/licence, <a> Plain link: the inner ring is none',
    ],
  },
]

test('the sweep finds no fault on the licence page as the build writes it, which the proofs below change in one way each', async ({
  page,
}) => {
  // Arrange
  test.setTimeout(timeOfASweep(['/licence']))

  // Act
  const faults = await sweepOf(page, ['/licence'])

  // Assert
  expect(rulesBroken(faults)).toEqual({})
})

test('every rule that stands on every page is proved on a page built wrong for it', () => {
  // Arrange
  const rulesProved = new Set(WRONG_PAGES.map(({ rule }) => rule))

  // Act
  const rulesNotProved = RULES_OF_EVERY_PAGE.map(({ name }) => name).filter(
    (name) => !rulesProved.has(name),
  )

  // Assert
  expect(rulesNotProved).toEqual([])
})

// One test for each page built wrong for one rule
for (const wrong of WRONG_PAGES) {
  test(`the sweep names ${wrong.address} with ${wrong.wrongIn} under the rule "${wrong.rule}" alone`, async ({
    page,
  }) => {
    // Arrange
    test.setTimeout(timeOfASweep([wrong.address]))
    await serveChanged(page, wrong.address, wrong.change)

    // Act
    const faults = await sweepOf(page, [wrong.address])

    // Assert
    expect(rulesBroken(faults)).toEqual({ [wrong.rule]: wrong.faults })
  })
}

test('no Markdown copy bears the label or the heading "Say", and no variant file has a key of that name', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  const variantFiles = builtAddresses('.json').filter((address) =>
    address.startsWith('/variants/'),
  )
  // The test asks for every copy and every variant file, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * (copies.length + variantFiles.length))
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is the word alone, or that begins with it and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'say')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }
  // Each variant file: a key of that name, however deep
  for (const address of variantFiles) {
    const file = await request.get(address)
    // A quoted name followed by a colon is a key; the same word in a sentence is not
    if (/"say"\s*:/iu.test(await file.text())) {
      found.push(`${address}: a key "say"`)
    }
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(variantFiles).toEqual(
    expect.arrayContaining(['/variants/drawer--overlay.json']),
  )
  expect(found).toEqual([])
})

test('no Markdown copy bears the label or the heading "Prompt", and no variant file has a key of that name', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  const variantFiles = builtAddresses('.json').filter((address) =>
    address.startsWith('/variants/'),
  )
  // The test asks for every copy and every variant file, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * (copies.length + variantFiles.length))
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is the word alone, or that begins with it and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'prompts?')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }
  // Each variant file: a key of that name, however deep
  for (const address of variantFiles) {
    const file = await request.get(address)
    // A quoted name followed by a colon is a key; the same word in a sentence is not
    if (/"prompt"\s*:/iu.test(await file.text())) {
      found.push(`${address}: a key "prompt"`)
    }
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(variantFiles).toEqual(
    expect.arrayContaining(['/variants/drawer--overlay.json']),
  )
  expect(found).toEqual([])
})

test('no Markdown copy uses "For your agent" as a label', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  // The test asks for every copy, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * copies.length)
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is those words alone, or that begins with them and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'for your agents?')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(found).toEqual([])
})

test('the files for agents answer a request that carries no account and no key', async ({
  request,
}) => {
  // Arrange
  const agentFiles = [...builtAddresses('.md'), ...builtAddresses('.json')]
  // The test asks for every file an agent reads, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * agentFiles.length)
  const refused: string[] = []

  // Act
  // Each file an agent reads, asked for with no cookie and no key, and following no redirect
  for (const address of agentFiles) {
    const answer = await request.get(address, { maxRedirects: 0 })
    // Anything but the file itself is a refusal: a redirect, an error, or a request for credentials
    if (
      answer.status() !== 200 ||
      answer.headers()['www-authenticate'] !== undefined
    ) {
      refused.push(`${address}: ${answer.status()}`)
    }
  }

  // Assert
  expect(agentFiles).toEqual(
    expect.arrayContaining([
      '/atlas/components/drawer.md',
      '/blume-search.json',
      '/variants/drawer--overlay.json',
    ]),
  )
  expect(refused).toEqual([])
})

test('"you are here" in the sidebar and in the top bar is a white bar on a dark ground, 3:1 or more, with heavier type: never the colour alone', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })

  // Act
  await page.goto('/atlas/components/drawer')
  const marks = await page.evaluate(() => {
    const rowHere = document.querySelector(
      '[data-blume-nav-tree] a[aria-current="page"]',
    )
    const otherRow = document.querySelector(
      '[data-blume-nav-tree] a[href="/atlas/components/modal"]',
    )
    const sectionHere = document.querySelector(
      '.section-links.bar a[aria-current="true"]',
    )
    const topBar = document.querySelector('[data-blume-header]')
    // One of them missing would leave the test with nothing to read
    if (!rowHere || !otherRow || !sectionHere || !topBar) {
      return null
    }
    const rowBar = getComputedStyle(rowHere, '::before')
    const sectionBar = getComputedStyle(sectionHere, '::after')
    return {
      row: {
        // A bar with no content is not drawn, whatever its size and colour
        bar: `${rowBar.content} ${rowBar.width} wide, ${rowBar.backgroundColor}`,
        ground: getComputedStyle(rowHere).backgroundColor,
        weight: getComputedStyle(rowHere).fontWeight,
        weightOfAnotherRow: getComputedStyle(otherRow).fontWeight,
        barOfAnotherRow: getComputedStyle(otherRow, '::before').content,
      },
      section: {
        bar: `${sectionBar.content} ${sectionBar.height} high, ${sectionBar.backgroundColor}`,
        ground: getComputedStyle(topBar).backgroundColor,
        weight: getComputedStyle(sectionHere).fontWeight,
      },
    }
  })

  // Assert
  // White on #181818 is 17.9:1, and white on the top bar, black that lets 14% of the black page through, 21:1: both
  // far over the 3:1 a mark of state needs
  expect(marks).toEqual({
    row: {
      bar: '"" 2px wide, rgb(255, 255, 255)',
      ground: 'rgb(24, 24, 24)',
      weight: '600',
      weightOfAnotherRow: '400',
      barOfAnotherRow: 'none',
    },
    section: {
      bar: '"" 2px high, rgb(255, 255, 255)',
      ground: 'rgba(0, 0, 0, 0.86)',
      weight: '600',
    },
  })
})

test(
  '"selected" on the stage is a white line under the tab\'s name on its raised segment, 3:1 or more, and "pressed" a ring round the tool: never the colour alone',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

    // Act
    await page.getByRole('button', { name: 'Accessibility tree' }).click()
    // Each variant has a button of its own: those of the variants off the stage are `display: none`
    const groundUnderThePointer = await page
      .locator('.stage-tool[aria-pressed="true"]:visible')
      .evaluate((tool) => getComputedStyle(tool).backgroundColor)
    await page.mouse.move(0, 0)
    const marks = await page.evaluate(() => {
      const selectedTab = document.querySelector(
        '.stage-tab[aria-selected="true"]',
      )
      const otherTab = document.querySelector(
        '.stage-tab[aria-selected="false"]',
      )
      // The button of the variant on the stage: the others are `display: none`
      const pressedTool = [
        ...document.querySelectorAll('.stage-tool[aria-pressed="true"]'),
      ].find((tool) => tool.checkVisibility())
      const otherTool = document.querySelector('a.stage-tool')
      // One of them missing would leave the test with nothing to read
      if (!selectedTab || !otherTab || !pressedTool || !otherTool) {
        return null
      }
      const tab = getComputedStyle(selectedTab)
      return {
        selected: {
          line: `${tab.textDecorationLine}, ${tab.textDecorationColor}`,
          ground: getComputedStyle(selectedTab, '::before').backgroundColor,
          lineOfAnotherTab: getComputedStyle(otherTab).textDecorationLine,
        },
        pressed: {
          ring: getComputedStyle(pressedTool).boxShadow,
          ground: getComputedStyle(pressedTool).backgroundColor,
          ringOfAnotherTool: getComputedStyle(otherTool).boxShadow,
        },
      }
    })

    // Assert
    // White on #2e2e2e is 13.6:1, and the ring's #8c8c8c is 4.0:1 on #2e2e2e and 3.4:1 on the #3a3a3a the tool takes
    // under the pointer: each over the 3:1 a mark of state needs
    expect(groundUnderThePointer).toBe('rgb(58, 58, 58)')
    expect(marks).toEqual({
      selected: {
        line: 'underline, rgb(255, 255, 255)',
        ground: 'rgb(46, 46, 46)',
        lineOfAnotherTab: 'none',
      },
      pressed: {
        ring: 'rgb(140, 140, 140) 0px 0px 0px 1px inset',
        ground: 'rgb(46, 46, 46)',
        ringOfAnotherTool: 'none',
      },
    })
  },
)
