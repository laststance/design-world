import type { Locator, Page } from '@playwright/test'

import { oklabDistance } from '../../lib/colour-vision.ts'

/** The three channels of a pixel, each from 0 to 255: red, green and blue. */
export type RgbTriple = readonly [number, number, number]

/**
 * A picture of what the browser drew for one element, one pixel to each CSS px, with its pixels read back so that a test
 * can judge the colours that reached the screen and not the styles that asked for them.
 */
export interface PaintedPicture {
  /** How many pixels wide the picture is. */
  readonly width: number
  /** How many pixels high the picture is. */
  readonly height: number
  /** The pixels, four numbers (red, green, blue, alpha) for each, row by row from the top left. */
  readonly channels: readonly number[]
}

/**
 * Decodes a PNG in the page, on an off-screen canvas, and reads its pixels there: every pixel's channels, or each line's
 * colours once. A read that sends back every pixel grows with the picture's area, which on a screen of three pixels to a
 * CSS px is nine times the CSS area (#792), so a spec that judges a line asks for the lines' colours alone.
 *
 * {@link decodePngInPage} asks for every pixel and {@link paintedRegionOf} for the lines' colours.
 *
 * @param page - The browser page.
 * @param buffer - The PNG bytes.
 * @param read - `pixels` for the width, the height and every pixel's red, green, blue and alpha; `line colours` for each
 * line's colours, each once, in the order the line first holds them.
 * @returns What `read` asks for.
 * @throws When the page cannot decode the picture or has no canvas to read it with.
 */
async function readPngInPage(
  page: Page,
  buffer: Buffer,
  read: 'pixels',
): Promise<PaintedPicture>
async function readPngInPage(
  page: Page,
  buffer: Buffer,
  read: 'line colours',
): Promise<RgbTriple[][]>
async function readPngInPage(
  page: Page,
  buffer: Buffer,
  read: 'pixels' | 'line colours',
): Promise<PaintedPicture | RgbTriple[][]> {
  return page.evaluate(
    async ({
      encoded,
      wanted,
    }: {
      encoded: string
      wanted: 'pixels' | 'line colours'
    }): Promise<PaintedPicture | RgbTriple[][]> => {
      // The browser decodes the picture itself, and an off-screen canvas hands its pixels back
      const bitmap = await createImageBitmap(
        await (await fetch(`data:image/png;base64,${encoded}`)).blob(),
      )
      const context = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext('2d')
      // A page that cannot draw a canvas cannot be read
      if (context === null) {
        throw new Error('no canvas context')
      }
      context.drawImage(bitmap, 0, 0)
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
      // Every pixel goes back where every pixel is asked for
      if (wanted === 'pixels') {
        return {
          width: bitmap.width,
          height: bitmap.height,
          channels: Array.from(data),
        }
      }
      return Array.from({ length: bitmap.height }, (_unused, line) => {
        const colours = new Map<string, RgbTriple>()
        // Each pixel of the line adds its colour once
        for (let column = 0; column < bitmap.width; column += 1) {
          const at = (line * bitmap.width + column) * 4
          const colour: RgbTriple = [
            data[at] ?? 0,
            data[at + 1] ?? 0,
            data[at + 2] ?? 0,
          ]
          colours.set(colour.join(','), colour)
        }
        return [...colours.values()]
      })
    },
    { encoded: buffer.toString('base64'), wanted: read },
  )
}

/**
 * Decodes a PNG buffer into RGBA pixel channels using the browser page's off-screen canvas.
 *
 * @param page - The browser page.
 * @param buffer - The PNG bytes.
 * @returns The decoded width, height, and RGBA channels.
 */
async function decodePngInPage(
  page: Page,
  buffer: Buffer,
): Promise<PaintedPicture> {
  return readPngInPage(page, buffer, 'pixels')
}

/**
 * Computes the mean relative luminance of a PNG screenshot buffer by decoding it on an off-screen canvas in the page.
 *
 * @param page - The browser page used to decode the PNG.
 * @param png - The PNG screenshot bytes.
 * @returns The mean relative luminance from 0 (black) to 1 (white).
 *
 * @example
 * ```ts
 * const luminance = await meanLuminanceOfPng(page, screenshotBuffer) // => 0.14
 * ```
 */
export async function meanLuminanceOfPng(
  page: Page,
  png: Buffer,
): Promise<number> {
  const picture = await decodePngInPage(page, png)
  const pixels = picture.channels.length / 4
  // An empty picture has no luminance
  if (pixels === 0) {
    return 0
  }
  let total = 0
  // Sum WCAG relative luminance across every pixel
  for (let offset = 0; offset < picture.channels.length; offset += 4) {
    total += luminanceOf([
      picture.channels[offset] ?? 0,
      picture.channels[offset + 1] ?? 0,
      picture.channels[offset + 2] ?? 0,
    ])
  }
  return total / pixels
}

