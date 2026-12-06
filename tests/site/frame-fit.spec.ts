import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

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

test('the pills of an exhibition and of a system stand in one capsule on one row at 390, 640, 768, 1023 and 1280px, where loose pills wrapped to a second row from 640 to 1023px', async ({
  browser,
}) => {
  // Arrange
  const pages = [
    ...EXHIBITIONS.map((slug) => `/exhibitions/${slug}`),
    ...SYSTEMS.map((slug) => `/systems/${slug}`),
  ]
  const faults: string[] = []

  // Act
  for (const width of [390, 640, 768, 1023, 1280]) {
    const page = await pageAt(browser, width)
    // Each page of the exhibitions and the systems
    for (const address of pages) {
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
  }

  // Assert
  expect(faults).toEqual([])
})

test('the principles and the tokens of every system stand in rows of equal cards at 390, 768 and 1280px: no card is alone on the last row', async ({
  browser,
}) => {
  // Arrange
  const lone: string[] = []

  // Act
  for (const width of [390, 768, 1280]) {
    const page = await pageAt(browser, width)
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
  }

  // Assert
  expect(lone).toEqual([])
})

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
