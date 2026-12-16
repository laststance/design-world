import { expect, test } from '@playwright/test'
import type { JSHandle, Locator, Page } from '@playwright/test'

import { pagesInParts } from './built-pages.ts'
import { entryStates } from './content-state.ts'
import { hitAreaOf } from './hit-area.ts'
import { holdThePageClock } from './page-clock.ts'

// The rules that review round 1 found broken on the entry page and that can be measured: where the stage starts on a
// phone, how large a specimen's text is drawn, the measure, the sizes of type, the edges, the markers, the facts and the
// pager. Each test says what it protects (the observable), and what it rejects (the wrong result).

/** The window of a phone, whose first screen must hold some of the stage. */
const PHONE = { width: 390, height: 844 }

/** The lowest the stage's view may start on a phone, in px: 284px of it (a third of the window) is on the first screen. */
const LATEST_VIEW_TOP_PX = 560

/** The most lines an entry's definition takes on a phone: the measure bounds it to five (DESIGN.md, "The first screen"). */
const MOST_DEFINITION_LINES = 5

/** The most characters a line of running text has, spaces included. */
const MOST_CHARACTERS_PER_LINE = 75

/** The sizes of text, in px, that an entry page sets (DESIGN.md, "Type"): 16px is Geist Mono's and is no size of this page. */
const ENTRY_TEXT_SIZES_PX = [13, 14, 17, 20, 22, 26, 40]

/**
 * Counts the characters of the longest line of each element a selector names, as the browser lays them out: each
 * character's own box is asked its top, and the characters that share a top share a line.
 *
 * @param page - The page to measure.
 * @param selectors - The elements to count, by selector; an element a selector does not find is left out.
 * @returns The longest line of each selector's elements, by selector.
 */
async function longestLines(
  page: Page,
  selectors: readonly string[],
): Promise<Record<string, number>> {
  return page.evaluate((selectorList) => {
    // The top of one character's box, or nothing for a collapsed space, which has none
    const topOfCharacter = (node: Node, index: number): number | null => {
      const range = document.createRange()
      range.setStart(node, index)
      range.setEnd(node, index + 1)
      const box = range.getClientRects()[0]
      return box === undefined ? null : Math.round(box.top)
    }
    const countTextNode = (node: Node, lines: Map<number, number>): void => {
      const length = node.textContent?.length ?? 0
      // Each character of the text node in turn
      for (let index = 0; index < length; index += 1) {
        const top = topOfCharacter(node, index)
        // A collapsed space has no box and is not counted
        if (top !== null) {
          lines.set(top, (lines.get(top) ?? 0) + 1)
        }
      }
    }
    const charactersPerLine = (element: Element): number[] => {
      const lines = new Map<number, number>()
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      // Each text node of the element in turn
      while (walker.nextNode()) {
        countTextNode(walker.currentNode, lines)
      }
      return [...lines.values()]
    }
    const longestOf = (selector: string): number =>
      Math.max(
        0,
        ...[...document.querySelectorAll(selector)].flatMap(charactersPerLine),
      )
    return Object.fromEntries(
      selectorList.map((selector) => [selector, longestOf(selector)]),
    )
  }, selectors)
}

// One test for each part of the entries, so that the parts run side by side
for (const part of pagesInParts(entryStates().map(({ address }) => address))) {
  test(`on a phone the definition of every entry takes five lines at most and the stage's view starts at 560 px or above, so that a third of the window shows the specimen (${part.name})`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: PHONE,
      hasTouch: true,
    })
    const page = await context.newPage()
    const tooLow: string[] = []
    const tooLong: string[] = []

    // Act
    for (const address of part.addresses) {
      await page.goto(address)
      const { viewTop, definitionLines } = await page.evaluate(() => {
        const view = document.querySelector('.stage-view')
        const definition = document.querySelector(
          '#blume-content article > h1 + p',
        )
        return {
          viewTop:
            view === null
              ? null
              : Math.round(view.getBoundingClientRect().top + window.scrollY),
          definitionLines:
            definition === null
              ? 0
              : Math.round(
                  definition.getBoundingClientRect().height /
                    Number.parseFloat(getComputedStyle(definition).lineHeight),
                ),
        }
      })
      // An entry without a stage has no view to start high
      if (viewTop !== null && viewTop > LATEST_VIEW_TOP_PX) {
        tooLow.push(`${address} at ${String(viewTop)}`)
      }
      // A definition past the bound pushes the stage down and reads as a paragraph, not a sentence
      if (definitionLines > MOST_DEFINITION_LINES) {
        tooLong.push(`${address} in ${String(definitionLines)} lines`)
      }
    }
    await context.close()

    // Assert
    expect(tooLong, 'definitions over five lines').toEqual([])
    expect(tooLow, 'stages whose view starts under 560 px').toEqual([])
  })
}

