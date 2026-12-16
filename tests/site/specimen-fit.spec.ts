import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { z } from 'zod'

import { cssNamesIn, readCssNames } from '../../lib/css-names.ts'
import { readPageOverflow } from '../../lib/page-overflow.ts'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import {
  fromPage,
  readBrokenCodeTokens,
  readBrokenFigures,
  readBrokenFunctionNames,
  readBrokenHyphenatedWords,
  readBrokenLabels,
  readBrokenWords,
  readCutPlaceholders,
  readFitFaults,
  readLoneCards,
  readLoneChoices,
  readLoneStates,
  readStackedChoices,
  readStackedLooks,
  readStackPointFaults,
  readStretchedCells,
} from './specimen-fit.ts'
import { STAGE_FRAMES, STAGE_FRAME_WIDTHS_PX } from './stage-frames.ts'

/**
 * A specimen fits the window it runs in (`DESIGN.md`, "Specimens: feedback, motion and states", the rule "A specimen
 * fits its card"). The stage lays a specimen out at 342px on a phone (390px less the page's sides and the stage's own
 * padding), and a specimen that fits at 390 and at 1280 let its labels, its lines and its controls leave their card at
 * 342 (the visual review of #128, finding Y2: ascender, z-index, bidirectional-text, columns, baseline, orphan). This
 * file opens every specimen page at 342, 390, 768 and 1280px, and at the widths of the stage's frame in a tablet's and a
 * laptop's window (680, 704 and 1024px from `stage-frames.ts`, held to a real entry page's stage first), and fails on a line of text that a box cuts or that lies
 * past its card, on a line whose letters a box cuts at its top or its bottom, on a control that leaves its card, on a
 * page that scrolls sideways, on a placeholder that its field cuts (read at every width), on a number cut from its unit, on a short piece of code that breaks in the middle, on a
 * token of code that breaks inside itself, on a word of any text that breaks inside itself (a name alone in its box at
 * a hyphen too, and a word a pseudo-element draws), on a button whose
 * label of five words or fewer stands on two lines, on one of a set of equal choices or equal cards that stands alone
 * on a row, on a row of choices that stands in a column where one row of them fits, on a stack point more than 4px
 * above one row of its choices or under it (read for every width at once, at the first and the last width), on a
 * stacked row of choices that does not take the one look (each as wide as the column, its words at its start), and (at
 * 768 and 1280px, where cards stand side by side) on a card that a neighbour stretches past its words. The last tests
 * hold the two pages whose chips draw a dot on the chosen one: a choice moves no chip, by mouse, keyboard and touch.
 * Each page opens in the window the page before it left (390px), so the window narrows to 342px under it: a popup that
 * is open on arrival and is positioned absolutely stands past the narrow window for a frame, and a phone's browser
 * zooms the page out to hold it.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load, and its measures at two widths. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** An entry page whose variant runs in a window of 1024 by 576px, the window most specimens take. */
const ENTRY_OF_A_1024_WINDOW = '/atlas/components/drawer'

/**
 * The widths of a narrow window with a mouse: the stage's phone width and a phone's, read in a desktop window, where the
 * controls are 40px and the pointer is fine. A reader who narrows a browser window to a phone's width has the same page in
 * them, and the visual scan found a row of buttons alone on its last row in such a window that a touch screen's 44px did not
 * (`v1-scan-S01-9`). Like the stage's frame, they read the sets alone.
 */
const NARROW_MOUSE_WIDTHS_PX: readonly number[] = [342, 390]

/** The height of every window: tall enough for a phone held upright, which is what a page's width is judged in. */
const WINDOW_HEIGHT_PX = 844

/** A word joined by hyphens that a line broke, as {@link readBrokenHyphenatedWords} names it in the page. */
const BROKEN_WORD = z.object({
  word: z.string(),
  holder: z.string(),
  block: z.string(),
})

/** An ARIA attribute's name, a name of code whatever its sentence says. */
const ARIA_NAME = /^aria-[a-z]+$/u

/**
 * Keeps the names of code among the words joined by hyphens that a line broke (#1072): an ARIA attribute, and a CSS
 * name of the complete source where its block speaks of CSS, as the sentences of the pages are read
 * (`lib/content-names.test.ts`). An English word joined by hyphens breaks at its hyphen as any sentence may.
 *
 * @param lines - The lines of {@link readBrokenHyphenatedWords}.
 * @returns One fault for each broken name of code.
 */
