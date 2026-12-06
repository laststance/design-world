/** A number, the one space of the source and a unit that a reader takes as one figure (`7 px`, `900 ms`, `16.9 to 1`). */
const FIGURE_WITH_SPACE =
  /(\d(?:[.,]\d+)?) (px|em|rem|ms|s|deg|percent|pt|fr|vh|vw|to 1)(?![\w-])/gu

/** The no-break space: it joins two words and is never a place to break a line. */
const NO_BREAK_SPACE = ' '

/**
 * Joins every number to its unit with a no-break space, so that a sentence of a specimen never breaks a figure between
 * its number and its unit ("14" at the end of a line and "px" at the start of the next), and keeps `to 1` of a ratio whole
 * too (`DESIGN.md`, "Specimens: feedback, motion and states": "A number stays with its unit, and a short name stays
 * whole"). The sentences of a state key are written as one string with ordinary spaces, as a sentence is read, and this
 * puts the space of each figure right where the page draws them.
 *
 * Called by {@link StateKeyList} for the sentence under the heading and the sentence of each state, so that every specimen that
 * draws its key through it holds its figures at 342, 390, 768 and 1280px alike.
 *
 * @param words - A sentence of a specimen, with ordinary spaces.
 * @returns The same sentence with a no-break space inside each figure; a sentence with no figure comes back as it was.
 *
 * @example
 * ```ts
 * holdFigures('The bar leans back 14 px first.') // => 'The bar leans back 14 px first.'
 * ```
 */
export function holdFigures(words: string): string {
  return words.replaceAll(
    FIGURE_WITH_SPACE,
    (_figure, number: string, unit: string) =>
      `${number}${NO_BREAK_SPACE}${unit.replaceAll(' ', NO_BREAK_SPACE)}`,
  )
}
