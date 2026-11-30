/** A line break with the indentation around it: the head line keeps the break and drops the indentation. */
const LINE_BREAK = /\s*\n\s*/gu

/**
 * Turns the source of a function of the page's document and window into the inline script that runs it in every
 * page's head, before the first paint. Each line break of the source stays: the project writes no semicolons, so a
 * break is what ends a statement wherever the source is taken as it is written (a loader that prints it again with
 * semicolons is not needed for the line to run), and only the indentation goes.
 *
 * The two head lines are made with it, from their functions' own source (`variant-address-line.ts`,
 * `page-moves-line.ts`).
 *
 * @param source - A function's source (`markPageMoves.toString()`) that takes the page's document and window.
 * @returns The script that applies it to `document` and `window`.
 *
 * @example
 * ```ts
 * headLineOf('function mark(page, view) {\n  page.title = String(view.name)\n}')
 * // => '(function mark(page, view) {\npage.title = String(view.name)\n})(document, window)'
 * ```
 */
export function headLineOf(source: string): string {
  return `(${source})(document, window)`.replaceAll(LINE_BREAK, '\n')
}
