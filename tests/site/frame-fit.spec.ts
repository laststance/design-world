import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { WORD_JOINED_BY_HYPHENS } from '../../lib/code-spans.ts'

import { pagesInParts } from './built-pages.ts'
import { linesOf, readTitleLetters } from './name-lines.ts'

// The details of the site's own frame and pages that a scan of every page found wrong at a width: a row of pills that
// wrapped, cards that left one alone, a dot that began a line, an arrow that stood away from its title, a name cut or
// broken at a hyphen (DESIGN.md, "Section track", "Equal cards", "The opening of a front door", "Text and controls fit a
// phone", "Type", "The page tree").

/** A phone's window. */
const PHONE = { width: 390, height: 844 }

/** The three exhibitions. */
const EXHIBITIONS = [
  'easing-twelve-curves',
  'five-ways-to-wait',
  'liquid-glass-layer-by-layer',
] as const

/** The eight system pages. */
const SYSTEMS = [
  'airbnb',
  'apple-hig',
  'astryx',
  'atlassian-design-system',
  'bootstrap',
  'liquid-glass',
  'material-design',
  'primer',
] as const

/**
 * Opens a page in a window of a width, as a phone (a touch screen) at 390 and as a desktop window otherwise.
 *
 * @param browser - The project's browser.
 * @param width - The window's width.
 * @returns A page in a new context, which the caller closes with its context.
 */
async function pageAt(browser: Browser, width: number): Promise<Page> {
  const context = await browser.newContext({
    viewport: width === PHONE.width ? PHONE : { width, height: 900 },
    hasTouch: width === PHONE.width,
  })
  return context.newPage()
}

/** The pages with a section track: each exhibition and each system. */
const TRACK_PAGES = [
  ...EXHIBITIONS.map((slug) => `/exhibitions/${slug}`),
  ...SYSTEMS.map((slug) => `/systems/${slug}`),
]

// Each width and half of the pages, a test of its own, so that the width that fails names itself and no test runs near
// its time limit: the five widths in one test took 27.5 s of its 30 s on the iPhone (#1061), and the eleven pages at one
// width 25 s in Chromium in a whole run (#1165)
for (const { width, part } of [390, 640, 768, 1023, 1280].flatMap((each) =>
  pagesInParts(TRACK_PAGES, 6).map((half) => ({ width: each, part: half })),
)) {
  test(`at ${String(width)}px the pills of an exhibition and of a system stand in one capsule on one row, where loose pills wrapped to a second row from 640 to 1023px (${part.name})`, async ({
    browser,
  }) => {
    // Arrange
    const faults: string[] = []
    const page = await pageAt(browser, width)

    // Act
    // Each page of the exhibitions and the systems
    for (const address of part.addresses) {
      await page.goto(address)
      const track = await page.evaluate(() => {
        const element = document.querySelector('.section-track')
        // A page has one track
        if (!element) {
          return null
        }
        const pills = [...element.querySelectorAll('a.pill')]
        const boxes = pills.map((pill) => pill.getBoundingClientRect())
        return {
          rows: new Set(boxes.map((box) => Math.round(box.top))).size,
          ground: getComputedStyle(element).backgroundColor,
          pills: pills.length,
          // A pill that begins before the pill before it ends stands over it
          overlaps: boxes.filter(
            (box, index) =>
              index > 0 && box.left < (boxes[index - 1]?.right ?? 0) - 0.5,
          ).length,
        }
      })
      // A page with no track is a fault of its own
      if (track === null) {
        faults.push(`${address} at ${width}: no track`)
      } else if (
        track.rows !== 1 ||
        track.overlaps !== 0 ||
        track.ground === 'rgba(0, 0, 0, 0)'
      ) {
        faults.push(
          `${address} at ${width}: ${track.rows} rows, ${track.overlaps} overlaps, ground ${track.ground}`,
        )
      }
    }
    await page.context().close()

    // Assert
    expect(faults).toEqual([])
  })
}