test(
  'at 1024, 1280, 1440 and 1920 px the stage draws the window at 0.85 of its size or more, or does not scale it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    // The window's width is what is under test: a scrollbar that takes room from the page (WebKit's on Linux does, where
    // Chromium's and Firefox's headless windows draw none) is taken away, so that each window is its own width
    await page.addStyleTag({
      content:
        'html { scrollbar-width: none } html::-webkit-scrollbar { display: none }',
    })
    const scaleOfFrame = async (): Promise<number> =>
      page.evaluate(() => {
        const frame = document.querySelector('iframe.stage-frame')
        return frame === null
          ? 0
          : Math.round(
              (frame.getBoundingClientRect().width / frame.clientWidth) * 1000,
            ) / 1000
      })
    const found: string[] = []

    // Act
    // A test for each width, so that the width that fails names itself
    for (const { width, scale, layout } of [
      { width: 1024, scale: 1, layout: 'unscaled' },
      { width: 1280, scale: 0.914, layout: 'scaled' },
      { width: 1440, scale: 1, layout: 'scaled' },
      { width: 1920, scale: 1, layout: 'scaled' },
    ]) {
      await page.setViewportSize({ width, height: 900 })
      // The island measures the stage again after a resize, and names the layout it has chosen when it is done
      await expect.poll(scaleOfFrame).toBe(scale)
      await expect(page.locator('.stage-view')).toHaveAttribute(
        'data-layout',
        layout,
      )
      found.push(
        `${String(width)}: ${await page.locator('.stage-view').getAttribute('data-layout')} ${String(await scaleOfFrame())}`,
      )
    }

    // Assert
    expect(found).toEqual([
      '1024: unscaled 1',
      '1280: scaled 0.914',
      '1440: scaled 1',
      '1920: scaled 1',
    ])
  },
)

test('at 1280 the text of the running Drawer specimen is drawn at 10 px or more when the specimen sets it at 12 px or more', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  const drawn = await page.evaluate(() => {
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    const frameDocument = frame?.contentDocument
    // A stage without its frame has no text to measure
    if (!frame || !frameDocument) {
      return null
    }
    const scale = frame.getBoundingClientRect().width / frame.clientWidth
    const sizes: number[] = []
    // Each element of the running specimen in turn
    for (const element of frameDocument.body.querySelectorAll('*')) {
      const hasOwnText = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      )
      const size = parseFloat(
        (frameDocument.defaultView ?? window).getComputedStyle(element)
          .fontSize,
      )
      // Text the specimen sets under 12px is the specimen's own choice, which this rule does not judge
      if (hasOwnText && size >= 12) {
        sizes.push(size * scale)
      }
    }
    return Math.min(...sizes)
  })

  // Assert
  expect(drawn).toBeGreaterThanOrEqual(10)
})

test('on a phone a near entry is a row: its line is as high as the others, and a finger presses it over 44 by 44 px', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/atlas/components/drawer')
  const row = page.locator('.entry-near li').first()

  // Act
  const boxes = await row.evaluate((element) => {
    const heightOf = (part: Element | null): number =>
      Math.round(part?.getBoundingClientRect().height ?? 0)
    return {
      title: heightOf(element.querySelector('a')),
      difference: heightOf(element.querySelector('.entry-near-difference')),
    }
  })
  const area = await hitAreaOf(page.locator('.entry-near a').first())
  await context.close()

  // Assert
  // The link is a line of text like the words beside it, never a 44px box among lines of 19px
  expect(Math.abs(boxes.title - boxes.difference)).toBeLessThanOrEqual(1)
  expect(boxes.title).toBeLessThan(44)
  expect(area?.isEnough).toBe(true)
})

test('on a phone a label stands twice as far from the pair above as from its own words', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/atlas/components/drawer')

  // Act
  const gaps = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.entry-fact dt')]
    const values = [...document.querySelectorAll('.entry-fact dd')]
    const within = labels.map((label, index) =>
      Math.round(
        (values[index]?.getBoundingClientRect().top ?? 0) -
          label.getBoundingClientRect().bottom,
      ),
    )
    const between = labels
      .slice(1)
      .map((label, index) =>
        Math.round(
          label.getBoundingClientRect().top -
            (values[index]?.getBoundingClientRect().bottom ?? 0),
        ),
      )
    return { within, between }
  })
  await context.close()

  // Assert
  // Three pairs on the Drawer page (Also called, In design systems, Not the same as): the gap above each later label is
  // at least twice the gap inside a pair
  expect(gaps.within).toHaveLength(3)
  expect(gaps.between).toHaveLength(2)
  // Each gap between two pairs is held to the rule
  for (const between of gaps.between) {
    expect(between).toBeGreaterThanOrEqual(2 * Math.max(...gaps.within))
  }
})

