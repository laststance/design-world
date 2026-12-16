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
 * Called by {@link heldRunsOf} for the words between the names of each sentence that {@link HeldSentence} draws (a state
 * key's sentences, the bottom navigation's note), so that every specimen that draws a sentence through it holds its
 * figures at 342, 390, 768 and 1280px alike, and by the image cropper's header and the anticipation specimen's cell of a
 * move.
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

/** An ARIA attribute's name, with the value a sentence may give it (`aria-sort`, `aria-current="page"`): one name of code. */
const ARIA_NAME = /(?<![\w-])aria-[a-z]+(?:="[^"]*")?/gu

/** A run of a specimen's sentence: words, or a name of code that a line never breaks. */
interface HeldRun {
  /** The run's characters, a figure's space made a no-break space. */
  readonly text: string
  /** Whether the run is a name of code, which the page draws in a box that no line breaks. */
  readonly isName: boolean
}

/**
 * Cuts a sentence of a specimen into its words and the ARIA attribute names it writes, each figure held to its unit
 * ({@link holdFigures}), so that the page draws each name in a box that no line breaks: a sentence breaks a name at its
 * hyphen as it breaks an English word, and the sortable data table's key stood "its header says aria-" over "sort
 * ascending" at 390px (#1072). A name keeps the characters it has, so a copy of it is the name.
 *
 * Called by {@link HeldSentence}, which {@link StateKeyList} draws each sentence of a key through and the bottom
 * navigation its note.
 *
 * @param words - A sentence of a specimen, with ordinary spaces.
 * @returns The runs in order, none empty; a sentence with no name is one run of words, an empty one has none.
 *
 * @example
 * ```ts
 * heldRunsOf('Its header says aria-sort ascending.')
 * // => [{ text: 'Its header says ', isName: false }, { text: 'aria-sort', isName: true }, { text: ' ascending.', isName: false }]
 * ```
 */
export function heldRunsOf(words: string): readonly HeldRun[] {
  const runs: HeldRun[] = []
  let wordsFrom = 0
  // Each name, with the words before it
  for (const name of words.matchAll(ARIA_NAME)) {
    const before = words.slice(wordsFrom, name.index)
    // Words stand before the name only where there are some
    if (before !== '') {
      runs.push({ text: holdFigures(before), isName: false })
    }
    runs.push({ text: name[0], isName: true })
    wordsFrom = name.index + name[0].length
  }
  const rest = words.slice(wordsFrom)
  // The words after the last name
  if (rest !== '') {
    runs.push({ text: holdFigures(rest), isName: false })
  }
  return runs
}
