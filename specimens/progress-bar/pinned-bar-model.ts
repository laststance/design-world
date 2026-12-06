import { holdFigures } from '../shared/hold-figures.ts'

/** How many rows of text the terminal shows above its bar row, so that older lines scroll off the top. */
const LOG_ROWS = 13

/** The share of the work done before the first line of the script is printed. */
const START_PERCENT = 62

/** The line the script is at when the specimen arrives: the log is full and the bar stands part of the way. */
const START_TICK = 14

/** How many cells the bar has in a wide terminal and in a narrow one. */
export const BAR_CELLS = { wide: 40, narrow: 16 } as const

/** One line the upgrade prints, the share of the work done once it is printed, and how long it takes to appear. */
interface UpgradeLine {
  /** The text of the line, at most 35 characters so that no line wraps in a narrow terminal. */
  readonly text: string
  /** The share of the work done after this line, from 0 to 100. */
  readonly percent: number
  /** How long the line takes to appear after the one before it, in milliseconds. */
  readonly delayMs: number
}

/** The made-up packages the upgrade works through, one after the other. */
const PACKAGES: readonly string[] = [
  'alder-io',
  'birch-lib',
  'cedar-db',
  'fennel-ui',
  'hazel-net',
  'larch-kit',
  'maple-doc',
  'quince-fs',
  'rowan-cli',
  'sorrel-js',
]

/** How long an ordinary line takes to appear, in milliseconds. */
const LINE_DELAY_MS = 220

/** How long a line of the slow step takes to appear, in milliseconds: the bar stands still while these print. */
const SLOW_LINE_DELAY_MS = 700

/** How many lines the slow step prints while the bar stands at 90 percent. */
const SLOW_LINES = 9

/** The share of the work done once the last package is set up, where the slow step begins. */
const SLOW_STEP_PERCENT = 90

/**
 * Gives the share of the work done once some packages are set up: an even step for each package, up to the share where
 * the slow step begins.
 *
 * @param done - How many packages are set up.
 * @returns The share, rounded to a whole percent.
 */
function shareAfter(done: number): number {
  return Math.round(
    START_PERCENT +
      (done * (SLOW_STEP_PERCENT - START_PERCENT)) / PACKAGES.length,
  )
}

/**
 * Makes the lines of the upgrade: three lines for each package, the bar moving on when a package is set up, then a slow
 * step that prints several lines while the bar stands still, then the last line at 99 percent.
 *
 * @returns The script, in the order the lines appear.
 */
function makeScript(): readonly UpgradeLine[] {
  const perPackage = PACKAGES.flatMap((name, place) => {
    const version = `2.${String(place)}.1`
    return [
      {
        text: `Fetching ${name} ...`,
        percent: shareAfter(place),
        delayMs: LINE_DELAY_MS,
      },
      {
        text: `Extracting ${name} (${version}) ...`,
        percent: shareAfter(place),
        delayMs: LINE_DELAY_MS,
      },
      {
        text: `Linking ${name} (${version}) ...`,
        percent: shareAfter(place + 1),
        delayMs: LINE_DELAY_MS,
      },
    ]
  })
  // The slow step prints a line for each pass, and the share does not move
  const slowStep = Array.from({ length: SLOW_LINES }, (_, pass) => ({
    text: `update-index: pass ${String(pass + 1)} of ${String(SLOW_LINES)}`,
    percent: SLOW_STEP_PERCENT,
    delayMs: SLOW_LINE_DELAY_MS,
  }))
  return [
    ...perPackage,
    ...slowStep,
    { text: 'Refreshing the index cache ...', percent: 99, delayMs: 900 },
  ]
}

/** The lines the upgrade prints, in order. */
export const UPGRADE_SCRIPT: readonly UpgradeLine[] = makeScript()

/** What stands in the log before the script: the command and the first line it prints. */
const PRELUDE: readonly string[] = [
  '$ alder-pkg upgrade',
  'Looking up the package list',
]

