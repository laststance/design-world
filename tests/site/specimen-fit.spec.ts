import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { readPageOverflow } from '../../lib/page-overflow.ts'

import { builtAddresses, pagesInParts } from './built-pages.ts'
import {
  fromPage,
  readBrokenFigures,
  readBrokenWords,
  readFitFaults,
  readLoneCards,
  readLoneChoices,
  readStretchedCells,
} from './specimen-fit.ts'

/**
 * A specimen fits the window it runs in (`DESIGN.md`, "Specimens: feedback, motion and states", the rule "A specimen
 * fits its card"). The stage lays a specimen out at 342px on a phone (390px less the page's sides and the stage's own
 * padding), and a specimen that fits at 390 and at 1280 let its labels, its lines and its controls leave their card at
 * 342 (the visual review of #128, finding Y2: ascender, z-index, bidirectional-text, columns, baseline, orphan). This
 * file opens every specimen page at 342, 390, 768 and 1280px and fails on a line of text that a box cuts or that lies
 * past its card, on a control that leaves its card, on a page that scrolls sideways, on a number cut from its unit, on a
 * short piece of code that breaks in the middle, on a word of a control or a link that breaks inside itself, on one of a
 * set of equal choices or equal cards that stands alone on a row, and (at 768 and 1280px, where cards stand side by side)
 * on a card that a neighbour stretches past its words. Each page opens in the window the page before it left (390px), so
 * the window narrows to 342px under it: a popup that is open on arrival and is positioned absolutely stands past the narrow
 * window for a frame, and a phone's browser zooms the page out to hold it.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load, and its measures at two widths. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/**
 * The widths of the stage's frame in a tablet's window (656px, in the 768px window) and in a laptop's (736px, in the
 * 1280px one): the specimen runs in that frame on the entry page, which is narrower than the page's own window, so a set
 * of choices or cards that stands in a row at 768 and 1280 stood two and one in the stage (the visual scan of production,
 * findings `v1-scan-P01-1` and `v1-scan-P01-10`). The two widths read the sets alone: every other read is of the page in
 * its own window.
 */
const STAGE_FRAME_WIDTHS_PX: readonly number[] = [656, 736]

/**
 * The widths of a narrow window with a mouse: the stage's phone width and a phone's, read in a desktop window, where the
 * controls are 40px and the pointer is fine. A reader who narrows a browser window to a phone's width has the same page in
 * them, and the visual scan found a row of buttons alone on its last row in such a window that a touch screen's 44px did not
 * (`v1-scan-S01-9`). Like the stage's frame, they read the sets alone.
 */
const NARROW_MOUSE_WIDTHS_PX: readonly number[] = [342, 390]

/** The height of every window: tall enough for a phone held upright, which is what a page's width is judged in. */
const WINDOW_HEIGHT_PX = 844

/**
 * Opens a specimen page and measures it at each width: the page's own overflow, the lines and controls that do not fit
 * their card, the broken figures and, where cards stand side by side, the stretched cards.
 *
 * @param page - The browser's page, in a window of the kind the widths are of.
 * @param address - The specimen's page, from the build's own files.
 * @param widths - The window widths to measure at, in px.
 * @param setsOnlyWidths - The widths among them that read the sets of choices and cards alone.
 * @returns One line for each fault, with the address and the width, none for a specimen that fits.
 */