// Each width, a test of its own: the three widths in one test ran out of its 30 s in Chromium in a whole run (#1165)
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)}px the principles and the tokens of every system stand in rows of equal cards: no card is alone on the last row`, async ({
    browser,
  }) => {
    // Arrange
    const lone: string[] = []
    const page = await pageAt(browser, width)

    // Act
    // Each system page
    for (const slug of SYSTEMS) {
      await page.goto(`/systems/${slug}`)
      const sets = await page.evaluate(() =>
        [...document.querySelectorAll('.system-cards')].map((list) => {
          const rows = new Map<number, number>()
          // Each card of a list stands in the row that shares its top
          for (const card of list.children) {
            const top = Math.round(card.getBoundingClientRect().top)
            rows.set(top, (rows.get(top) ?? 0) + 1)
          }
          return [...rows.entries()]
            .toSorted(([first], [second]) => first - second)
            .map(([, count]) => count)
        }),
      )
      // Each list of cards on the page
      for (const counts of sets) {
        const last = counts.at(-1)
        // A last row with one card, while a row above holds more, is the fault
        if (counts.length > 1 && last === 1 && (counts[0] ?? 0) > 1) {
          lone.push(`${slug} at ${width}: ${counts.join('+')}`)
        }
      }
    }
    await page.context().close()

    // Assert
    expect(lone).toEqual([])
  })
}

test('on a phone the facts of a system page stand one to a line with no dot, where a dot began the second line', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  const addresses = [
    '/',
    '/atlas',
    '/decisions/drawer-over-or-beside',
    ...SYSTEMS.map((slug) => `/systems/${slug}`),
  ]
  const dotsAtLineStarts: string[] = []

  // Act
  for (const address of addresses) {
    await page.goto(address)
    const starts = await page.evaluate(() => {
      const facts = [...document.querySelectorAll('.page-facts > li')]
      const firstOfRow = new Map<number, Element>()
      // Each fact is a row of its own, or shares the row of the one before it
      for (const fact of facts) {
        const top = Math.round(fact.getBoundingClientRect().top)
        // The first fact of a row is the one a dot must not lead
        if (!firstOfRow.has(top)) {
          firstOfRow.set(top, fact)
        }
      }
      // A dot stands before every fact that a dot is drawn for; the first of a line must have none
      return [...firstOfRow.values()]
        .filter((fact) => getComputedStyle(fact, '::before').content !== 'none')
        .filter((fact) => fact !== facts[0])
        .map((fact) => fact.textContent)
    })
    // A page with a dot at the start of a line is a fault
    if (starts.length > 0) {
      dotsAtLineStarts.push(`${address}: ${starts.join(', ')}`)
    }
  }
  await page.context().close()

  // Assert
  expect(dotsAtLineStarts).toEqual([])
})

test('on a phone no row of the Galleries page joins two facts with a dot: the site of a gallery is a line of its own', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  await page.goto('/galleries')

  // Act
  const joined = await page.evaluate(() =>
    [...document.querySelectorAll('.link-rows > li > p')]
      .map((line) => line.textContent ?? '')
      .filter((text) => text.includes('·')),
  )
  const sites = await page.evaluate(() =>
    [...document.querySelectorAll('.link-rows > li > p.meta')].map(
      (line) => line.textContent,
    ),
  )
  await page.context().close()

  // Assert
  expect(joined).toEqual([])
  expect(sites).toContain('web-motion-catalog.com')
  expect(sites).toContain('component.gallery')
})

test('on a phone the arrow of a source title follows its last word on the same line, a space away, and the link is a 44px target', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  const faults: string[] = []

  // Act
  for (const address of [
    '/atlas/components/progress-ring',
    '/atlas/devices/mobile-first',
    '/atlas/interactions/affordance',
  ]) {
    await page.goto(address)
    const titles = await page.evaluate(() =>
      [...document.querySelectorAll('a.entry-source-title')].map((link) => {
        const arrow = link.querySelector('span[aria-hidden="true"]')
        const textNodes = [...link.childNodes].filter(
          (node): node is Text =>
            node instanceof Text && (node.data.trim() ?? '') !== '',
        )
        const text = textNodes.at(-1)
        // A title always has words and an arrow
        if (!arrow || !text) {
          return null
        }
        const range = document.createRange()
        range.setStart(text, text.data.trimEnd().length - 1)
        range.setEnd(text, text.data.trimEnd().length)
        const lastLetter = range.getBoundingClientRect()
        // The arrow's own glyph: its span begins with the no-break space that parts it from the last word
        const arrowText = arrow.firstChild
        // An arrow is a span that holds a text node
        if (!(arrowText instanceof Text)) {
          return null
        }
        const glyph = document.createRange()
        glyph.setStart(arrowText, arrowText.data.length - 1)
        glyph.setEnd(arrowText, arrowText.data.length)
        const arrowBox = glyph.getBoundingClientRect()
        const linkBox = link.getBoundingClientRect()
        return {
          title: text.data.trim(),
          sameLine:
            Math.abs(arrowBox.top - lastLetter.top) < lastLetter.height / 2,
          gap: Math.round(arrowBox.left - lastLetter.right),
          height: Math.round(linkBox.height),
          width: Math.round(linkBox.width),
        }
      }),
    )
    // Each title of the Read and See rows
    for (const title of titles) {
      // A title with no arrow is a fault of its own
      if (title === null) {
        faults.push(`${address}: a title with no arrow`)
      } else if (
        !title.sameLine ||
        title.gap < 3 ||
        title.gap > 12 ||
        title.height < 44 ||
        title.width < 44
      ) {
        faults.push(`${address}: ${JSON.stringify(title)}`)
      }
    }
  }
  await page.context().close()

  // Assert
  expect(faults).toEqual([])
})

test('the row of the page on screen shows its name whole in the page tree: "Recognition rather than recall" is not ended in an ellipsis', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const faults: string[] = []

  // Act
  for (const address of [
    '/atlas/ux/recognition-over-recall',
    '/atlas/ux/aesthetic-usability-effect',
  ]) {
    await page.goto(address)
    const row = await page.evaluate(() => {
      // The tree is in the page twice (the sidebar and the menu); at 1280 the sidebar's row is the one that takes room
      const link = [
        ...document.querySelectorAll(
          '[data-blume-nav-tree] a[aria-current="page"]',
        ),
      ].find((row) => row.getClientRects().length > 0)
      // A page of the build has its row in the tree
      if (!link) {
        return null
      }
      const range = document.createRange()
      range.selectNodeContents(link)
      const linkBox = link.getBoundingClientRect()
      return {
        name: link.textContent?.trim(),
        // Every line of the name lies inside the row: clipped text would reach past its end
        reachesPast: Math.round(
          Math.max(...[...range.getClientRects()].map((box) => box.right)) -
            linkBox.right,
        ),
        // A name that does not fit the row's width is cut by it: its content is wider than the row
        isClipped: link.scrollWidth > link.clientWidth,
      }
    })
    // A row cut by the row's end, or with an ellipsis, is a fault
    if (row === null || row.reachesPast > 0 || row.isClipped) {
      faults.push(`${address}: ${JSON.stringify(row)}`)
    }
  }

  // Assert
  expect(faults).toEqual([])
})

/** The Ornament entry's Read title, one long name of code, with the arrow the page joins to its last word. */
const ORNAMENT_TITLE =
  'ornament(visibility:attachmentAnchor:contentAlignment:ornament:)\u00a0↗'

/** A mark of a name of code, which may end a line of it. */
const ENDS_IN_A_MARK = /[(:.,]$/u

// Each width a reader gives the page, the stage's window and a phone's to a laptop's
for (const width of [342, 390, 768, 1280]) {
  test(`at ${String(width)}px the Ornament entry's API name breaks only after one of its own marks, every word of it whole, and its last line holds its last label with its arrow (#1089)`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/atlas/components/ornament')
    await page.evaluate(async () => {
      await document.fonts.ready
    })

    // Act
    const lines = linesOf(await page.evaluate(readTitleLetters, 'ornament('))

    // Assert
    // The read found the title, every line but the last ends in a mark, and the last holds a word with the arrow
    expect(lines.join('')).toBe(ORNAMENT_TITLE)
    expect(lines.slice(0, -1).every((line) => ENDS_IN_A_MARK.test(line))).toBe(
      true,
    )
    expect(lines.at(-1)).toMatch(/[a-z]+:\)\u00a0↗$/u)
    await page.context().close()
  })
}

/** The entries whose definition holds a CSS name with a hyphen that a phone broke (#1103), each with the name. */
const DEFINITIONS_WITH_NAMES = [
  ['/atlas/motion/reduced-motion', 'prefers-reduced-motion'],
  ['/atlas/devices/dark-mode-system-setting', 'prefers-color-scheme'],
  ['/atlas/devices/viewport-meta', 'device-width'],
  ['/atlas/color/accent-color', 'accent-color'],
  ['/atlas/accessibility/focus-visible', ':focus-visible'],
  ['/atlas/color/outline-color', 'outline-color'],
] as const

/**
 * The lists of entries whose definitions a phone broke at a hyphen (#1106), each with a word of it: areas' indexes, the
 * two exhibitions that touch Reduced motion and a pick whose parts it is among.
 */
