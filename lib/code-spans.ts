/** A run of a sentence: plain words, or a name that stands in code. */
interface CodeSpan {
  /** The characters of the run, without the backticks that fenced it. */
  readonly text: string
  /** Whether the run was between backticks, which a page draws as code. */
  readonly isCode: boolean
}

/** A name between backticks on one line, the form `lib/writing-rules.ts` calls a code span. */
const CODE_SPAN = /`([^`\n]+)`/gu

/**
 * Cuts a sentence that a content file writes in plain text (a source's "Look for" line, an exhibition piece's "Try"
 * sentence) into its plain runs and its names in code, so that a page can draw each name as code. A name with a hyphen
 * (`ease-in-out`, `cubic-bezier()`) written as plain words breaks at its hyphen at the end of a line, and a name in code
 * is one unit that moves to the next line whole ("Type" in `DESIGN.md`).
 *
 * `EntrySources.astro` and `ExhibitionPiece.astro` call it for the words of a row; the Markdown copies keep the
 * backticks as they are, which Markdown reads as code.
 *
 * @param sentence - The sentence as the content file writes it, with a name in code between backticks.
 * @returns The runs of the sentence in order, none empty; a sentence with no backtick is one plain run, an empty one has none.
 *
 * @example
 * ```ts
 * codeSpansOf('Choose `ease-in` first')
 * // => [{ text: 'Choose ', isCode: false }, { text: 'ease-in', isCode: true }, { text: ' first', isCode: false }]
 * ```
 */
export function codeSpansOf(sentence: string): readonly CodeSpan[] {
  const spans: CodeSpan[] = []
  let plainFrom = 0
  // Each name in code, with the plain words before it
  for (const found of sentence.matchAll(CODE_SPAN)) {
    const plain = sentence.slice(plainFrom, found.index)
    // Words stand before the name only where there are some
    if (plain !== '') {
      spans.push({ text: plain, isCode: false })
    }
    spans.push({ text: found[1] ?? '', isCode: true })
    plainFrom = found.index + found[0].length
  }
  const rest = sentence.slice(plainFrom)
  // The words after the last name
  if (rest !== '') {
    spans.push({ text: rest, isCode: false })
  }
  return spans
}