function brokenCodeNamesOf(lines: readonly string[]): string[] {
  return lines
    .map((line) => BROKEN_WORD.parse(JSON.parse(line)))
    .filter(
      ({ word, block }) =>
        ARIA_NAME.test(word) ||
        cssNamesIn(word, block, readCssNames()).length > 0,
    )
    .map(
      ({ word, holder }) =>
        `"${word}" in ${holder} breaks inside a name of code`,
    )
}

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
  const stackPointFaults = new Set<string>()
  // Each width: the window is resized and the page lays out again
  for (const [index, width] of widths.entries()) {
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
    // A row's stack point is read for every width at once, at the first and the last width the page is opened at, so
    // that a row one of them hides is read at the other
    if (index === 0 || index === widths.length - 1) {
      // Each fault once, whichever width found it
      for (const fault of await fromPage(page, readStackPointFaults)) {
        stackPointFaults.add(`${address}: ${fault}`)
      }
    }
    // A placeholder its field cuts is read at every width: in Chromium the arrow of a suggestion list cut one at the
    // tablet's 704px stage alone (#934)
    faults.push(
      ...(await fromPage(page, readCutPlaceholders)).map(
        (fault) => `${address} at ${String(width)}px: ${fault}`,
      ),
    )
    const isSetsOnly = setsOnlyWidths.includes(width)
    // The stage's frame widths and a narrow window with a mouse read the sets of choices and cards alone
    if (isSetsOnly) {
      faults.push(
        ...[
          ...(await fromPage(page, readLoneChoices)),
          ...(await fromPage(page, readStackedChoices)),
          ...(await fromPage(page, readStackedLooks)),
          ...(await fromPage(page, readLoneCards)),
          ...(await fromPage(page, readLoneStates)),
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
      ...(await fromPage(page, readBrokenCodeTokens)),
      ...(await fromPage(page, readBrokenFunctionNames)),
      ...brokenCodeNamesOf(await fromPage(page, readBrokenHyphenatedWords)),
      ...(await fromPage(page, readBrokenLabels)),
      ...(await fromPage(page, readLoneChoices)),
      ...(await fromPage(page, readStackedChoices)),
      ...(await fromPage(page, readStackedLooks)),
      ...(await fromPage(page, readLoneCards)),
      ...(await fromPage(page, readLoneStates)),
      // Cards stand side by side from a tablet's width
      ...(width >= 768 ? await fromPage(page, readStretchedCells) : []),
    ]
    faults.push(
      ...found.map((fault) => `${address} at ${String(width)}px: ${fault}`),
    )
  }
  return [...faults, ...stackPointFaults]
}

/**
 * Opens the entry page of a 1024px window in the page's current window, with no scrollbar that takes room from the page
 * (WebKit's on Linux does, where Chromium's and Firefox's headless windows draw none, as `entry-layout.spec.ts` says),
 * and waits for its specimen to run. The desktop tests call it once in each worker, for each of {@link STAGE_FRAMES}.
 *
 * @param page - The browser's page, in the window to read.
 * @returns A reader of the width of the window the stage gives the specimen: the specimen's own `innerWidth`, which is
 * what its layout reads, scaled or not.
 */
async function openTheStage(page: Page): Promise<() => Promise<number>> {
  await page.goto(ENTRY_OF_A_1024_WINDOW)
  await page.addStyleTag({
    content:
      'html { scrollbar-width: none } html::-webkit-scrollbar { display: none }',
  })
  const frame = page.locator('iframe.stage-frame').contentFrame()
  await expect(frame.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
  return async () => frame.locator('html').evaluate(() => window.innerWidth)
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
  // The stage's frames are held to a real entry page's stage once in each worker, before any set is read at them: a
  // change of the page's layout fails every test of the sets with the width it moved, never reads a stale width
  test.beforeAll(async ({ browser }, testInfo) => {
    const page = await browser.newPage({
      baseURL: testInfo.project.use.baseURL,
    })
    // Each desktop window, with the width its stage gives the specimen once the stage has measured itself again
    for (const { windowPx, specimenPx } of STAGE_FRAMES) {
      await page.setViewportSize({ width: windowPx, height: WINDOW_HEIGHT_PX })
      const specimenWidth = await openTheStage(page)
      await expect
        .poll(specimenWidth, {
          message: `the stage gives a specimen of a 1024px window ${String(specimenPx)}px in a ${String(windowPx)}px window`,
        })
        .toBe(specimenPx)
    }
    await page.close()
  })

  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(
      `no line, control, figure or card of a specimen leaves its card or its words at 342, 390, 680, 704, 768, 1024 and 1280 px (the two narrowest with a mouse and the stage's frames, for the sets alone) (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []
        const setsOnlyWidths = [
          ...NARROW_MOUSE_WIDTHS_PX,
          ...STAGE_FRAME_WIDTHS_PX,
        ]
        const widths = [...setsOnlyWidths, 768, 1280].toSorted(
          (narrower, wider) => narrower - wider,
        )

        // Act
        for (const address of part.addresses) {
          found.push(
            ...(await faultsOfSpecimen(page, address, widths, setsOnlyWidths)),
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
  'the placeholder measure names a placeholder that its field cuts, also one that the arrow of a suggestion list cuts, and passes a placeholder that fits, one cut with an ellipsis, a field that holds a value and a hidden field',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(
      cardAround(`
        <input style="width: 120px" placeholder="Words of a hint that run past the field" />
        <input style="width: 260px" placeholder="A hint that fits" />
        <input style="width: 120px; text-overflow: ellipsis" placeholder="An ellipsis says the hint goes on" />
        <input style="width: 120px" value="A value" placeholder="A hint behind a value, longer than the field" />
        <input hidden style="width: 120px" placeholder="A hidden field's hint, longer than the field" />
        <input style="box-sizing: content-box; width: 21ch; padding: 0 4px; font: 16px monospace" placeholder="Twenty letters fit.." />
        <input list="hints" style="box-sizing: content-box; width: 21ch; padding: 0 4px; font: 16px monospace" placeholder="Twenty letters cut.." />
        <datalist id="hints"><option value="one"></option></datalist>
      `),
    )

    // Act
    const faults = await fromPage(page, readCutPlaceholders)

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^the placeholder "Words of a hint that run past th" of input is cut by its field: \d+px of it is hidden$/u,
      ),
      expect.stringMatching(
        /^the placeholder "Twenty letters cut\.\." of input is cut by its field: \d+px of it is hidden$/u,
      ),
    ])
  },
)

test(
  'the fit measure names a line that a box of fixed height cuts at its bottom and one it cuts at its top, and passes lines that a clamp hides, a box that clips only the room above and below its letters and a box that scrolls downwards',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(
      cardAround(`
        <div style="height: 30px; overflow: hidden; line-height: 20px">Lines that a box of a fixed height cuts in half at its foot</div>
        <div style="height: 20px; overflow: hidden; line-height: 20px"><p style="margin: -10px 0 0">A line that a box cuts at its top</p></div>
        <div style="display: -webkit-box; height: 30px; overflow: hidden; line-height: 20px; -webkit-box-orient: vertical; -webkit-line-clamp: 1">Lines that a clamp hides past the first one, which says so</div>
        <div style="height: 18px; overflow: hidden; line-height: 18px">Tight lines</div>
        <div style="height: 30px; overflow-y: auto; line-height: 20px">Lines in a box that scrolls downwards are more to scroll to, past its foot</div>
      `),
    )

    // Act
    const faults = await fromPage(page, readFitFaults)

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^"Lines that a box of a fixed heig" is cut by div at its bottom: \d+px of its \d+px line is hidden$/u,
      ),
      expect.stringMatching(
        /^"A line that a box cuts at its to" is cut by div at its top: \d+px of its \d+px line is hidden$/u,
      ),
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
  'the word measure names a word of a link, a name in code, a cell of a table and a short path broken at its slash that breaks inside itself, also inside a folded disclosure, and passes a word of a sentence broken at a hyphen, a hyphenated word, a box that says its subject is the break, a long token, a word that wraps between words, text kept for a screen reader, Korean text and a text on one line',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px monospace">
      <a href="#a" style="display: block; width: 40px; overflow-wrap: anywhere">Overview</a>
      <a href="#b" style="display: block; width: 70px; overflow-wrap: anywhere">See the well-known list</a>
      <a href="#c" style="display: block; width: 100px; overflow-wrap: anywhere">averyveryverylongtokenthatcannotfit</a>
      <a href="#d" style="display: block; width: 100px">Overview</a>
      <div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; width: 150px; overflow-wrap: anywhere">
        <code class="name">color.action.primary</code><span>reference</span>
      </div>
      <table style="width: 40px; overflow-wrap: anywhere"><tr><td>Station</td></tr></table>
      <p style="width: 120px; overflow-wrap: anywhere">Words wrap between their spaces</p>
      <span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">Kept for a screen reader</span>
      <p style="width: 400px; overflow-wrap: anywhere">A text that stands on one line</p>
      <p lang="en" style="width: 64px; hyphens: auto">The postcards are addressed</p>
      <p data-breaks-words="the subject of this box is where a word breaks" style="width: 64px; word-break: break-all">Send the summary</p>
      <p lang="ko" style="width: 40px">새로운 기능을 사용해</p>
      <p style="width: calc(8ch + 1px); overflow-wrap: anywhere">reports/invoices</p>
      <details><summary>Open</summary><p id="inside" style="width: 40px; overflow-wrap: anywhere">Hidden words</p></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenWords)
    const isStillClosed = await page.evaluate(
      () => !document.querySelector('details')?.open,
    )

    // Assert
    expect(faults).toEqual([
      '"Overview" in a breaks inside the word',
      '"color.action.primary" in code.name breaks inside the word',
      '"Station" in td breaks inside the word',
      '"reports/invoices" in p breaks inside the word',
      '"Hidden" in p breaks inside the word',
      '"words" in p breaks inside the word',
    ])
    // The disclosure is put back as it was
    expect(isStillClosed).toBe(true)
  },
)

// protects=a read that opens each closed section of an exclusive accordion puts the open one back whole, so that the next
// read of the page reads it at rest (#854: the form's accordion, whose sections shut at once and open over 200ms, was put back opening, and
// the fit read found "Team name" cut by its body 7 frames later); fails_when=the section the read shut is put back with its
// fold running; no_claim=a fold that the page itself starts
test(
  'the reads that open each folded section leave the open section of an exclusive accordion whole for the next read, at every frame after them',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await page.setContent(`<body style="margin: 0; font: 16px sans-serif">
      <style>
        details::details-content { display: grid; grid-template-rows: minmax(0, 0fr); overflow: clip; transition: grid-template-rows 200ms ease-out, content-visibility 200ms allow-discrete }
        details[open]::details-content { grid-template-rows: minmax(0, 1fr); overflow: visible }
        details:not([open])::details-content { transition: none }
        details > :not(summary) { min-height: 0; overflow: clip }
        label, input { display: block }
      </style>
      <details name="sections" open><summary>About you</summary><div id="first"><label>Name</label><input><label>Team name</label><input></div></details>
      <details name="sections"><summary>Your project</summary><div><label>Project title</label><input></div></details>
    </body>`)
    const heightAtRest = await page.evaluate(
      () => document.querySelector('#first')?.getBoundingClientRect().height,
    )

    // Act
    await fromPage(page, readBrokenWords)
    const heightsAfter = await page.evaluate(async () => {
      const heights: number[] = []
      // Each of the 12 frames after the read, the 200ms that a fold takes
      for (let frame = 0; frame < 12; frame += 1) {
        heights.push(
          document.querySelector('#first')?.getBoundingClientRect().height ?? 0,
        )
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      return heights
    })

    // Assert
    expect(heightAtRest).toBeGreaterThan(60)
    expect(heightsAfter).toEqual(Array.from({ length: 12 }, () => heightAtRest))
  },
)

test(
  'the word measure names a name alone in its box broken at its hyphen and a state word that a pseudo-element draws broken letter by letter, also inside a folded disclosure, passes a hyphenated word of a sentence, an address longer than a name and a pseudo-element word on one line, and puts the pseudo-elements back',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px sans-serif">
      <style>
        .state::after { content: 'Offline'; display: block; width: 24px; overflow-wrap: anywhere }
        .fits::after { content: 'On'; display: block; width: 80px }
      </style>
      <ul style="width: 60px; padding: 0; list-style: none"><li style="display: flex"><span>pier-plan.sketch</span></li></ul>
      <p style="width: 60px">A well-known name</p>
      <a href="#a" style="display: block; width: 120px">https://example.test/verify?token=one-two-three-four</a>
      <div class="state"></div>
      <div class="fits"></div>
      <details><summary>Open</summary><span style="display: block; width: 60px">tide-table.doc</span></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenWords)
    const isPutBack = await page.evaluate(
      () =>
        document.querySelectorAll(
          '[data-fit-stand-in], [data-fit-stand-in-span]',
        ).length === 0 &&
        getComputedStyle(
          document.querySelector('.state') ?? document.body,
          '::after',
        ).content === '"Offline"',
    )

    // Assert
    expect(faults).toEqual([
      '"pier-plan.sketch" in span breaks inside the word',
      '"Offline" in div.state::after breaks inside the word',
      '"tide-table.doc" in span breaks inside the word',
    ])
    expect(isPutBack).toBe(true)
  },
)

test(
  'the code token measure names a flag broken after its dashes, an operator broken at its hyphen and a token wider than its line, also inside a folded disclosure, and passes a token kept whole, a hyphenated word of a sentence, a box that says its subject is the break and a token on one line',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px monospace">
      <pre style="width: 20ch; margin: 0; font: inherit; white-space: pre-wrap">worklog export --include-paid</pre>
      <p style="width: 14ch">Type <code style="font: inherit">min-shares:3</code> now</p>
      <p style="width: 10ch; overflow-wrap: anywhere">checks/slots.spec.ts:22:3</p>
      <p style="width: 14ch">Type <code style="font: inherit; white-space: nowrap">min-likes:20</code> now</p>
      <p style="width: 72px; font: 16px sans-serif">A well-known name</p>
      <p data-breaks-words="the subject of this box is where a word breaks" style="width: 10ch; word-break: break-all">reports/invoices.csv</p>
      <p style="width: 40ch"><code style="font: inherit">--include-open</code></p>
      <details><summary>Open</summary><pre style="width: 20ch; margin: 0; font: inherit; white-space: pre-wrap">worklog export --include-open</pre></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenCodeTokens)
    const isStillClosed = await page.evaluate(
      () => !document.querySelector('details')?.open,
    )

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^"--include-paid" in pre breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"min-shares:3" in code breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"checks\/slots\.spec\.ts:22:3" in p breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"--include-open" in pre breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
    ])
    // The disclosure is put back as it was
    expect(isStillClosed).toBe(true)
  },
)

test(
  'the CSS function measure names the name of a function that a heading or a sentence breaks at its hyphen, also inside a folded disclosure, and passes a name kept whole, a name in code, a hyphenated word of a sentence and a name on one line',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px sans-serif">
      <h2 style="width: 9ch; margin: 0; font: inherit">anchor() and anchor-size(): as wide</h2>
      <p style="width: 6ch">A sentence on color-mix() here</p>
      <p style="width: 9ch">anchor() and <span style="white-space: nowrap">anchor-size():</span> as wide</p>
      <p style="width: 9ch">Type <code style="font: inherit">anchor-size()</code> now</p>
      <p style="width: 9ch">A long-awaited bottom-left corner</p>
      <p style="width: 40ch">anchor() and anchor-size(): as wide as the field</p>
      <details><summary>Open</summary><p style="width: 9ch">Then cubic-bezier() eases</p></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenFunctionNames)
    const isStillClosed = await page.evaluate(
      () => !document.querySelector('details')?.open,
    )

    // Assert
    expect(faults).toEqual([
      '"anchor-size()" in h2 breaks inside the name of a CSS function',
      '"color-mix()" in p breaks inside the name of a CSS function',
      '"cubic-bezier()" in p breaks inside the name of a CSS function',
    ])
    // The disclosure is put back as it was
    expect(isStillClosed).toBe(true)
  },
)

test(
  'the measure of names of code names an ARIA attribute and a CSS name that a sentence breaks at a hyphen, a pseudo-class written on an element among them, also inside a folded disclosure, and passes the same names kept whole, a name in code, and an English word joined by hyphens that a line breaks (#1072)',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px sans-serif">
      <p style="width: 6ch">Says aria-sort now</p>
      <p style="width: 6ch">The keep-all value</p>
      <p style="width: 9ch">Style button:focus-visible now</p>
      <p style="width: 6ch">Says <span style="white-space: nowrap">aria-sort</span> now</p>
      <p style="width: 6ch">Says <code style="font: inherit">aria-sort</code> now</p>
      <p style="width: 6ch">A full-width row</p>
      <p style="width: 40ch">Says aria-sort now</p>
      <details><summary>Open</summary><p style="width: 6ch">Says aria-expanded now</p></details>
    </body>`)

    // Act
    const faults = brokenCodeNamesOf(
      await fromPage(page, readBrokenHyphenatedWords),
    )
    const isStillClosed = await page.evaluate(
      () => !document.querySelector('details')?.open,
    )

    // Assert
    expect(faults).toEqual([
      '"aria-sort" in p breaks inside a name of code',
      '"keep-all" in p breaks inside a name of code',
      '":focus-visible" in p breaks inside a name of code',
      '"aria-expanded" in p breaks inside a name of code',
    ])
    // The disclosure is put back as it was
    expect(isStillClosed).toBe(true)
  },
)

test(
  'the label measure names a button, a role of a button and a link drawn as a button whose short label stands on two lines, also inside a folded disclosure, and passes a label on one line, a sentence of six words, a label that two spans stack, a title that clamps its lines, a label that says it stacks, a link in a line of text and text kept for a screen reader',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px/1.4 sans-serif">
      <button type="button" style="width: 70px">Buy the tape</button>
      <div role="button" style="width: 70px">Show the suggestion again</div>
      <a href="#a" style="display: inline-flex; width: 80px; padding: 8px; background: #333; color: #eee">Download for laptop</a>
      <button type="button" style="width: 400px">Buy the tape</button>
      <button type="button" style="width: 90px; white-space: nowrap">Show the suggestion again</button>
      <button type="button" style="width: 90px">Buy this tape and the case today</button>
      <button type="button" style="width: 90px; display: flex; flex-direction: column"><span>Pay</span><span>12 euros</span></button>
      <button type="button" style="width: 90px"><span style="display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden">Choir concert</span></button>
      <button type="button" data-stacked-label="the subject of this state is a label that wraps" style="width: 70px">Buy the tape</button>
      <p style="width: 120px">See <a href="#b">the whole page of notes</a> for more.</p>
      <button type="button" style="width: 90px; white-space: nowrap">Save<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">the current page as a bookmark</span></button>
      <details><summary>More</summary><button type="button" style="width: 60px">Folded away</button></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenLabels)

    // Assert
    expect(faults).toEqual([
      '"Buy the tape" in button stands on 2 lines',
      '"Show the suggestion again" in div stands on 3 lines',
      '"Download for laptop" in a stands on 2 lines',
      '"Folded away" in button stands on 2 lines',
    ])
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
  'the stacked-choice measure names a row of choices that stands in a column though one row of them fits, and a row as wide as its choices that the rule stacks at every width, and passes a row that stacks where it must, a row that stands in one row and a row with no stack rule',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const choicesOf = (stackPx: number, basis?: string): string =>
      ['a', 'b']
        .map(
          (value) =>
            `<label style="display: inline-flex; flex: 0 1 ${basis ?? `calc((${String(stackPx)}px - 100%) * 999)`}; min-width: max-content; height: 44px"><input type="radio" name="g" value="${value}"><span style="display: inline-block; width: 100px"></span></label>`,
        )
        .join('')
    const rowOf = (width: string, stackPx: number, basis?: string): string =>
      `<div class="row" style="display: flex; flex-wrap: wrap; gap: 8px; width: ${width}">${choicesOf(stackPx, basis)}</div>`
    // A group as wide as its choices, in a flex row of 600px: the row's width comes from the choices, and its stack point
    // (one row of them and 8px) is more than the width they hand it back
    const groupOf = (stackPx: number): string =>
      `<div style="display: flex; flex-wrap: wrap; width: 600px"><fieldset style="min-width: 0; margin: 0; padding: 0; border: 0"><div class="row" style="display: flex; flex-wrap: wrap; gap: 8px">${choicesOf(stackPx)}</div></fieldset></div>`

    // Act
    await page.setContent(rowOf('300px', 400))
    const stackedThoughItFits = await fromPage(page, readStackedChoices)
    await page.setContent(groupOf(258))
    const asWideAsItsChoices = await fromPage(page, readStackedChoices)
    await page.setContent(rowOf('200px', 240))
    const stackedWhereItMust = await fromPage(page, readStackedChoices)
    await page.setContent(rowOf('300px', 240))
    const oneRow = await fromPage(page, readStackedChoices)
    await page.setContent(rowOf('300px', 240, '100%'))
    const noStackRule = await fromPage(page, readStackedChoices)

    // Assert
    expect(stackedThoughItFits).toEqual([
      '2 choices in div.row stand in a column, though one row of them takes 250px of the 300px it has',
    ])
    expect(asWideAsItsChoices).toEqual([
      '2 choices in div.row stand in a column, though one row of them takes 250px of the 600px it has',
    ])
    expect(stackedWhereItMust).toEqual([])
    expect(oneRow).toEqual([])
    expect(noStackRule).toEqual([])
  },
)

