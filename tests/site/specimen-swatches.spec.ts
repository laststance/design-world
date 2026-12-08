import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * A swatch keeps a 1px inside edge of white at 10% where it meets a ground within 1.3 to 1 of it (`DESIGN.md`,
 * "Specimens: feedback, motion and states", "A swatch keeps its edge"): the 950 step of a colour ramp and the dark
 * thumbnails of the image well vanished into their card. This file reads each swatch of the pages that draw one.
 */

/** The contrast under which a box needs an edge of its own (the ground's colour is almost the box's). */
const CONTRAST_NEEDING_AN_EDGE = 1.3

/** The swatches of the specimens that draw them: the page, and the selector of the boxes whose fill is what they show. */
const SWATCH_PAGES: ReadonlyArray<{
  readonly address: string
  readonly selector: string
  readonly minCount: number
  readonly requireEdge?: boolean
}> = [
  {
    address: '/specimens/color-ramp--steps',
    selector: '.ramp span',
    minCount: 3,
  },
  {
    address: '/specimens/image-well--presets',
    selector: '.h-12.w-16.rounded',
    minCount: 3,
  },
  {
    address: '/specimens/image-well--gallery',
    selector: '.h-14.w-full.rounded',
    minCount: 3,
  },
  {
    address: '/specimens/alpha-compositing--states',
    selector: '.backs .blue',
    minCount: 3,
  },
  {
    address: '/specimens/masonry-layout--filter-and-zoom',
    selector: '.stillcard .big',
    minCount: 1,
    requireEdge: true,
  },
]

/** What the page measured of one swatch. */
interface SwatchRead {
  /** The swatch as a line to read: its tag, its first classes and its size. */
  readonly name: string
  /** The contrast of the swatch's own fill against the ground it stands on; 21 for a picture, which has no one fill. */
  readonly contrast: number
  /** Whether the swatch draws an edge of its own: an inside shadow, a border or an outline that shows (alpha of 0.08 or more). */
  readonly hasEdge: boolean
}

/**
 * Reads each box that the selector names: its contrast against its ground and whether it draws an edge.
 *
 * It runs in the page, so it takes no closure: Playwright sends its source.
 *
 * @param selector - The CSS selector of the swatches.
 * @returns One read for each visible swatch, in the page's order.
 *
 * @example
 * ```ts
 * await page.evaluate(readSwatches, '.ramp span') // => [{ name: 'span 41x32', contrast: 1.07, hasEdge: true }]
 * ```
 */
