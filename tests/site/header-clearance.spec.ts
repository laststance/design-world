import { chromium, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * How far the focus mark reaches past a control's box, in CSS px: 2px of black against the box, then a 2px white outline
 * at a 2px offset (`theme.css`). A neighbour nearer than this lies over the mark and cuts it.
 */
const FOCUS_MARK_REACH_PX = 4

/** The slack that a browser's layout units (a sixtieth or a sixty-fourth of a px) may leave in a measured gap. */
const LAYOUT_SLACK_PX = 0.05

/**
 * The window widths where the bar's layout changes (`SiteHeader.astro`, `theme.css`): the narrowest phone, the width
 * below which "GitHub" leaves the bar (360), the page's side under 375, the tools' gap under 400, the search field from 640,
 * and the sections and "Connect your agent" in place of Menu from 64rem (GitHub giving way to the pill below 84rem), with
 * the field back from 78rem and GitHub back from 84rem, up to a wide desktop window (1920). Each stands with the width
 * before it, which is the other side of the change.
 */
const WIDTHS_WHERE_THE_BAR_CHANGES = [
  320, 359, 360, 374, 375, 399, 400, 639, 640, 1023, 1024, 1247, 1248, 1343,
  1344, 1440, 1920,
]

/** A sweep of the widths between them, every 8px from the narrowest window to the widest. */
const SWEPT_WIDTHS = Array.from({ length: 201 }, (_, step) => 320 + step * 8)

/** A control of the bar as the browser lays it out, from the left edge of the window. */
interface PlacedControl {
  readonly name: string
  readonly left: number
  readonly right: number
  /** How many lines the control's words stand on: one, unless they wrap. A control whose words are drawn by CSS alone
   * (the search field's) has none. */
  readonly lineCount: number
  /** Whether a press in the middle of the gap after this control lands on it or on its neighbour. */
  readonly isHitInTheGapAfter: boolean
}

/**
 * Reads the controls of the top bar that stand in it at the window's current width, from left to right, each with its
 * box, the lines its words stand on, and whether the press in the gap that follows it lands on a control of the bar.
 *
 * The bar holds the links and buttons that are drawn (the search dialog's own, shut, are not), so a control that a later
 * change adds to the bar is measured too. A press is asked of the browser (`elementFromPoint`) at three heights of the
 * bar, since a section's hit area is a stretched `::before` that reaches the bar's whole height. The lines are counted
 * from the boxes of the control's own text (a `Range` of each text node), since that `::before` overflows the link's box
 * and its scroll size says nothing of its words.
 *
 * @param page - The page that shows the bar.
 * @returns The controls in order of their left edge.
 */
async function controlsOfTheBar(page: Page): Promise<PlacedControl[]> {
  return page.evaluate(() => {
    const bar = document.querySelector('[data-blume-header]')
    // A page without the bar has nothing to measure, which the test reports as too few controls
    if (bar === null) {
      return []
    }
    // What a reader reads on the control: its name, or its words as they are drawn (Menu says "Menu" or "Close menu")
    const nameOf = (control: Element): string =>
      control.getAttribute('aria-label') ??
      ((control instanceof HTMLElement
        ? control.innerText
        : control.textContent
      ).trim() ||
        control.localName)
    // The lines the control's words are drawn on: the tops of the boxes of its text, one top for each line
    const lineCountOf = (control: Element): number => {
      const lineTops = new Set<number>()
      const texts = document.createTreeWalker(control, NodeFilter.SHOW_TEXT)
      // Each run of the control's own text, a word that is not rendered (Menu's "Close" while it is shut) having no box
      for (
        let text = texts.nextNode();
        text !== null;
        text = texts.nextNode()
      ) {
        const range = document.createRange()
        range.selectNodeContents(text)
        // A run that wraps has a box on each line it reaches
        for (const box of range.getClientRects()) {
          lineTops.add(Math.round(box.top))
        }
      }
      return lineTops.size
    }
    const controls = [...bar.querySelectorAll('a[href], button')]
      .filter(
        (control) =>
          control.getBoundingClientRect().width > 0 &&
          getComputedStyle(control).visibility === 'visible' &&
          control.closest('[data-blume-search-dialog]') === null,
      )
      .map((control) => ({ control, box: control.getBoundingClientRect() }))
      .toSorted((first, second) => first.box.left - second.box.left)
    return controls.map(({ control, box }, index) => {
      const next = controls[index + 1]
      // A press at the top, the middle and the foot of the bar, where the hit areas of the pills and of the sections end;
      // the last control has no gap after it
      const middleOfTheGap =
        next === undefined ? null : (box.right + next.box.left) / 2
      const isHitInTheGapAfter =
        middleOfTheGap !== null &&
        [4, 32, 60].some((height) => {
          const found = document.elementFromPoint(middleOfTheGap, height)
          return (
            found !== null &&
            bar.contains(found) &&
            found.closest('a, button') !== null
          )
        })
      return {
        name: nameOf(control),
        left: box.left,
        right: box.right,
        lineCount: lineCountOf(control),
        isHitInTheGapAfter,
      }
    })
  })
}

/**
 * Names what is wrong with the bar at one width, one sentence each: a control whose words wrap, a pair of neighbours
 * nearer than the focus mark's reach, a press that lands on a control in the gap between two, and a mark that the
 * window's edge cuts.
 *
 * @param controls - The bar's controls from {@link controlsOfTheBar}.
 * @param windowWidth - The window's width in px.
 * @returns The faults, empty when the bar has room.
 */
function faultsOfTheBar(
  controls: readonly PlacedControl[],
  windowWidth: number,
): string[] {
  // A control's words stand on one line: a bar too narrow for them would break them onto a second
  const faults: string[] = controls
    .filter((control) => control.lineCount > 1)
    .map(
      (control) =>
        `${windowWidth}px: the words of "${control.name}" wrap onto ${String(control.lineCount)} lines`,
    )
  // Each neighbouring pair, from the left
  for (const [index, control] of controls.entries()) {
    const next = controls[index + 1]
    // The last control has no neighbour on its right
    if (next !== undefined) {
      const gap = next.left - control.right
      // A neighbour nearer than the mark's reach cuts the mark, and one that overlaps shares a press
      if (gap < FOCUS_MARK_REACH_PX - LAYOUT_SLACK_PX) {
        faults.push(
          `${windowWidth}px: "${control.name}" and "${next.name}" are ${gap.toFixed(1)}px apart`,
        )
      }
      // A press in the gap must land on the bar itself and no control
      if (control.isHitInTheGapAfter) {
        faults.push(
          `${windowWidth}px: a press between "${control.name}" and "${next.name}" lands on a control`,
        )
      }
    }
  }
  const first = controls[0]
  const last = controls.at(-1)
  // The mark of the first control stands inside the window's left edge
  if (
    first !== undefined &&
    first.left - FOCUS_MARK_REACH_PX < -LAYOUT_SLACK_PX
  ) {
    faults.push(
      `${windowWidth}px: the mark of "${first.name}" starts ${(first.left - FOCUS_MARK_REACH_PX).toFixed(1)}px from the window's left edge`,
    )
  }
  // And the mark of the last one inside its right edge
  if (
    last !== undefined &&
    last.right + FOCUS_MARK_REACH_PX > windowWidth + LAYOUT_SLACK_PX
  ) {
    faults.push(
      `${windowWidth}px: the mark of "${last.name}" ends ${(last.right + FOCUS_MARK_REACH_PX - windowWidth).toFixed(1)}px past the window's right edge`,
    )
  }
  return faults
}

/**
 * The sweep of widths in five parts, each a test of its own, cut where the bar's layout changes: a phone's bar (Menu, the
 * search button), the search field from 640, the sections and "Connect your agent" in place of Menu and GitHub from 64rem,
 * and GitHub beside the pill from 84rem, in two parts up to 1920. One test of all 145 widths up to 1440 took 17.8 s of its
 * 30 s at two workers on a runner of CI and ran out of time at four (#637); a part lays out a share of them, 49 at most.
 * `fewest` and `most` are the controls the bar holds at the part's widths, so that a bar that was not there passes on
 * nothing: Menu, search and GitHub on a phone, the name, the seven sections, the search and "Connect your agent" from
 * 64rem, and GitHub beside them from 84rem.
 */
const SWEEP_PARTS = [
  { from: 320, to: 639, fewest: 3, most: 4 },
  { from: 640, to: 1023, fewest: 4, most: 4 },
  { from: 1024, to: 1343, fewest: 10, most: 10 },
  { from: 1344, to: 1631, fewest: 11, most: 11 },
  { from: 1632, to: 1920, fewest: 11, most: 11 },
] as const

// A card: protects = a reader's focus mark, press and words on every control of the top bar (the review's H2-1: the site's
// name and Menu overlapped by 4px at 390, so the name's capsule was cut and two hit areas shared a press; the sections
// overlapped by up to 10px from 1024 to 1100; #789: "Connect your agent" stands in the bar from 64rem); fails_when = a
// control's words wrap, two controls of the bar are nearer than the mark's reach, a press in the gap lands on one, or the
// window cuts the first or last mark, at any width of 320 to 1920; no_claim = the look of the ring (shell.spec.ts), the
// keyboard's order (header.spec.ts) and the words the search field draws with CSS (the next test holds its width).
for (const { from, to, fewest, most } of SWEEP_PARTS) {
  test(
    `no control of the top bar wraps its words, no two are nearer than the focus mark reaches, no press between two lands on a control, and the window cuts no mark, at every width where the bar changes and every 8px from ${String(from)} to ${String(to)}`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 1440, height: 800 })
      await page.goto('/atlas/components/drawer')
      const widths = [
        ...new Set([...WIDTHS_WHERE_THE_BAR_CHANGES, ...SWEPT_WIDTHS]),
      ]
        .filter((width) => width >= from && width <= to)
        .toSorted((first, second) => first - second)
      const faults: string[] = []
      let controlCounts: number[] = []

      // Act
      // Each width: the browser lays the bar out again, and every neighbouring pair is measured
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 })
        const controls = await controlsOfTheBar(page)
        controlCounts = [...controlCounts, controls.length]
        faults.push(...faultsOfTheBar(controls, width))
      }

      // Assert
      expect([Math.min(...controlCounts), Math.max(...controlCounts)]).toEqual([
        fewest,
        most,
      ])
      expect(faults).toEqual([])
    },
  )
}