// No tag: WebKit 27.2 widens the grid of cards with the choices that the measure widens, where Chromium and Firefox keep
// it at the page's width (#911), so the test runs in every project
test("the stacked-choice measure reads the room of a row in a card of a grid of cards as the card's, also in an engine that widens the grid with the choices it widens for the measure: it passes a column the card has no room to stand in a row, names a column whose row fits the card, and gives the grid and the page their own style back", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  // Three choices of 84px with two gaps of 8px: one row of them takes 268px
  const choices = ['a', 'b', 'c']
    .map(
      (value) =>
        `<label style="position: relative; display: inline-flex; flex: 0 1 calc((270px - 100%) * 999); min-width: max-content; height: 44px"><input type="radio" name="g" value="${value}" style="position: absolute; width: 1px; height: 1px; margin: 0; opacity: 0"><span style="display: inline-block; width: 84px"></span></label>`,
    )
    .join('')
  // The states page's frame: a grid of cards that fit their columns (`minmax(min(100%, 16rem), 1fr)`), the grid an item
  // of the page's own grid, each card with 16px of padding and a border of 1px around the row
  const cardsIn = (pageWidthPx: number): string =>
    `<style>.cards { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)) }</style><main style="display: grid; width: ${String(pageWidthPx)}px"><div class="cards"><section style="display: grid; min-width: 0; padding: 16px; border: 1px solid; box-sizing: border-box"><div class="row" style="display: flex; flex-wrap: wrap; gap: 8px">${choices}</div></section><section style="min-height: 44px"></section></div></main>`

  // Act
  // A card 260px inside: one row of the choices does not fit, and the stack rule (270px) stands them in a column
  await page.setContent(cardsIn(294))
  const noRoomForARow = await fromPage(page, readStackedChoices)
  // The read holds the grid for its measure alone: the grid keeps no declaration of its own, the page keeps its own
  const stylesAfterTheRead = await page.evaluate(() => [
    document.querySelector('main')?.getAttribute('style'),
    document.querySelector<HTMLElement>('.cards')?.style.length,
  ])
  // A card 366px inside, under a stack rule of 400px: the column stands where one row fits
  await page.setContent(
    cardsIn(400).replaceAll('calc((270px - 100%)', 'calc((400px - 100%)'),
  )
  const roomForARow = await fromPage(page, readStackedChoices)

  // Assert
  expect(noRoomForARow).toEqual([])
  expect(stylesAfterTheRead).toEqual(['display: grid; width: 294px', 0])
  expect(roomForARow).toEqual([
    '3 choices in div.row stand in a column, though one row of them takes 268px of the 366px it has',
  ])
})

