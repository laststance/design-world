import type { Locator, Page } from '@playwright/test'

/** The red, green and blue of a painted pixel, each a whole number from 0 to 255. */
export type PaintedRgb = readonly [number, number, number]

/** The side, in CSS px, of the square at the middle of a swatch that a read takes a picture of. */
const READ_SIDE_PX = 6

/**
 * Reads the colour that the browser paints at the middle of a small rectangle of the page: a picture of the rectangle
 * (one pixel to one CSS px, whatever the screen's density), which the page decodes from its PNG, as every engine can.
 *
 * A specimen that states a number about a colour (a chroma, a hue, a lightness) is held to what its pixels do, not to
 * what its style says, so the specs of the colour specimens read colours through this function.
 *
 * @param page - The page that is painted.
 * @param clip - The rectangle in CSS px from the top left of the window.
 * @returns The red, green and blue of the pixel at the middle of the rectangle.
 * @throws When the page cannot decode its own screenshot.
 *
 * @example
 * ```ts
 * const [red, green, blue] = await paintedRgbIn(page, { x: 10, y: 10, width: 6, height: 6 })
 * ```
 */
async function paintedRgbIn(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
): Promise<PaintedRgb> {
  const picture = await page.screenshot({ clip, scale: 'css' })
  const [red = 0, green = 0, blue = 0] = await page.evaluate(
    async (encoded: string) => {
      const response = await fetch(`data:image/png;base64,${encoded}`)
      const bitmap = await createImageBitmap(await response.blob())
      const context = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext('2d')
      // A page that cannot draw on a canvas cannot read its own screenshot
      if (context === null) {
        throw new Error('The page has no 2d canvas to decode its screenshot.')
      }
      context.drawImage(bitmap, 0, 0)
      // The swatches and chips are flat colours: the pixel at the middle of the square is the colour
      const middle = context.getImageData(
        Math.floor(bitmap.width / 2),
        Math.floor(bitmap.height / 2),
        1,
        1,
      )
      return Array.from(middle.data.slice(0, 3))
    },
    picture.toString('base64'),
  )
  return [red, green, blue]
}

/**
 * Reads the colour that the browser paints at the middle of an element: the swatch, the chip, the bar.
 *
 * @param target - The element, which is scrolled into view first.
 * @returns The red, green and blue at the element's middle.
 * @throws When the element has no box on the screen.
 *
 * @example
 * ```ts
 * const rgb = await paintedRgbOf(page.locator('.chip.asked'))
 * ```
 */
export async function paintedRgbOf(target: Locator): Promise<PaintedRgb> {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  // An element that is not drawn has no colour to read
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return paintedRgbIn(target.page(), {
    x: Math.floor(box.x + box.width / 2 - READ_SIDE_PX / 2),
    y: Math.floor(box.y + box.height / 2 - READ_SIDE_PX / 2),
    width: READ_SIDE_PX,
    height: READ_SIDE_PX,
  })
}

/**
 * Reads the colour that the browser paints for a CSS colour: it puts a square of that colour at the top left of the
 * window for the length of the read, so that a test can ask what a colour the page does not use comes out as (a
 * chroma just inside sRGB, a chroma just beyond it).
 *
 * @param page - The page to paint on.
 * @param colour - Any CSS colour, such as `oklch(0.7 0.3 150)`.
 * @returns The red, green and blue of the square.
 *
 * @example
 * ```ts
 * await paintedRgbOfColour(page, 'oklch(0.7 0.3 150)') // [0, 203, 0] in every engine of this site's suite
 * ```
 */
export async function paintedRgbOfColour(
  page: Page,
  colour: string,
): Promise<PaintedRgb> {
  await page.evaluate((css: string) => {
    const probe = document.createElement('div')
    probe.id = 'painted-colour-probe'
    probe.style.cssText = `position:fixed;left:0;top:0;width:40px;height:40px;z-index:2147483647;background:${css}`
    document.body.append(probe)
  }, colour)
  const rgb = await paintedRgbIn(page, {
    x: 17,
    y: 17,
    width: READ_SIDE_PX,
    height: READ_SIDE_PX,
  })
  await page.evaluate(() => {
    document.getElementById('painted-colour-probe')?.remove()
  })
  return rgb
}
