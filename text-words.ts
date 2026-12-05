/**
 * An escape that writes a letter the text does not hold (`'f\x73'`, `'f\u0073'`) or takes one out (a backslash at the
 * end of a line). A string or a name written with one reads other than the text shows it, so a file that has one is
 * never left out by {@link mayHold}. An escape of a letter that stands for itself (`'\a'`) is the one way left to hide a
 * word from it: no code of the project writes one, and a module that named another module or an address so would be a
 * decision made on purpose, not by chance, which the guard tests that call it exist against.
 */
const ESCAPES = /\\(?:[ux]|[\n\r\u2028\u2029])/u

/**
 * Tells whether the text of a file can hold what a guard test looks for in its code, so that the test parses the files
 * whose text can hold it and no others. The TypeScript parser is what a guard test that reads every code file costs,
 * under coverage several times what it costs without, and nearly all of the project's files (the specimens) hold none
 * of what such a test looks for: its time follows the files that can matter and no longer the number of files.
 *
 * The root guard tests that parse the project's code call it before they parse a file (`catalog-boundary.test.ts`,
 * `astro-files.test.ts`). The words of a rule must be written in the text of every file the rule would flag, which
 * `catalog-boundary.test.ts` shows for one wrong file of each kind its rules look for.
 *
 * @param text - The text of a file.
 * @param words - What the thing a rule looks for is written with, which a text that holds the thing always holds.
 * @returns Whether the rule has to read the file's code: the text holds a word of the rule, or an escape that may
 *   write one.
 *
 * @example
 * ```ts
 * mayHold("import { readFileSync } from 'node:fs'", /\bfs\b/u) // => true
 * mayHold("import { readFileSync } from 'f\\x73'", /\bfs\b/u) // => true, the escape writes the s
 * mayHold("export const Toggle = () => null", /\bfs\b/u) // => false
 * ```
 */
export function mayHold(text: string, words: RegExp): boolean {
  return words.test(text) || ESCAPES.test(text)
}