test(
  'the stack-point measure names a row whose stack point stands it in a column where one row of its choices fits, a group that reads its holder with such a stack point, and rows of three and of two that wrap at their own widths under their stack point, and passes a stack point 2px over one row and a row with no stack rule',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    // Choices of 100px each, so that one row of three takes 316px with its two gaps of 8px
    const choicesOf = (basis: string, count: number): string =>
      Array.from(
        { length: count },
        (_, index) =>
          `<label style="display: inline-flex; flex: 0 1 ${basis}; min-width: max-content; height: 44px"><input type="radio" name="g" value="${String(index)}" style="appearance: none; width: 0; height: 0; margin: 0"><span style="display: inline-block; width: 100px"></span></label>`,
      ).join('')
    const rowOf = (basis: string, count = 3): string =>
      `<div class="row" style="display: flex; flex-wrap: wrap; gap: 8px; width: 600px">${choicesOf(basis, count)}</div>`
    // A group as wide as its choices, whose choices read the width of the box that holds it (a container)
    const groupOf = (stackPx: number): string =>
      `<div style="container-type: inline-size; width: 600px"><div style="display: flex; flex-wrap: wrap"><fieldset style="min-width: 0; margin: 0; padding: 0; border: 0"><div class="row" style="display: flex; flex-wrap: wrap; gap: 8px">${choicesOf(`calc((${String(stackPx)}px - 100cqw) * 999)`, 3)}</div></fieldset></div></div>`

    // Act
    await page.setContent(rowOf('calc((400px - 100%) * 999)'))
    const looseStackPoint = await fromPage(page, readStackPointFaults)
    await page.setContent(rowOf('calc((400px - 100%) * 999)', 2))
    const looseStackPointOfTwo = await fromPage(page, readStackPointFaults)
    await page.setContent(groupOf(400))
    const looseGroup = await fromPage(page, readStackPointFaults)
    await page.setContent(rowOf('calc((250px - 100%) * 999)'))
    const tightStackPoint = await fromPage(page, readStackPointFaults)
    await page.setContent(rowOf('calc((150px - 100%) * 999)', 2))
    const tightStackPointOfTwo = await fromPage(page, readStackPointFaults)
    await page.setContent(rowOf('calc((318px - 100%) * 999)'))
    const ownStackPoint = await fromPage(page, readStackPointFaults)
    await page.setContent(groupOf(318))
    const ownGroup = await fromPage(page, readStackPointFaults)
    await page.setContent(rowOf('auto'))
    const noStackRule = await fromPage(page, readStackPointFaults)

    // Assert
    expect(looseStackPoint).toEqual([
      '3 choices in div.row stand in a column below 400px, though one row of them fits from 316px',
    ])
    expect(looseStackPointOfTwo).toEqual([
      '2 choices in div.row stand in a column below 400px, though one row of them fits from 208px',
    ])
    expect(looseGroup).toEqual([
      '3 choices in div.row stand in a column below 400px, though one row of them fits from 316px',
    ])
    expect(tightStackPoint).toEqual([
      '3 choices in div.row stand on 2 rows at their own widths just below their stack point of 316px, where the rule should stand them in one column',
    ])
    expect(tightStackPointOfTwo).toEqual([
      '2 choices in div.row stand on 2 rows at their own widths just below their stack point of 208px, where the rule should stand them in one column',
    ])
    expect(ownStackPoint).toEqual([])
    expect(ownGroup).toEqual([])
    expect(noStackRule).toEqual([])
  },
)

