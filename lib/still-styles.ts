import { createHash } from 'node:crypto'

/**
 * The look of a specimen in words that are the same on every machine: what each element's styles come to. A still is a
 * picture, and another operating system draws its letters a little differently, so a picture can only be compared
 * with some tolerance, in which a small change (a corner, a border) is lost. The styles are compared exactly beside it.
 */

/** The styles that make an element's look and do not depend on how wide its letters are drawn. */
const LOOK = [
  'display',
  'position',
  'visibility',
  'opacity',
  'color',
  'background-color',
  'background-image',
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
 * Reads the look of every element under a root, one line each, in document order: its depth, its name and its styles.
 * It runs in the page, so it uses nothing from outside its body.
 *
 * The recording script calls it when it takes a still, the still's test when it compares one, both through
 * `page.evaluate` with {@link LOOK_PROPERTIES}.
 *
 * @param properties - The styles to read.
 * @returns The lines.
 *
 * @example
 * ```ts
 * await page.evaluate(readLook, LOOK_PROPERTIES) // => ['0 body display:block; position:static; …', …]
 * ```
 */
export function readLook(properties: readonly string[]): string[] {
  const lineOf = (element: Element, depth: number): string => {
    const styles = getComputedStyle(element)
    const look = properties.map(
      (property) => `${property}:${styles.getPropertyValue(property)}`,
    )
    return `${depth} ${element.tagName.toLowerCase()} ${look.join('; ')}`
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
