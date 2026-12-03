import { noTerminalError, ReviewError } from '../lib/review-errors.ts'

/** What the review helper was started for. */
type ReviewCommand =
  | { readonly kind: 'summary' }
  | { readonly kind: 'review' }
  | { readonly kind: 'take-down'; readonly variantId: string }

/** The argument that asks for the summary alone. */
const SUMMARY_ARGUMENT = '--summary'

/** The argument that names a variant to take down. */
const TAKE_DOWN_ARGUMENT = '--take-down'

/**
 * Reads what the helper was started for from its arguments, and refuses to publish or take down without a terminal:
 * an agent or a script that starts the helper gets an error at once, never a question nobody answers.
 *
 * The helper's entry point calls it before it reads or writes anything.
 *
 * @param input - The arguments after the script's name, and whether a person's terminal is attached (both the input
 * and the output).
 * @returns The command: the summary alone, the review, or the take-down of one variant.
 * @throws {@link ReviewError} for an argument it does not know (DW2002), and for a review or a take-down started
 * without a terminal (DW2001); the summary needs none.
 *
 * @example
 * ```ts
 * reviewCommand({ args: [], hasTerminal: true }) // => { kind: 'review' }
 * reviewCommand({ args: ['--summary'], hasTerminal: false }) // => { kind: 'summary' }
 * reviewCommand({ args: ['--take-down', 'drawer--push'], hasTerminal: true }) // => { kind: 'take-down', variantId: 'drawer--push' }
 * ```
 */
export function reviewCommand(input: {
  readonly args: readonly string[]
  readonly hasTerminal: boolean
}): ReviewCommand {
  const [first, second, ...others] = input.args
  // The summary reads and prints, and needs nobody at the keyboard
  if (first === SUMMARY_ARGUMENT && second === undefined) {
    return { kind: 'summary' }
  }
  const isTakeDown =
    first === TAKE_DOWN_ARGUMENT && second !== undefined && others.length === 0
  // Anything but a bare start or a take-down of one variant is a slip
  if (first !== undefined && !isTakeDown) {
    throw new ReviewError(
      'DW2002',
      `does not know what to do with "${input.args.join(' ')}". Nothing was changed. Run \`pnpm review\` to review what waits, \`pnpm review:summary\` for the summary alone, or \`pnpm review --take-down <variant-id>\` to take a published variant down.`,
    )
  }
  // Publishing and taking down are the owner's, at a keyboard
  if (!input.hasTerminal) {
    throw noTerminalError()
  }
  return isTakeDown
    ? { kind: 'take-down', variantId: second }
    : { kind: 'review' }
}

/** The digits a month and a day of the month are written with. */
const DAY_PART_DIGITS = 2

/**
 * Writes a moment's day as the owner's clock has it, `YYYY-MM-DD`: the day a yes writes into `lastSeen`. The build
 * takes a day up to one ahead of its own UTC day, so the owner's evening is no day of the future to it.
 *
 * The helper's entry point calls it once, when it starts.
 *
 * @param moment - The moment.
 * @returns The day, in the zone of the machine the helper runs on.
 *
 * @example
 * ```ts
 * localDay(new Date(2026, 11, 3, 23, 30)) // => '2026-12-03'
 * ```
 */
export function localDay(moment: Date): string {
  const month = String(moment.getMonth() + 1).padStart(DAY_PART_DIGITS, '0')
  const dayOfMonth = String(moment.getDate()).padStart(DAY_PART_DIGITS, '0')
  return `${moment.getFullYear()}-${month}-${dayOfMonth}`
}

/**
 * Gives the program that opens an address in the default browser of a platform, with its arguments.
 *
 * The helper's entry point calls it for each link and each variant it shows.
 *
 * @param platform - The platform, as Node names it (`process.platform`).
 * @param address - The address to open.
 * @returns The program and its arguments.
 *
 * @example
 * ```ts
 * browserOpener('darwin', 'https://example.org/') // => { program: 'open', args: ['https://example.org/'] }
 * ```
 */
export function browserOpener(
  platform: string,
  address: string,
): { readonly program: string; readonly args: readonly string[] } {
  // Windows opens an address through its shell, whose first quoted word is a window title
  if (platform === 'win32') {
    return { program: 'cmd', args: ['/c', 'start', '', address] }
  }
  return {
    program: platform === 'darwin' ? 'open' : 'xdg-open',
    args: [address],
  }
}