test(
  'the stacked-look measure names a column of choices whose words stand centred, a column whose choices keep their own widths and a row with no stack rule whose choices each wrap on their own, one to a line, and passes a column of choices as wide as it with their words at the start, a row of choices, a row with no stack rule whose choices fill their lines with their words at the start and a column as wide as its widest marked choice',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const choicesOf = (justify: string): string =>
      ['Compact', 'Normal size', 'Spacious']
        .map(
          (word) =>
            `<label style="display: inline-flex; align-items: center; justify-content: ${justify}; gap: 6px; padding: 0 12px; height: 44px; flex: 0 1 calc((600px - 100%) * 999); min-width: max-content; font: 14px/1 sans-serif"><input type="radio" name="g" style="appearance: none; width: 0; height: 0; margin: 0">${word}</label>`,
        )
        .join('')
    const rowOf = (width: string, justify: string): string =>
      `<div class="row" style="display: flex; flex-wrap: wrap; gap: 8px; width: ${width}">${choicesOf(justify)}</div>`
    // A column whose choices stand at their own widths, as a switch whose track is a column of its items
    const ownWidths = `<div class="row" style="display: flex; flex-wrap: wrap; flex-direction: column; align-items: flex-start; gap: 4px; width: 200px">${[
      'Compact',
      'Normal size',
      'Spacious',
    ]
      .map(
        (word) =>
          `<button aria-pressed="false" style="height: 44px; padding: 0 12px; font: 14px/1 sans-serif">${word}</button>`,
      )
      .join('')}</div>`

    // Act
    await page.setContent(rowOf('200px', 'center'))
    const centred = await fromPage(page, readStackedLooks)
    await page.setContent(ownWidths)
    const atOwnWidths = await fromPage(page, readStackedLooks)
    await page.setContent(rowOf('200px', 'flex-start'))
    const atTheStart = await fromPage(page, readStackedLooks)
    await page.setContent(rowOf('700px', 'center'))
    const oneRow = await fromPage(page, readStackedLooks)
    // A row with no stack rule whose choices each wrap on their own: one choice to a line at their own widths, which a
    // reader sees as a column as much as a stacked one (#597)
    await page.setContent(
      `<div class="row" style="display: flex; flex-wrap: wrap; gap: 8px; width: 120px">${[
        'Compact',
        'Normal size',
        'Spacious',
      ]
        .map(
          (word) =>
            `<label style="display: inline-flex; align-items: center; justify-content: center; padding: 0 12px; height: 44px; font: 14px/1 sans-serif; white-space: nowrap"><input type="radio" name="g" style="appearance: none; width: 0; height: 0; margin: 0">${word}</label>`,
        )
        .join('')}</div>`,
    )
    const wrappedOneByOne = await fromPage(page, readStackedLooks)
    // A row with no stack rule whose choices each take a whole line, their words at the start: one look, whatever put it there
    await page.setContent(
      `<div class="row" style="display: flex; flex-wrap: wrap; gap: 8px; width: 120px">${[
        'Compact',
        'Normal size',
        'Spacious',
      ]
        .map(
          (word) =>
            `<label style="display: inline-flex; flex: 1 1 100%; align-items: center; justify-content: flex-start; padding: 0 12px; height: 44px; font: 14px/1 sans-serif; white-space: nowrap"><input type="radio" name="g" style="appearance: none; width: 0; height: 0; margin: 0">${word}</label>`,
        )
        .join('')}</div>`,
    )
    const filledOneByOne = await fromPage(page, readStackedLooks)
    // A column as wide as its widest choice, a mark before each choice's words: the widest has less room after its
    // words than before them, and its words still start where the others' do
    await page.setContent(
      `<div class="row" style="display: inline-flex; flex-direction: column; flex-wrap: wrap; gap: 4px">${[
        'Compact',
        'Normal size',
      ]
        .map(
          (word) =>
            `<label style="display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 44px; font: 14px/1 sans-serif"><input type="radio" name="g" style="width: 16px; margin: 0">${word}</label>`,
        )
        .join('')}</div>`,
    )
    const markedToTheWidest = await fromPage(page, readStackedLooks)

    // Assert
    expect(centred).toEqual([
      '3 choices in div.row stand in a column with their words centred',
    ])
    expect(atOwnWidths).toEqual([
      '3 choices in div.row stand in a column, not each as wide as it',
    ])
    expect(atTheStart).toEqual([])
    expect(oneRow).toEqual([])
    expect(wrappedOneByOne).toEqual([
      '3 choices in div.row stand in a column, not each as wide as it',
    ])
    expect(filledOneByOne).toEqual([])
    expect(markedToTheWidest).toEqual([])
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
  'the lone-state measure names a key of four held states of different widths that stands three and one, and passes the key two and two, four in a row, and a row of four boxes with no held state',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const states = (classes: readonly string[]): string =>
      classes
        .map(
          (name, index) =>
            `<div class="held"><a inert class="${name}" href="#" style="display: block; width: ${String(56 + index * 6)}px; height: 56px; background: #333"></a></div>`,
        )
        .join('')
    const held = ['rl', 'rl is-hover', 'rl is-focus', 'rl is-active']
    const rowOf = (inner: string, style: string): string =>
      `<div class="row" style="${style}; gap: 16px; align-items: flex-start">${inner}</div>`

    // Act
    await page.setContent(
      rowOf(states(held), 'display: flex; flex-wrap: wrap; width: 260px'),
    )
    const threeAndOne = await fromPage(page, readLoneStates)
    await page.setContent(
      rowOf(
        states(held),
        'display: grid; grid-template-columns: repeat(2, max-content); width: 260px',
      ),
    )
    const twoAndTwo = await fromPage(page, readLoneStates)
    await page.setContent(
      rowOf(states(held), 'display: flex; flex-wrap: wrap; width: 400px'),
    )
    const fourInARow = await fromPage(page, readLoneStates)
    await page.setContent(
      rowOf(
        states(['rl', 'rl', 'rl', 'rl']),
        'display: flex; flex-wrap: wrap; width: 260px',
      ),
    )
    const noHeldState = await fromPage(page, readLoneStates)

    // Assert
    expect(threeAndOne).toEqual(['4 states in div.row stand 3 and 1 on 2 rows'])
    expect(twoAndTwo).toEqual([])
    expect(fourInARow).toEqual([])
    expect(noHeldState).toEqual([])
  },
)