// A card: protects = the bar holds its parts at their natural width (from 64rem the seven sections stand 8px apart and
// are never squeezed into each other, and the name stands 16px from the first of them), with the search as a field where
// it fits beside "Connect your agent" and as its 44px button where it does not; fails_when = the sections' gaps shrink
// below 8px, the name comes nearer the sections, or the search is a field at a width the bar has no room for it, or a
// button where it has; no_claim = the clearance of every pair at every width (the test above).
test(
  'the top bar keeps the sections 8px apart and 16px from the name from 64rem, and shows the search as a field below 64rem from 640px and from 78rem, and as its 44px button elsewhere',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    const widthsAndSearchWidths = [
      [320, 44],
      [639, 44],
      [640, 256],
      [1023, 256],
      [1024, 44],
      [1100, 44],
      [1184, 44],
      [1247, 44],
      [1248, 256],
      [1440, 256],
      [1920, 256],
    ]
    const searchWidths: number[][] = []
    const sectionGaps: number[][] = []
    const nameGaps: number[] = []

    // Act
    // Each width: the search's width, the gaps between the section links where they stand in the bar, and the gap
    // between the name's box and the first section's
    for (const [width = 0] of widthsAndSearchWidths) {
      await page.setViewportSize({ width, height: 800 })
      searchWidths.push([
        width,
        await page
          .locator('[data-blume-search-open]')
          .evaluate((search) =>
            Math.round(search.getBoundingClientRect().width),
          ),
      ])
      const boxes = await page
        .locator('[data-blume-header] .section-links.bar a')
        .evaluateAll((links) =>
          links
            .map((link) => link.getBoundingClientRect())
            // Below 64rem the links are in the markup and not drawn (a box of no width)
            .filter((box) => box.width > 0)
            .map((box) => [box.left, box.right]),
        )
      sectionGaps.push(
        boxes.slice(1).map(([left = 0], index) => {
          const [, previousRight = 0] = boxes[index] ?? []
          return Math.round((left - previousRight) * 10) / 10
        }),
      )
      const nameRight = await page
        .locator('[data-blume-header] .site-name')
        .evaluate((name) => name.getBoundingClientRect().right)
      const [firstSectionLeft] = boxes[0] ?? []
      // Below 64rem no section stands beside the name: the gap is read where one does
      if (firstSectionLeft !== undefined) {
        nameGaps.push(Math.round((firstSectionLeft - nameRight) * 10) / 10)
      }
    }

    // Assert
    expect(searchWidths).toEqual(widthsAndSearchWidths)
    // Below 64rem the sections are behind Menu: no gaps to read. From it, seven sections leave six gaps of 8px
    expect(sectionGaps.map((gaps) => gaps.length)).toEqual([
      0, 0, 0, 0, 6, 6, 6, 6, 6, 6, 6,
    ])
    expect(sectionGaps.slice(4).flat()).toEqual(
      Array.from({ length: 7 * 6 }, () => 8),
    )
    expect(nameGaps).toEqual([16, 16, 16, 16, 16, 16, 16])
  },
)