test('no line of running text is over 75 characters at 1280: the definition, Used for, the Variants rows and the Read rows of the Drawer page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const selectors = [
    '#blume-content article > h1 + p',
    '.entry-used-for',
    '.entry-kept',
    '.entry-meta',
    '.entry-look-for',
    '.entry-near-difference',
  ]

  // Act
  const longest = await longestLines(page, selectors)

  // Assert
  expect(
    Object.entries(longest).filter(
      ([, characters]) => characters > MOST_CHARACTERS_PER_LINE,
    ),
  ).toEqual([])
  // A measure that found no text would pass on nothing
  expect(Object.values(longest).every((characters) => characters > 20)).toBe(
    true,
  )
})

test('no line of the decision page is over 75 characters at 1280: its sentence, the cells of "When", its article and the cells of its table', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/decisions/drawer-over-or-beside')
  const selectors = [
    '.page-lead',
    '.decision-choose td',
    '.decision-article p',
    '.decision-article td',
  ]

  // Act
  const longest = await longestLines(page, selectors)

  // Assert
  expect(
    Object.entries(longest).filter(
      ([, characters]) => characters > MOST_CHARACTERS_PER_LINE,
    ),
  ).toEqual([])
  expect(Object.values(longest).every((characters) => characters > 20)).toBe(
    true,
  )
})

/** One page of each kind of the site's own pages that sets running text, with the kind it stands for. */
const RUNNING_TEXT_PAGES = [
  { kind: 'the home page', address: '/' },
  { kind: 'the Atlas index', address: '/atlas' },
  { kind: 'an area index', address: '/atlas/typography' },
  { kind: 'the Decisions index', address: '/decisions' },
  { kind: 'the Variants index', address: '/variants' },
  { kind: 'the Galleries page', address: '/galleries' },
  { kind: 'a pick', address: '/galleries/picks/command-palettes' },
  { kind: 'the Systems index', address: '/systems' },
  { kind: 'a system', address: '/systems/material-design' },
  { kind: 'a system with a note on its limits', address: '/systems/airbnb' },
  { kind: 'the Exhibitions index', address: '/exhibitions' },
  { kind: 'an exhibition', address: '/exhibitions/easing-twelve-curves' },
  { kind: 'Principles', address: '/about' },
  { kind: 'For agents', address: '/agents' },
  { kind: 'the Changelog', address: '/changelog' },
  { kind: 'the Licence', address: '/licence' },
] as const

/** A block of running text that has a line over the measure. */
interface BlockOverTheMeasure {
  readonly tag: string
  readonly className: string
  readonly start: string
  readonly longest: number
}

/**
 * Finds every block of running text on the page (a paragraph, a list item, a definition, a caption, a quotation) that
 * has a line of more than {@link MOST_CHARACTERS_PER_LINE} characters, counting each line as the browser lays it out.
 * Code, tables, the page tree, the contents column and a live piece's own interior are left out: they are no running
 * text of the page.
 *
 * @param page - The page to measure.
 * @returns How many blocks were counted, and the blocks that have a line over the measure; none when the page keeps it.
 */
async function blocksOverTheMeasure(
  page: Page,
): Promise<{ counted: number; over: BlockOverTheMeasure[] }> {
  return page.evaluate((most) => {
    const left = [
      'pre',
      'table',
      'nav',
      'astro-island',
      '[data-blume-toc]',
      '[data-blume-nav-drawer]',
      'svg',
    ].join(', ')
    // The top of one character's box, or nothing for a collapsed space, which has none
    const topOfCharacter = (node: Node, index: number): number | null => {
      const range = document.createRange()
      range.setStart(node, index)
      range.setEnd(node, index + 1)
      const box = range.getClientRects()[0]
      return box === undefined ? null : Math.round(box.top)
    }
    const tally = (node: Node, lines: Map<number, number>): void => {
      // Each character of the text node stands on the line that shares its top
      for (let index = 0; index < (node.textContent?.length ?? 0); index += 1) {
        const top = topOfCharacter(node, index)
        // A collapsed space is not counted
        if (top !== null) {
          lines.set(top, (lines.get(top) ?? 0) + 1)
        }
      }
    }
    const longestLineOf = (block: Element): number => {
      const lines = new Map<number, number>()
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
      // Each text node of the block in turn
      while (walker.nextNode()) {
        tally(walker.currentNode, lines)
      }
      return Math.max(0, ...lines.values())
    }
    const blocks = [
      ...(document
        .querySelector('#blume-content')
        ?.querySelectorAll('p, li, dd, figcaption, blockquote') ?? []),
    ].filter((block) => block.closest(left) === null)
    const longest = blocks.map((block) => ({
      block,
      characters: longestLineOf(block),
    }))
    return {
      counted: longest.filter(({ characters }) => characters > 0).length,
      over: longest
        .filter(({ characters }) => characters > most)
        .map(({ block, characters }) => ({
          tag: block.tagName.toLowerCase(),
          className: String(block.className),
          start: (block.textContent ?? '').trim().slice(0, 40),
          longest: characters,
        })),
    }
  }, MOST_CHARACTERS_PER_LINE)
}