test(
  'the lone measures name four plain buttons that stand three and one, three narrow cards beside a wide card, and grids of five or seven equal cards leaving one alone, and pass buttons that grow, a row of four, two by two, a column of four, links in a line of text, a card that fills its row and balanced rows',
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
    const gridOf = (inner: string, columns = 'repeat(2, 150px)'): string =>
      `<div style="display: grid; grid-template-columns: ${columns}; gap: 8px">${inner}</div>`
    const nCards = (count: number, lastStyle = ''): string =>
      Array.from(
        { length: count },
        (_unused, index) =>
          `<section style="${index === count - 1 ? lastStyle : ''}; height: 60px; border: 1px solid #888; background: #222">Card ${String(index + 1)}</section>`,
      ).join('')
    const balancedSeven = [4, 4, 4, 6, 6, 6, 6]
      .map(
        (span, index) =>
          `<section style="grid-column: span ${String(span)}; height: 60px; border: 1px solid #888; background: #222">State ${String(index + 1)}</section>`,
      )
      .join('')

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
    await page.setContent(rowOf(buttons(), '90px'))
    const oneColumn = await fromPage(page, readLoneChoices)
    await page.setContent(
      '<p style="width: 120px; font: 16px sans-serif">See <a href="#a">one</a>, <a href="#b">two</a>, <a href="#c">three</a> and <a href="#d">four</a>.</p>',
    )
    const linksInText = await fromPage(page, readLoneChoices)
    await page.setContent(gridOf(cards('width: auto')))
    const besideAWideCard = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(cards('grid-column: 1 / -1')))
    const fillsItsRow = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(nCards(5)))
    const fiveLone = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(nCards(5, 'grid-column: 1 / -1')))
    const fiveFullLast = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(nCards(7), 'repeat(3, 150px)'))
    const sevenLone = await fromPage(page, readLoneCards)
    await page.setContent(gridOf(balancedSeven, 'repeat(12, 40px)'))
    const sevenBalanced = await fromPage(page, readLoneCards)

    // Assert
    expect(threeAndOne).toEqual(['4 choices in div stand 3 and 1 on 2 rows'])
    expect(grown).toEqual([])
    expect(oneRow).toEqual([])
    expect(twoByTwo).toEqual([])
    expect(oneColumn).toEqual([])
    expect(linksInText).toEqual([])
    expect(besideAWideCard).toEqual(['3 cards in div stand 2 and 1 on 2 rows'])
    expect(fillsItsRow).toEqual([])
    expect(fiveLone).toEqual(['5 cards in div stand 2 and 2 and 1 on 3 rows'])
    expect(fiveFullLast).toEqual([])
    expect(sevenLone).toEqual(['7 cards in div stand 3 and 3 and 1 on 3 rows'])
    expect(sevenBalanced).toEqual([])
  },
)

