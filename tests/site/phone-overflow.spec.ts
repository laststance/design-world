import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { readPageOverflow } from '../../lib/page-overflow.ts'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { readSystemList, systemListFaults } from './name-lines.ts'

// A phone is a window 390 px wide with a touch screen. A desktop window of the same width has a fine pointer, which hid
// the first cause of the fault this file holds (a source title made an `inline-flex` 44 px target on a coarse pointer,
// and a flex item does not break a long word that `overflow-wrap: break-word` would break in a line of text).
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The time a test that opens a part of the build's pages allows for each page: its load, its islands and its measure. */
const MS_PER_PAGE = 5_000

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** One word with no place to break it, as long as an API signature in a source's title: 90 characters. */
const UNBREAKABLE_WORD = 'Unbreakable'.repeat(9).slice(0, 90)

/**
 * The text that the entries, the sources and the writers give a page, each by what a reader calls it and by what picks
 * it out. The words that the site writes itself ("Skip the specimen", "Copy page") stand in no row: they are fixed.
 */
const TEXT_OF_THE_PAGES: readonly (readonly [
  what: string,
  selector: string,
])[] = [
  [
    'the page title',
    '#blume-content article > h1, .page-title, .exhibition-title',
  ],
  [
    'the definition or the lead',
    '#blume-content article > h1 + p, .page-lead, .exhibition-lead',
  ],
  ['an other name', '.entry-name'],
  ['a near entry', '.entry-near a'],
  ['what makes a near entry another thing', '.entry-near-difference'],
  ['the name of a variant on its tab', '.stage-tab'],
  ['the name of a variant under Variants', '.entry-variant h3 a'],
  ['a source title', '.entry-source-title'],
  ['the publisher of a source', '.entry-source-meta span'],
  ['what to look for in a source', '.entry-look-for'],
  ['what the thing is used for', '.entry-used-for'],
  ['a check', '.first-screen-checks li'],
  ['a heading of an article', '.blume-heading-anchor'],
  ["a cell of the decision's table", '.decision-choose tbody td'],
  ["a design system's name", '[data-entry-system-names] a'],
  ['a design system', '[data-entry-system-names] .entry-system'],
  ['a word joined by hyphens held whole', '.whole-word'],
]

/**
 * The pages that hold those texts, each with the kinds of text it must have to measure: a page that loses one of them
 * (a renamed class) fails here instead of measuring nothing. An entry with a long source title, an entry with tabs, and
 * one of each other kind.
 */
const PAGES_WITH_TEXT: readonly (readonly [
  address: string,
  kinds: readonly string[],
])[] = [
  [
    '/atlas/components/ornament',
    [
      'the page title',
      'the definition or the lead',
      'an other name',
      'a near entry',
      'what makes a near entry another thing',
      'the name of a variant under Variants',
      'a source title',
      'the publisher of a source',
      'what to look for in a source',
      'what the thing is used for',
      'a check',
      "a design system's name",
      'a design system',
    ],
  ],
  [
    '/atlas/devices/adaptive-layout',
    ['the name of a variant on its tab', 'a source title', 'a check'],
  ],
  [
    '/decisions/drawer-over-or-beside',
    [
      'the page title',
      'a heading of an article',
      "a cell of the decision's table",
      'a source title',
    ],
  ],
  [
    '/galleries/picks/command-palettes',
    ['the page title', 'a source title', 'what the thing is used for'],
  ],
  [
    '/exhibitions/easing-twelve-curves',
    [
      'the page title',
      'the definition or the lead',
      'a source title',
      'a word joined by hyphens held whole',
    ],
  ],
  ['/atlas/motion', ['a word joined by hyphens held whole']],
  [
    '/atlas/motion/reduced-motion',
    ['the definition or the lead', 'a word joined by hyphens held whole'],
  ],
  [
    '/systems/primer',
    ['the page title', 'the definition or the lead', 'a source title'],
  ],
]

/** The narrowest phone a name of "In design systems" is read at, beside the 390 px of the sweep: the stage's window. */
const NARROW_PHONE_PX = 342