/**
 * Stops a comparison of two pictures of different sizes, which cannot be laid over each other: {@link meanAbsoluteDifference}
 * and {@link meanColourDistanceOfPngs} call it before they compare pixel by pixel.
 *
 * @param one - One picture.
 * @param other - The other picture.
 * @throws When their widths or heights differ.
 */
function assertSameSize(one: PaintedPicture, other: PaintedPicture): void {
  // Two sizes cannot be laid over each other
  if (one.width !== other.width || one.height !== other.height) {
    throw new Error(
      `the pictures differ in size: ${String(one.width)}x${String(one.height)} and ${String(other.width)}x${String(other.height)}`,
    )
  }
}

/**
 * Measures how far apart two pictures of one box look: the mean, over their pixels, of each pixel's difference of colour
 * in OKLab ({@link oklabDistance}: 0 for the same colour, 100 for black against white). Colour and not lightness alone,
 * since a bar that turns from blue to grey moves its colour more than its lightness, and a reader sees it.
 *
 * The feedback walk (`tests/site/specimen-feedback.ts`) calls it to measure how far a press, live or held, stands from
 * rest beside how far the hover does (#769).
 *
 * @param page - The browser page used to decode the PNGs.
 * @param first - One picture's PNG.
 * @param second - The other picture's PNG, of the same box.
 * @returns The mean difference of colour, from 0 (the same picture) to 100 (black against white everywhere).
 * @throws When the two pictures differ in size, since a difference of two sizes means nothing.
 *
 * @example
 * ```ts
 * await meanColourDistanceOfPngs(page, pressed, rest) // => 9.6
 * ```
 */
export async function meanColourDistanceOfPngs(
  page: Page,
  first: Buffer,
  second: Buffer,
): Promise<number> {
  const [one, other] = await Promise.all([
    decodePngInPage(page, first),
    decodePngInPage(page, second),
  ])
  assertSameSize(one, other)
  const pixels = one.width * one.height
  // An empty picture holds no difference
  if (pixels === 0) {
    return 0
  }
  let total = 0
  // Each pixel, row by row
  for (let at = 0; at < one.channels.length; at += 4) {
    total += oklabDistance(
      [
        one.channels[at] ?? 0,
        one.channels[at + 1] ?? 0,
        one.channels[at + 2] ?? 0,
      ],
      [
        other.channels[at] ?? 0,
        other.channels[at + 1] ?? 0,
        other.channels[at + 2] ?? 0,
      ],
    )
  }
  return total / pixels
}

/**
 * Takes a picture of a region of the window as the browser paints it and reads its pixels back.
 *
 * {@link paintedPictureOf} cuts its picture at the element's box and scales it to one pixel to each CSS px. A box that
 * ends part way down a CSS px is then misread: WebKit cuts the box's last line away, and on a screen of two pixels to
 * each CSS px (the Desktop Safari project) the scaling blends a 1px line that straddles two CSS px with its neighbours,
 * though the page paints it whole on the screen's own pixels. A spec that judges the lowest line an element paints takes
 * a region that reaches past the box, in whole CSS px, and reads it at the screen's own pixels instead.
 *
 * The page reads the pixels and sends back, for each line of the screen's pixels from the top, the colours the line
 * holds, each once. Every pixel sent back grew with the region's width times the screen's pixels to a CSS px squared: a
 * row of the Decisions index at 1280 px on an iPhone's screen of three was 1.6 million pixels, and WebKit spent 27.7 s
 * sending them, past the test's 30 s (#792).
 *
 * `tests/site/decisions-index.spec.ts` calls it for the foot of a lit row's ring.
 *
 * @param page - The page, with the region in its window.
 * @param clip - The region in CSS px from the window's top left corner, in whole pixels.
 * @returns For each line of the screen's pixels in the region (three to a CSS px on a screen of three), its colours, each
 * once, in the order the line first holds them.
 * @throws When the page cannot decode the picture or has no canvas to read it with.
 *
 * @example
 * ```ts
 * const lines = await paintedRegionOf(page, { x: 24, y: 496, width: 340, height: 6 })
 * lines.at(-1) // => [[0, 0, 0]], the page's black under the row
 * ```
 */
export async function paintedRegionOf(
  page: Page,
  clip: {
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
  },
): Promise<RgbTriple[][]> {
  const buffer = await page.screenshot({
    clip,
    scale: 'device',
    animations: 'disabled',
  })
  return readPngInPage(page, buffer, 'line colours')
}

