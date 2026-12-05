/** One line of a recorded accessibility tree, with how far it stands in. */
interface TreeLine {
  /** The line as the tree writes it, its indent (spaces) included. */
  readonly text: string
  /** How many characters of indent the line has. */
  readonly indentCharacters: number
}

/**
 * Splits a recorded accessibility tree into its lines, each with its own indent, so that a line too long for the stage
 * wraps with its wrapped part hanging under its own words and not at the box's left edge, where it would read as a
 * node of its own.
 *
 * {@link StageView} calls it when the lens shows a variant's tree.
 *
 * @param tree - The tree as `variants/<variant-id>.aria.yml` holds it.
 * @returns The lines in order; the empty last line a file ends with is none.
 *
 * @example
 * ```ts
 * treeLinesOf('- dialog "Notes":\n  - button "Close"\n')
 * // => [{ text: '- dialog "Notes":', indentCharacters: 0 }, { text: '  - button "Close"', indentCharacters: 2 }]
 * ```
 */
export function treeLinesOf(tree: string): readonly TreeLine[] {
  const lines = tree.split('\n')
  // A file ends with a newline: that is no line of its own
  if (lines.at(-1) === '') {
    lines.pop()
  }
  return lines.map((text) => ({
    text,
    indentCharacters: text.length - text.trimStart().length,
  }))
}