/** What stands in the log after the bar is erased: the summary, in the order a terminal prints it. */
export const SUMMARY_LINES: readonly string[] = [
  '',
  'Done. 10 packages upgraded.',
  '2 warnings, 0 errors.',
  '',
  'Restart needed for: alder-io,',
  'cedar-db, fennel-ui.',
]

/** Where the upgrade is, and whether it is running. */
interface UpgradeState {
  /** How many lines of the script are printed. */
  readonly tick: number
  /** Whether the lines keep coming; a paused upgrade stands on the line it is on. */
  readonly isPlaying: boolean
  /** Whether the reader's system asked for less motion, which starts the upgrade paused. */
  readonly isReducedMotion: boolean
}

/** What can happen to the upgrade. */
type UpgradeAction =
  /** The next line is due. */
  | { readonly type: 'tick' }
  /** The reader pressed Pause, Play or Run again. */
  | { readonly type: 'toggle' }
  /** The reader pressed Restart. */
  | { readonly type: 'restart' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/**
 * Gives the state the upgrade starts in: running from the line {@link START_TICK}, or, for a reader who asked for less
 * motion, paused there, so that the log and the bar stand still until the reader presses Play.
 *
 * The pinned bar specimen calls it once, when it first renders.
 *
 * @param isReducedMotion - Whether the reader's system asked for less motion.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialUpgradeState(true) // => { tick: 14, isPlaying: false, isReducedMotion: true }
 * ```
 */
export function initialUpgradeState(isReducedMotion: boolean): UpgradeState {
  return { tick: START_TICK, isPlaying: !isReducedMotion, isReducedMotion }
}

/**
 * Tells whether every line of the script is printed.
 *
 * @param state - The upgrade's state.
 * @returns Whether the bar is erased and the summary and the prompt stand in its place.
 *
 * @example
 * ```ts
 * isFinished({ tick: 40, isPlaying: false, isReducedMotion: false }) // => true
 * ```
 */
export function isFinished(state: UpgradeState): boolean {
  return state.tick >= UPGRADE_SCRIPT.length
}

/**
 * Says how long until the next line, counted from the moment the state was drawn.
 *
 * The pinned bar specimen hands it to the clock that ticks the upgrade.
 *
 * @param state - The upgrade's state.
 * @returns The delay in milliseconds, or `null` while the upgrade is paused or finished and no line is due.
 *
 * @example
 * ```ts
 * delayOf({ tick: 14, isPlaying: true, isReducedMotion: false }) // => 220
 * ```
 */
export function delayOf(state: UpgradeState): number | null {
  // A paused or finished upgrade has no line coming
  if (!state.isPlaying || isFinished(state)) {
    return null
  }
  return UPGRADE_SCRIPT[state.tick]?.delayMs ?? null
}

/**
 * Moves the upgrade on. A tick prints the next line and stops the upgrade after the last one; Play and Pause switch the
 * clock, and Run again starts over; the system's setting only matters when it changes: asking for less motion pauses
 * the upgrade where it stands, and a setting that already holds changes nothing, so a reader who pressed Play under
 * reduced motion is not stopped.
 *
 * The pinned bar specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * upgradeReducer({ tick: 14, isPlaying: true, isReducedMotion: false }, { type: 'tick' })
 * // => { tick: 15, isPlaying: true, isReducedMotion: false }
 * ```
 */
export function upgradeReducer(
  state: UpgradeState,
  action: UpgradeAction,
): UpgradeState {
  // Each action is one kind of change
  switch (action.type) {
    case 'tick': {
      const tick = Math.min(state.tick + 1, UPGRADE_SCRIPT.length)
      // The last line stops the clock
      return { ...state, tick, isPlaying: tick < UPGRADE_SCRIPT.length }
    }
    case 'toggle':
      // After the end the same control runs the upgrade again
      if (isFinished(state)) {
        return { ...state, tick: START_TICK, isPlaying: true }
      }
      return { ...state, isPlaying: !state.isPlaying }
    case 'restart':
      return { ...state, tick: START_TICK, isPlaying: true }
    case 'reduced-motion':
      // A setting that already holds changes nothing
      if (action.isOn === state.isReducedMotion) {
        return state
      }
      return initialUpgradeState(action.isOn)
  }
}

/**
 * Gives the share of the work done: the share of the last printed line, since the bar counts finished steps and so
 * stands still while a slow step prints.
 *
 * @param tick - How many lines of the script are printed.
 * @returns The share, from 0 to 100.
 *
 * @example
 * ```ts
 * percentOf(0) // => 62
 * ```
 */
export function percentOf(tick: number): number {
  // Before the first line the bar stands at its start
  if (tick <= 0) {
    return START_PERCENT
  }
  return (
    UPGRADE_SCRIPT[Math.min(tick, UPGRADE_SCRIPT.length) - 1]?.percent ??
    START_PERCENT
  )
}

/**
 * Gives the share a screen reader is told: the share in whole tens, so that the live region speaks once for every ten
 * percent and never once for every line.
 *
 * @param percent - The share of the work done.
 * @returns The share rounded down to a multiple of ten.
 *
 * @example
 * ```ts
 * announcedPercentOf(68) // => 60
 * ```
 */
export function announcedPercentOf(percent: number): number {
  return Math.floor(percent / 10) * 10
}

/** One row of the log: its text, and a key that stays with the line as the log scrolls. */
export interface LogRow {
  /** The place of the line in the whole log, which never changes as the log scrolls. */
  readonly key: number
  /** The line's text; empty for a blank row. */
  readonly text: string
}

/**
 * Gives the rows the terminal shows above its bar: the last {@link LOG_ROWS} lines of the command, the lines printed so
 * far and, once the upgrade is finished, the summary.
 *
 * @param state - The upgrade's state.
 * @returns The rows, oldest first.
 *
 * @example
 * ```ts
 * logRowsOf({ tick: 0, isPlaying: true, isReducedMotion: false }).map((row) => row.text)
 * // => ['$ alder-pkg upgrade', 'Looking up the package list']
 * ```
 */
export function logRowsOf(state: UpgradeState): readonly LogRow[] {
  const printed = UPGRADE_SCRIPT.slice(0, state.tick).map((line) => line.text)
  const all = [
    ...PRELUDE,
    ...printed,
    ...(isFinished(state) ? SUMMARY_LINES : []),
  ]
  return all.map((text, key) => ({ key, text })).slice(-LOG_ROWS)
}

/**
 * Draws the bar row's text: a label with the share, then a bracketed run of hash marks for what is done and dots for
 * what is left, as a terminal prints it.
 *
 * @param percent - The share of the work done.
 * @param cells - How many cells the bar has.
 * @returns The label and the bar, which the terminal sets in its own face with a space between.
 *
 * @example
 * ```ts
 * barTextOf(50, 8) // => { label: 'Upgrade: [ 50%]', bar: '[####....]' }
 * ```
 */
export function barTextOf(
  percent: number,
  cells: number,
): { readonly label: string; readonly bar: string } {
  const filled = Math.round((percent / 100) * cells)
  return {
    label: `Upgrade: [${String(percent).padStart(3, ' ')}%]`,
    bar: `[${'#'.repeat(filled)}${'.'.repeat(cells - filled)}]`,
  }
}

/**
 * Says what the live region holds: the share in whole tens while the upgrade runs, and a sentence when it ends.
 *
 * @param state - The upgrade's state.
 * @returns The sentence for a screen reader, with a no-break space between the share and its unit ({@link holdFigures}).
 *
 * @example
 * ```ts
 * statusOf({ tick: 14, isPlaying: true, isReducedMotion: false }) // => 'Upgrade at 60\u00a0percent.'
 * ```
 */
export function statusOf(state: UpgradeState): string {
  // The end is said once, with what needs the reader's attention
  if (isFinished(state)) {
    return 'Upgrade finished with two warnings. A restart is needed.'
  }
  return holdFigures(
    `Upgrade at ${String(announcedPercentOf(percentOf(state.tick)))} percent.`,
  )
}
