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
 * The lines a clean run of `blume check --strict` prints: the Astro type-checker summary reporting zero errors and
 * zero warnings, and Blume's own completion line (`No type errors.`). Any output missing these is unrecognised and
 * never treated as clean.
 */
const CLEAN_CHECK_MARKERS: readonly RegExp[] = [
  /^Result \(\d+ files?\):/mu,
  /^-\s+0 errors\s*$/mu,
  /^-\s+0 warnings\s*$/mu,
  /\bNo type errors\./u,
]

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

/**
 * Judges the result of a `blume check --strict` subprocess: fails closed on a spawn error, a non-zero exit status, any
 * diagnostic or warning ({@link diagnosticsIn}), or output that does not match a recognised clean `blume check` report
 * ({@link CLEAN_CHECK_MARKERS}).
 *
 * `scripts/content/check-content.ts` calls it to decide whether `pnpm check` passes.
 *
 * @param run - The subprocess exit status, optional spawn error, and combined stdout/stderr text.
 * @returns A failure message describing why the check failed, or `null` when the output is a clean report.
 *
 * @example
 * ```ts
 * checkContentFailure({ status: 0, output: 'Result (5 files):\n- 0 errors\n- 0 warnings\n[blume] ✔ No type errors.\n' }) // => null
 * checkContentFailure({ status: 0, output: 'unexpected text\n' }) // => 'The check of the content failed: output was not recognised as a clean blume check report.'
 * ```
 */
export function checkContentFailure(run: {
  readonly status: number | null
  readonly error?: Error
  readonly output: string
}): string | null {
  const codes = diagnosticsIn(run.output)
  // A process that could not start, exited non-zero, or printed diagnostics/warnings failed
  if (run.error !== undefined || run.status !== 0 || codes.length > 0) {
    const suffix = codes.length > 0 ? ` on ${codes.join(', ')}` : ''
    return `The check of the content failed${suffix}.`
  }
  const text = stripVTControlCharacters(run.output)
  // Output that lacks the clean check summary is never treated as clean
  if (!CLEAN_CHECK_MARKERS.every((marker) => marker.test(text))) {
    return 'The check of the content failed: output was not recognised as a clean blume check report.'
  }
  return null
}
