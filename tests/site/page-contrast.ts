import type { Page } from '@playwright/test'

/** A rectangle in CSS px from the top left of the screen: the part of the picture a test leaves out. */
export interface Hole {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Measures how well a reader can read what is on the screen outside one rectangle: the contrast, as WCAG writes it,
 * between the brightest and the darkest pixel of the window's picture there.
 *
 * The search dialog's tests call it with the dialog's box as the hole, to hold the page under the scrim to a contrast
 * under which no row of it can be read. It reads the picture the browser draws (the page, the scrim and the top bar),
 * not the styles, so it holds for whatever draws a pixel there. The pixels are read in the page, from the screenshot's
 * PNG, which every engine decodes.
 *
 * @param page - The page, with whatever is to be judged on the screen.
 * @param hole - The rectangle to leave out, in CSS px: the dialog and its border.
 * @returns The contrast between the brightest and the darkest pixel outside the hole: 1 for a flat picture, 21 for
 * white on black.
 *
 * @example
 * ```ts
 * const contrast = await contrastOutside(page, { x: 23, y: 272, width: 722, height: 480 })
 * ```
 */
export async function contrastOutside(page: Page, hole: Hole): Promise<number> {
  // One CSS px to a pixel, whatever the screen's density, so that the hole's numbers are the picture's
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(
    async ({ data, outside }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      if (context === null) {
        throw new Error('no canvas context')
      }
      context.drawImage(image, 0, 0)
      const { data: pixels } = context.getImageData(
        0,
        0,
        image.width,
        image.height,
      )
      // The luminance WCAG's contrast is made of, from an sRGB channel
      const linear = (channel: number): number => {
        const value = channel / 255
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4
      }
      let brightest = 0
      let darkest = 1
      for (let at = 0; at < pixels.length; at += 4) {
        const index = at / 4
        const x = index % image.width
        const y = Math.floor(index / image.width)
        const inside =
          x >= outside.x &&
          x <= outside.x + outside.width &&
          y >= outside.y &&
          y <= outside.y + outside.height
        // The dialog itself is no page
        if (inside) {
          continue
        }
        const luminance =
          0.2126 * linear(pixels[at] ?? 0) +
          0.7152 * linear(pixels[at + 1] ?? 0) +
          0.0722 * linear(pixels[at + 2] ?? 0)
        brightest = Math.max(brightest, luminance)
        darkest = Math.min(darkest, luminance)
      }
      return (brightest + 0.05) / (darkest + 0.05)
    },
    { data: picture, outside: hole },
  )
}