const LISTS_WITH_NAMES = [
  ['/atlas/motion', 'prefers-reduced-motion'],
  ['/atlas/devices', 'prefers-color-scheme'],
  ['/atlas/color', 'accent-color'],
  ['/atlas/accessibility', ':focus-visible'],
  ['/atlas/layout', 'bottom-right'],
  ['/atlas/typography', 'right-to-left'],
  ['/exhibitions/easing-twelve-curves', 'prefers-reduced-motion'],
  ['/exhibitions/five-ways-to-wait', 'prefers-reduced-motion'],
  [
    '/galleries/picks/motion-that-explains-where-a-thing-went',
    'prefers-reduced-motion',
  ],
] as const

/** The pages whose headings of one word Firefox cut on a touch screen (#1105), each with one of them. */
const PAGES_WITH_ONE_WORD_HEADINGS = [
  ['/agents', 'Addresses'],
  ['/galleries', 'Galleries'],
  ['/exhibitions/five-ways-to-wait', 'Choosing'],
  ['/exhibitions/liquid-glass-layer-by-layer', 'Layers'],
] as const

/** What to read of a page: the parts a selector names, and the words of them a pattern finds. */
interface WordsToRead {
  readonly selector: string
  readonly pattern: string
}

/** What a page's read found: the words read, each word a line breaks inside, and each mark a line parts from its word. */
interface WordsRead {
  read: string[]
  broken: string[]
  parted: string[]
}

/**
 * Reads, in the page, every word that the pattern finds in the parts that the selector names: each word a line breaks
 * inside, and each full stop, comma or closing mark right after a word that stands on another line than the word's end
 * (a line may break beside an inline block even before a full stop). It runs in the page, so it uses nothing outside
 * itself.
 *
 * @param words - The parts and the pattern of their words.
 * @returns The words read, the broken ones and the parted marks.
 */
function wordsReadIn({ selector, pattern }: WordsToRead): WordsRead {
  const found: WordsRead = { read: [], broken: [], parted: [] }
  // The tops of the lines that hold the characters from start to end of a text
  const topsOf = (node: Text, start: number, end: number): Set<number> => {
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, end)
    return new Set(
      Array.from(range.getClientRects())
        .filter((box) => box.width > 0)
        .map((box) => Math.round(box.top)),
    )
  }
  // A word's own faults: broken inside, or parted from the mark after it (in its text, or first in the next text)
  const readWord = (
    node: Text,
    next: Text | undefined,
    word: RegExpMatchArray,
  ): void => {
    const start = word.index ?? 0
    const end = start + word[0].length
    const markText = end < node.data.length ? node : next
    const markIndex = markText === node ? end : 0
    const mark = markText?.data.charAt(markIndex) ?? ''
    const markTops =
      markText !== undefined && /[.,;:!?)\]"”’]/u.test(mark)
        ? topsOf(markText, markIndex, markIndex + 1)
        : new Set<number>()
    const lastTops = topsOf(node, end - 1, end)
    found.read.push(word[0])
    found.broken.push(...(topsOf(node, start, end).size > 1 ? [word[0]] : []))
    found.parted.push(
      ...([...markTops].some((top) => !lastTops.has(top))
        ? [`${word[0]}${mark}`]
        : []),
    )
  }
  // Each part the selector names, its texts in order, and each word of them that the pattern finds
  for (const part of document.querySelectorAll(selector)) {
    const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
    const texts: Text[] = []
    // Each text of the part
    for (
      let node = walker.nextNode();
      node instanceof Text;
      node = walker.nextNode()
    ) {
      texts.push(node)
    }
    texts.forEach((node, place) => {
      // Each word the pattern finds in the text
      for (const word of node.data.matchAll(new RegExp(pattern, 'giu'))) {
        readWord(node, texts[place + 1], word)
      }
    })
  }
  return found
}

/**
 * Opens each page in a window of the width with a touch screen, and names each word of the parts to read that a line
 * breaks inside or parts from the mark after it, and each page whose parts do not hold its word.
 *
 * @param browser - The project's browser.
 * @param width - The window's width in CSS px.
 * @param pages - The pages to open, each with a word its parts hold.
 * @param words - The parts and the pattern of their words.
 * @returns One fault for each broken word, each parted mark and each page whose word was not read.
 */
async function faultsOfWords(
  browser: Browser,
  width: number,
  pages: readonly (readonly [string, string])[],
  words: WordsToRead,
): Promise<string[]> {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  const faults: string[] = []
  // Each page, read once its fonts have come
  for (const [address, word] of pages) {
    await page.goto(address)
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    const { read, broken, parted } = await page.evaluate(wordsReadIn, words)
    faults.push(
      ...broken.map((cut) => `${address}: "${cut}" breaks inside`),
      ...parted.map((pair) => `${address}: "${pair}" parts from its mark`),
      ...(read.includes(word) ? [] : [`${address}: no "${word}" to read`]),
    )
  }
  await context.close()
  return faults
}

test('the read of words in a line names a word that a line breaks inside and a full stop that a line parts from its word, and nothing where both stand whole (nsw-cr-6)', async ({
  page,
}) => {
  // Arrange
  await page.setContent(
    [
      '<p class="whole">The outline-color. property</p>',
      '<p class="parted">The outline-color<br>. property</p>',
      '<p class="broken" style="width: 5ch">outline-color</p>',
    ].join(''),
  )
  const pattern = WORD_JOINED_BY_HYPHENS.source

  // Act
  const found = [
    await page.evaluate(wordsReadIn, { selector: '.whole', pattern }),
    await page.evaluate(wordsReadIn, { selector: '.parted', pattern }),
    await page.evaluate(wordsReadIn, { selector: '.broken', pattern }),
  ]

  // Assert
  expect(found).toEqual([
    { read: ['outline-color'], broken: [], parted: [] },
    { read: ['outline-color'], broken: [], parted: ['outline-color.'] },
    { read: ['outline-color'], broken: ['outline-color'], parted: [] },
  ])
})

// Each width of a phone, from the stage's window to the phone's own
for (const width of [342, 360, 375, 390]) {
  test(`at ${String(width)}px no word joined by hyphens of an entry's definition breaks at its hyphen or parts from its full stop, prefers-reduced-motion and the five other CSS names of #1103 included`, async ({
    browser,
  }) => {
    // Arrange
    const definition = {
      selector: '#blume-content article > h1 + p.text-lg',
      pattern: WORD_JOINED_BY_HYPHENS.source,
    }

    // Act
    const faults = await faultsOfWords(
      browser,
      width,
      DEFINITIONS_WITH_NAMES,
      definition,
    )

    // Assert
    expect(faults).toEqual([])
  })

  test(`at ${String(width)}px no word joined by hyphens of a definition in a list of entries breaks at its hyphen or parts from its full stop: an area's index, an exhibition's entries and a pick's parts (#1106)`, async ({
    browser,
  }) => {
    // Arrange
    const definitionsOfAList = {
      selector: '.link-rows li > p, .entry-variant .entry-used-for',
      pattern: WORD_JOINED_BY_HYPHENS.source,
    }

    // Act
    const faults = await faultsOfWords(
      browser,
      width,
      LISTS_WITH_NAMES,
      definitionsOfAList,
    )

    // Assert
    expect(faults).toEqual([])
  })
}

