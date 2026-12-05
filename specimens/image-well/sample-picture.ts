import type { Picture } from './well-model.ts'

/** The width and height of a drawn sample, in pixels. */
const SAMPLE_SIZE = 320

/** How far the hue turns from one sample to the next: a prime step, so that the samples never repeat soon. */
const HUE_STEP = 67

/** How many degrees a hue circle has. */
const HUE_CIRCLE = 360

/** How far from the sky's hue the hills' hue sits. */
const HILL_HUE_OFFSET = 150

/**
 * Draws a sample picture of sky, sun and two hills as an SVG, with the colours turned by the number of the sample. The
 * page draws it at run time, so no photograph is used and nothing is fetched.
 *
 * The well calls it when it starts, and when a reader presses the button that draws another sample.
 *
 * @param index - The sample's number, 1 or more: each number has its own colours.
 * @returns The picture, with an SVG data address that an `<img>` can show, and no file size.
 *
 * @example
 * ```ts
 * makeSamplePicture(1).name // => 'sample-1.svg'
 * ```
 */
export function makeSamplePicture(index: number): Picture {
  const skyHue = (index * HUE_STEP) % HUE_CIRCLE
  const hillHue = (skyHue + HILL_HUE_OFFSET) % HUE_CIRCLE
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}" viewBox="0 0 ${SAMPLE_SIZE} ${SAMPLE_SIZE}">`,
    `<rect width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}" fill="hsl(${skyHue} 70% 72%)"/>`,
    `<circle cx="228" cy="92" r="46" fill="hsl(${(skyHue + 40) % HUE_CIRCLE} 90% 88%)"/>`,
    `<ellipse cx="90" cy="300" rx="190" ry="110" fill="hsl(${hillHue} 45% 38%)"/>`,
    `<ellipse cx="260" cy="320" rx="170" ry="100" fill="hsl(${hillHue} 50% 28%)"/>`,
    '</svg>',
  ].join('')
  return {
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    name: `sample-${index}.svg`,
    source: 'sample',
    width: SAMPLE_SIZE,
    height: SAMPLE_SIZE,
    bytes: null,
  }
}
