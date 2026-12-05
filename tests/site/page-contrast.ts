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
 * not the styles, so it holds for whatever draws a pixel there. The window outside the hole is taken in four pictures
 * (above, below, left and right of it), which the page decodes from their PNG, as every engine can.
 *
 * @param page - The page, with whatever is to be judged on the screen.
 * @param hole - The rectangle to leave out, in CSS px: the dialog and its border.
 * @returns The contrast between the brightest and the darkest pixel outside the hole: 1 for a flat picture, 21 for
 * white on black.
 * @throws When the page has no viewport to take the pictures of.
 *
 * @example
 * ```ts
 * const contrast = await contrastOutside(page, { x: 23, y: 272, width: 722, height: 480 })
 * ```
 */
export async function contrastOutside(page: Page, hole: Hole): Promise<number> {
  const viewport = page.viewportSize()
  // Without a viewport there is no window to take a picture of
  if (viewport === null) {
    throw new Error('the page has no viewport')
  }
  const left = Math.floor(hole.x)
  const top = Math.floor(hole.y)
  const right = Math.ceil(hole.x + hole.width)
  const bottom = Math.ceil(hole.y + hole.height)
  const regions = [
    { x: 0, y: 0, width: viewport.width, height: top },
    {
      x: 0,
      y: bottom,
      width: viewport.width,
      height: viewport.height - bottom,
    },
    { x: 0, y: top, width: left, height: bottom - top },
    { x: right, y: top, width: viewport.width - right, height: bottom - top },
  ].filter((region) => region.width >= 1 && region.height >= 1)
  const pictures = await Promise.all(
    regions.map(async (clip) =>
      // One CSS px to a pixel, whatever the screen's density
      (await page.screenshot({ clip, scale: 'css' })).toString('base64'),
    ),
  )
  const [brightest, darkest] = await page.evaluate(
    async (encoded: string[]) => {
      // The luminance WCAG's contrast is made of, from an sRGB channel
      const linear = (channel: number): number => {
        const value = channel / 255
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4
      }
      let lightest = 0
      let deepest = 1
      // Each of the four pictures
      for (const data of encoded) {
        const image = new Image()
        image.src = `data:image/png;base64,${data}`
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d')
        // A page that cannot draw a canvas cannot be measured
        if (context === null) {
          throw new Error('no canvas context')
        }
        context.drawImage(image, 0, 0)
        const pixels = context.getImageData(
          0,
          0,
          image.width,
          image.height,
        ).data
        // Each pixel of the picture, four bytes at a time
        for (let at = 0; at < pixels.length; at += 4) {
          const luminance =
            0.2126 * linear(pixels[at] ?? 0) +
            0.7152 * linear(pixels[at + 1] ?? 0) +
            0.0722 * linear(pixels[at + 2] ?? 0)
          lightest = Math.max(lightest, luminance)
          deepest = Math.min(deepest, luminance)
        }
      }
      return [lightest, deepest]
    },
    pictures,
  )
  return ((brightest ?? 0) + 0.05) / ((darkest ?? 0) + 0.05)
}
