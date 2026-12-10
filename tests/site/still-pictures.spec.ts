import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'
import { showEveryVariant } from './variants-show-more.ts'

/**
 * The stills the Atlas index and the Variants index draw as pictures (`DESIGN.md`, "Image outline" and "A still in a
 * tile"): every one has the image outline, an Atlas tile shows the centre of its area's marked still and not a whole
 * window at a third, and a tile answers the pointer and the keyboard as a whole.
 */

/** The windows the pages are looked at in, as `DESIGN.md` names them. */
const WIDTHS_PX = [390, 768, 1280]

/** The height of the window; any height shows the same layout. */
const WINDOW_HEIGHT_PX = 900

/** The least mean luminance (0 to 1) of the part of a still a tile shows: under it a tile reads as a black block. */
const LEAST_MEAN_LUMINANCE = 0.06

/** The least spread (standard deviation of the luminance) of the part shown: under it the picture has no structure. */
const LEAST_LUMINANCE_SPREAD = 0.05

/** The least share of its natural size at which a tile draws its still, so that a specimen's print stays readable. */
const LEAST_STILL_SCALE = 0.55

/** The most that a tile enlarges its still: a quarter, past which a recorded still's print goes soft. */
const MOST_STILL_SCALE = 1.25

/**
 * Reads the crop that a cover's variant file names.
 *
 * @param stillAddress - The address of the cover's still, `/stills/<variant id>.png`.
 * @returns The crop (`x`, `y` and `width`, in the still's own pixels).
 * @throws When the variant file names no crop.
 */
function cropOfStill(stillAddress: string): {
  x: number
  y: number
  width: number
} {
  const variantId = (stillAddress.split('/').at(-1) ?? '').replace('.png', '')
  const entryId = variantId.split('--')[0] ?? ''
  const variant: { areaCrop?: { x: number; y: number; width: number } } =
    JSON.parse(
      readFileSync(
        new URL(`../../variants/${entryId}/${variantId}.json`, import.meta.url),
        'utf8',
      ),
    )
  // A cover with no crop would be shown whole, which a marked cover never is
  if (variant.areaCrop === undefined) {
    throw new Error(`${variantId} names no areaCrop`)
  }
  return variant.areaCrop
}

/**
 * Opens a page at a width and waits until the blocks of its arrival have settled, so that a tile is measured where it
 * stays. On the Variants index it shows every tile, past the first window.
 *
 * @param page - The browser's page.
 * @param address - The page's address.
 * @param width - The window's width in pixels.
 */
async function openAt(
  page: Page,
  address: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
  await page.goto(address)
  // The Variants index shows one window of its tiles at first: every still is read, so every tile is asked for
  if (address === '/variants') {
    await showEveryVariant(page)
  }
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target?.checkVisibility() === true &&
            // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
            !(animation.timeline && 'source' in animation.timeline),
        )
        .map(async (animation) => animation.finished),
    )
  })
}

/**
 * Reads the colour of the outline of a picture's box as the box draws it, so that the test does not depend on how an
 * engine writes `oklch(1 0 0 / 0.1)`. A canvas keeps a colour of low opacity with a rounded channel (white at 10% reads
 * as 245 to 255), so the colour is told white from its channels at 240 or more, and its opacity is read in tenths.
 *
 * @param box - The box of a still picture (`.still-picture`).
 * @returns Whether the outline is white, and its opacity in tenths (1 for 10%, 3 for 30%).
 *
 * @example
 * ```ts
 * await outlineColourOf(page.locator('.still-picture').first()) // => { isWhite: true, tenthsOfOpacity: 1 }
 * ```
 */
