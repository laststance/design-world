import { createHash } from 'node:crypto'

/**
 * The look of a specimen in words that are the same on every machine: what each element's styles come to. A still is a
 * picture, and another machine draws its letters a little differently, so a picture can only be compared
 * with some tolerance, in which a small change (a corner, a border) is lost. The styles are compared exactly beside it.
 */

/** The styles that make an element's look and do not depend on how wide its letters are drawn: also those that change
 * its shape or its paint and leave its box as it was (a clip, a mask, a turn, an icon's fill), which a picture compared
 * with a tolerance would not show. */
const LOOK = [
  'display',
  'position',
  'visibility',
  'opacity',
  'color',
  'background-color',
  'background-image',
  'background-position',
  'background-size',
  'clip-path',
  'mask-image',
  'transform',
  'rotate',
  'object-fit',
  'fill',
  'stroke',
  'stroke-width',
  'text-transform',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'outline',
  'box-shadow',
  'filter',
  'backdrop-filter',
  'padding',
  'margin-top',
  'margin-bottom',
  'row-gap',
  'column-gap',
  'min-height',
  'max-height',
  'max-width',
  'overflow',
  'align-items',
  'justify-content',
  'flex-direction',
  'flex-grow',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'line-height',
  'text-align',
  'text-decoration-line',
  'text-overflow',
  'white-space',
] as const

/** The names of {@link LOOK}, handed to the page together with {@link readLook}. */
export const LOOK_PROPERTIES: readonly string[] = LOOK

/**
 * The elements with words in them whose whole box belongs to the look: the overlay with the parts directly in it, the
 * screen's regions and the list's rows. Their widths are set, not made by the words in them.
 */
export const BOXED_ELEMENTS =
  '[data-specimen-overlay], [data-specimen-overlay] > *, main, main li, aside, nav, header'

/** What of a specimen's look to read. */
interface LookToRead {
  /** The styles of every element. */
  readonly properties: readonly string[]
  /** The selector of the elements with words whose whole boxes are read. */
  readonly boxed: string
}

/**
 * Reads the look of every element of the page, one line each, in document order: its depth, its name, its styles and
 * its place in whole pixels. An element without words (an icon, a field, a rule), and one whose width is set, has its
 * whole box (left, top, width, height); any other only its top and height, which come from line heights, because how
 * wide letters are drawn differs from machine to machine. An inline element, whose height is the letters' own, has
 * none. A picture of the page's own origin is read by its path, so that the same look served on another port reads the
 * same. It runs in the page, so it uses nothing from outside its body.
 *
 * The recording script calls it when it takes a still, the still's test when it compares one, both through
 * `page.evaluate` with {@link LOOK_PROPERTIES} and {@link BOXED_ELEMENTS}.
 *
 * @param toRead - The styles and the elements to read.
 * @returns The lines.
 *
 * @example
 * ```ts
 * await page.evaluate(readLook, { properties: LOOK_PROPERTIES, boxed: BOXED_ELEMENTS })
 * // => ['0 body display:block; position:static; …; band:0,576', …]
 * ```
 */
export function readLook(toRead: LookToRead): string[] {
  const placeOf = (element: Element, display: string): string => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const isBoxed =
      element.textContent.trim() === '' || element.matches(toRead.boxed)
    // The letters of an inline element are the machine's own, and its box with them
    if (display === 'inline') {
      return ''
    }
    return isBoxed
      ? `; box:${[left, top, width, height].map(Math.round).join(',')}`
      : `; band:${[top, height].map(Math.round).join(',')}`
  }
  // A picture of the site's own (a mask, a background) is named by the address it is served from, whose port differs
  // between the recording and the still's test: only the rest of its address belongs to the look
  const ownOrigin = location.origin
  const lineOf = (element: Element, depth: number): string => {
    const styles = getComputedStyle(element)
    const look = toRead.properties.map(
      (property) =>
        `${property}:${styles.getPropertyValue(property).replaceAll(ownOrigin, '')}`,
    )
    return `${depth} ${element.tagName.toLowerCase()} ${look.join('; ')}${placeOf(element, styles.display)}`
  }
  const linesUnder = (element: Element, depth: number): string[] => [
    lineOf(element, depth),
    ...[...element.children].flatMap((child) => linesUnder(child, depth + 1)),
  ]
  return linesUnder(document.body, 0)
}

/** How many characters of a hash make a fingerprint: enough to tell any two looks apart, short enough to read. */
const FINGERPRINT_LENGTH = 16

/**
 * Makes the fingerprint of a still's look: the start of the hash of its lines.
 *
 * The recording script calls it for every still it takes; the test of the stills makes the same from the specimen as
 * it is now.
 *
 * @param look - The look's lines, from {@link readLook}.
 * @returns The fingerprint.
 *
 * @example
 * ```ts
 * fingerprintOf(['0 body display:block']).length // => 16
 * ```
 */
export function fingerprintOf(look: readonly string[]): string {
  return createHash('sha256')
    .update(look.join('\n'))
    .digest('hex')
    .slice(0, FINGERPRINT_LENGTH)
}

/**
 * The flags Chromium takes wherever a still is taken or compared: the recording (`pnpm specimens:record`) and the test
 * of the stills both launch it with them. With LCD text on, letters are drawn with coloured edges, and whether it is on
 * follows the screen settings of the machine, so a still taken with one setting and compared with the other differed at
 * every letter (4.13% of the pixels of a narrow still full of text). Without LCD text letters are drawn in grey, so a
 * still does not depend on the screen settings of the machine that takes it, and the still that differs most differs by
 * 2.14%.
 *
 * @example
 * ```ts
 * const browser = await chromium.launch({ args: [...STILL_BROWSER_ARGS] })
 * ```
 */
export const STILL_BROWSER_ARGS: readonly string[] = ['--disable-lcd-text']
