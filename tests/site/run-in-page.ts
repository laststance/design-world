import type { Page } from '@playwright/test'

/**
 * Runs a read in the browser's page: the source of every function of the read goes to the page, and the entry is called there.
 * A read is a set of small function declarations that use nothing outside themselves but one another, so that each is as
 * small as a function of a unit-tested module and the page needs no copy of the file that holds them.
 *
 * Called by the reads of `tests/site/arrival-layers.ts`, `tests/site/scroll-cues.ts` and `tests/site/specimen-opening.ts`.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param functions - Every function the read needs; each is sent as its own source, so a declaration carries its name.
 * @param entry - The name of the function to call, one of `functions`.
 * @param constants - The source of the constants the functions read, written as `const NAME = value` lines; none by default.
 * @returns What the entry returns in the page.
 *
 * @example
 * ```ts
 * await runInPage<string[]>(page, [readCovered, isShown], 'readCovered') // => []
 * ```
 */
export async function runInPage<Result>(
  page: Page,
  functions: readonly ((...args: never[]) => unknown)[],
  entry: string,
  constants = '',
): Promise<Result> {
  const sources = functions.map((fn) => fn.toString()).join('\n')
  return page.evaluate<Result>(
    `(() => {\n${constants}\n${sources}\nreturn ${entry}()\n})()`,
  )
}