async function faultsOfSpecimen(
  page: Page,
  address: string,
  widths: readonly number[],
  setsOnlyWidths: readonly number[] = STAGE_FRAME_WIDTHS_PX,
): Promise<string[]> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
  const faults: string[] = []
  // Each width: the window is resized and the page lays out again
  for (const width of widths) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    // Two frames, so that a container query and a grid have settled
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )
    const isSetsOnly = setsOnlyWidths.includes(width)
    // The stage's frame widths and a narrow window with a mouse read the sets of choices and cards alone
    if (isSetsOnly) {
      faults.push(
        ...[
          ...(await fromPage(page, readLoneChoices)),
          ...(await fromPage(page, readLoneCards)),
        ].map((fault) => `${address} at ${String(width)}px: ${fault}`),
      )
      continue
    }
    const overflow = await page.evaluate(readPageOverflow)
    const found = [
      ...(overflow.overflowPx > 0
        ? [
            `the page is ${String(overflow.overflowPx)}px wider than its window, at ${overflow.furthest ?? 'nothing'}`,
          ]
        : []),
      ...(await fromPage(page, readFitFaults)),
      ...(await fromPage(page, readBrokenFigures)),
      ...(await fromPage(page, readBrokenWords)),
      ...(await fromPage(page, readLoneChoices)),
      ...(await fromPage(page, readLoneCards)),
      // Cards stand side by side from a tablet's width
      ...(width >= 768 ? await fromPage(page, readStretchedCells) : []),
    ]
    faults.push(
      ...found.map((fault) => `${address} at ${String(width)}px: ${fault}`),
    )
  }
  return faults
}

// The stage's window on a phone and a phone's own, with a touch screen: a desktop window of that width has a fine
// pointer, and hides what a coarse one shows (a link made a 44px target is a flex box, which does not break a long word)
test.describe('in a phone window', () => {
  test.use({
    viewport: { width: 342, height: WINDOW_HEIGHT_PX },
    hasTouch: true,
    isMobile: true,
  })
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(
      `no line, control or figure of a specimen leaves its card at 342 and 390 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await faultsOfSpecimen(page, address, [342, 390])))
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )
  }
})

// A tablet's and a laptop's window, with a mouse
test.describe('in a desktop window', () => {
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(
      `no line, control, figure or card of a specimen leaves its card or its words at 342, 390, 656, 736, 768 and 1280 px (the two narrowest with a mouse, for the sets alone) (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(
            ...(await faultsOfSpecimen(
              page,
              address,
              [...NARROW_MOUSE_WIDTHS_PX, ...STAGE_FRAME_WIDTHS_PX, 768, 1280],
              [...NARROW_MOUSE_WIDTHS_PX, ...STAGE_FRAME_WIDTHS_PX],
            )),
          )
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )
  }
})

// The measures are tried here on pages that are wrong in one way each, so that a measure that finds nothing can be told
// from a page that has nothing to find (as `phone-overflow.spec.ts` does for the overflow)

/** A card 300px wide, drawn, holding `inner`; the page's body takes no margin. */
function cardAround(inner: string): string {
  return `<body style="margin: 0"><div class="static-specimen"><section style="box-sizing: border-box; width: 300px; padding: 16px; border: 1px solid #888; background: #141414; color: #eee; font: 16px/1.4 sans-serif">${inner}</section></div></body>`
}

test(
  'the fit measure names a line that lies past its card, a line that a box cuts and a control that leaves its card, and passes a badge on a corner, a cut with an ellipsis, a crop by a picture and a thing that says it reaches out',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(
      cardAround(`
        <p id="past" style="margin: 0; white-space: nowrap">Labels that run past the card because they cannot break</p>
        <div id="cut" style="width: 120px; overflow: hidden; white-space: nowrap">Words that a box cuts without a mark</div>
        <button id="wide" type="button" style="display: block; width: 360px">A control wider than its card</button>
        <div style="position: relative; width: 60px; height: 24px; background: #333">
          <span id="badge" style="position: absolute; top: -8px; right: -12px; padding: 2px 8px; background: #c33; white-space: nowrap">3 new</span>
        </div>
        <div style="width: 120px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">An ellipsis says the words go on</div>
        <div aria-hidden="true" style="width: 120px; overflow: hidden; white-space: nowrap">A picture crops what it draws</div>
        <div data-reaches-out="a marquee shows a window onto longer text" style="width: 120px; overflow: hidden; white-space: nowrap">A strip that says it is longer than its window</div>
        <div data-reaches-out="a box that says it reaches out hides nothing that stands inside it"><p style="margin: 0; white-space: nowrap">Inside a box that carries the mark and runs past the card too</p></div>
      `),
    )

    // Act
    const faults = await fromPage(page, readFitFaults)

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^"Labels that run past the card be" lies \d+px past section$/u,
      ),
      expect.stringMatching(
        /^"Words that a box cuts without a " is cut by div: \d+px of it is hidden$/u,
      ),
      // The lines of the page are read before its controls
      expect.stringMatching(
        /^"Inside a box that carries the ma" lies \d+px past section$/u,
      ),
      expect.stringMatching(/^button lies \d+px past section$/u),
    ])
  },
)

