/**
 * Writes a count with its noun in the right number ("1 source", "3 sources"), for the counts beside headings and
 * in lists.
 *
 * The entry page and the index lists call it while a page renders, and their Markdown copies while Blume writes
 * them.
 *
 * @param count - How many there are.
 * @param singular - The noun for one ("entry").
 * @param plural - The noun for any other count ("entries").
 * @returns The count and the noun, separated by a space.
 *
 * @example
 * ```ts
 * countWords(1, 'entry', 'entries') // => '1 entry'
 * countWords(2, 'entry', 'entries') // => '2 entries'
 * ```
 */
export function countWords(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`
}
