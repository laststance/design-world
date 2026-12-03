/**
 * The errors of the review helper (`pnpm review`), each by its code: what the code means, in a few words. A code never
 * changes and never gets a second meaning; `ERRORS.md` explains each under a heading of its own, and
 * `errors-document.test.ts` fails when the two differ.
 */
export const REVIEW_ERRORS = {
  DW2001: 'The review helper was started without a terminal',
  DW2002: 'The review helper was given an argument it does not know',
  DW2003: 'A variant to take down does not exist',
  DW2004: 'A variant to take down is not published',
} as const

/** The code of one error of the review helper. */
type ReviewErrorCode = keyof typeof REVIEW_ERRORS

/**
 * An error of the review helper: what failed, with the value that caused it, and what to do next, with its code. The
 * helper writes its message to standard error and ends with status 1; nothing was changed when it is thrown.
 */
export class ReviewError extends Error {
  /** The error's code, which `ERRORS.md` explains. */
  readonly code: ReviewErrorCode

  /**
   * Builds the error from its code and its sentences.
   *
   * @param code - The error's code.
   * @param message - What failed and what to do next; the code is added at its end.
   */
  constructor(code: ReviewErrorCode, message: string) {
    super(`review: ${message} (${code}) ERRORS.md#${code.toLowerCase()}`)
    this.name = 'ReviewError'
    this.code = code
  }
}

/**
 * Gives the error of a review helper started with no terminal: an agent, a script or a pipe started it, and
 * publishing needs the owner at the keyboard.
 *
 * The helper's entry point throws it before it reads or writes anything.
 *
 * @returns The error, whose message says that nothing was changed, that a retry will not help, and which command
 * needs no terminal.
 *
 * @example
 * ```ts
 * noTerminalError().message
 * // => 'review: publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`. (DW2001) ERRORS.md#dw2001'
 * ```
 */
export function noTerminalError(): ReviewError {
  return new ReviewError(
    'DW2001',
    'publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`.',
  )
}