test(
  'the overflow measure names a popup that an absolute position leaves past the window when the window narrows, and passes the same popup fixed to the window',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const popupWith = (position: string): string =>
      `<!doctype html><body style="margin: 0"><div role="menu" style="position: ${position}; top: 10px; left: 166px; width: 208px; height: 40px; background: #333">A menu opened for a 390px window</div></body>`
    await page.setViewportSize({ width: 390, height: 600 })

    // Act
    await page.setContent(popupWith('absolute'))
    await page.setViewportSize({ width: 342, height: 600 })
    const absolute = await page.evaluate(readPageOverflow)
    await page.setViewportSize({ width: 390, height: 600 })
    await page.setContent(popupWith('fixed'))
    await page.setViewportSize({ width: 342, height: 600 })
    const fixed = await page.evaluate(readPageOverflow)

    // Assert
    expect(absolute.overflowPx).toBe(32)
    expect(fixed.overflowPx).toBe(0)
  },
)

test(
  'the stretch measure names a card that a taller neighbour stretches past its words, and passes cards that start at the top of their row',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const cards = `<section style="padding: 8px; border: 1px solid #888; background: #222">Short</section>
      <section style="padding: 8px; border: 1px solid #888; background: #222; height: 300px">Tall</section>`
    const stretchedGrid = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">${cards}</div>`
    const startedGrid = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: start">${cards}</div>`
    // A card that says it fills its row by design is passed; a grid that says it hides none of its cards
    const sayingCards = `<section data-reaches-out="a panel fills the height of its row" style="padding: 8px; border: 1px solid #888; background: #222">Short</section>
      <section data-reaches-out="a panel fills the height of its row" style="padding: 8px; border: 1px solid #888; background: #222; height: 300px">Tall</section>`
    const cardsSaying = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">${sayingCards}</div>`
    const gridSaying = `<div data-reaches-out="a grid says it for all of its cards" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">${cards}</div>`

    // Act
    await page.setContent(stretchedGrid)
    const stretched = await fromPage(page, readStretchedCells)
    await page.setContent(startedGrid)
    const started = await fromPage(page, readStretchedCells)
    await page.setContent(cardsSaying)
    const cardsThatSay = await fromPage(page, readStretchedCells)
    await page.setContent(gridSaying)
    const gridThatSays = await fromPage(page, readStretchedCells)

    // Assert
    expect(stretched).toEqual([
      expect.stringMatching(
        /^section in div is \d+px taller than its words: a neighbour stretches it$/u,
      ),
    ])
    expect(started).toEqual([])
    expect(cardsThatSay).toEqual([])
    expect(gridThatSays).toEqual([
      expect.stringMatching(
        /^section in div is \d+px taller than its words: a neighbour stretches it$/u,
      ),
    ])
  },
)

test(
  'the figure measure names a number cut from its unit and a short code that breaks in the middle, and passes a number that holds its unit with a no-break space and a code that does not wrap',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0">
      <p id="split" style="width: 150px; font: 16px monospace">The grid sits 7 px low</p>
      <p id="held" style="width: 150px; font: 16px monospace">The grid sits 7&nbsp;px low</p>
      <p id="broken" style="width: 130px; font: 16px monospace">Set <code style="font: 13px monospace">outline-variant</code> here</p>
      <p id="whole" style="width: 130px; font: 16px monospace">Set <code style="font: 13px monospace; white-space: nowrap">outline-variant</code> here</p>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenFigures)

    // Assert
    expect(faults).toEqual([
      '"7 px" breaks across two lines',
      '"outline-variant" breaks across two lines though it fits one',
    ])
  },
)