/**
 * Reads each drawing of an expanded window on the adaptive layout's page: whether its note pane is wider than its
 * related pane, and each text of an empty state that shows, as the words of each of its lines.
 *
 * @param page - The browser's page, on `/specimens/adaptive-layout--desktop`.
 * @returns For each drawing, whether the note pane has the larger share, and the lines of each of its empty states.
 */
async function readExpandedDrawings(
  page: Page,
): Promise<{ readonly noteIsWider: boolean; readonly texts: string[][][] }[]> {
  return page.locator('.fr.desktop').evaluateAll((drawings) =>
    drawings.map((drawing) => {
      const widthOf = (selector: string): number =>
        drawing.querySelector(selector)?.getBoundingClientRect().width ?? 0
      const texts: string[][][] = []
      // Each empty state that shows, read word by word
      for (const empty of drawing.querySelectorAll('.empty')) {
        const byTop = new Map<number, string[]>()
        const walker = document.createTreeWalker(empty, NodeFilter.SHOW_TEXT)
        // Each text of the empty state, whose words each have a line
        for (
          let node = walker.nextNode();
          node !== null;
          node = walker.nextNode()
        ) {
          // A word of a text that shows takes a box on a line
          for (const word of (node.textContent ?? '').matchAll(/\S+/gu)) {
            const range = document.createRange()
            range.setStart(node, word.index)
            range.setEnd(node, word.index + word[0].length)
            const box = range.getBoundingClientRect()
            // A word that takes no room is hidden
            if (box.width > 0) {
              const top = Math.round(box.top)
              byTop.set(top, [...(byTop.get(top) ?? []), word[0]])
            }
          }
        }
        // An empty state that is hidden has no line
        if (byTop.size > 0) {
          texts.push([...byTop.values()])
        }
      }
      return {
        noteIsWider: widthOf('.detail') > widthOf('.support'),
        texts,
      }
    }),
  )
}

test("the expanded window's drawing gives the note pane the larger share and stands no word of an empty state alone on a line, in a phone's stage and at every width the page is read at", async ({
  page,
}) => {
  // Arrange
  const faults: string[] = []
  await page.goto('/specimens/adaptive-layout--desktop')
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )

  // Act
  // Each width the page is read at, the phone's stage first
  for (const width of [342, 390, 680, 704, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    const drawings = await readExpandedDrawings(page)
    expect(drawings).toHaveLength(3)
    // Each drawing: the live one and the two held ones
    for (const [index, drawing] of drawings.entries()) {
      // The note pane, which the layout is about, is the wider of the two
      if (!drawing.noteIsWider) {
        faults.push(
          `${String(width)}px, drawing ${String(index + 1)}: the note pane is narrower than the related pane`,
        )
      }
      // A line of one word, in a text of more than one word, stands alone
      for (const lines of drawing.texts) {
        const lone = lines.filter(
          (line) => line.length === 1 && lines.flat().length > 1,
        )
        // Each word alone on its line is a fault
        for (const line of lone) {
          faults.push(
            `${String(width)}px, drawing ${String(index + 1)}: "${line.join(' ')}" of "${lines.flat().join(' ')}" stands alone on a line`,
          )
        }
      }
    }
  }

  // Assert
  expect(faults).toEqual([])
})