// One test for each of the two windows where a column is wider than the measure
for (const width of [768, 1280] as const) {
  test(`at ${String(width)} px no block of running text is over 75 characters to a line on any kind of the site's own pages: the home page, the indexes, the picks, the systems, the exhibitions, Principles, For agents, the Changelog and the Licence`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    const faults: string[] = []
    const pagesWithNoText: string[] = []

    // Act
    // Each kind of page in turn
    for (const { kind, address } of RUNNING_TEXT_PAGES) {
      await page.goto(address)
      const { counted, over } = await blocksOverTheMeasure(page)
      // A scan that found no text would pass on nothing
      if (counted === 0) {
        pagesWithNoText.push(address)
      }
      faults.push(
        ...over.map(
          ({ tag, className, start, longest }) =>
            `${kind} (${address}): ${tag}.${className} "${start}" has a line of ${String(longest)}`,
        ),
      )
    }

    // Assert
    expect(pagesWithNoText).toEqual([])
    expect(faults).toEqual([])
  })
}

test('the cells of the decision table are text to read: 17 px, as the cells of "When" are', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/decisions/drawer-over-or-beside')

  // Act
  const sizes = await page.evaluate(() => [
    getComputedStyle(
      document.querySelector('.decision-article tbody td') ?? document.body,
    ).fontSize,
    getComputedStyle(
      document.querySelector('.decision-choose tbody td') ?? document.body,
    ).fontSize,
  ])

  // Assert
  expect(sizes).toEqual(['17px', '17px'])
})

// A test for each width, so that the width that fails names itself
for (const width of [1280, 390]) {
  test(`the Drawer page sets text in the sizes of the type table only at ${String(width)} px: 13, 14, 17, 22, 26 and 40, and no 16`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/atlas/components/drawer')

    // Act
    const sizes = await page.evaluate(() => {
      const found = new Set<number>()
      const walker = document.createTreeWalker(
        document.querySelector('#blume-content') ?? document.body,
        NodeFilter.SHOW_TEXT,
      )
      // Each text node of the element in turn
      while (walker.nextNode()) {
        const node = walker.currentNode
        // Whitespace between tags is no text on the screen, and nor is the text of an element that is not drawn
        if (
          !node.textContent?.trim() ||
          !node.parentElement?.checkVisibility()
        ) {
          continue
        }
        found.add(parseFloat(getComputedStyle(node.parentElement).fontSize))
      }
      return [...found].toSorted((smaller, larger) => smaller - larger)
    })

    // Assert
    expect(sizes.filter((size) => !ENTRY_TEXT_SIZES_PX.includes(size))).toEqual(
      [],
    )
  })
}

test('at 1280 the first screen, the sections and the pager of the Drawer page end at the same right edge', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')

  // Act
  const edges = await page.evaluate(() => {
    const rightOf = (selector: string): number[] =>
      [...document.querySelectorAll(selector)].map((element) =>
        Math.round(element.getBoundingClientRect().right),
      )
    return {
      firstScreen: rightOf('.first-screen-frame'),
      sections: rightOf('.entry-section'),
      pager: rightOf('a[class*="max-w-[48%]"]').slice(-1),
    }
  })

  // Assert
  expect(edges.sections.length).toBeGreaterThan(1)
  expect(
    new Set([...edges.firstScreen, ...edges.sections, ...edges.pager]).size,
  ).toBe(1)
})

test('the checks of the Drawer page are numbered, a numeral beside each, and no ring that reads as a radio button', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')

  // Act
  const marker = await page.evaluate(() => {
    const check = document.querySelector('.first-screen-checks li')
    const before = check ? getComputedStyle(check, '::before') : null
    return {
      list: document.querySelector('.first-screen-checks')?.tagName,
      border: before?.borderTopWidth,
      radius: before?.borderTopLeftRadius,
      text: before?.content,
    }
  })

  // Assert
  expect(marker.list).toBe('OL')
  expect([marker.border, marker.radius]).toEqual(['0px', '0px'])
  expect(marker.text).toBe('counter(check)')
})

test('a page says each check once: the Drawer page has no Check section and no caption under the stage, and each check is on the page once', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')

  // Act
  const counts = await page.evaluate(() => {
    const text = document.querySelector('main')?.textContent ?? ''
    return {
      checks: [...document.querySelectorAll('.first-screen-checks li')].map(
        (check) => text.split(check.textContent ?? '?').length - 1,
      ),
      checkHeadings: [...document.querySelectorAll('h2')].filter(
        (heading) => heading.textContent === 'Check',
      ).length,
      captions: document.querySelectorAll('.stage-caption').length,
    }
  })

  // Assert
  expect(counts.checks).toEqual([1, 1, 1, 1])
  expect(counts.checkHeadings).toBe(0)
  expect(counts.captions).toBe(0)
})

