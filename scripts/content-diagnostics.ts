import { stripVTControlCharacters } from 'node:util'

/** The code of one of Blume's diagnostics, as its reports print it (`BLUME_UNKNOWN_CODE_LANGUAGE`). */
const DIAGNOSTIC_CODE = /\bBLUME_[A-Z0-9_]+\b/gu

/**
 * A line of Blume's log that warns, as it prints one on a terminal (`[blume]  WARN  …`) and on a CI runner
 * (`[warn] [blume] …`): what the generation of a page has to say comes this way, without a code.
 */
const WARNING_LINE = /^(?:\[blume\]\s+WARN\b|\[warn\]\s+\[blume\]).*$/gmu

/**
 * Lists what a run of `blume check` printed that is wrong: its diagnostics' codes and its warnings. Its `--strict` fails
 * on errors only, so a warning (a code block in an unknown language, a component that takes no such property) would go
 * by unseen. A runner prints the report in colour, so the colours are taken out first: they stand right before the
 * codes, without a space.
 *
 * The content check calls it with what each run printed, and fails when it lists any.
 *
 * @param output - What the run printed.
 * @returns The diagnostics' codes, each once, in the order they came, and then the lines that warn.
 *
 * @example
 * ```ts
 * diagnosticsIn('content/index.mdx BLUME_UNKNOWN_CODE_LANGUAGE `zz` is no language') // => ['BLUME_UNKNOWN_CODE_LANGUAGE']
 * ```
 */
export function diagnosticsIn(output: string): string[] {
  const text = stripVTControlCharacters(output)
  return [
    ...new Set(text.match(DIAGNOSTIC_CODE)),
    ...new Set(text.match(WARNING_LINE)),
  ]
}
