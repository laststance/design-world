import { expect, test } from '@playwright/test'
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
 * and the sections in place of Menu from 64rem, with the field back from 74rem and "Connect your agent" from 84rem. Each
 * stands with the width before it, which is the other side of the change.
 */
const WIDTHS_WHERE_THE_BAR_CHANGES = [
  320, 359, 360, 374, 375, 399, 400, 639, 640, 1023, 1024, 1183, 1184, 1343,
  1344, 1440,
]

/** A sweep of the widths between them, every 8px from the narrowest window to the widest. */
const SWEPT_WIDTHS = Array.from({ length: 141 }, (_, step) => 320 + step * 8)

/** A control of the bar as the browser lays it out, from the left edge of the window. */
interface PlacedControl {
  readonly name: string
  readonly left: number
  readonly right: number
  /** Whether a press in the middle of the gap after this control lands on it or on its neighbour. */
  readonly isHitInTheGapAfter: boolean
}

/**
 * Reads the controls of the top bar that stand in it at the window's current width, from left to right, each with its
 * box and whether the press in the gap that follows it lands on a control of the bar.
 *
 * The bar holds the links and buttons that are drawn (the search dialog's own, shut, are not), so a control that a later
 * change adds to the bar is measured too. A press is asked of the browser (`elementFromPoint`) at three heights of the
 * bar, since a section's hit area is a stretched `::before` that reaches the bar's whole height.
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
        isHitInTheGapAfter,
      }
    })
  })
}

/**
 * Names what is wrong with the bar at one width, one sentence each: a pair of neighbours nearer than the focus mark's
 * reach, a press that lands on a control in the gap between two, and a mark that the window's edge cuts.
 *
 * @param controls - The bar's controls from {@link controlsOfTheBar}.
 * @param windowWidth - The window's width in px.
 * @returns The faults, empty when the bar has room.
 */
function faultsOfTheBar(
  controls: readonly PlacedControl[],
  windowWidth: number,
): string[] {
  const faults: string[] = []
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
 * The sweep of widths in four parts, each a test of its own, cut where the bar's layout changes: a phone's bar (Menu, the
 * search button), the search field from 640, the sections in place of Menu from 64rem, and "Connect your agent" from
 * 84rem. One test of all 145 widths took 17.8 s of its 30 s at two workers on a runner of CI and ran out of time at four
 * (#637); a part lays out a share of them. `fewest` and `most` are the controls the bar holds at the part's widths, so that a bar that was not there
 * passes on nothing: Menu, search and GitHub on a phone, the name, the seven sections, the search and GitHub from
 * 64rem, and "Connect your agent" beside them from 84rem.
 */
const SWEEP_PARTS = [
  { from: 320, to: 639, fewest: 3, most: 4 },
  { from: 640, to: 1023, fewest: 4, most: 4 },
  { from: 1024, to: 1343, fewest: 10, most: 10 },
  { from: 1344, to: 1440, fewest: 11, most: 11 },
] as const

// A card: protects = a reader's focus mark and press on every control of the top bar (the review's H2-1: the site's name
// and Menu overlapped by 4px at 390, so the name's capsule was cut and two hit areas shared a press; the sections overlapped
// by up to 10px from 1024 to 1100); fails_when = two controls of the bar are nearer than the mark's reach, a press in the
// gap lands on one, or the window cuts the first or last mark, at any width of 320 to 1440; no_claim = the look of the ring
// (shell.spec.ts) and the keyboard's order (header.spec.ts).
for (const { from, to, fewest, most } of SWEEP_PARTS) {
  test(
    `no two controls of the top bar are nearer than the focus mark reaches, no press between two lands on a control, and the window cuts no mark, at every width where the bar changes and every 8px from ${String(from)} to ${String(to)}`,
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
// are never squeezed into each other), with the search as a field where it fits and as its 44px button where it does not;
// fails_when = the sections' gaps shrink below 8px, or the search is a field at a width the bar has no room for it, or a
// button where it has; no_claim = the clearance of every pair at every width (the test above).
test(
  'the top bar keeps the sections 8px apart from 64rem, and shows the search as a field below 64rem from 640px and from 74rem, and as its 44px button elsewhere',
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
      [1183, 44],
      [1184, 256],
      [1440, 256],
    ]
    const searchWidths: number[][] = []
    const sectionGaps: number[][] = []

    // Act
    // Each width: the search's width, and the gaps between the section links where they stand in the bar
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
    }

    // Assert
    expect(searchWidths).toEqual(widthsAndSearchWidths)
    // Below 64rem the sections are behind Menu: no gaps to read. From it, seven sections leave six gaps of 8px
    expect(sectionGaps.map((gaps) => gaps.length)).toEqual([
      0, 0, 0, 0, 6, 6, 6, 6, 6,
    ])
    expect(sectionGaps.slice(4).flat()).toEqual(
      Array.from({ length: 5 * 6 }, () => 8),
    )
  },
)