test('on a phone "Kept because" stays on one line in its row of Variants', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/atlas/components/drawer')

  // Act
  const lines = await page.evaluate(() =>
    [...document.querySelectorAll('.entry-variant .entry-label')].map(
      (label) => {
        const range = document.createRange()
        range.selectNodeContents(label)
        return range.getClientRects().length
      },
    ),
  )
  await context.close()

  // Assert
  // One entry for each variant of the Drawer as it is now: Edge handle, Inline, Overlay and Push (#229 added the first)
  expect(lines).toEqual([1, 1, 1, 1])
})

test.describe('on a phone with a touch screen', () => {
  // The project's own context grants the clipboard permissions its browser has (Chromium both, WebKit read, Firefox none)
  test.use({ viewport: PHONE, hasTouch: true })

  test('"Copy page" keeps its width and "Report a problem" stays where it is while the label reads "Copied!"', async ({
    page,
  }) => {
    // Arrange
    // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on
    // the wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
    await page.clock.install()
    await page.goto('/atlas/components/drawer')
    await holdThePageClock(page)
    const measure = async (): Promise<{ width: number; reportLeft: number }> =>
      page.evaluate(() => ({
        width: Math.round(
          (
            document.querySelector('[data-blume-copy-page]') ?? document.body
          ).getBoundingClientRect().width,
        ),
        reportLeft: Math.round(
          (
            document.querySelector('.entry-report') ?? document.body
          ).getBoundingClientRect().left,
        ),
      }))
    const before = await measure()

    // Act
    await page.locator('[data-blume-copy-page]').click()
    await expect(page.locator('[data-blume-copy-label]')).toHaveText('Copied!')
    const during = await measure()

    // Assert
    expect(during).toEqual(before)
  })

  test('"Copy page" keeps its width and "Report a problem" stays where it is while the label reads "Copy failed"', async ({
    page,
  }) => {
    // Arrange
    await page.route('**/atlas/components/drawer.md', async (route) => {
      await route.fulfill({ status: 500, body: '' })
    })
    // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on
    // the wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
    await page.clock.install()
    await page.goto('/atlas/components/drawer')
    await holdThePageClock(page)
    const measure = async (): Promise<{ width: number; reportLeft: number }> =>
      page.evaluate(() => ({
        width: Math.round(
          (
            document.querySelector('[data-blume-copy-page]') ?? document.body
          ).getBoundingClientRect().width,
        ),
        reportLeft: Math.round(
          (
            document.querySelector('.entry-report') ?? document.body
          ).getBoundingClientRect().left,
        ),
      }))
    const before = await measure()

    // Act
    await page.locator('[data-blume-copy-page]').click()
    await expect(page.locator('[data-blume-copy-label]')).toHaveText(
      'Copy failed',
    )
    const during = await measure()

    // Assert
    expect(during).toEqual(before)
  })
})

/**
 * Reads how the two icons of "Copy page" stand: the copy icon's and the check's opacity, and the state the button names.
 *
 * @param page - The browser's page, on an entry.
 * @returns The state and the two opacities, as `state | copy icon | check`.
 */
async function copyIcons(page: Page): Promise<string> {
  return page.evaluate(() => {
    const button = document.querySelector('[data-blume-copy-page]')
    const copyIcon = button?.querySelector('svg:first-child')
    const check = button?.querySelector('[data-copy-check]')
    // A page without the button or its icons has nothing to read
    if (!button || !copyIcon || !check) {
      return 'no button, copy icon or check'
    }
    return [
      button.getAttribute('data-copy-state') ?? 'at rest',
      getComputedStyle(copyIcon).opacity,
      getComputedStyle(check).opacity,
    ].join(' | ')
  })
}

/** What the page's "Copy page" button showed after a click, from Blume's flash of its words to their end. */
interface CopyConfirmation {
  /** The words Blume flashed on the label (for example `'Copied!'`). */
  readonly label: string
  /** The button's `data-copy-state` when the page first named it (for example `'copied'`), or `'at rest'` with none. */
  readonly state: string
  /** The state and the icon opacities (`state | copy icon | check`) at the end of the cross-fade. */
  readonly icons: string
  /** Each state the button held while the label flashed, in order: `['copied']` where the check stood through it. */
  readonly statesWhileFlashing: readonly string[]
}

/**
 * Arms an in-page observer on a "Copy page" button before clicking it, which reads the press from Blume's flash of
 * "Copied!" to the label's own words again, on the page's own signals and on no clock.
 *
 * The cross-fade is read at its end as its own timeline says (the last keyframe of each icon's opacity transition) in
 * the task in which the page names the state, not after the frames that draw it: a loaded iPad drew those frames past
 * Blume's 1.5 s hold, and the read found the button at rest again (#716). Each state the button holds while the label
 * flashes is noted, so a check that leaves before the words do is seen.
 *
 * @param button - The "Copy page" button locator.
 * @returns A handle wrapping the promise that resolves once the label shows its own words again after the flash.
 */