test(
  "the window's states show every window's title whole, the restored and the full-screen window's too, in a phone's stage and at every width the page is read at (#933)",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const cut: string[] = []
    await page.goto('/specimens/window--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
      { timeout: SPECIMEN_READY_MS },
    )
    await page.getByLabel('Restore the window').check()
    await page.getByLabel('Pointer at the top edge').check()

    // Act
    // Each width the page is read at, the phone's stage first
    for (const width of [342, 390, 704, 1280]) {
      await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
      const titles = await page.locator('.win .title').evaluateAll((elements) =>
        elements.map((element) => ({
          words: element.textContent,
          hiddenPx: element.scrollWidth - element.clientWidth,
        })),
      )
      expect(titles).toHaveLength(5)
      // Each title whose box hides part of its words
      for (const title of titles.filter(({ hiddenPx }) => hiddenPx > 0)) {
        cut.push(
          `${String(width)}px: "${title.words}" shows ${String(title.hiddenPx)}px less than its words`,
        )
      }
    }

    // Assert
    expect(cut).toEqual([])
  },
)

/** The pages whose chips draw a dot on the chosen one: a choice must move no chip on them (`pr264-vl-102`). */
const CHIP_PAGES: readonly {
  readonly name: string
  readonly address: string
  readonly chipCount: number
}[] = [
  {
    name: 'token tree',
    address: '/specimens/design-tokens--tree',
    chipCount: 5,
  },
  {
    name: 'column rules',
    address: '/specimens/columns--column-rules',
    chipCount: 10,
  },
]

/** Where a chip stands in its row and how big it is, to a tenth of a pixel. */
interface ChipBox {
  readonly name: string
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/**
 * Reads the box of every chip of the page: its words, its place in the row that holds it and its size. The place is
 * counted from the row's own corner, so that a choice that makes the demonstration under the chips taller moves the
 * groups below it and no chip within its row.
 *
 * @param page - The browser's page, with a specimen on it.
 * @returns One box for each chip, in the order of the page.
 */
async function chipBoxesOf(page: Page): Promise<ChipBox[]> {
  return page.locator('label.pick').evaluateAll((chips) =>
    chips.map((chip) => {
      const box = chip.getBoundingClientRect()
      const row = chip.parentElement?.getBoundingClientRect()
      return {
        name: (chip.textContent ?? '').trim(),
        left: Math.round((box.left - (row?.left ?? 0)) * 10) / 10,
        top: Math.round((box.top - (row?.top ?? 0)) * 10) / 10,
        width: Math.round(box.width * 10) / 10,
        height: Math.round(box.height * 10) / 10,
      }
    }),
  )
}

/**
 * Opens a chip page at a width, once the specimen runs.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page.
 * @param width - The window's width in px.
 */
async function openChipPage(
  page: Page,
  address: string,
  width: number,
): Promise<void> {
  // Navigate before resizing so Firefox with touch emulation never hangs resizing about:blank
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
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
}

// Each page that draws a dot on the chosen chip is held by a mouse, by the keys and by touch
for (const chipPage of CHIP_PAGES) {
  test(
    `choosing a chip with a mouse changes no chip's width or place in its row on the ${chipPage.name} at 342, 390, 768 and 1280 px`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const moved: string[] = []

      // Act
      for (const width of [342, 390, 768, 1280]) {
        await openChipPage(page, chipPage.address, width)
        const atRest = await chipBoxesOf(page)
        expect(atRest).toHaveLength(chipPage.chipCount)
        // Each chip is chosen in turn, and every chip is measured again
        for (let index = 0; index < atRest.length; index += 1) {
          await page.locator('label.pick').nth(index).click()
          const afterwards = await chipBoxesOf(page)
          // A chip that is no longer where it was, or is not as wide, is a move
          if (JSON.stringify(afterwards) !== JSON.stringify(atRest)) {
            moved.push(
              `${String(width)}px: choosing ${atRest[index]?.name ?? ''} moved a chip`,
            )
          }
        }
      }

      // Assert
      expect(moved).toEqual([])
    },
  )

  test(
    `choosing a chip with the arrow keys changes no chip's width or place in its row on the ${chipPage.name} at 342 and 1280 px`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const moved: string[] = []

      // Act
      for (const width of [342, 1280]) {
        await openChipPage(page, chipPage.address, width)
        const atRest = await chipBoxesOf(page)
        const groups = page.locator('fieldset')
        // Each group of chips: the arrow keys walk the chosen chip all the way round
        for (let group = 0; group < (await groups.count()); group += 1) {
          const radios = groups.nth(group).locator('input[type="radio"]')
          await groups.nth(group).locator('input[type="radio"]:checked').focus()
          // One press for each chip of the group
          for (let press = 0; press < (await radios.count()); press += 1) {
            await page.keyboard.press('ArrowRight')
            const afterwards = await chipBoxesOf(page)
            // A chip that is no longer where it was, or is not as wide, is a move
            if (JSON.stringify(afterwards) !== JSON.stringify(atRest)) {
              moved.push(
                `${String(width)}px: arrow press ${String(press + 1)} in group ${String(group + 1)} moved a chip`,
              )
            }
          }
        }
      }

      // Assert
      expect(moved).toEqual([])
    },
  )
}

test.describe('on a phone with a touch screen', () => {
  test.use({
    viewport: { width: 342, height: WINDOW_HEIGHT_PX },
    hasTouch: true,
    isMobile: true,
  })

  // The same two pages, by touch
  for (const chipPage of CHIP_PAGES) {
    test(`a tap on a chip changes no chip's width or place in its row on the ${chipPage.name} at 342 and 390 px`, async ({
      page,
    }) => {
      // Arrange
      const moved: string[] = []

      // Act
      for (const width of [342, 390]) {
        await openChipPage(page, chipPage.address, width)
        const atRest = await chipBoxesOf(page)
        // Each chip is tapped in turn, and every chip is measured again
        for (let index = 0; index < atRest.length; index += 1) {
          await page.locator('label.pick').nth(index).tap()
          const afterwards = await chipBoxesOf(page)
          // A chip that is no longer where it was, or is not as wide, is a move
          if (JSON.stringify(afterwards) !== JSON.stringify(atRest)) {
            moved.push(
              `${String(width)}px: tapping ${atRest[index]?.name ?? ''} moved a chip`,
            )
          }
        }
      }

      // Assert
      expect(moved).toEqual([])
    })
  }
})
