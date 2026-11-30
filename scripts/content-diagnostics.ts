/** The code of one of Blume's diagnostics, as its reports print it (`BLUME_UNKNOWN_CODE_LANGUAGE`). */
const DIAGNOSTIC_CODE = /\bBLUME_[A-Z_]+\b/gu

/**
 * Lists the diagnostics a run of `blume check` printed. Its `--strict` fails on errors only, so a warning (a code
 * block in an unknown language, a component that takes no such property) would go by unseen.
 *
 * The content check calls it with what each run printed, and fails when it lists any.
 *
 * @param output - What the run printed.
 * @returns The diagnostics' codes, each once, in the order they came.
 *
 * @example
 * ```ts
 * diagnosticsIn('content/index.mdx BLUME_UNKNOWN_CODE_LANGUAGE `zz` is no language') // => ['BLUME_UNKNOWN_CODE_LANGUAGE']
 * ```
 */
export function diagnosticsIn(output: string): string[] {
  return [...new Set(output.match(DIAGNOSTIC_CODE))]
}
