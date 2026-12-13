import { expect, test, type Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'

/** What a mouse's pointer needs each way, in CSS px (`--hit-mouse` in theme.css; DESIGN.md, "Hit areas"). */
const MOUSE_TARGET_PX = 40

/** How the mouse's sweep asks: each target about one window first, at a mouse's 40px. */
const MOUSE_SWEEP = { stopWhenEnough: true, minimum: MOUSE_TARGET_PX }

/** What the sweep measured of a page or a part of it. */
type HitAreas = Awaited<ReturnType<typeof measureHitAreas>>

/**
 * The pages whose sweep is cut into parts, each a test of its own, with the number of parts. A hit test costs what the
 * page's positioned boxes cost, and the Components index has the most: its 418 targets took 61,940 hit tests at about
 * 200 µs each in WebKit, 14.3 s on the release Mac and 17 to 35 s on a GitHub runner, against the test's 30 s (#928).
 * Every other page of {@link PAGES} took under 5 s there.
 */
const PARTS_OF_PAGE: Readonly<Record<string, number>> = {
  '/atlas/components': 6,
}

/**
 * The most elements a piece of a page holds before it is cut into its children: few enough that a list's rows are
 * pieces of their own, so that the rows of a long list are dealt out among the parts.
 */
const PIECE_ELEMENTS = 40

/**
 * Cuts a page into pieces and deals them out to its parts in turn, marking each piece with the part it goes to
 * (`data-sweep-part`, from 1). A piece is an element that holds at most `most` elements, a control (or what may be one,
 * a wider set than the targets of `hit-area.ts`), or an element the page does not draw; anything else is cut into its
 * children. So every target lies in exactly one piece: what is cut is never a target, and its children hold all it
 * held. Runs inside the page, so it takes no closure; {@link areasOfPart} calls it.
 *
 * @param body - The page's body.
 * @param options - `parts`: how many parts the page is cut into. `most`: the most elements a piece holds.
 *
 * @example
 * ```ts
 * dealPieces(document.body, { parts: 4, most: 40 }) // the header, each row of a long list, … marked 1, 2, 3, 4, 1, …
 * ```
 */
function dealPieces(
  body: Element,
  { parts, most }: { parts: number; most: number },
): void {
  /** Whether an element is a piece of its own: small, a control, or not drawn (nothing in it takes a press). */
  const isWhole = (element: Element): boolean =>
    element.getElementsByTagName('*').length <= most ||
    element.matches('a, button, input, select, textarea, summary, [role]') ||
    !element.checkVisibility()
  const pieces: Element[] = []
  /** Keeps an element whole as a piece, or cuts it into its children. */
  const cut = (element: Element): void => {
    // A piece is kept whole
    if (isWhole(element)) {
      pieces.push(element)
      return
    }
    // Each child of what is cut, in the page's order
    for (const child of element.children) {
      cut(child)
    }
  }
  cut(body)
  // Each piece goes to the next part in turn, so that each part holds a share of every long list
  pieces.forEach((piece, index) => {
    piece.setAttribute('data-sweep-part', String((index % parts) + 1))
  })
}

/**
 * Sweeps one part of the page in view with a mouse's measure: the whole page from its root when it is one part, or
 * the pieces that {@link dealPieces} deals to the part. The tests of every page call it, and the proof that the parts
 * of a page hold every target.
 *
 * @param page - The page, loaded and at rest.
 * @param part - Which part, from 1.
 * @param parts - How many parts the page is cut into.
 * @returns The measure of each target of the part.
 *
 * @example
 * ```ts
 * const areas = await areasOfPart(page, 2, 4) // the second quarter of the Components index's targets
 * ```
 */
async function areasOfPart(
  page: Page,
  part: number,
  parts: number,
): Promise<HitAreas> {
  // A page in one part is swept whole, from its root
  if (parts === 1) {
    return measureHitAreas(page.locator('html'), MOUSE_SWEEP)
  }
  await page
    .locator('body')
    .evaluate(dealPieces, { parts, most: PIECE_ELEMENTS })
  const areas: HitAreas = []
  // Each piece of the part, in the page's order
  for (const piece of await page
    .locator(`[data-sweep-part="${String(part)}"]`)
    .all()) {
    areas.push(...(await measureHitAreas(piece, MOUSE_SWEEP)))
  }
  return areas
}

/**
 * A page of each kind the site has: the home page, the Atlas index, an area's index, an entry, a decision, the Decisions,
 * Variants, A to Z, Galleries, Systems and Exhibitions indexes, the licence, About, the changelog and the 404. A rule of
 * the frame's links and controls holds for each kind, whose own parts (a stage, a table of rows, a list of filters) are
 * pressed with a mouse as well.
 */
const PAGES = [
  '/',
  '/atlas',
  '/atlas/components',
  '/atlas/components/drawer',
  '/atlas/ux/microcopy',
  '/decisions',
  '/decisions/drawer-over-or-beside',
  '/variants',
  '/atlas/a-z',
  '/galleries',
  '/systems',
  '/exhibitions',
  '/exhibitions/easing-twelve-curves',
  '/systems/primer',
  '/galleries/picks/command-palettes',
  '/licence',
  '/about',
  '/changelog',
  '/no-such-page',
]

// A page of each kind, a test of its own so that the page that fails names itself, and a page of PARTS_OF_PAGE a test
// for each part, so that each ends well inside the test's time. Chromium's desktop window has a fine pointer and no touch
// screen, which is where the 40px rule stands (a touch screen has the 44px of `touch.spec.ts`).
for (const address of PAGES) {
  const parts = PARTS_OF_PAGE[address] ?? 1
  // Each part of the page, a test of its own
  for (let part = 1; part <= parts; part += 1) {
    test(
      `with a mouse, every link and control of ${address}${parts === 1 ? '' : ` (part ${String(part)} of ${String(parts)})`} takes a press over 40 by 40 px at 1280 by 800`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width: 1280, height: 800 })
        await page.goto(address)
        // A scan made before the page's islands have started would pass on a page that is not there yet
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

        // Act
        // Where a press lands on every target, a link's stretched ::after counted and what covers a target taken away
        const areas = await areasOfPart(page, part, parts)
        const smallTargets = areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
          )

        // Assert
        // A scan that found no target would pass on nothing
        expect(areas.length).toBeGreaterThan(10)
        expect(smallTargets).toEqual([])
      },
    )
  }
}

