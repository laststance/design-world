import type { ReactElement } from 'react'

import {
  BAR_LABEL_CLASS,
  BAR_TEXT_CLASS,
  COMMAND_ROW_CLASS,
  CURSOR_CLASS,
  LOG_CLASS,
  LOG_COMPACT_CLASS,
  NARROW_BAR_CLASS,
  ROW_CLASS,
  TERMINAL_CLASS,
  TERMINAL_FRAME_CLASS,
  WIDE_BAR_CLASS,
} from './pinned-bar-class-names.ts'
import { BAR_CELLS, barTextOf, announcedPercentOf } from './pinned-bar-model.ts'
import type { LogRow } from './pinned-bar-model.ts'

/** What {@link TerminalScreen} draws. */
interface TerminalScreenProps {
  /** The rows of the log, oldest first; at most thirteen are shown, and fewer stand at the log's foot. */
  readonly rows: readonly LogRow[]
  /** The row under the log: the bar while the job runs, the prompt once it is done. */
  readonly footer: ReactElement
  /** Whether the log is only as tall as its rows, as on a sample of the state key; the live terminal keeps its thirteen rows. */
  readonly isCompact?: boolean
}

/**
 * The terminal: a log that scrolls up inside a box of thirteen rows, and under it one row that is not part of the log.
 * The bar stands in that row, redrawn in place, while lines scroll above it.
 *
 * The pinned bar specimen draws the live terminal with it and its state key draws pinned ones.
 *
 * @param props - The rows of the log, the footer row and whether the log is compact.
 * @returns The terminal.
 *
 * @example
 * ```tsx
 * <TerminalScreen footer={<BarRow percent={73} />} rows={logRowsOf(state)} />
 * ```
 */
export function TerminalScreen({
  rows,
  footer,
  isCompact = false,
}: TerminalScreenProps): ReactElement {
  return (
    <div className={TERMINAL_FRAME_CLASS}>
      <div className={TERMINAL_CLASS}>
        <div
          aria-label="Upgrade output"
          aria-live="off"
          className={isCompact ? LOG_COMPACT_CLASS : LOG_CLASS}
          role="log"
        >
          {rows.map((row) => (
            <div
              className={
                row.text.startsWith('$') ? COMMAND_ROW_CLASS : ROW_CLASS
              }
              key={row.key}
            >
              {row.text}
            </div>
          ))}
        </div>
        {footer}
      </div>
    </div>
  )
}

/** What {@link BarRow} draws. */
interface BarRowProps {
  /** The share of the work done, from 0 to 100. */
  readonly percent: number
}

/**
 * The bar row: a green label with the share, then a bracketed run of hash marks and dots. The row says it is a progress
 * bar to assistive technology with the share in whole tens, so that it changes once for every ten percent; the
 * characters are what the eye reads. Two bars stand in it, forty cells for a wide terminal and sixteen for a narrow
 * one, and the terminal's own width picks which shows.
 *
 * The terminal draws it while the upgrade runs.
 *
 * @param props - The share of the work done.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <BarRow percent={73} />
 * ```
 */
export function BarRow({ percent }: BarRowProps): ReactElement {
  const wide = barTextOf(percent, BAR_CELLS.wide)
  const narrow = barTextOf(percent, BAR_CELLS.narrow)
  return (
    <div
      aria-label="Upgrade progress"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={announcedPercentOf(percent)}
      aria-valuetext={`${String(announcedPercentOf(percent))} percent`}
      className={ROW_CLASS}
      role="progressbar"
    >
      <span className={BAR_LABEL_CLASS}>{wide.label}</span>{' '}
      <span className={`${BAR_TEXT_CLASS} ${WIDE_BAR_CLASS}`}>{wide.bar}</span>
      <span className={`${BAR_TEXT_CLASS} ${NARROW_BAR_CLASS}`}>
        {narrow.bar}
      </span>
    </div>
  )
}

/**
 * The prompt row that takes the bar's place once the upgrade is done: a dollar sign and a block cursor that blinks
 * where motion is welcome.
 *
 * The terminal draws it when every line is printed.
 *
 * @returns The row.
 *
 * @example
 * ```tsx
 * <PromptRow />
 * ```
 */
export function PromptRow(): ReactElement {
  return (
    <div className={`${ROW_CLASS} text-neutral-100`}>
      {'$ '}
      <span aria-hidden="true" className={CURSOR_CLASS} />
    </div>
  )
}