// The two widths of a phone that #1105 names
for (const width of [342, 390]) {
  test(`at ${String(width)}px with a touch screen no heading of an article breaks inside a word: "Addresses" on /agents and "Galleries" on /galleries stand whole (#1105)`, async ({
    browser,
  }) => {
    // Arrange
    const headings = {
      selector: '#blume-content article :is(h2, h3) .blume-heading-anchor',
      pattern: '\\S+',
    }

    // Act
    const faults = await faultsOfWords(
      browser,
      width,
      PAGES_WITH_ONE_WORD_HEADINGS,
      headings,
    )

    // Assert
    expect(faults).toEqual([])
  })
}

test('a name with a hyphen in the page headline stays whole where it fits: "Hide-on-scroll" and "Aesthetic-usability" are not broken at their hyphen on a phone', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  const linesOf = async (address: string): Promise<string[]> => {
    await page.goto(address)
    return page.evaluate(() => {
      const headline = document.querySelector('#blume-content article > h1')
      const text = headline?.firstChild
      // The headline is one text node
      if (!(text instanceof Text)) {
        return []
      }
      const range = document.createRange()
      const linesByTop = new Map<number, string>()
      // Each letter of the headline sits on a line
      for (let index = 0; index < text.data.length; index += 1) {
        range.setStart(text, index)
        range.setEnd(text, index + 1)
        const top = Math.round(range.getBoundingClientRect().top)
        // A line is the letters that share a top
        linesByTop.set(top, (linesByTop.get(top) ?? '') + text.data[index])
      }
      return [...linesByTop.entries()]
        .toSorted(([first], [second]) => first - second)
        .map(([, line]) => line.trim())
    })
  }

  // Act
  const hideOnScroll = await linesOf('/atlas/motion/hide-on-scroll-header')
  const aesthetic = await linesOf('/atlas/ux/aesthetic-usability-effect')
  await page.context().close()

  // Assert
  expect(hideOnScroll).toEqual(['Hide-on-scroll', 'header'])
  expect(aesthetic).toEqual(['Aesthetic-usability', 'effect'])
})

// One test for each of the three windows
for (const width of [480, 900, 1280] as const) {
  test(`at ${width}px a command's name in a sentence of the Changelog stays on one line, not broken at its hyphens`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    await page.goto('/changelog')

    // Act
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('article p code')].map((name) => {
        const range = document.createRange()
        range.selectNodeContents(name)
        return {
          name: name.textContent,
          lines: new Set(
            [...range.getClientRects()].map((box) => Math.round(box.top)),
          ).size,
        }
      }),
    )
    await page.context().close()

    // Assert
    expect(names.map(({ name }) => name)).toContain(
      '/make-interfaces-feel-better',
    )
    expect(names.filter(({ lines }) => lines !== 1)).toEqual([])
  })
}

test('on a phone the address of a file on "For agents" breaks between folders and keeps "drawer.json" whole', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  await page.goto('/agents')

  // Act
  const lines = await page.evaluate(() => {
    const title = [...document.querySelectorAll('.row-title')].find((row) =>
      row.textContent?.endsWith('components/drawer.json'),
    )
    // The address's last part is a text node of its own, before the break opportunity that follows each part
    const file = [...(title?.childNodes ?? [])]
      .filter((node): node is Text => node instanceof Text)
      .at(-1)
    // The address's last part is a text node
    if (!file) {
      return null
    }
    const range = document.createRange()
    range.selectNodeContents(file)
    return {
      file: file.data,
      lines: new Set(
        [...range.getClientRects()].map((box) => Math.round(box.top)),
      ).size,
    }
  })
  await page.context().close()

  // Assert
  expect(lines).toEqual({ file: 'drawer.json', lines: 1 })
})

// protects=a section track that holds pills out of sight says so with a fade at that edge, in the very frame it moves
// there, with no script to answer the scroll a frame late (#611; pr339-vl-101, pr339-wd-101: pills past the capsule's
// edge with nothing to say so); fails_when=an edge that holds pills shows no fade where no script runs, or a fade lies
// over the first pill at rest, over the last one at the end, or over a track whose pills all fit; no_claim=the keyboard's
// reveal of a pill, which the next test reads
test('on a phone a section track draws its fade at each edge that holds pills out of sight, with no script to mark it, and where every pill fits it draws none', async ({
  browser,
}) => {
  // Arrange
  const readFades = async (
    page: Page,
  ): Promise<{ before: string; after: string }> =>
    page.locator('.section-track').evaluate((track) => ({
      before: getComputedStyle(track, '::before').opacity,
      after: getComputedStyle(track, '::after').opacity,
    }))
  const phoneContext = await browser.newContext({
    viewport: PHONE,
    hasTouch: true,
    javaScriptEnabled: false,
  })
  const phone = await phoneContext.newPage()
  const faults: string[] = []

  // Act
  // Each page whose track is wider than a phone
  for (const address of [
    '/systems/material-design',
    '/exhibitions/easing-twelve-curves',
  ]) {
    await phone.goto(address)
    await expect
      .poll(async () => readFades(phone))
      .toEqual({ before: '0', after: '1' })
    const atStart = await readFades(phone)
    await phone.locator('.section-track').evaluate((track) => {
      track.scrollTo({ left: track.scrollWidth, behavior: 'instant' })
    })
    await expect
      .poll(async () => readFades(phone))
      .toEqual({ before: '1', after: '0' })
    const atEnd = await readFades(phone)
    // At the start only the end holds more, and at the end only the start does
    faults.push(
      ...(atStart.before === '0' && atStart.after === '1'
        ? []
        : [`${address} at the start: ${JSON.stringify(atStart)}`]),
      ...(atEnd.before === '1' && atEnd.after === '0'
        ? []
        : [`${address} at the end: ${JSON.stringify(atEnd)}`]),
    )
  }
  await phoneContext.close()
  const desktop = await pageAt(browser, 1280)
  await desktop.goto('/exhibitions/easing-twelve-curves')
  await expect(desktop.locator('.section-track')).toBeVisible()
  const wide = await readFades(desktop)
  await desktop.context().close()

  // Assert
  expect(faults).toEqual([])
  expect(wide).toEqual({ before: '0', after: '0' })
})