test(
  'the word measure names a word of a link that breaks inside itself, and passes a word broken at a hyphen, a long token and a word that stays whole',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px monospace">
      <a href="#a" style="display: block; width: 40px; overflow-wrap: anywhere">Overview</a>
      <a href="#b" style="display: block; width: 60px; overflow-wrap: anywhere">well-known</a>
      <a href="#c" style="display: block; width: 100px; overflow-wrap: anywhere">averyveryverylongtokenthatcannotfit</a>
      <a href="#d" style="display: block; width: 100px">Overview</a>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenWords)

    // Assert
    expect(faults).toEqual(['"Overview" in a breaks inside the word'])
  },
)

test(
  'the lone-choice measure names a set of three choices that stand two and one on two rows, and passes a row of three, a column of three and a set that says it is placed by hand',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const choices = ['4 px', '8 px', '12 px']
      .map(
        (words, index) =>
          `<label style="display: inline-flex; width: 90px; height: 44px"><input type="radio" name="g" value="${String(index)}">${words}</label>`,
      )
      .join('')
    const setIn = (width: string, mark = ''): string =>
      `<fieldset ${mark} style="display: flex; flex-wrap: wrap; width: ${width}; border: 0; margin: 0; padding: 0">${choices}</fieldset>`

    // Act
    await page.setContent(setIn('200px'))
    const twoAndOne = await fromPage(page, readLoneChoices)
    await page.setContent(setIn('300px'))
    const oneRow = await fromPage(page, readLoneChoices)
    await page.setContent(setIn('95px'))
    const oneColumn = await fromPage(page, readLoneChoices)
    await page.setContent(
      setIn('200px', `data-placed-by-hand="a diagram's boxes are set by hand"`),
    )
    const placedByHand = await fromPage(page, readLoneChoices)
    // The mark is read on the set alone: a box above it hides nothing
    await page.setContent(
      `<div data-placed-by-hand="a diagram's boxes are set by hand">${setIn('200px')}</div>`,
    )
    const markAbove = await fromPage(page, readLoneChoices)

    // Assert
    expect(twoAndOne).toEqual(['3 choices in fieldset stand 2 and 1 on 2 rows'])
    expect(oneRow).toEqual([])
    expect(oneColumn).toEqual([])
    expect(placedByHand).toEqual([])
    expect(markAbove).toEqual(['3 choices in fieldset stand 2 and 1 on 2 rows'])
  },
)