async function outlineColourOf(
  box: Locator,
): Promise<{ isWhite: boolean; tenthsOfOpacity: number }> {
  return box.evaluate((element) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    // A page without a canvas cannot read a colour: the test says so, and does not pass on nothing
    if (context === null) {
      throw new Error('The page has no 2D canvas.')
    }
    // A colour the canvas cannot read leaves the opaque black set first, which the test then reports
    context.fillStyle = '#000'
    context.fillStyle = getComputedStyle(element).outlineColor
    context.fillRect(0, 0, 1, 1)
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(
      0,
      0,
      1,
      1,
    ).data
    return {
      isWhite: [red, green, blue].every((channel) => channel >= 240),
      tenthsOfOpacity: Math.round((alpha / 255) * 10),
    }
  })
}

// Each width is a set of tests of its own
for (const width of WIDTHS_PX) {
  // protects=every picture of the Atlas and of the Variants index stands in a box with the image outline: 1px, inside
  // the edge, pure white at 10%, over the media corners, and the picture is not transformed; fails_when=a tile draws a
  // picture without the class, the outline takes a colour of the palette or another width, the box no longer clips the
  // picture, or the picture is scaled; no_claim=whether the line is seen is held by the test of the edge's pixels
  test(`every still on the Atlas and on the Variants index has the image outline: 1px, inside the edge, white at 10% (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    const problemsByPage: Record<string, string[]> = {}
    const picturesByPage: Record<string, number> = {}

    // Act
    // Each page that draws stills as tiles is read once it has arrived
    for (const address of ['/atlas', '/variants']) {
      await openAt(page, address, width)
      const pictures = await page.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const context = canvas.getContext('2d', { willReadFrequently: true })
        // A page without a canvas cannot read a colour: the test says so, and does not pass on nothing
        if (context === null) {
          throw new Error('The page has no 2D canvas.')
        }
        const colourAsRgba = (colour: string): number[] => {
          // Each colour is drawn on a clear canvas: a second one would be drawn over the first
          context.clearRect(0, 0, 1, 1)
          // A colour the canvas cannot read leaves the opaque black set first, which the test then reports
          context.fillStyle = '#000'
          context.fillStyle = colour
          context.fillRect(0, 0, 1, 1)
          return [...context.getImageData(0, 0, 1, 1).data]
        }
        return [
          ...document.querySelectorAll('.atlas-tiles img, .variants-grid img'),
        ].map((image) => {
          const box = image.closest('.still-picture')
          // A picture outside a box of the class has no outline at all
          if (box === null) {
            return [`${image.getAttribute('src')} stands in no .still-picture`]
          }
          const outline = getComputedStyle(box)
          const [red = 0, green = 0, blue = 0, alpha = 0] = colourAsRgba(
            outline.outlineColor,
          )
          const imageStyle = getComputedStyle(image)
          // Each thing the outline needs, with what the page says when it fails
          const checks: [boolean, string][] = [
            [
              outline.outlineWidth === '1px',
              `outline is ${outline.outlineWidth} wide`,
            ],
            [
              outline.outlineStyle === 'solid',
              `outline is ${outline.outlineStyle}`,
            ],
            [
              outline.outlineOffset === '-1px',
              `outline is offset ${outline.outlineOffset}`,
            ],
            // White at 10%: a canvas rounds the channels of so faint a colour (245 to 255) and its alpha (25 or 26)
            [
              [red, green, blue].every((channel) => channel >= 240) &&
                Math.round((alpha / 255) * 10) === 1,
              `outline colour is ${[red, green, blue, alpha].join(',')}`,
            ],
            [
              outline.overflow === 'hidden',
              `box overflow is ${outline.overflow}`,
            ],
            [
              outline.borderTopLeftRadius === '8px',
              `box corner is ${outline.borderTopLeftRadius}`,
            ],
            // A scaled or moved picture is a layer of its own, which paints over the box's outline
            [
              imageStyle.scale === 'none' && imageStyle.transform === 'none',
              'the picture is transformed, so it paints over the outline',
            ],
          ]
          return checks
            .filter(([isRight]) => !isRight)
            .map(([, message]) => `${image.getAttribute('src')}: ${message}`)
        })
      })
      picturesByPage[address] = pictures.length
      problemsByPage[address] = pictures.flat()
    }

    // Assert
    // A page that drew no picture would pass on nothing: 13 areas on the Atlas, hundreds of variants on the other
    expect(picturesByPage['/atlas']).toBeGreaterThanOrEqual(13)
    expect(picturesByPage['/variants']).toBeGreaterThan(100)
    expect(problemsByPage).toEqual({ '/atlas': [], '/variants': [] })
  })

  // protects=the outline is seen: the edge of a tile's picture, as the browser draws it, differs from the same edge with the
  // outline made clear, and the inside of the picture does not; fails_when=the picture paints over the outline (it is
  // transformed, or a box lies over it and hides it), or the outline is drawn outside the edge where the box clips it;
  // no_claim=the colour of the outline is held by the test of the computed styles
  test(`the outline shows on the edge of the picture of an Atlas tile and of a Variants tile, and not inside it (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    const edgesByPage: Record<string, { edge: number; inside: number }> = {}

    // Act
    // Each page is looked at on one tile
    for (const [address, tile] of [
      ['/atlas', '[data-area-id="components"]'],
      ['/variants', '[data-variant-id="drawer--push"]'],
    ] as const) {
      await openAt(page, address, width)
      const picture = page.locator(`${tile} .still-picture`)
      await picture.scrollIntoViewIfNeeded()
      // The picture has been drawn before it is looked at
      await expect
        .poll(async () =>
          picture
            .locator('img')
            .evaluate(
              (image) =>
                image instanceof HTMLImageElement &&
                image.complete &&
                image.naturalWidth > 0,
            ),
        )
        .toBe(true)
      const withOutline = (await picture.screenshot()).toString('base64')
      await picture.evaluate((element) => {
        element.style.outlineColor = 'transparent'
      })
      const withoutOutline = (await picture.screenshot()).toString('base64')
      edgesByPage[address] = await page.evaluate(
        async ({ first, second }) => {
          const read = async (
            base64: string,
          ): Promise<{
            data: Uint8ClampedArray
            width: number
            height: number
          }> => {
            const blob = await (
              await fetch(`data:image/png;base64,${base64}`)
            ).blob()
            const bitmap = await createImageBitmap(blob)
            const canvas = document.createElement('canvas')
            canvas.width = bitmap.width
            canvas.height = bitmap.height
            const context = canvas.getContext('2d', {
              willReadFrequently: true,
            })
            // A page without a canvas cannot read a picture: the test says so, and does not pass on nothing
            if (context === null) {
              throw new Error('The page has no 2D canvas.')
            }
            context.drawImage(bitmap, 0, 0)
            return {
              data: context.getImageData(0, 0, bitmap.width, bitmap.height)
                .data,
              width: bitmap.width,
              height: bitmap.height,
            }
          }
          const [one, other] = await Promise.all([read(first), read(second)])
          const ringPx = Math.round(window.devicePixelRatio)
          // A box at a fraction of a pixel leaves its last row and column of the picture half in, so a side's band is two
          // outlines wide
          const bandPx = 2 * ringPx
          const cornerPx = 12 * ringPx
          const differsAt = (row: number, column: number): boolean => {
            const index = (row * one.width + column) * 4
            return (
              Math.abs((one.data[index] ?? 0) - (other.data[index] ?? 0)) +
                Math.abs(
                  (one.data[index + 1] ?? 0) - (other.data[index + 1] ?? 0),
                ) +
                Math.abs(
                  (one.data[index + 2] ?? 0) - (other.data[index + 2] ?? 0),
                ) >=
              6
            )
          }
          // Each side of the picture, with the pixels of its band along each place of the side
          const sides = {
            top: (place: number, depth: number) => differsAt(depth, place),
            bottom: (place: number, depth: number) =>
              differsAt(one.height - 1 - depth, place),
            left: (place: number, depth: number) => differsAt(place, depth),
            right: (place: number, depth: number) =>
              differsAt(place, one.width - 1 - depth),
          }
          const isHorizontal = (side: string): boolean =>
            side === 'top' || side === 'bottom'
          // The share of the places of a side, corners left out, where some pixel of its band differs
          const edge = Math.min(
            ...Object.entries(sides).map(([side, differsIn]) => {
              const length = isHorizontal(side) ? one.width : one.height
              let places = 0
              let placesThatDiffer = 0
              // Each place along the side, but not the rounded corners
              for (
                let place = cornerPx;
                place < length - cornerPx;
                place += 1
              ) {
                places += 1
                const isSeen = Array.from(
                  { length: bandPx },
                  (_unused, depth) => differsIn(place, depth),
                ).some(Boolean)
                placesThatDiffer += isSeen ? 1 : 0
              }
              return placesThatDiffer / places
            }),
          )
          // Well inside the picture, past a margin of four outlines, nothing differs
          let insidePixelsThatDiffer = 0
          // Each row and column of the inside
          for (let row = 4 * ringPx; row < one.height - 4 * ringPx; row += 1) {
            // Each pixel of the row
            for (
              let column = 4 * ringPx;
              column < one.width - 4 * ringPx;
              column += 1
            ) {
              insidePixelsThatDiffer += differsAt(row, column) ? 1 : 0
            }
          }
          return { edge, inside: insidePixelsThatDiffer }
        },
        { first: withOutline, second: withoutOutline },
      )
    }

    // Assert
    // On each of the four sides the outline is over the picture's dark edge along most of its length, and nothing inside changes
    expect(edgesByPage['/atlas']?.edge).toBeGreaterThan(0.8)
    expect(edgesByPage['/variants']?.edge).toBeGreaterThan(0.8)
    expect(edgesByPage['/atlas']?.inside).toBe(0)
    expect(edgesByPage['/variants']?.inside).toBe(0)
  })

  // protects=the 13 tiles of the Atlas show the box that the marked variant's `areaCrop` names, which has light, structure
  // and a size to read, drawn at 0.55 to 1.25 of the still's size, and no two tiles show one entry; fails_when=a tile goes
  // back to a whole window at a third, shows another place than its crop, a cover is a near-black block or one picture
  // stands for two areas; no_claim=which still tells an area best is chosen by looking, and that the crop's edges cross
  // nothing is held by `features/indexes/area-cover-crops.test.ts`, which reads the pixels
  test(`each tile of the Atlas shows the crop of its area's still: the box its variant names, lit, with structure, and drawn at 0.55 to 1.25 of its size (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/atlas', width)

    // Act
    // The tiles below the first screen load as the page scrolls: each picture is asked for at once, and read once decoded
    const tiles = await page.evaluate(async () => {
      const images = [
        ...document.querySelectorAll<HTMLImageElement>('.atlas-tile-art img'),
      ]
      // A picture that waits for the scroll is asked for at once
      for (const image of images) {
        image.loading = 'eager'
      }
      await Promise.all(images.map(async (image) => image.decode()))
      const sampleWidth = 64
      const sampleHeight = 36
      const canvas = document.createElement('canvas')
      canvas.width = sampleWidth
      canvas.height = sampleHeight
      const context = canvas.getContext('2d', { willReadFrequently: true })
      // A page without a canvas cannot sample a picture: the test says so, and does not pass on nothing
      if (context === null) {
        throw new Error('The page has no 2D canvas.')
      }
      return images.map((image) => {
        const box = image.closest('.still-picture')
        // A picture outside a box of the class cannot be read as a tile’s picture
        if (box === null) {
          throw new Error('A tile’s picture stands in no .still-picture.')
        }
        const boxRect = box.getBoundingClientRect()
        const imageRect = image.getBoundingClientRect()
        const drawnScale = imageRect.width / image.naturalWidth
        // Only the part of the still inside the box is drawn: the sample is that part, in the still's own pixels
        context.drawImage(
          image,
          (boxRect.left - imageRect.left) / drawnScale,
          (boxRect.top - imageRect.top) / drawnScale,
          boxRect.width / drawnScale,
          boxRect.height / drawnScale,
          0,
          0,
          sampleWidth,
          sampleHeight,
        )
        const { data } = context.getImageData(0, 0, sampleWidth, sampleHeight)
        const luminances = Array.from(
          { length: sampleWidth * sampleHeight },
          (_unused, pixel) =>
            ((data[pixel * 4] ?? 0) * 0.2126 +
              (data[pixel * 4 + 1] ?? 0) * 0.7152 +
              (data[pixel * 4 + 2] ?? 0) * 0.0722) /
            255,
        )
        const mean =
          luminances.reduce((sum, value) => sum + value, 0) / luminances.length
        const variance =
          luminances.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
          luminances.length
        return {
          src: image.getAttribute('src') ?? '',
          mean,
          spread: Math.sqrt(variance),
          drawnScale,
          // The part of the still the box shows, in the still's own pixels from its top left corner
          shown: {
            x: (boxRect.left - imageRect.left) / drawnScale,
            y: (boxRect.top - imageRect.top) / drawnScale,
            width: boxRect.width / drawnScale,
          },
        }
      })
    })
    const entryOf = (src: string): string =>
      (src.split('/').at(-1) ?? '').split('--')[0] ?? ''

    // Assert
    // A page with no tile would pass on nothing
    expect(tiles.length).toBeGreaterThanOrEqual(13)
    expect(
      tiles
        .filter(({ mean }) => mean < LEAST_MEAN_LUMINANCE)
        .map(({ src }) => src),
    ).toEqual([])
    expect(
      tiles
        .filter(({ spread }) => spread < LEAST_LUMINANCE_SPREAD)
        .map(({ src }) => src),
    ).toEqual([])
    expect(
      tiles
        .filter(({ drawnScale }) => drawnScale < LEAST_STILL_SCALE)
        .map(({ src, drawnScale }) => `${src} at ${drawnScale.toFixed(2)}`),
    ).toEqual([])
    expect(
      tiles
        .filter(({ drawnScale }) => drawnScale > MOST_STILL_SCALE)
        .map(({ src, drawnScale }) => `${src} at ${drawnScale.toFixed(2)}`),
    ).toEqual([])
    // Each tile shows the box its variant names (the margins and the width are the style sheet's, from the tile's style),
    // within a pixel of the still
    expect(
      tiles.map(({ src, shown }) => {
        const crop = cropOfStill(src)
        return [
          src,
          Math.abs(shown.x - crop.x) < 1,
          Math.abs(shown.y - crop.y) < 1,
          Math.abs(shown.width - crop.width) < 1,
        ]
      }),
    ).toEqual(tiles.map(({ src }) => [src, true, true, true]))
    // No picture stands for two areas, and no entry for two
    expect(new Set(tiles.map(({ src }) => src)).size).toBe(tiles.length)
    expect(new Set(tiles.map(({ src }) => entryOf(src))).size).toBe(
      tiles.length,
    )
  })

  // protects=a title of a variant tile of the Variants index stands as two lines, the entry's name over the variant's,
  // with no separator in it, so that no line of a title ends on a "·"; fails_when=the title is one string with a
  // separator again, the two names run into one line or a separator falls at the end of a line;
  // no_claim=the meta line under the title is judged by its own test
  test(`no title of a tile of the Variants index has a separator, and the entry's name and the variant's stand on two lines (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/variants', width)

    // Act
    const titles = await page.evaluate(() =>
      [...document.querySelectorAll('.variants-tile-title')].map((title) => {
        const entry = title.querySelector('.tile-entry-title')
        const variant = title.querySelector('.tile-variant-title')
        // A title without its two lines is reported whole
        if (entry === null || variant === null) {
          return { text: title.textContent ?? '', onTwoLines: false }
        }
        return {
          text: title.textContent ?? '',
          onTwoLines:
            variant.getBoundingClientRect().top >=
            entry.getBoundingClientRect().bottom - 1,
        }
      }),
    )

    // Assert
    // A page with no tile would pass on nothing
    expect(titles.length).toBeGreaterThan(100)
    expect(titles.filter(({ text }) => text.includes('·'))).toEqual([])
    expect(titles.filter(({ onTwoLines }) => !onTwoLines)).toEqual([])
  })

  // protects=the meta line of a variant tile wraps between its parts, and its separator stands only between two parts on
  // one line, so that none ends a line at 390px, where two tiles across leave 171px for "Components · original · web";
  // fails_when=a part is split over two lines, a separator is left at the end of a line or at the start of one, or a part
  // loses its separator; no_claim=the words of the parts are held by the unit tests of the view
  test(`the meta line of a tile of the Variants index wraps between its parts, with a separator only between two parts on one line (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/variants', width)

    // Act
    const metas = await page.evaluate(() =>
      [...document.querySelectorAll('.variants-meta')].map((meta) => {
        const clipLeft =
          meta.querySelector('.tile-meta-clip')?.getBoundingClientRect().left ??
          Number.NaN
        const parts = [...meta.querySelectorAll('.tile-meta-part')]
        return parts.flatMap((part, index) => {
          const rect = part.getBoundingClientRect()
          const before = parts[index - 1]?.getBoundingClientRect()
          const startsLine = before === undefined || rect.top > before.top + 1
          // A part's separator lies in the 12px before it: inside the clip only where the part is not the line's first
          const separatorShown = rect.left >= clipLeft - 0.5
          const problems = [
            ...(separatorShown === !startsLine
              ? []
              : [
                  startsLine
                    ? 'a part that starts a line shows a separator'
                    : 'a part that follows another on its line has none',
                ]),
            ...(rect.height < 30 ? [] : ['a part is split over two lines']),
            ...(getComputedStyle(part, '::before').content === '"·"'
              ? []
              : ['a part has no separator to draw']),
          ]
          return problems.map(
            (problem) => `${part.textContent ?? ''}: ${problem}`,
          )
        })
      }),
    )

    // Assert
    // A page with no tile would pass on nothing
    expect(metas.length).toBeGreaterThan(100)
    expect(metas.flat()).toEqual([])
  })
}

// protects=under the keyboard the page's double ring surrounds the whole Atlas tile, concentric with its picture's
// corners, and not the name alone; fails_when=the ring goes back to the 29px of the name in a tile of 338px, loses a ring,
// or its corners are not the picture's; no_claim=the colour of the ring is held by the rule for every Tab stop of the
// site (site-rules.spec.ts)
test(
  'under Tab the double focus ring surrounds the whole Atlas tile, with the corners of its picture',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    // The ring is read as it stands: for this reader no colour eases in over a moment
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openAt(page, '/atlas', 1280)

    // Act
    // Tab by Tab until the keyboard is on the first tile's link
    for (let presses = 0; presses < 60; presses += 1) {
      await pressTab(page)
      const isOnTile = await page.evaluate(
        () => document.activeElement?.matches('.atlas-tile-link') === true,
      )
      // The keyboard has reached the first tile
      if (isOnTile) {
        break
      }
    }
    const ring = await page.evaluate(() => {
      const link = document.activeElement
      const tile = link?.closest('.atlas-tile')
      const picture = tile?.querySelector('.still-picture')
      // A keyboard that is not on a tile’s link leaves nothing to measure
      if (link === null || link === undefined || !tile || !picture) {
        throw new Error('The keyboard is not on a tile’s link.')
      }
      const style = getComputedStyle(link)
      const linkRect = link.getBoundingClientRect()
      const tileRect = tile.getBoundingClientRect()
      return {
        outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
        offset: style.outlineOffset,
        firstShadow: style.boxShadow.split(/,(?![^(]*\))/u)[0] ?? '',
        linkCorner: style.borderTopLeftRadius,
        pictureCorner: getComputedStyle(picture).borderTopLeftRadius,
        widthGapPx: Math.abs(linkRect.width - tileRect.width),
        heightGapPx: Math.abs(linkRect.height - tileRect.height),
        heightPx: linkRect.height,
      }
    })

    // Assert
    expect(ring.outline).toBe('2px solid rgb(255, 255, 255)')
    expect(ring.offset).toBe('2px')
    expect(ring.firstShadow).toContain('rgb(0, 0, 0) 0px 0px 0px 2px')
    expect([ring.linkCorner, ring.pictureCorner]).toEqual(['8px', '8px'])
    // The ring is round the tile: its box is the tile's, which is far more than the 29px of the name
    expect(ring.heightPx).toBeGreaterThan(250)
    expect(ring.widthGapPx).toBeLessThanOrEqual(6)
    expect(ring.heightGapPx).toBeLessThanOrEqual(6)
  },
)

// protects=a pointer anywhere on an Atlas tile underlines its name and raises its picture's outline from 10% to 30%
// white, and no other tile answers; fails_when=only the name answers, the outline does not rise, or another tile rises
// with it; no_claim=the fade's length is held by feedback-rules.test.ts
test(
  'a pointer on an Atlas tile underlines its name and raises its picture’s outline to 30% white, and leaves the other tiles as they are',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openAt(page, '/atlas', 1280)
    const hoveredTile = page.locator('.atlas-tile').nth(1)
    const otherTile = page.locator('.atlas-tile').nth(2)
    const underlineOf = async (tile: Locator): Promise<string> =>
      tile
        .locator('.atlas-tile-title')
        .evaluate((title) => getComputedStyle(title).textDecorationLine)

    // Act
    // The pointer rests on the tile's picture, not on its name: the link's stretched box lies over the picture
    await hoveredTile.hover({ position: { x: 40, y: 40 } })

    // Assert
    await expect
      .poll(async () => outlineColourOf(hoveredTile.locator('.still-picture')))
      .toEqual({ isWhite: true, tenthsOfOpacity: 3 })
    expect(await underlineOf(hoveredTile)).toBe('underline')
    expect(await outlineColourOf(otherTile.locator('.still-picture'))).toEqual({
      isWhite: true,
      tenthsOfOpacity: 1,
    })
    expect(await underlineOf(otherTile)).toBe('none')
  },
)

// protects=a pointer on a tile of the Variants index raises its picture's outline from 10% to 30% white, as an Atlas
// tile's does; fails_when=the outline stays at 10% under the pointer; no_claim=the picture's small enlargement under the
// pointer is held by the page's own tests
test(
  'a pointer on a tile of the Variants index raises its picture’s outline to 30% white',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openAt(page, '/variants', 1280)
    const tile = page.locator('[data-variant-id="drawer--push"]')
    const picture = tile.locator('.still-picture')
    await picture.scrollIntoViewIfNeeded()

    // Act
    await picture.hover()

    // Assert
    await expect
      .poll(async () => outlineColourOf(picture))
      .toEqual({ isWhite: true, tenthsOfOpacity: 3 })
  },
)

// protects=a press darkens a whole Atlas tile to 0.82 of its brightness for a reader who asked for less motion too, so
// that a pressed tile does not look like a hovered one; fails_when=the shade stands only under the motion block, or only
// the name is pressed; no_claim=the shade's release and the give of what is on a control are held by feedback.spec.ts
test(
  'a press on an Atlas tile darkens the whole tile with reduced motion as well',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openAt(page, '/atlas', 1280)
    const tile = page.locator('.atlas-tile').nth(1)
    // The pointer is on the tile's picture, not on its name
    await tile.hover({ position: { x: 40, y: 40 } })

    // Act
    await page.mouse.down()

    // Assert
    await expect
      .poll(async () =>
        tile.evaluate((element) => getComputedStyle(element).filter),
      )
      .toBe('brightness(0.82)')
  },
)