function readSwatches(selector: string): SwatchRead[] {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  /**
   * Turns any CSS colour (oklch and color-mix included) into red, green, blue and alpha, as the browser draws it.
   *
   * @param value - A CSS colour.
   * @returns Red, green and blue in 0 to 255 and alpha in 0 to 1.
   */
  const rgbaOf = (value: string): [number, number, number, number] => {
    // A page whose canvas cannot be read reads as transparent
    if (context === null) {
      return [0, 0, 0, 0]
    }
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = '#000'
    context.fillStyle = value
    context.fillRect(0, 0, 1, 1)
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(
      0,
      0,
      1,
      1,
    ).data
    return [red, green, blue, alpha / 255]
  }
  /**
   * The relative luminance of a colour, as WCAG says.
   *
   * @param colour - Red, green and blue in 0 to 255.
   * @returns The luminance.
   */
  const luminanceOf = (colour: readonly number[]): number => {
    const [red = 0, green = 0, blue = 0] = colour.map((channel) => {
      const part = channel / 255
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  /**
   * Finds the colour the swatch stands on: the page's backgrounds from the root down to its parent, laid over each other.
   *
   * @param element - The swatch.
   * @returns Red, green and blue of the ground.
   */
  const groundOf = (element: Element): number[] => {
    const chain: Element[] = []
    // Each ancestor, nearest first
    for (
      let node = element.parentElement;
      node !== null;
      node = node.parentElement
    ) {
      chain.push(node)
    }
    let ground = [0, 0, 0]
    // From the root down, each background laid over what lies under it
    for (const node of chain.toReversed()) {
      const [red, green, blue, alpha] = rgbaOf(
        getComputedStyle(node).backgroundColor,
      )
      // A transparent box adds nothing to the ground
      if (alpha > 0) {
        ground = [red, green, blue].map(
          (channel, index) =>
            channel * alpha + (ground[index] ?? 0) * (1 - alpha),
        )
      }
    }
    return ground
  }
  /**
   * Says whether a box draws an edge that shows: an inside shadow, a border or an outline with an alpha of 0.08 or more.
   *
   * @param style - The box's computed style.
   * @returns Whether it does.
   */
  const hasEdgeIn = (style: CSSStyleDeclaration): boolean => {
    const shadowAlphas = [
      ...style.boxShadow.matchAll(/\/\s*([0-9.]+)\s*\)|,\s*([0-9.]+)\s*\)/gu),
    ].map((match) => Number.parseFloat(match[1] ?? match[2] ?? '1'))
    const hasInsideShadow =
      style.boxShadow.includes('inset') &&
      shadowAlphas.some((alpha) => alpha >= 0.08)
    const hasBorder =
      Number.parseFloat(style.borderTopWidth) > 0 &&
      rgbaOf(style.borderTopColor)[3] >= 0.08
    const hasOutline =
      style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0
    return hasInsideShadow || hasBorder || hasOutline
  }
  return [...document.querySelectorAll(selector)]
    .filter((element) =>
      element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
    )
    .map((element) => {
      const style = getComputedStyle(element)
      const [red, green, blue, alpha] = rgbaOf(style.backgroundColor)
      const ground = groundOf(element)
      const fill = [red, green, blue].map(
        (channel, index) =>
          channel * alpha + (ground[index] ?? 0) * (1 - alpha),
      )
      const [lighter = 0, darker = 0] = [
        luminanceOf(fill),
        luminanceOf(ground),
      ].toSorted((first, second) => second - first)
      const { width, height } = element.getBoundingClientRect()
      return {
        name: `${element.localName} ${String(Math.round(width))}x${String(Math.round(height))}`,
        // A picture (a background image) has no one fill: it is read as far from its ground, and the edge decides alone
        contrast:
          style.backgroundImage === 'none'
            ? (lighter + 0.05) / (darker + 0.05)
            : 21,
        hasEdge: hasEdgeIn(style),
      }
    })
}

/**
 * Lists the swatches that stand within {@link CONTRAST_NEEDING_AN_EDGE} of their ground and draw no edge.
 *
 * @param page - The open page.
 * @param selector - The CSS selector of its swatches.
 * @returns How many swatches the page has, and one line for each that vanishes into its ground.
 */
async function swatchFaultsOf(
  page: Page,
  selector: string,
  requireEdge = false,
): Promise<{ count: number; faults: string[] }> {
  const swatches = await page.evaluate(readSwatches, selector)
  return {
    count: swatches.length,
    faults: swatches
      .filter(
        ({ contrast, hasEdge }) =>
          !hasEdge && (requireEdge || contrast < CONTRAST_NEEDING_AN_EDGE),
      )
      .map(
        ({ name, contrast }) =>
          `${name}: ${contrast.toFixed(2)} to 1 against its ground and no edge`,
      ),
  }
}

// Each page that draws swatches
for (const { address, selector, minCount, requireEdge } of SWATCH_PAGES) {
  test(`every swatch of ${address} that stands within 1.3 to 1 of its card keeps an inside edge, so that the darkest step and the dark thumbnails do not vanish`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, address)

    // Act
    const { count, faults } = await swatchFaultsOf(page, selector, requireEdge)

    // Assert
    // A selector that matched no swatch would pass on nothing
    expect(count).toBeGreaterThanOrEqual(minCount)
    expect(faults).toEqual([])
  })
}

test('the swatch read finds a dark swatch with no edge on a dark card and passes one with an inside edge, a light one and a bordered one', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <style>
      body { background: rgb(20, 20, 20); margin: 24px; }
      .sw { display: inline-block; width: 40px; height: 32px; margin: 4px; background: rgb(24, 27, 31); }
      .edged { box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1); }
      .light { background: rgb(240, 240, 240); }
      .bordered { border: 1px solid rgb(255 255 255 / 0.2); }
    </style>
    <span class="sw" id="bare"></span><span class="sw edged"></span><span class="sw light"></span><span class="sw bordered"></span>
  `)

  // Act
  const { count, faults } = await swatchFaultsOf(page, '.sw')

  // Assert
  expect(count).toBe(4)
  expect(faults).toHaveLength(1)
  expect(faults[0]).toMatch(
    /^span 40x32: 1\.\d\d to 1 against its ground and no edge$/u,
  )
})