// One test for each of the two windows
for (const width of [PHONE.width, 1280] as const) {
  test(`at ${String(width)}px the link pills of a system page keep a space before their arrow, where "Material Design 3↗" touched it`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    await page.goto('/systems/material-design')

    // Act
    const pills = await page.evaluate(() =>
      [...document.querySelectorAll('.system-opening-links a.pill')].map(
        (pill) => {
          const arrow = pill.querySelector('span[aria-hidden="true"]')
          const words = [...pill.childNodes].find(
            (node): node is Text =>
              node instanceof Text && node.data.trim() !== '',
          )
          const glyph = arrow?.firstChild
          // A pill has words and an arrow
          if (!arrow || !words || !(glyph instanceof Text)) {
            return null
          }
          const lastLetter = document.createRange()
          lastLetter.setStart(words, words.data.trimEnd().length - 1)
          lastLetter.setEnd(words, words.data.trimEnd().length)
          const arrowGlyph = document.createRange()
          arrowGlyph.setStart(glyph, glyph.data.length - 1)
          arrowGlyph.setEnd(glyph, glyph.data.length)
          return {
            words: words.data.trim(),
            gap: Math.round(
              arrowGlyph.getBoundingClientRect().left -
                lastLetter.getBoundingClientRect().right,
            ),
          }
        },
      ),
    )
    await page.context().close()

    // Assert
    expect(pills).toHaveLength(3)
    expect(
      pills.filter((pill) => pill === null || pill.gap < 3 || pill.gap > 12),
    ).toEqual([])
  })
}

// One test for each of the two windows
for (const width of [PHONE.width, 1280] as const) {
  test(`at ${String(width)}px the rule under each row of a section's list ends where the section's own rule ends: a pick's "In the Atlas" and an entry's Decisions`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    const faults: string[] = []

    // Act
    // A pick's list of parts, and the decisions of an entry
    for (const [address, section, row] of [
      ['/galleries/picks/command-palettes', '#in-the-atlas', '.link-rows > li'],
      ['/atlas/components/drawer', '#decisions', '.entry-decision'],
    ] as const) {
      await page.goto(address)
      const edges = await page.evaluate(
        ({ sectionSelector, rowSelector }) => {
          const head = document
            .querySelector(sectionSelector)
            ?.closest('section')
            ?.querySelector('.entry-section-head')
          // The page has the section
          if (!head) {
            return null
          }
          const headBox = head.getBoundingClientRect()
          return {
            head: [Math.round(headBox.left), Math.round(headBox.right)],
            // The last row above the pager has no rule of its own: the pager draws one
            rules: [
              ...(head.closest('section')?.querySelectorAll(rowSelector) ?? []),
            ]
              .filter(
                (item) => getComputedStyle(item, '::before').content !== 'none',
              )
              .map((item) => {
                const box = item.getBoundingClientRect()
                const rule = getComputedStyle(item, '::before')
                const left = box.left + Number.parseFloat(rule.left)
                return [
                  Math.round(left),
                  Math.round(left + Number.parseFloat(rule.width)),
                ]
              }),
          }
        },
        { sectionSelector: section, rowSelector: row },
      )
      // A page with no such section is a fault of its own
      if (edges === null) {
        faults.push(`${address}: no ${section}`)
        continue
      }
      faults.push(
        ...edges.rules
          .filter(
            ([left, right]) =>
              left !== edges.head[0] || right !== edges.head[1],
          )
          .map(
            (rule) =>
              `${address}: a rule from ${String(rule[0])} to ${String(rule[1])} against the head's ${edges.head.join(' to ')}`,
          ),
      )
      // A list with no row would pass on nothing
      if (edges.rules.length === 0) {
        faults.push(`${address}: no row in ${section}`)
      }
    }
    await page.context().close()

    // Assert
    expect(faults).toEqual([])
  })
}

// One test for each of the two windows where the cards of the twelve curves stand in rows
for (const width of [768, 1280] as const) {
  test(`at ${String(width)}px the Play buttons of the twelve curves stand at one height in each row of cards, whatever their words take`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    await page.goto('/exhibitions/easing-twelve-curves')
    await expect(page.locator('[data-curve]')).toHaveCount(12)

    // Act
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll('[data-curve]')].map((card) => ({
        top: Math.round(card.getBoundingClientRect().top),
        bottom: Math.round(card.getBoundingClientRect().bottom),
        play: Math.round(
          card.querySelector('button')?.getBoundingClientRect().bottom ?? 0,
        ),
      })),
    )
    await page.context().close()
    // Each row is the cards that share a top
    const rows = Map.groupBy(cards, ({ top }) => top)

    // Assert
    expect(rows.size).toBeGreaterThan(1)
    expect(
      [...rows.values()].filter(
        (row) => new Set(row.map(({ play, bottom }) => bottom - play)).size > 1,
      ),
    ).toEqual([])
  })
}

test('on a phone a CSS name in the exhibition and the model id on the Licence stay whole on one line, where "cubic-" stood over "bezier(…)" and "potion-" over "multilingual-128M"', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  const namesOn = async (
    address: string,
  ): Promise<{ name: string | null; lines: number }[]> => {
    await page.goto(address)
    return page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'article code, .entry-look-for code, .exhibition-piece-try code',
        ),
      ].map((name) => {
        const range = document.createRange()
        range.selectNodeContents(name)
        return {
          name: name.textContent,
          lines: new Set(
            [...range.getClientRects()].map((box) => Math.round(box.top)),
          ).size,
        }
      }),
    )
  }

  // Act
  const exhibition = await namesOn('/exhibitions/easing-twelve-curves')
  const licence = await namesOn('/licence')
  await page.context().close()

  // Assert
  expect(exhibition.map(({ name }) => name)).toEqual(
    expect.arrayContaining([
      'ease-in',
      'ease-out',
      'cubic-bezier(0.16, 1, 0.3, 1)',
    ]),
  )
  expect(licence.map(({ name }) => name)).toContain('potion-multilingual-128M')
  expect(
    [...exhibition, ...licence].filter(({ lines }) => lines !== 1),
  ).toEqual([])
})

// Check both phone and desktop widths for Licence link-row rule alignment
for (const width of [PHONE.width, 1280] as const) {
  test(`at ${String(width)}px the Licence link rows’ rules align with the pager’s rule width`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    await page.goto('/licence')

    // Act
    const edges = await page.evaluate(() => {
      const pager = document
        .querySelector('nav[aria-label="Pagination"]')
        ?.getBoundingClientRect()
      const list = document.querySelector('.link-rows')
      // Both pager and link rows must be drawn on /licence
      if (!pager || !list) {
        return null
      }
      const ruleEdgesOf = (element: Element): [number, number] | null => {
        const rule = getComputedStyle(element, '::before')
        // Hidden pseudo-elements draw no rule
        if (rule.content === 'none') {
          return null
        }
        const box = element.getBoundingClientRect()
        const left = box.left + Number.parseFloat(rule.left)
        return [
          Math.round(left),
          Math.round(left + Number.parseFloat(rule.width)),
        ]
      }
      return {
        pager: [Math.round(pager.left), Math.round(pager.right)],
        topRule: ruleEdgesOf(list),
        rowRules: [...list.querySelectorAll(':scope > li')]
          .map(ruleEdgesOf)
          .filter((pair): pair is [number, number] => pair !== null),
      }
    })
    await page.context().close()

    // Assert
    expect(edges).not.toBeNull()
    expect(edges?.topRule).toEqual(edges?.pager)
    expect(edges?.rowRules.length).toBeGreaterThan(0)
    expect(
      edges?.rowRules.filter(
        ([left, right]) => left !== edges.pager[0] || right !== edges.pager[1],
      ),
    ).toEqual([])
  })
}