/**
 * Reads the texts of "In design systems" of the page at the sweep's 390 px and at 342 px, and sets the window back
 * (#1089): a design system's name, the system's own and "No equivalent" stand whole, and a name's arrow beside its last
 * word. A page with the list whose read finds no text has measured nothing, which is a fault too.
 *
 * @param page - The browser's page, on a page of the sweep.
 * @param address - The page's address, which each fault names.
 * @returns One line for each fault; none for a page with no list.
 */
async function systemListCutsOf(
  page: Page,
  address: string,
): Promise<string[]> {
  const faults: string[] = []
  // A page with no list has nothing to read
  if ((await page.locator('[data-entry-system-names]').count()) === 0) {
    return faults
  }
  faults.push(...(await systemListFaultsAt(page, address, 390)))
  // The window narrows under the page, which lays out again, and widens back for the next page
  await page.setViewportSize({ width: NARROW_PHONE_PX, height: 844 })
  faults.push(...(await systemListFaultsAt(page, address, NARROW_PHONE_PX)))
  await page.setViewportSize({ width: 390, height: 844 })
  return faults
}

/**
 * Reads the texts of "In design systems" at the window's present width.
 *
 * @param page - The browser's page, on a page that shows the list.
 * @param address - The page's address, which each fault names.
 * @param width - The window's present width, which each fault names.
 * @returns One line for each fault, and one when the list holds no text to read.
 */
async function systemListFaultsAt(
  page: Page,
  address: string,
  width: number,
): Promise<string[]> {
  const listed = await page.evaluate(readSystemList)
  return [
    ...(listed.length === 0 ? ['the list holds no text to read'] : []),
    ...systemListFaults(listed),
  ].map((fault) => `${address} at ${String(width)}px: ${fault}`)
}

