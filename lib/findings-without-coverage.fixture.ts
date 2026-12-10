/**
 * The scans that `findings-without-coverage.test.ts` runs, one for each answer a scan can give: findings, a throw, a
 * value that is no list of lines, and an export that is no function.
 */

/**
 * Gives each text back as a finding.
 *
 * @param texts - The lines to find.
 * @returns The same lines.
 *
 * @example
 * ```ts
 * linesOf(['a', 'b']) // => ['a', 'b']
 * ```
 */
export function linesOf(texts: readonly string[]): string[] {
  return [...texts]
}

/**
 * Stops as a scan stops on a file it cannot read.
 *
 * @returns Nothing: it always throws.
 * @throws Always, with the words a test reads back.
 *
 * @example
 * ```ts
 * stopsOnAFile() // throws 'The scan stopped on wrong.ts'
 * ```
 */
export function stopsOnAFile(): never {
  throw new Error('The scan stopped on wrong.ts')
}

/**
 * Gives a count where a scan gives lines.
 *
 * @returns A number.
 *
 * @example
 * ```ts
 * countsInstead() // => 3
 * ```
 */
export function countsInstead(): number {
  return 3
}

/** A value under a name that a test asks to call. */
export const NOT_A_SCAN = 'not a function'