/**
 * Gives each pill of a page's section track the focus in turn, as Tab does, and lists the pills that stand under a fade
 * drawn at an edge of the track in the frame the browser draws next, where a reader sees the focus: WebKit ties a fade to
 * the track's scroll only as it draws, so a read in the task of the focus's own scroll met the end fade of the place the
 * track had (#774: "Read" under a fade at full opacity, one frame before it was gone).
 *
 * @param page - The page, its track's fades in place.
 * @returns A line for each pill that stands under a drawn fade, with its words; none when every pill stands clear.
 */
async function pillsUnderTheFades(page: Page): Promise<string[]> {
  const track = page.locator('.section-track')
  const pills = track.locator('a.pill')
  const count = await pills.count()
  const clipped: string[] = []
  // Focus every pill in order as keyboard Tab navigation does and verify each pill sits clear of any active edge fade
  for (let index = 0; index < count; index += 1) {
    await pills.nth(index).focus()
    const check = await track.evaluate(async (element, pillIndex) => {
      // The frame the browser draws once the focus has moved, and the one after it
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      })
      const target = element.querySelectorAll('a.pill')[pillIndex]
      // Every pill index in range exists
      if (!target) {
        return null
      }
      const trackBox = element.getBoundingClientRect()
      const innerLeft = trackBox.left + element.clientLeft
      const innerRight = innerLeft + element.clientWidth
      const pillBox = target.getBoundingClientRect()
      // A fade that is drawn at an edge, however little of it, is one a pill must clear, over the fade's whole width
      const drawnFadeWidth = (side: '::before' | '::after'): number => {
        const fade = getComputedStyle(element, side)
        return fade.opacity === '0' ? 0 : Number.parseFloat(fade.width)
      }
      const clearLeft = innerLeft + drawnFadeWidth('::before')
      const clearRight = innerRight - drawnFadeWidth('::after')
      return {
        label: target.textContent.trim(),
        clipsStart: pillBox.left < clearLeft - 1,
        clipsEnd: pillBox.right > clearRight + 1,
      }
    }, index)
    // Record any pill still sitting under an active edge fade
    if (!check || check.clipsStart || check.clipsEnd) {
      clipped.push(JSON.stringify(check))
    }
  }
  return clipped
}

test('a scrolling section track covers its inner borders with edge fades and scrolls keyboard-focused pills clear of those fades', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  await page.goto('/exhibitions/easing-twelve-curves')

  // Act
  const track = page.locator('.section-track')
  await expect
    .poll(async () =>
      track.evaluate((element) => getComputedStyle(element, '::after').opacity),
    )
    .toBe('1')
  const fadeCoverage = await track.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const before = getComputedStyle(element, '::before')
    const after = getComputedStyle(element, '::after')
    const style = getComputedStyle(element)
    return {
      paddingLeft: Number.parseFloat(style.paddingLeft),
      paddingRight: Number.parseFloat(style.paddingRight),
      beforeLeft: Number.parseFloat(before.left),
      afterRight: Number.parseFloat(after.right),
      trackWidth: Math.round(box.width),
    }
  })
  const clipped = await pillsUnderTheFades(page)
  await page.context().close()

  // Assert
  expect(fadeCoverage.paddingLeft).toBe(0)
  expect(fadeCoverage.paddingRight).toBe(0)
  expect(fadeCoverage.beforeLeft).toBe(0)
  expect(fadeCoverage.afterRight).toBe(0)
  expect(clipped).toEqual([])
})

// protects=the test above sees a pill that the keyboard leaves under a fade; fails_when=a track that neither scrolls a
// focused pill clear (no `installSectionTracks`, no `scroll-padding-inline`) reads as clear; no_claim=the fades' own place
test('a section track built wrong, which scrolls no focused pill clear of its fades, leaves a pill the keyboard reaches under a fade', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  // The site's script never hears the focus move, and the track keeps no room before its edges
  await page.addInitScript(() => {
    window.addEventListener(
      'focusin',
      (event) => {
        event.stopPropagation()
      },
      { capture: true },
    )
  })
  await page.goto('/exhibitions/easing-twelve-curves')
  await page.addStyleTag({
    content: '.section-track { scroll-padding-inline: 0 !important; }',
  })
  const track = page.locator('.section-track')
  await expect
    .poll(async () =>
      track.evaluate((element) => getComputedStyle(element, '::after').opacity),
    )
    .toBe('1')

  // Act
  const clipped = await pillsUnderTheFades(page)
  await page.context().close()

  // Assert
  expect(clipped).not.toEqual([])
})

test('inline code stays attached to trailing punctuation on For agents and Changelog, and entry prose keeps CSS names and figure units whole', async ({
  browser,
}) => {
  // Arrange
  const phone = await pageAt(browser, PHONE.width)
  const tablet = await pageAt(browser, 768)
  const detachedPunctuation: string[] = []

  // Act
  for (const address of ['/agents', '/changelog']) {
    await phone.goto(address)
    const wrapped = await phone.evaluate(() =>
      [...document.querySelectorAll('.code-punct')].flatMap((wrapper) => {
        const code = wrapper.querySelector('code')
        const tail = code?.nextSibling
        // Every `.code-punct` holds a code span followed by its punctuation text node
        if (!code || !(tail instanceof Text)) {
          return []
        }
        const codeBox = code.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(tail)
        const punctBox = range.getClientRects()[0]
        return !punctBox || Math.abs(punctBox.top - codeBox.top) > 6
          ? [`${wrapper.textContent}`]
          : []
      }),
    )
    detachedPunctuation.push(...wrapped.map((item) => `${address}: ${item}`))
  }
  await phone.goto('/atlas/layout/flexbox-layout')
  const justifyCodeLines = await phone.evaluate(() => {
    const match = [...document.querySelectorAll('[data-entry-page] code')].find(
      (element) => element.textContent === 'justify-content',
    )
    // `justify-content` must render as an inline code span
    if (!match) {
      return 0
    }
    const range = document.createRange()
    range.selectNodeContents(match)
    return new Set(
      [...range.getClientRects()].map((box) => Math.round(box.top)),
    ).size
  })
  await tablet.goto('/atlas/patterns/applied-filters')
  const appliedFilterUnitSplit = await tablet.evaluate(() => {
    const check = [
      ...document.querySelectorAll('.first-screen-checks li'),
    ].find((item) => item.textContent?.includes('44 by 44'))
    return {
      hasNoBreakSpace: check?.textContent?.includes('44\u00a0px') ?? false,
    }
  })
  await phone.context().close()
  await tablet.context().close()

  // Assert
  expect(detachedPunctuation).toEqual([])
  expect(justifyCodeLines).toBe(1)
  expect(appliedFilterUnitSplit.hasNoBreakSpace).toBe(true)
})