/**
 * Takes a picture of an element as the browser paints it and reads its pixels back.
 *
 * The element is photographed as the engine draws it (its own background, its border and what lies behind it), at one
 * pixel to each CSS px whatever the screen's density, with the transitions that the last change started brought to
 * their end first. The picture is decoded in the page, which every engine can do, so no image library is needed.
 *
 * The specs of the static specimens that judge a painted value call it: the frosting of a glass panel, the foot of a
 * scroll box, the lines of a chart, the fill under a button's label.
 *
 * @param page - The page that holds the element.
 * @param target - The element to photograph; it is scrolled into view first.
 * @param style - Optional style rules that apply only while the picture is taken, such as a label made transparent so
 * that only the fill behind it is read.
 * @param animations - `'disabled'` (the default) brings the running transitions to their end first; `'allow'` leaves
 * every animation as it stands, for a part whose look a scroll timeline drives, which Playwright's `'disabled'` cancels
 * (the search dialog's start fade of its row of chips).
 * @returns The picture, with its width, its height and its pixels.
 * @throws When the page cannot decode the picture or has no canvas to read it with.
 *
 * @example
 * ```ts
 * const picture = await paintedPictureOf(page, page.locator('.btn'), '.btn { color: transparent !important }')
 * const fill = colourAt(picture, 8, 8)
 * ```
 */
export async function paintedPictureOf(
  page: Page,
  target: Locator,
  style?: string,
  animations: 'allow' | 'disabled' = 'disabled',
): Promise<PaintedPicture> {
  const buffer = await target.screenshot({
    scale: 'css',
    animations,
    ...(style === undefined ? {} : { style }),
  })
  return decodePngInPage(page, buffer)
}

/**
 * Reads one pixel of a picture.
 *
 * @param picture - The picture.
 * @param x - The pixel's column, from the left.
 * @param y - The pixel's row, from the top.
 * @returns Its red, green and blue; black for a place outside the picture.
 *
 * @example
 * ```ts
 * colourAt(picture, 0, 0) // => [20, 20, 20]
 * ```
 */
export function colourAt(
  picture: PaintedPicture,
  x: number,
  y: number,
): RgbTriple {
  const at = (y * picture.width + x) * 4
  return [
    picture.channels[at] ?? 0,
    picture.channels[at + 1] ?? 0,
    picture.channels[at + 2] ?? 0,
  ]
}

/**
 * Computes the relative luminance WCAG's contrast ratio is made of.
 *
 * @param colour - A colour in sRGB, each channel from 0 to 255.
 * @returns 0 for black and 1 for white.
 *
 * @example
 * ```ts
 * luminanceOf([255, 255, 255]) // => 1
 * ```
 */
export function luminanceOf(colour: RgbTriple): number {
  const [red, green, blue] = colour.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0)
}

/**
 * Computes the contrast ratio of two luminances, as WCAG writes it.
 *
 * @param one - The luminance of one colour.
 * @param other - The luminance of the other, in either order.
 * @returns The ratio, from 1 for two equal colours to 21 for black and white.
 *
 * @example
 * ```ts
 * contrastBetween(1, 0) // => 21
 * ```
 */
export function contrastBetween(one: number, other: number): number {
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)
}

/**
 * Lists the colours of a rectangle of a picture, row by row.
 *
 * @param picture - The picture.
 * @param rectangle - The rectangle, in pixels from the picture's top left.
 * @param rectangle.left - The first column.
 * @param rectangle.top - The first row.
 * @param rectangle.right - The column after the last one.
 * @param rectangle.bottom - The row after the last one.
 * @returns The colour of each pixel inside the rectangle.
 *
 * @example
 * ```ts
 * coloursIn(picture, { left: 4, top: 4, right: picture.width - 4, bottom: picture.height - 4 })
 * ```
 */
export function coloursIn(
  picture: PaintedPicture,
  rectangle: {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
  },
): RgbTriple[] {
  const found: RgbTriple[] = []
  // Each row of the rectangle
  for (let y = rectangle.top; y < rectangle.bottom; y += 1) {
    // Each pixel of the row
    for (let x = rectangle.left; x < rectangle.right; x += 1) {
      found.push(colourAt(picture, x, y))
    }
  }
  return found
}

/**
 * Measures how far apart two pictures of the same size are.
 *
 * @param one - The first picture.
 * @param other - The second picture, of the same width and height.
 * @returns The mean of the absolute differences of every red, green and blue value, from 0 (the same picture) to 255.
 * @throws When the two pictures differ in size, since a difference of two sizes means nothing.
 *
 * @example
 * ```ts
 * meanAbsoluteDifference(blurred, sharp) // => 30.6
 * ```
 */
export function meanAbsoluteDifference(
  one: PaintedPicture,
  other: PaintedPicture,
): number {
  assertSameSize(one, other)
  let total = 0
  let counted = 0
  // Each pixel, three channels of its four (the alpha is always full in a picture of a page)
  for (let at = 0; at < one.channels.length; at += 4) {
    // Each of red, green and blue
    for (let channel = 0; channel < 3; channel += 1) {
      total += Math.abs(
        (one.channels[at + channel] ?? 0) - (other.channels[at + channel] ?? 0),
      )
      counted += 1
    }
  }
  return counted === 0 ? 0 : total / counted
}
