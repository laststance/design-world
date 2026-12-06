/** One term of the page and the tip it opens. */
interface TermTip {
  /** The term's id, unique on the page. */
  readonly id: string
  /** The word as the sentence writes it. */
  readonly word: string
  /** The tip's words: plain text, one or two sentences. */
  readonly tip: string
}

/** The terms of the made-up library's page, in the order its sentences use them. */
export const TERMS: readonly TermTip[] = [
  {
    id: 'anchor',
    word: 'anchor',
    tip: 'The anchor is the element a small box is attached to. The box follows it when the page scrolls.',
  },
  {
    id: 'collision',
    word: 'collision',
    tip: 'A collision is when the box would cross an edge of the screen. The box then slides along the edge or flips to the other side.',
  },
  {
    id: 'gutter',
    word: 'gutter',
    tip: 'The gutter is the gap kept between the box and the edge of the screen: eight pixels here.',
  },
]

/**
 * Finds a term by its id.
 *
 * @param id - The term's id.
 * @returns The term.
 * @throws When the page has no such term, which only a mistake of the page's own code can cause.
 *
 * @example
 * ```ts
 * termOf('gutter').word // => 'gutter'
 * ```
 */
export function termOf(id: string): TermTip {
  const term = TERMS.find((candidate) => candidate.id === id)
  // A term the page does not have is a mistake of the code that asks for it
  if (term === undefined) {
    throw new Error(`The page has no term with the id ${id}.`)
  }
  return term
}

/**
 * Says which tip is open after a press on a term: pressing the open term closes it, and pressing another term closes the
 * one before it and opens that one.
 *
 * @param openId - The id of the tip that is open, or `null` when none is.
 * @param pressedId - The id of the term that was pressed.
 * @returns The id of the tip that is open afterwards, or `null`.
 *
 * @example
 * ```ts
 * nextOpenId('anchor', 'anchor') // => null
 * nextOpenId('anchor', 'gutter') // => 'gutter'
 * ```
 */
export function nextOpenId(
  openId: string | null,
  pressedId: string,
): string | null {
  return openId === pressedId ? null : pressedId
}