async function armCopyConfirmation(
  button: Locator,
): Promise<JSHandle<{ readonly done: Promise<CopyConfirmation> }>> {
  return button.evaluateHandle((element) => {
    const labelElement = element.querySelector('[data-blume-copy-label]')
    const copyIcon = element.querySelector('svg:first-child')
    const check = element.querySelector('[data-copy-check]')
    const readLabel = (): string =>
      labelElement === null ? '' : labelElement.textContent.trim()
    const readState = (): string =>
      element.getAttribute('data-copy-state') ?? 'at rest'
    const opacityAtTheEnd = (icon: Element): string => {
      // Asking for the animations makes the page resolve its style, which starts the cross-fade the state just caused
      const fade = icon
        .getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'opacity',
        )
      const keyframes =
        fade?.effect instanceof KeyframeEffect ? fade.effect.getKeyframes() : []
      // A fade ends at its last keyframe (WebKit puts the copy icon back where it started when the button's colour
      // transition is taken to its end, and fades it again at its next frame); an icon with no fade stands where it is
      return String(keyframes.at(-1)?.opacity ?? getComputedStyle(icon).opacity)
    }
    const readIcons = (): string => {
      // A button without both icons has no cross-fade state to read
      if (copyIcon === null || check === null) {
        return 'no button, copy icon or check'
      }
      return [
        readState(),
        opacityAtTheEnd(copyIcon),
        opacityAtTheEnd(check),
      ].join(' | ')
    }
    const restLabel = readLabel()
    let flashedLabel = ''
    let named: { readonly state: string; readonly icons: string } | null = null
    const statesWhileFlashing: string[] = []
    const noteTheOutcome = (label: string): void => {
      // The first words Blume flashes are the press's outcome
      if (flashedLabel === '' && label !== restLabel) {
        flashedLabel = label
      }
      // The page names the state once (`copied` or `failed`): its cross-fade is read at its end, in this same task
      if (named === null && element.hasAttribute('data-copy-state')) {
        named = { state: readState(), icons: readIcons() }
      }
    }
    const noteTheState = (label: string): void => {
      const state = readState()
      // Each state that stands while the label flashes is noted once: a check that goes before the words do blinks
      if (
        named !== null &&
        label !== restLabel &&
        statesWhileFlashing.at(-1) !== state
      ) {
        statesWhileFlashing.push(state)
      }
    }
    const confirmation = (): CopyConfirmation => ({
      label: flashedLabel,
      state: named?.state ?? 'at rest',
      icons: named?.icons ?? readIcons(),
      statesWhileFlashing,
    })
    const done = new Promise<CopyConfirmation>((resolve) => {
      const observer = new MutationObserver(() => {
        const label = readLabel()
        noteTheOutcome(label)
        noteTheState(label)
        // The flash ends when the label shows its own words again: no clock bounds the wait, since a loaded runner once
        // took longer than the 5 s bound this wait had to copy (#716)
        if (flashedLabel !== '' && label === restLabel) {
          observer.disconnect()
          resolve(confirmation())
        }
      })
      // The state's attribute and the label's words, which Blume changes on every press
      observer.observe(element, {
        attributes: true,
        attributeFilter: ['data-copy-state'],
        characterData: true,
        childList: true,
        subtree: true,
      })
    })
    return { done }
  })
}

/**
 * Clicks a "Copy page" button while an in-page observer watches its `data-copy-state` attribute, its label and its icon
 * transitions, and gives what the press showed once Blume's flash of the label has ended.
 *
 * @param button - The "Copy page" button locator.
 * @returns The flashed words, the state the page named, the icons at the end of the cross-fade and the states held
 *   while the label flashed.
 */
async function clickAndObserveCopy(button: Locator): Promise<CopyConfirmation> {
  const watcher = await armCopyConfirmation(button)
  try {
    await button.click()
    return await watcher.evaluate(async ({ done }) => done)
  } finally {
    await watcher.dispose()
  }
}

test('after a copy that landed, "Copy page" shows a check icon with "Copied!" in the place of its copy icon', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const copyButton = page.locator('[data-blume-copy-page]')
  // Scroll the button into view before clicking so scrolling past the stage does not consume Blume's 1.5 s flash
  await copyButton.scrollIntoViewIfNeeded()
  const atRest = await copyIcons(page)

  // Act
  const confirmed = await clickAndObserveCopy(copyButton)

  // Assert
  expect(atRest).toBe('at rest | 1 | 0')
  expect(confirmed.label).toBe('Copied!')
  expect(confirmed.state).toBe('copied')
  // The two icons cross-fade, so they are read where their fades end
  expect(confirmed.icons).toBe('copied | 0 | 1')
  // The check stands for as long as the label says "Copied!"
  expect(confirmed.statesWhileFlashing).toEqual(['copied'])
  await expect(
    page.locator('[data-blume-copy-page] [data-copy-check]'),
  ).toHaveAttribute('aria-hidden', 'true')
  // Blume resets the confirmation flash back to rest after 1.5 s
  await expect.poll(async () => copyIcons(page)).toBe('at rest | 1 | 0')
})