/**
 * Counts how many elements sit on each visual row (grouped by rounded top coordinate) and reports whether a multi-item
 * row ever leaves a single orphan item alone on the last row.
 *
 * @param page - The loaded page.
 * @param selector - CSS selector for the equal tiles or pills in one group.
 * @returns Row counts from top to bottom.
 */
async function rowCountsOf(page: Page, selector: string): Promise<number[]> {
  return page.evaluate((query) => {
    const tops = [...document.querySelectorAll(query)]
      .filter((element) => element.getBoundingClientRect().height > 0)
      .map((element) => Math.round(element.getBoundingClientRect().top / 6) * 6)
    const rows = new Map<number, number>()
    // Group elements sharing the same row baseline
    for (const top of tops) {
      rows.set(top, (rows.get(top) ?? 0) + 1)
    }
    return [...rows.entries()]
      .toSorted(([first], [second]) => first - second)
      .map(([, count]) => count)
  }, selector)
}

/** A set of equal tiles or pills: the page it stands on, its members and its name in a failure. */
interface EqualSetCheck {
  readonly address: string
  readonly selector: string
  readonly label: string
}

/** The sets of equal tiles and pills of the site, by the kind of page that holds them. */
const EQUAL_SETS: readonly {
  readonly place: string
  readonly hasTheMenu: boolean
  readonly checks: readonly EqualSetCheck[]
}[] = [
  {
    place: 'the front doors, the indexes and the menu',
    hasTheMenu: true,
    checks: [
      {
        address: '/atlas',
        selector: '.atlas-tiles > li',
        label: 'Atlas tiles',
      },
      {
        address: '/',
        selector: '.link-rows[data-columns="2"] > li',
        label: 'Home Atlas list',
      },
      {
        address: '/atlas/a-z',
        selector: '.a-to-z-letters a',
        label: 'A to Z letters',
      },
      {
        address: '/variants',
        selector:
          '[aria-labelledby="variants-origin-label"] .variants-chips button',
        label: 'Variants origin chips',
      },
      {
        address: '/variants',
        selector:
          '[aria-labelledby="variants-platform-label"] .variants-chips button',
        label: 'Variants platform chips',
      },
      {
        address: '/exhibitions/five-ways-to-wait',
        selector: '[data-piece="five"] > ul > li',
        label: 'Five ways to wait grid',
      },
    ],
  },
  {
    place: 'the system pages',
    hasTheMenu: false,
    checks: SYSTEMS.map((slug) => ({
      address: `/systems/${slug}`,
      selector: '.system-opening-links > li',
      label: `${slug} opening links`,
    })),
  },
]

// Each width and kind of page, a test of its own, so that each runs in parallel and names itself on failure: all the pages
// at one width took 25.3 s of the 30 s in Chromium in a whole run (#1165)
for (const { width, place, hasTheMenu, checks } of [
  390, 768, 1024, 1280,
].flatMap((each) => EQUAL_SETS.map((sets) => ({ width: each, ...sets })))) {
  test(`at ${String(width)}px no equal tile or pill set leaves a lone orphan on its last row (${place})`, async ({
    browser,
  }) => {
    // Arrange
    const orphans: string[] = []
    const page = await pageAt(browser, width)

    // Act
    // Inspect each page's equal-tile or pill group at this width
    for (const check of checks) {
      await page.goto(check.address)
      await page.locator(check.selector).first().waitFor()
      const rows = await rowCountsOf(page, check.selector)
      const maxPerRow = Math.max(0, ...rows)
      // A multi-column row set must never strand a single item on its last row
      if (maxPerRow > 1 && rows.at(-1) === 1) {
        orphans.push(`${check.label}@${String(width)}:[${rows.join(',')}]`)
      }
    }
    // Mobile menu sections stand in the drawer below 1024px, and the menu is one for every page
    if (hasTheMenu && width < 1024) {
      await page.goto('/atlas')
      await page.locator('.menu-button').click()
      await expect(page.locator('#blume-nav-drawer')).toBeVisible()
      const menuRows = await rowCountsOf(page, '#blume-nav-drawer .menu li')
      // Multi-column menu sections must never strand one section alone on the last row
      if (Math.max(0, ...menuRows) > 1 && menuRows.at(-1) === 1) {
        orphans.push(`MobileNav@${String(width)}:[${menuRows.join(',')}]`)
      }
    }
    await page.context().close()

    // Assert
    expect(orphans).toEqual([])
  })
}

test('at 390px Airbnb’s wrapping opening link pill is start-aligned with panel corners and keeps its arrow right beside the last word', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  await page.goto('/systems/airbnb')

  // Act
  const pills = await page.evaluate(() =>
    [...document.querySelectorAll('.system-opening-links a.pill')].map(
      (pill) => {
        const style = getComputedStyle(pill)
        const arrow = pill.querySelector('span[aria-hidden="true"]')
        const words = [...pill.childNodes].find(
          (node): node is Text =>
            node instanceof Text && node.data.trim() !== '',
        )
        const glyph = arrow?.firstChild
        // Every system opening pill renders a text label followed by its arrow span
        if (!arrow || !words || !(glyph instanceof Text)) {
          return null
        }
        const lastLetter = document.createRange()
        lastLetter.setStart(words, words.data.trimEnd().length - 1)
        lastLetter.setEnd(words, words.data.trimEnd().length)
        const arrowGlyph = document.createRange()
        arrowGlyph.setStart(glyph, glyph.data.length - 1)
        arrowGlyph.setEnd(glyph, glyph.data.length)
        const lastBox = lastLetter.getBoundingClientRect()
        const arrowBox = arrowGlyph.getBoundingClientRect()
        return {
          textAlign: style.textAlign,
          radius: style.borderTopLeftRadius,
          gap: Math.round(arrowBox.left - lastBox.right),
          sameLine: Math.abs(arrowBox.top - lastBox.top) < 6,
        }
      },
    ),
  )
  await page.context().close()

  // Assert
  expect(pills).toHaveLength(2)
  expect(
    pills.filter(
      (pill) =>
        pill === null ||
        pill.textAlign !== 'start' ||
        pill.radius !== '22px' ||
        pill.gap < 3 ||
        pill.gap > 12 ||
        !pill.sameLine,
    ),
  ).toEqual([])
})