// A card: protects = a reader whose browser keeps a classic scrollbar's room (Chrome on Windows and Linux, and WebKit on
// Linux in the daily run): the bar is 15px narrower than the window its widths are chosen by (`scrollbar-gutter: stable`,
// theme.css), and at 1024 "Connect your agent" squeezed the seven sections to 6.2px apart when the bar's room was counted
// without it (#789, found before merge); fails_when = with that room taken, at a width from 64rem, two sections stand
// nearer than 8px, two controls nearer than the focus mark's reach, a press between two lands on one, or a control's
// words wrap; no_claim = overlay scrollbars, which take no room (the sweeps above).
test(
  'with a classic scrollbar taking 15px of the window, the top bar keeps every part whole from 64rem: the sections 8px apart, no two controls nearer than the focus mark reaches and no words wrapped, every 8px from 1024 to 1104 and where the field and GitHub come back',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    // Chromium with its own scrollbars: Playwright hides them, and the Chromium project draws them over the page
    const browser = await chromium.launch({
      ignoreDefaultArgs: ['--hide-scrollbars'],
      args: ['--disable-features=OverlayScrollbar'],
    })
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 800 },
    })
    await page.goto('/atlas/components/drawer')
    const widths = [
      1024, 1032, 1040, 1048, 1056, 1064, 1072, 1080, 1088, 1096, 1104, 1247,
      1248, 1343, 1344,
    ]
    const scrollbarRooms: number[] = []
    const sectionGaps: number[] = []
    const faults: string[] = []

    // Act
    // Each width: the room the scrollbar takes, the gaps between the sections, and the faults of every pair
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      scrollbarRooms.push(
        await page.evaluate(
          () => window.innerWidth - document.documentElement.clientWidth,
        ),
      )
      const boxes = await page
        .locator('[data-blume-header] .section-links.bar a')
        .evaluateAll((links) =>
          links.map((link) => {
            const box = link.getBoundingClientRect()
            return [box.left, box.right]
          }),
        )
      sectionGaps.push(
        ...boxes.slice(1).map(([left = 0], index) => {
          const [, previousRight = 0] = boxes[index] ?? []
          return Math.round((left - previousRight) * 10) / 10
        }),
      )
      faults.push(...faultsOfTheBar(await controlsOfTheBar(page), width))
    }
    await browser.close()

    // Assert
    expect(new Set(scrollbarRooms)).toEqual(new Set([15]))
    expect(sectionGaps).toEqual(Array.from({ length: 15 * 6 }, () => 8))
    expect(faults).toEqual([])
  },
)
