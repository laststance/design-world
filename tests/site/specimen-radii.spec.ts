import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * The corners of a specimen's nested surfaces (`DESIGN.md`, "Specimens: feedback, motion and states", "Nested corners
 * are concentric"). Each test opens every specimen page of a part and measures, for every rounded surface inside
 * another, the gap between their edges and the two radii.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load and its measures. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** The windows a specimen is read in: a phone's, a tablet's and a laptop's. */
const WIDTHS_PX = [390, 768, 1280] as const

/** What makes two nested surfaces one pair that the rule judges. */
const PAIR_LIMITS = {
  /** The widest gap, in px, at which equal radii look pinched: "most useful when nested surfaces are close together". */
  tightGapPx: 8,
  /** The narrowest gap, in px: surfaces that touch (a fill in its track) are one shape, and have the same radius. */
  leastGapPx: 1,
  /** The radius, in px, from which a surface is a capsule or a circle: its corners are no arc to follow. */
  capsulePx: 500,
} as const

/**
 * Lists the rounded surfaces that sit inside another within a few pixels and are as round as it, or rounder: the
 * inner corner then looks pinched against the outer one. Outer radius = inner radius + the gap is the rule of the
 * method; a gap of 8px or less with an inner radius that is not smaller than the outer one is the plain fault.
 *
 * It runs in the page. A surface is an element with a radius and a background, a background image or a border; its
 * outer is the nearest ancestor that is one too. The gap is the least distance from the inner box to the inside of
 * the outer's border.
 *
 * @param limits - {@link PAIR_LIMITS}, which the page cannot read from the test.
 * @returns One line for each pair: the two elements, their radii and the gap.
 *
 * @example
 * ```ts
 * await page.evaluate(pinchedPairs, PAIR_LIMITS) // => ['div.rg r8 holds span.ctl r8, 8px apart']
 * ```
 */
function pinchedPairs(limits: typeof PAIR_LIMITS): string[] {
  /**
   * Says whether an element is a rounded surface: a radius, and a background, a picture or a border to show it.
   *
   * @param element - The element.
   * @returns Whether it is.
   */
  const isSurface = (element: Element): boolean => {
    const style = getComputedStyle(element)
    return (
      Number.parseFloat(style.borderTopLeftRadius) > 0 &&
      (style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        style.backgroundImage !== 'none' ||
        Number.parseFloat(style.borderTopWidth) > 0)
    )
  }
  const nameOf = (element: Element): string =>
    `${element.localName}.${[...element.classList].slice(0, 3).join('.')}`
  const found = new Set<string>()
  // Each rounded surface of the page that is drawn
  for (const inner of document.body.querySelectorAll('*')) {
    // Only a surface that is drawn has corners to judge
    if (!isSurface(inner) || !inner.checkVisibility()) {
      continue
    }
    const innerBox = inner.getBoundingClientRect()
    const innerRadius = Number.parseFloat(
      getComputedStyle(inner).borderTopLeftRadius,
    )
    let outer = inner.parentElement
    // Up to the nearest ancestor that is a surface too
    while (outer !== null && outer !== document.body && !isSurface(outer)) {
      outer = outer.parentElement
    }
    // A surface with no surface round it has nothing to be concentric with
    if (outer === null || outer === document.body) {
      continue
    }
    const outerStyle = getComputedStyle(outer)
    const outerRadius = Number.parseFloat(outerStyle.borderTopLeftRadius)
    const outerBox = outer.getBoundingClientRect()
    const border = Number.parseFloat(outerStyle.borderTopWidth)
    const gap = Math.min(
      innerBox.left - outerBox.left - border,
      innerBox.top - outerBox.top - border,
      outerBox.right - border - innerBox.right,
      outerBox.bottom - border - innerBox.bottom,
    )
    const isCapsule =
      innerRadius >= limits.capsulePx || outerRadius >= limits.capsulePx
    // A capsule or a circle has no arc to follow, and a gap that is wide, or none, is another pair
    if (
      isCapsule ||
      gap < limits.leastGapPx ||
      gap > limits.tightGapPx ||
      innerRadius < outerRadius
    ) {
      continue
    }
    found.add(
      `${nameOf(outer)} r${String(outerRadius)} holds ${nameOf(inner)} r${String(innerRadius)}, ${gap.toFixed(0)}px apart`,
    )
  }
  return [...found]
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 *
 * @example
 * ```ts
 * await openSpecimen(page, '/specimens/button--states')
 * ```
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `no rounded surface of a specimen sits within 8px inside another with the radius of the outer one or more, so that no corner looks pinched (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        // Each window in turn, since a layout changes the gap
        for (const width of WIDTHS_PX) {
          await page.setViewportSize({ width, height: 800 })
          await page.waitForTimeout(80)
          found.push(
            ...(await page.evaluate(pinchedPairs, PAIR_LIMITS)).map(
              (pair) => `${address} at ${String(width)}: ${pair}`,
            ),
          )
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

test(
  'the corner scan names a card of radius 8 that holds a field of radius 8 six px in, and passes concentric corners, a fill that touches its track, a capsule and a gap that is wide',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <style>
        div { box-sizing: border-box; }
        .card { padding: 6px; border: 1px solid #555; background: #222; border-radius: 8px; }
        .field { height: 20px; background: #444; border-radius: 8px; }
        .good { padding: 6px; border: 1px solid #555; background: #222; border-radius: 15px; }
        .good .field { border-radius: 8px; }
        .track { height: 10px; background: #222; border-radius: 5px; }
        .fill { width: 50%; height: 10px; background: #888; border-radius: 5px; }
        .capsule { padding: 4px; background: #222; border-radius: 999px; }
        .capsule .field { border-radius: 999px; }
        .wide { padding: 20px; background: #222; border-radius: 8px; }
      </style>
      <div class="card"><div class="field"></div></div>
      <div class="good"><div class="field"></div></div>
      <div class="track"><div class="fill"></div></div>
      <div class="capsule"><div class="field"></div></div>
      <div class="wide"><div class="field"></div></div>
    `)

    // Act
    const found = await page.evaluate(pinchedPairs, PAIR_LIMITS)

    // Assert
    expect(found).toEqual(['div.card r8 holds div.field r8, 6px apart'])
  },
)