test('after a copy that failed, "Copy page" keeps its copy icon with "Copy failed" and shows no check', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.route('**/atlas/components/drawer.md', async (route) => {
    await route.fulfill({ status: 500, body: '' })
  })
  // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on
  // the wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
  await page.clock.install()
  await page.goto('/atlas/components/drawer')
  await holdThePageClock(page)
  const copyButton = page.locator('[data-blume-copy-page]')
  await copyButton.scrollIntoViewIfNeeded()

  // Act
  await copyButton.click()
  await expect(page.locator('[data-blume-copy-label]')).toHaveText(
    'Copy failed',
  )

  // Assert
  await expect.poll(async () => copyIcons(page)).toBe('failed | 1 | 0')
})

test('for a reader who asked for less motion the icons of "Copy page" swap at once, with no transition', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on
  // the wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
  await page.clock.install()
  await page.goto('/atlas/components/drawer')
  await holdThePageClock(page)

  // Act
  await page.locator('[data-blume-copy-page]').click()
  await expect(page.locator('[data-blume-copy-label]')).toHaveText('Copied!')
  const icons = await copyIcons(page)
  const durations = await page
    .locator('[data-blume-copy-page] > svg')
    .evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transitionDuration),
    )

  // Assert
  expect(icons).toBe('copied | 0 | 1')
  expect(durations).toEqual(['0s', '0s'])
})

test('a pill with an icon at its start has 14 px before the icon and 16 px after its words: the icon side is 2 px lighter', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')

  // Act
  const insets = await page.evaluate(() => {
    const pill = document.querySelector('[data-blume-copy-page]')
    const icon = pill?.querySelector('svg')
    // A page without the pill has nothing to measure
    if (!pill || !icon) {
      return null
    }
    const pillBox = pill.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(
      pill.querySelector('[data-blume-copy-label]') ?? pill,
    )
    const wordsBox = range.getBoundingClientRect()
    return {
      beforeIcon: Math.round(icon.getBoundingClientRect().left - pillBox.left),
      afterWords: Math.round(pillBox.right - wordsBox.right),
    }
  })

  // Assert
  expect(insets?.beforeIcon).toBe(14)
  // The label has the width of the longer words, so the words' own box may end a little before the pill's padding
  expect(insets?.afterWords).toBeGreaterThanOrEqual(16)
})

test('on a phone the pager keeps its arrows at 16 px, shows "Recognition rather than recall" whole and has no rule of the last row above its own', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/atlas/ux/microcopy')

  // Act
  const pager = await page.evaluate(() => {
    const links = [...document.querySelectorAll('a[class*="max-w-[48%]"]')]
    const title = (link: Element): Element | null =>
      link.querySelector('span.font-medium')
    const last = document.querySelector(
      '[data-entry-page] > section:last-child li:last-child',
    )
    return {
      arrows: links.map(
        (link) =>
          Math.round(
            (link.querySelector('svg')?.getBoundingClientRect().width ?? 0) *
              10,
          ) / 10,
      ),
      clipped: links.map((link) => {
        const words = title(link)
        return words ? words.scrollHeight > words.clientHeight + 1 : true
      }),
      lastRowRule: last ? getComputedStyle(last).borderBottomWidth : null,
    }
  })
  await context.close()

  // Assert
  expect(pager).toEqual({
    arrows: [16, 16],
    clipped: [false, false],
    lastRowRule: '0px',
  })
})

test('the names of "Also called" break between names, never inside one', async ({
  page,
}) => {
  // Arrange
  // The bulk action bar has five other names, which take two lines of the 466px column: an entry whose names fit one
  // line (Bottom navigation, since it lost its fourth name) would show no break at all, between names or inside one
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/bulk-action-bar')

  // Act
  const names = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.entry-name')]
    return {
      linesOfEachName: boxes.map((name) => {
        const range = document.createRange()
        range.selectNodeContents(name)
        return new Set(
          [...range.getClientRects()].map((box) => Math.round(box.top)),
        ).size
      }),
      linesOfTheList: new Set(
        boxes.map((name) => Math.round(name.getBoundingClientRect().top)),
      ).size,
    }
  })

  // Assert
  expect(names).toEqual({
    linesOfEachName: [1, 1, 1, 1, 1],
    linesOfTheList: 2,
  })
})