test(
  'the lone-card measure names a set of three equal cards that stand two and one, and passes a row of three, a column of three, cards of different heights centred in one row, cards that differ in width and a set that says it is placed by hand (on the set itself, and on it alone)',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const cards = (widths: readonly number[], height = 60): string =>
      widths
        .map(
          (width, index) =>
            `<section style="width: ${String(width)}px; height: ${String(height + index * 20)}px; border: 1px solid #888; background: #222"></section>`,
        )
        .join('')
    const flexOf = (
      inner: string,
      width: string,
      align = 'flex-start',
      mark = '',
    ): string =>
      `<div ${mark} style="display: flex; flex-wrap: wrap; align-items: ${align}; gap: 8px; width: ${width}">${inner}</div>`

    // Act
    await page.setContent(flexOf(cards([200, 200, 200]), '450px'))
    const twoAndOne = await fromPage(page, readLoneCards)
    await page.setContent(flexOf(cards([200, 200, 200]), '700px'))
    const oneRow = await fromPage(page, readLoneCards)
    await page.setContent(flexOf(cards([200, 200, 200]), '210px'))
    const oneColumn = await fromPage(page, readLoneCards)
    await page.setContent(flexOf(cards([200, 200, 200]), '700px', 'center'))
    const centred = await fromPage(page, readLoneCards)
    await page.setContent(flexOf(cards([300, 120, 120]), '450px'))
    const unequal = await fromPage(page, readLoneCards)
    await page.setContent(
      flexOf(
        cards([200, 200, 200]),
        '450px',
        'flex-start',
        `data-placed-by-hand="a diagram's boxes are set by hand"`,
      ),
    )
    const placedByHand = await fromPage(page, readLoneCards)
    // The mark is read on the set alone: a box above it, or a mark of the reach of its cards, hides nothing
    await page.setContent(
      `<div data-placed-by-hand="a diagram's boxes are set by hand" data-reaches-out="a box that reaches out">${flexOf(cards([200, 200, 200]), '450px')}</div>`,
    )
    const markAbove = await fromPage(page, readLoneCards)

    // Assert
    expect(twoAndOne).toEqual(['3 cards in div stand 2 and 1 on 2 rows'])
    expect(oneRow).toEqual([])
    expect(oneColumn).toEqual([])
    expect(centred).toEqual([])
    expect(unequal).toEqual([])
    expect(placedByHand).toEqual([])
    expect(markAbove).toEqual(['3 cards in div stand 2 and 1 on 2 rows'])
  },
)

test(
  'the lone measures name four plain buttons that stand three and one and three narrow cards that stand two and one beside a card as wide as the row, and pass buttons that grow, a row of four, two by two, links in a line of text and a card that fills its row',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const buttons = (style = ''): string =>
      ['Left', 'Up', 'Down', 'Right']
        .map(
          (label) =>
            `<button style="height: 44px; width: 80px; ${style}">${label}</button>`,
        )
        .join('')
    const rowOf = (inner: string, width: string): string =>
      `<div style="display: flex; flex-wrap: wrap; gap: 8px; width: ${width}">${inner}</div>`
    const cards = (thirdStyle: string): string =>
      ['width: auto', 'width: auto', thirdStyle, 'grid-column: 1 / -1']
        .map(
          (style) =>
            `<section style="${style}; height: 60px; border: 1px solid #888; background: #222">A state</section>`,
        )
        .join('')
    const gridOf = (inner: string): string =>
      `<div style="display: grid; grid-template-columns: repeat(2, 150px); gap: 8px">${inner}</div>`

    // Act
    await page.setContent(rowOf(buttons(), '270px'))
    const threeAndOne = await fromPage(page, readLoneChoices)
    await page.setContent(rowOf(buttons('flex-grow: 1'), '270px'))
    const grown = await fromPage(page, readLoneChoices)
    await page.setContent(rowOf(buttons(), '400px'))
    const oneRow = await fromPage(page, readLoneChoices)
    await page.setContent(
      `<div style="display: grid; grid-template-columns: repeat(2, 80px); gap: 8px">${buttons()}</div>`,
    )
    const twoByTwo = await fromPage(page, readLoneChoices)
    await page.setContent(
      '<p style="width: 120px; font: 16px sans-serif">See <a href="#a">one</a>, <a href="#b">two</a>, <a href="#c">three</a> and <a href="#d">four</a>.</p>',
    )
    const linksInText = await fromPage(page, readLoneChoices)
    await page.setContent(gridOf(cards('width: auto')))
    const besideAWideCard = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(cards('grid-column: 1 / -1')))
    const fillsItsRow = await fromPage(page, readLoneCards)

    // Assert
    expect(threeAndOne).toEqual(['4 choices in div stand 3 and 1 on 2 rows'])
    expect(grown).toEqual([])
    expect(oneRow).toEqual([])
    expect(twoByTwo).toEqual([])
    expect(linksInText).toEqual([])
    expect(besideAWideCard).toEqual(['3 cards in div stand 2 and 1 on 2 rows'])
    expect(fillsItsRow).toEqual([])
  },
)