// A card: protects = the cut of a page into parts (PARTS_OF_PAGE), which must leave no target out and name a small one
// wherever it stands; fails_when = a target lies in no part (a control holding many elements cut into its children) or in
// two, or a small target goes unnamed; no_claim = how the parts share the work, which the tests' times show.
test(
  'with a mouse, a page cut into four parts is swept whole: its parts name a link 30 px high among the rows of a long list and a button 30 px wide beside the list, and hold each of its 63 targets once',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    const rows = Array.from(
      { length: 60 },
      (_, index) =>
        `<li><a href="#row-${String(index + 1)}" style="height: ${index === 39 ? 30 : 44}px">Row ${String(index + 1)}</a></li>`,
    ).join('')
    const spans = Array.from(
      { length: 50 },
      (_, index) => `<span>${index === 0 ? 'Many parts' : ''}</span>`,
    ).join('')
    await page.setContent(`
      <style>
        body { margin: 0; }
        a, button { display: block; box-sizing: border-box; width: 200px; height: 44px; }
        ul { margin: 0; padding: 0; list-style: none; }
      </style>
      <body>
        <header><a href="#home">Home</a><button style="width: 30px">Go</button></header>
        <nav><ul>${rows}</ul></nav>
        <button>${spans}</button>
      </body>`)

    // Act
    const whole = await measureHitAreas(page.locator('html'), MOUSE_SWEEP)
    const inParts: HitAreas = []
    // Each of the four parts, swept as the tests of a page in parts sweep it
    for (let part = 1; part <= 4; part += 1) {
      inParts.push(...(await areasOfPart(page, part, 4)))
    }

    // Assert
    expect(inParts).toHaveLength(63)
    expect(inParts.map((area) => area.target).sort()).toEqual(
      whole.map((area) => area.target).sort(),
    )
    expect(
      inParts
        .filter((area) => !area.isEnough)
        .map((area) => area.target)
        .sort(),
    ).toEqual(['a "Row 40"', 'button "Go"'])
  },
)

/**
 * The windows where the page's rail (its contents and its actions) changes place: the disclosure "On this page" above
 * the title below 1280px, the aside from it, and at both sides of the change, 1279 and 1280, with a tablet's and a small
 * laptop's width before it. The review found its rows 32 to 33px high with a mouse at the three below 1280.
 */
const RAIL_WIDTHS = [768, 1023, 1279, 1280]

/**
 * A page of each way the rail is made: a documentation page with headings (the disclosure holds the rows and "Copy page"),
 * an area's index with none (its "Copy page" stands at the end of the page), an entry page (its own actions) and a decision
 * page. The rail is measured on the controls that Blume draws, wherever they stand.
 */
const RAIL_PAGES = [
  '/licence',
  '/atlas/color',
  '/atlas/components/drawer',
  '/decisions/drawer-over-or-beside',
]

// A card: protects = a mouse's press on the page's rail, whichever of its three places the page puts it in (the review's
// H2-2: the disclosure's rows, its "Copy page" and the end-of-page "Copy page" were 32 to 33px below 1280, the aside's 40);
// fails_when = a row or a button of the rail takes a press smaller than 40px each way at 768, 1023, 1279 or 1280; no_claim
// = the other targets of these pages below 1280 (the page's own rows are the other tests' at 1280), and a finger's 44px
// (`page-rail-touch.spec.ts`).
for (const address of RAIL_PAGES) {
  // Each width, a test of its own so that the width that fails names itself
  for (const width of RAIL_WIDTHS) {
    test(
      `with a mouse, the rail of ${address} (its rows and its actions, the disclosure open) takes a press over 40 by 40 px at ${String(width)} px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height: 900 })
        await page.goto(address)
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
        // The disclosure hides its rows while it is closed, and a closed row takes no press to measure
        await page
          .locator('details:has(blume-toc)')
          .evaluateAll((disclosures) => {
            // Each disclosure that holds a rail (a page has one, or none)
            for (const disclosure of disclosures) {
              disclosure.setAttribute('open', '')
            }
          })

        // Act
        const smallTargets: string[] = []
        let measuredCount = 0
        // The rail's three places, each root measured for the links and buttons inside it
        for (const root of [
          page.locator('blume-toc'),
          page.locator('[data-blume-toc]'),
          page.locator('[data-blume-page-actions]'),
        ]) {
          // A page has each of them once or not at all, and a root that is not there is a place the page does not use
          for (const element of await root.all()) {
            const areas = await measureHitAreas(element, {
              stopWhenEnough: true,
              minimum: MOUSE_TARGET_PX,
            })
            measuredCount += areas.length
            smallTargets.push(
              ...areas
                .filter((area) => !area.isEnough)
                .map(
                  (area) =>
                    `${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
                ),
            )
          }
        }

        // Assert
        // A page whose rail was not there would pass on nothing: each page has at least its "Copy page"
        expect(measuredCount).toBeGreaterThan(0)
        expect(smallTargets).toEqual([])
      },
    )
  }
}
