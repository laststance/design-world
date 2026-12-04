/**
 * A variant's accessibility tree ("lens"): the text of Playwright's `ariaSnapshot()` of its specimen page, committed
 * beside the variant's file as `<variant-id>.aria.yml`. The stage shows the committed text; the lens test requires
 * the running specimen's tree to equal it exactly, which Playwright's own `toMatchAriaSnapshot` (a loose match)
 * would not.
 */

/** How a specimen's tree compares with its committed file. */
type TreeComparison =
  | { readonly outcome: 'equal' }
  | { readonly outcome: 'missing' }
  | {
      readonly outcome: 'different'
      /** The first line that differs, counted from 1. */
      readonly line: number
      /** That line in the committed file, or `null` past its end. */
      readonly committed: string | null
      /** That line in the specimen's tree, or `null` past its end. */
      readonly running: string | null
    }

/**
 * Writes a tree the way its file holds it: the text of `ariaSnapshot()`, then one line end.
 *
 * The recording script calls it before it writes each `.aria.yml`; {@link compareAccessibilityTree} calls it on the
 * running specimen's tree, so that the two agree byte for byte.
 *
 * @param snapshot - The text `ariaSnapshot()` returned.
 * @returns The file's text.
 *
 * @example
 * ```ts
 * accessibilityTreeText('- button "Close"') // => '- button "Close"\n'
 * ```
 */
export function accessibilityTreeText(snapshot: string): string {
  return `${snapshot}\n`
}

/**
 * Compares a running specimen's tree with its committed file, requiring the two to be equal to the last character.
 *
 * The lens test calls it for every specimen page with a recorded tree; its unit tests prove that a missing file and
 * an added control both fail.
 *
 * @param snapshot - The text `ariaSnapshot()` returned for the specimen page.
 * @param committed - The text of the committed `.aria.yml`, or `null` when there is no file.
 * @returns
 * - `equal` when the file holds exactly the tree
 * - `missing` when there is no file
 * - `different`, with the first line that differs, otherwise
 *
 * @example
 * ```ts
 * compareAccessibilityTree('- button "Close"', '- button "Close"\n') // => { outcome: 'equal' }
 * compareAccessibilityTree('- button "Close"', null) // => { outcome: 'missing' }
 * ```
 */
export function compareAccessibilityTree(
  snapshot: string,
  committed: string | null,
): TreeComparison {
  // A tree that was never recorded cannot be compared
  if (committed === null) {
    return { outcome: 'missing' }
  }
  const running = accessibilityTreeText(snapshot)
  // A tree equal to the committed file to the last character has no line to name
  if (running === committed) {
    return { outcome: 'equal' }
  }
  const runningLines = running.split('\n')
  const committedLines = committed.split('\n')
  const lineCount = Math.max(runningLines.length, committedLines.length)
  let index = 0
  // Walk to the first line that differs; the texts differ, so one does
  while (index < lineCount && runningLines[index] === committedLines[index]) {
    index += 1
  }
  return {
    outcome: 'different',
    line: index + 1,
    committed: committedLines[index] ?? null,
    running: runningLines[index] ?? null,
  }
}