/**
 * Opens a page of the build and waits until it is whole: its islands run, and a specimen's page shows its specimen. A
 * measure made before that would pass on a page that is not there yet.
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // An exhibition's pieces load once their islands have hydrated: a piece that is not there yet is no piece to measure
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

// Every page of the build, the specimens' pages too, in parts of ten pages, each a test of its own so that the part that
// fails names itself. The pages come from the build's own files, so a page is under the rule from the build that first
// writes it.
for (const part of pagesInParts(withOpenStates(builtAddresses('.html')))) {
  test(`on a phone no page of ${part.name} is wider than its window, and no name of a design system is cut at 390 or 342 px`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const widePages: string[] = []
    const cutNames: string[] = []

    // Act
    // Each page: how far it reaches past the window, and what reaches furthest; and the names of its design systems
    for (const address of part.addresses) {
      await openWhole(page, address)
      const { overflowPx, furthest } = await page.evaluate(readPageOverflow)
      // A page as wide as its window says nothing; a wider one names its furthest element
      if (overflowPx > 0) {
        widePages.push(
          `${address}: ${String(overflowPx)}px wider than the window, furthest ${String(furthest)}`,
        )
      }
      cutNames.push(...(await systemListCutsOf(page, address)))
    }

    // Assert
    expect(widePages).toEqual([])
    expect(cutNames).toEqual([])
  })
}

// A long word in the text that sources, names and writers give a page, put there on the page itself, one text at a time
for (const [address, kinds] of PAGES_WITH_TEXT) {
  test(`on a phone a word of 90 characters in a title, a name, a source or a check does not widen ${address}`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openWhole(page, address)

    // Act
    const { widened, measured } = await page.evaluate(
      ({ texts, word }) => {
        const root = document.documentElement
        const found: string[] = []
        const kindsMeasured = new Set<string>()
        // Each kind of text of the page
        for (const [what, selector] of texts) {
          const places = [...document.querySelectorAll(selector)].slice(0, 4)
          // Each of its first four places
          for (const element of places) {
            const walker = document.createTreeWalker(
              element,
              NodeFilter.SHOW_TEXT,
            )
            let node = walker.nextNode()
            // The first words the element holds are the ones that become the long word
            while (node !== null && (node.textContent ?? '').trim() === '') {
              node = walker.nextNode()
            }
            // An element with no words of its own has none to lengthen
            if (node === null) {
              continue
            }
            kindsMeasured.add(what)
            const original = node.textContent ?? ''
            node.textContent = word
            const widthPx = root.scrollWidth - root.clientWidth
            node.textContent = original
            // A page that stays as wide as its window holds the word
            if (widthPx > 0) {
              found.push(
                `${what} (${original.trim().slice(0, 24)}): ${String(widthPx)}px`,
              )
            }
          }
        }
        return { widened: found, measured: [...kindsMeasured] }
      },
      { texts: TEXT_OF_THE_PAGES, word: UNBREAKABLE_WORD },
    )

    // Assert
    // No word widened the page, and every kind the page must have was there to be measured
    expect(widened).toEqual([])
    expect(kinds.filter((kind) => !measured.includes(kind))).toEqual([])
  })
}

test('on a phone eight variants with long names stay in one row that scrolls inside its own track, and the page stays as wide as its window', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openWhole(page, '/atlas/devices/adaptive-layout')
  const tabs = page.getByRole('tablist')
  // Five more tabs, each as the page draws one, with a long name
  await tabs.evaluate((list) => {
    const last = list.lastElementChild
    // The fourth tab to the eighth
    for (let index = 4; index <= 8; index += 1) {
      const tab = last?.cloneNode(true)
      // The page's own last tab is the pattern of each one added
      if (tab instanceof HTMLElement) {
        tab.textContent = `A variant with a long name, number ${String(index)}`
        list.append(tab)
      }
    }
  })

  // Act
  const track = await tabs.evaluate((list) => {
    const box = list.getBoundingClientRect()
    return {
      width: Math.round(box.width),
      hasMore: list.scrollWidth > list.clientWidth,
      tabHeights: [...list.children].map((tab) =>
        Math.round(tab.getBoundingClientRect().height),
      ),
    }
  })
  const { overflowPx } = await page.evaluate(readPageOverflow)

  // Assert
  // The track is as wide as the stage (390 less 24 px of the page's side each way), it holds all eight tabs on one row
  // of 44 px, and the page is no wider than the window
  expect([track.width, track.hasMore, track.tabHeights, overflowPx]).toEqual([
    342,
    true,
    [44, 44, 44, 44, 44, 44, 44, 44],
    0,
  ])
})

test('on a phone the track of tabs that do not fit tells on which side there is more, and the variant of the address is in view', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openWhole(page, '/atlas/devices/adaptive-layout')
  const tabs = page.getByRole('tablist')
  const lastTab = page.getByRole('tab').last()
  const lastId = await lastTab.getAttribute('data-variant-tab')

  // Act
  // The marks are set once the island has run its effects, a moment after the island stands
  await expect(tabs).toHaveAttribute('data-more-after', '')
  const atTheStart = await tabs.evaluate((list) => [
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ])
  await tabs.evaluate((list) => {
    list.scrollLeft = list.scrollWidth
  })
  await expect(tabs).toHaveAttribute('data-more-before', '')
  const atTheEnd = await tabs.evaluate((list) => [
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ])
  await page.goto(`/atlas/devices/adaptive-layout?variant=${String(lastId)}`)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // The tab that the address names is brought into view by the island's effect, a moment after the island stands
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const list = document.querySelector('[role="tablist"]')
        const selected = list?.querySelector('[aria-selected="true"]')
        const trackBox = list?.getBoundingClientRect()
        const tabBox = selected?.getBoundingClientRect()
        return [
          // The tab lies whole inside the track, 56 px from its start: clear of the step and its fade
          Math.round(tabBox?.left ?? 0) >= Math.round(trackBox?.left ?? 0) + 56,
          Math.round(tabBox?.right ?? 0) <= Math.round(trackBox?.right ?? 0),
        ]
      }),
    )
    .toEqual([true, true])

  // Assert
  // At the start there is more after the last tab shown; at the end more before the first; and the tab that the address
  // names lies whole inside the track
  expect([atTheStart, atTheEnd]).toEqual([
    [false, true],
    [true, false],
  ])
})

test('a phone window has the coarse pointer that makes the site draw its links as 44 px targets, in every engine', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')

  // Act
  const hasCoarsePointer = await page.evaluate(
    () => matchMedia('(any-pointer: coarse)').matches,
  )

  // Assert
  // A window with a fine pointer alone would pass every test above without the touch layout that they judge
  expect(hasCoarsePointer).toBe(true)
})

// The measure is itself under test: a page built wrong in one way each must be reported, and one that is not wrong must not
test.describe('the read of the names of In design systems', () => {
  test('names a name cut inside a word and an arrow that a line parts from its name, at 390 and 342 px, and passes a name whole with its arrow (#1089)', async ({
    page,
  }) => {
    // Arrange
    // A page of the build first: Firefox's phone window that has loaded no page never ends a resize
    await page.goto('/')
    await page.setContent(`<body style="margin: 0; font: 17px sans-serif">
      <dl><div data-entry-system-names><ul>
        <li><span class="entry-system">Primer</span> <a href="#a" style="display: inline-block; width: 5ch; overflow-wrap: anywhere">UnderlinePanels</a></li>
        <li><span class="entry-system">Polaris</span> <a href="#b" style="display: inline-block; width: 4ch">Tabs<span aria-hidden="true"> ↗</span></a></li>
        <li><span class="entry-system">Carbon</span> <a href="#c">Tabs<span aria-hidden="true">&nbsp;↗</span></a></li>
        <li><span class="entry-system">Fluent</span> <span class="entry-system-none">No equivalent</span></li>
        <li><span class="entry-system">Spectrum</span> <span class="entry-system-none"></span></li>
      </ul></div></dl>
    </body>`)

    // Act
    const faults = await systemListCutsOf(page, '/a-wrong-page')

    // Assert
    expect(faults).toEqual([
      '/a-wrong-page at 390px: UnderlinePanels: "UnderlinePanels" is cut inside',
      '/a-wrong-page at 390px: Tabs: its arrow stands apart from its last word',
      '/a-wrong-page at 390px: "" holds no word to read',
      '/a-wrong-page at 342px: UnderlinePanels: "UnderlinePanels" is cut inside',
      '/a-wrong-page at 342px: Tabs: its arrow stands apart from its last word',
      '/a-wrong-page at 342px: "" holds no word to read',
    ])
  })

  test('names a list that holds no text to read, so that a read that measured nothing fails', async ({
    page,
  }) => {
    // Arrange
    // A page of the build first: Firefox's phone window that has loaded no page never ends a resize
    await page.goto('/')
    await page.setContent(
      '<body><dl><div data-entry-system-names><ul></ul></div></dl></body>',
    )

    // Act
    const faults = await systemListCutsOf(page, '/an-empty-list')

    // Assert
    expect(faults).toEqual([
      '/an-empty-list at 390px: the list holds no text to read',
      '/an-empty-list at 342px: the list holds no text to read',
    ])
  })
})

test.describe('the measure of a page that slides sideways', () => {
  test('names the element of a page that holds one box wider than the window', async ({
    page,
  }) => {
    // Arrange
    await page.setContent(
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><div class="wide" style="width:600px">A box</div>',
    )

    // Act
    const result = await page.evaluate(readPageOverflow)

    // Assert
    expect(result).toEqual({
      overflowPx: 210,
      furthest: 'div.wide "A box" right=600',
    })
  })

  test('reports a row of three tabs that is wider than its track and does not shrink', async ({
    page,
  }) => {
    // Arrange
    await page.setContent(
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><div class="tabs" style="display:inline-flex;gap:2px"><div style="flex-shrink:0;width:139px">One</div><div style="flex-shrink:0;width:139px">Two</div><div class="last" style="flex-shrink:0;width:139px">Three</div></div>',
    )

    // Act
    const result = await page.evaluate(readPageOverflow)

    // Assert
    expect(result).toEqual({
      overflowPx: 31,
      furthest: 'div.last "Three" right=421',
    })
  })

  test('reports a link made a flex box that holds one word no break can split', async ({
    page,
  }) => {
    // Arrange
    await page.setContent(
      `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><a class="long" href="/" style="display:inline-flex;overflow-wrap:break-word">${UNBREAKABLE_WORD}</a>`,
    )

    // Act
    const result = await page.evaluate(readPageOverflow)

    // Assert
    expect([
      result.overflowPx > 0,
      result.furthest?.startsWith('a.long'),
    ]).toEqual([true, true])
  })

  test('does not count what a box that scrolls holds', async ({ page }) => {
    // Arrange
    await page.setContent(
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><div style="overflow-x:auto;width:300px"><div style="width:900px">A row that scrolls</div></div>',
    )

    // Act
    const result = await page.evaluate(readPageOverflow)

    // Assert
    expect(result).toEqual({ overflowPx: 0, furthest: null })
  })
})