test('a press on a tab of the stage moves the strip and the tab mark in 240 ms or less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  // Each frame notes the durations of the animations a press starts: the strip's pictures and the tab's mark
  await page.evaluate(() => {
    const seen: number[] = []
    Reflect.set(window, 'seenDurations', seen)
    const sample = (): void => {
      // Each animation that runs at this frame
      for (const animation of document.getAnimations()) {
        const isOfTheSwitch =
          animation.id === 'entry-stage-tab' ||
          (animation.effect instanceof KeyframeEffect &&
            animation.effect.pseudoElement?.startsWith('::view-transition'))
        // Only the animations of the switch tell how long it takes
        if (isOfTheSwitch) {
          seen.push(Number(animation.effect?.getTiming().duration))
        }
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.locator('.stage-tab').nth(1).click()
  await expect
    .poll(async () =>
      page.evaluate(() => Number(Reflect.get(window, 'seenDurations').length)),
    )
    .toBeGreaterThan(0)
  const durations: number[] = await page.evaluate(() =>
    Reflect.get(window, 'seenDurations'),
  )

  // Assert
  expect(durations.length).toBeGreaterThan(0)
  expect(Math.max(...durations)).toBeLessThanOrEqual(240)
})

// A test for each entry, so that the entry that fails names itself
for (const address of [
  '/atlas/components/drawer',
  '/atlas/components/property-filter',
]) {
  test(`on a phone the accessibility tree of ${address} wraps: no line is cut and nothing scrolls sideways`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: PHONE,
      hasTouch: true,
    })
    const page = await context.newPage()
    await page.goto(address)
    await page
      .getByRole('button', { name: 'Accessibility tree' })
      .first()
      .click()
    const tree = page.locator('.stage-tree').filter({ visible: true })
    await expect(tree).toBeVisible()

    // Act
    const sizes = await tree.evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }))
    await context.close()

    // Assert
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth)
  })
}

test('inline code inside Checks items stays in column 2 instead of collapsing into the 24px numeral column', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const broken: string[] = []

  // Act
  // Inspect three entries known to carry hyphenated ARIA attributes in Checks
  for (const address of [
    '/atlas/components/data-grid',
    '/atlas/components/gauge',
    '/atlas/components/accordion',
  ]) {
    await page.goto(address)
    const findings = await page.evaluate(() => {
      const issues: string[] = []
      // Every inline code token in a check item must stand in column 2, past the 24px numeral column
      for (const code of document.querySelectorAll(
        '.first-screen-checks li code',
      )) {
        const li = code.closest('li')
        // A code element outside an li has no grid column to check
        if (!li) {
          continue
        }
        const liRect = li.getBoundingClientRect()
        const codeRect = code.getBoundingClientRect()
        // Any code span starting inside the 24px numeral track or squeezed to a vertical 1-char strip is a grid fault
        if (codeRect.left < liRect.left + 20 || codeRect.width < 30) {
          issues.push(
            `${code.textContent ?? ''}: leftOffset=${Math.round(codeRect.left - liRect.left)}px width=${Math.round(codeRect.width)}px`,
          )
        }
      }
      return issues
    })
    broken.push(...findings.map((finding) => `${address} ${finding}`))
  }

  // Assert
  expect(broken).toEqual([])
})

test('entry Read source titles stay capped to the 512px measure rather than overhanging Look for below', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/atlas/layout/f-pattern')

  // Act
  const widths = await page.evaluate(() =>
    [...document.querySelectorAll('.entry-source-title')].map((title) =>
      Math.round(title.getBoundingClientRect().width),
    ),
  )

  // Assert
  expect(widths.length).toBeGreaterThan(0)
  expect(Math.max(...widths)).toBeLessThanOrEqual(512)
})

test('documentation pages also swap the Copy page icon to a check on Copied!, starting from scale 0.25 and blur 4px', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/about')
  const restCheck = await page.evaluate(() => {
    const check = document.querySelector(
      '[data-blume-copy-page] [data-copy-check]',
    )
    // A page without the injected check icon cannot cross-fade
    if (!check) {
      return null
    }
    const style = getComputedStyle(check)
    return {
      opacity: style.opacity,
      scale: style.scale,
      filter: style.filter,
    }
  })

  const copyButton = page.locator('[data-blume-copy-page]').first()
  // Scroll the button into view before clicking so scrolling down the page does not consume Blume's 1.5 s flash
  await copyButton.scrollIntoViewIfNeeded()

  // Act
  const confirmed = await clickAndObserveCopy(copyButton)

  // Assert
  expect(restCheck).toEqual({
    opacity: '0',
    scale: '0.25',
    filter: 'blur(4px)',
  })
  expect(confirmed.label).toBe('Copied!')
  expect(confirmed.state).toBe('copied')
  expect(confirmed.icons).toBe('copied | 0 | 1')
  expect(confirmed.statesWhileFlashing).toEqual(['copied'])
  // Blume resets the confirmation flash back to rest after 1.5 s
  await expect.poll(async () => copyIcons(page)).toBe('at rest | 1 | 0')
})