test('at 768px Airbnb’s token family names stay unbroken on one line instead of wrapping mid-word', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, 768)
  await page.goto('/systems/airbnb')

  // Act
  const tokenLines = await page.evaluate(() =>
    [...document.querySelectorAll('.system-tokens h3 code')].map((code) => {
      const range = document.createRange()
      range.selectNodeContents(code)
      return {
        name: (code.textContent ?? '').trim(),
        lines: new Set(
          [...range.getClientRects()]
            .filter((rect) => rect.width > 0)
            .map((rect) => Math.round(rect.top / 4) * 4),
        ).size,
      }
    }),
  )
  await page.context().close()

  // Assert
  expect(tokenLines.length).toBeGreaterThanOrEqual(3)
  expect(tokenLines.filter(({ lines }) => lines !== 1)).toEqual([])
})

test('exhibitions keep figure and unit together on one line, cap live piece sentences to the measure, and indent wrapped Liquid Glass CSS lines at 390px', async ({
  browser,
}) => {
  // Arrange
  const tablet = await pageAt(browser, 768)
  await tablet.goto('/exhibitions')
  const desktop = await pageAt(browser, 1280)
  const phone = await pageAt(browser, PHONE.width)

  // Act
  const metaPieces = await tablet
    .locator('.exhibition-tile-meta')
    .allTextContents()
  await tablet.context().close()

  await desktop.goto('/exhibitions/liquid-glass-layer-by-layer')
  await expect(
    desktop.locator('[data-piece="belongs"] [role="status"]'),
  ).toBeVisible()
  const glassMaxWidth = await desktop.evaluate(() =>
    Math.max(
      0,
      ...[
        ...document.querySelectorAll(
          '[data-piece="belongs"] [role="status"], [data-piece="layers"] [role="status"], [data-piece="layers"] li > span, [data-piece="pull-apart"] li',
        ),
      ].map((sentence) => Math.round(sentence.getBoundingClientRect().width)),
    ),
  )
  await desktop.goto('/exhibitions/five-ways-to-wait')
  await expect(desktop.locator('[data-piece="which"] [data-fit]')).toBeVisible()
  const waitingMaxWidth = await desktop.evaluate(() =>
    Math.max(
      0,
      ...[
        ...document.querySelectorAll(
          '[data-piece="which"] [data-fit] > span:last-child, [data-piece="five"] [role="status"]',
        ),
      ].map((sentence) => Math.round(sentence.getBoundingClientRect().width)),
    ),
  )
  await desktop.context().close()

  await phone.goto('/exhibitions/liquid-glass-layer-by-layer')
  const codeBlock = phone.locator('[data-css]')
  await codeBlock.scrollIntoViewIfNeeded()
  await expect(codeBlock).toBeVisible()
  const codeDeclarations = await codeBlock
    .locator('> span')
    .evaluateAll((lines) =>
      lines.slice(1, -1).map((line) => ({
        paddingLeft: Number.parseFloat(getComputedStyle(line).paddingLeft),
        textIndent: Number.parseFloat(getComputedStyle(line).textIndent),
      })),
    )
  await phone.context().close()

  // Assert
  expect(metaPieces.every((line) => /\d\u00a0pieces/u.test(line))).toBe(true)
  expect(glassMaxWidth).toBeGreaterThan(100)
  expect(glassMaxWidth).toBeLessThanOrEqual(520)
  expect(waitingMaxWidth).toBeGreaterThan(100)
  expect(waitingMaxWidth).toBeLessThanOrEqual(520)
  expect(codeDeclarations.length).toBeGreaterThanOrEqual(4)
  expect(
    codeDeclarations.filter(
      ({ paddingLeft, textIndent }) => paddingLeft < 24 || textIndent >= 0,
    ),
  ).toEqual([])
})

test('variants draw one unbroken underline across the active filter chip label and count, and never strand the platform word alone at 390px', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, PHONE.width)
  await page.goto('/variants')
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

  // Act
  const underline = await page.evaluate(() => {
    const active = document.querySelector(
      '.variants-chip[aria-pressed="true"] .variants-chip-label',
    )
    const count = active?.querySelector('.variants-chip-count')
    // Active filter chip must wrap both its label and count inside one underlined span
    if (!active || !count) {
      return null
    }
    return {
      decoration: getComputedStyle(active).textDecorationLine,
      containsCount: active.contains(count),
      countDisplay: getComputedStyle(count).display,
    }
  })
  const strandedPlatforms = await page.evaluate(() =>
    [...document.querySelectorAll('[data-variant-tile] .tile-meta')]
      .map((meta) => {
        const parts = [...meta.querySelectorAll('.tile-meta-part')]
        const tail = parts.slice(-2)
        const [origin, platform] = tail
        // A meta line needs both origin and platform to check pairing
        if (!origin || !platform) {
          return null
        }
        const split =
          Math.abs(
            origin.getBoundingClientRect().top -
              platform.getBoundingClientRect().top,
          ) > 4
        return split ? meta.textContent : null
      })
      .filter((item): item is string => item !== null),
  )
  await page.context().close()

  // Assert
  expect(underline).toEqual({
    decoration: 'underline',
    containsCount: true,
    countDisplay: 'inline',
  })
  expect(strandedPlatforms).toEqual([])
})

test('every section-nav stays static below 40rem on phones and sticks only from 40rem on systems and exhibitions alike', async ({
  browser,
}) => {
  // Arrange
  const results: Record<string, string> = {}

  // Act
  // Measure both a system page and an exhibition page at phone, tablet, and desktop widths
  for (const address of [
    '/systems/material-design',
    '/exhibitions/liquid-glass-layer-by-layer',
  ]) {
    // Check phone (below 40rem), tablet (48rem), and desktop (80rem)
    for (const width of [390, 768, 1280] as const) {
      const page = await pageAt(browser, width)
      await page.goto(address)
      results[`${address}@${String(width)}`] = await page
        .locator('.section-nav')
        .evaluate((nav) => getComputedStyle(nav).position)
      await page.context().close()
    }
  }

  // Assert
  expect(results).toEqual({
    '/systems/material-design@390': 'static',
    '/systems/material-design@768': 'sticky',
    '/systems/material-design@1280': 'sticky',
    '/exhibitions/liquid-glass-layer-by-layer@390': 'static',
    '/exhibitions/liquid-glass-layer-by-layer@768': 'sticky',
    '/exhibitions/liquid-glass-layer-by-layer@1280': 'sticky',
  })
})
