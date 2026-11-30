import { stripVTControlCharacters } from 'node:util'

/** The code of one of Blume's diagnostics, as its reports print it (`BLUME_UNKNOWN_CODE_LANGUAGE`). */
const DIAGNOSTIC_CODE = /\bBLUME_[A-Z0-9_]+\b/gu

/**
 * A line of Blume's log that warns, as it prints one on a terminal (`[blume]  WARN  …`) and on a CI runner
 * (`[warn] [blume] …`): what the generation of a page has to say comes this way, without a code.
 */
const WARNING_LINE = /^(?:\[blume\]\s+WARN\b|\[warn\]\s+\[blume\]).*$/gmu

/**
 * A line of the type check's summary that counts at least one error or warning (`- 1 warning`). The type checker of the
 * `.astro` files fails on errors only, so a warning of its own leaves the run's exit status at 0, and its own lines
 * name no code of Blume's; a count of none (`- 0 warnings`) and the hints (`- 2 hints`) are no such line.
 */
const COUNT_LINE = /^-\s+[1-9]\d*\s+(?:errors?|warnings?)\s*$/gmu

/**
 * Lists what a run of `blume check` printed that is wrong: its diagnostics' codes, its warnings, and the type check's
 * count of errors or warnings when it is not zero. Its `--strict` fails on errors only, so a warning (a code block in an
 * unknown language, a component that takes no such property, a warning of the type checker) would go by unseen. A
 * runner prints the report in colour, so the colours are taken out first: they stand right before the codes, without a
 * space.
 *
 * The content check calls it with what each run printed, and fails when it lists any.
 *
 * @param output - What the run printed.
 * @returns The diagnostics' codes, each once, in the order they came, then the lines that warn, then the counts that
 * are not zero.
 *
 * @example
 * ```ts
 * diagnosticsIn('content/index.mdx BLUME_UNKNOWN_CODE_LANGUAGE `zz` is no language') // => ['BLUME_UNKNOWN_CODE_LANGUAGE']
 * diagnosticsIn('Result (5 files): \n- 0 errors\n- 1 warning\n- 0 hints\n') // => ['- 1 warning']
 * ```
 */
export function diagnosticsIn(output: string): string[] {
  const text = stripVTControlCharacters(output)
  return [
    ...new Set(text.match(DIAGNOSTIC_CODE)),
    ...new Set(text.match(WARNING_LINE)),
    ...new Set(text.match(COUNT_LINE)),
  ]
}
