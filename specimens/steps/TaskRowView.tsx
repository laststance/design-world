import type { ReactElement } from 'react'

import {
  CHIP_CLASS,
  CHIP_MARK_CLASS,
  CHIP_MARK_TONE,
  KIND_TONE,
  RESULT_CLASS,
  ROW_CLASS,
  SENTENCE_CLASS,
} from './task-results-class-names.ts'
import { KIND_WORDS, leadOf, resultOf } from './task-results-model.ts'
import type { RowKind, TaskRow } from './task-results-model.ts'

/** What {@link RowGlyph} draws. */
interface RowGlyphProps {
  /** The row's kind, which picks the glyph. */
  readonly kind: RowKind
}

/**
 * The status glyph of a row, drawn: a check in a tinted circle for finished work, a ring that turns for the running
 * step (still under reduced motion), a dashed empty circle for a step that waits and a cross for the one that failed.
 * It is a picture; the row says the same in words.
 *
 * Every row of the task and every sample of the state key draws one.
 *
 * @param props - The row's kind.
 * @returns The glyph, 24 px wide.
 *
 * @example
 * ```tsx
 * <RowGlyph kind="running" />
 * ```
 */
function RowGlyph({ kind }: RowGlyphProps): ReactElement {
  // Each kind has its own drawing
  switch (kind) {
    case 'done':
      return (
        <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
          <circle cx="12" cy="12" fill="#d1fae5" r="11" />
          <path
            d="M7 12.5l3.2 3.2L17 8.8"
            fill="none"
            stroke="#047857"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      )
    case 'running':
      return (
        <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
          <circle
            cx="12"
            cy="12"
            fill="none"
            r="9"
            stroke="#99f6e4"
            strokeWidth="2.5"
          />
          <path
            className="origin-center motion-safe:animate-spin"
            d="M12 3a9 9 0 0 1 9 9"
            fill="none"
            stroke="#0f766e"
            strokeLinecap="round"
            strokeWidth="2.5"
          />
        </svg>
      )
    case 'failed':
      return (
        <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
          <circle cx="12" cy="12" fill="#ffe4e6" r="11" />
          <path
            d="M8.5 8.5l7 7M15.5 8.5l-7 7"
            fill="none"
            stroke="#be123c"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
      )
    case 'next':
    case 'queued':
    case 'skipped':
      return (
        <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
          <circle
            cx="12"
            cy="12"
            fill="none"
            r="9.5"
            stroke="#a3a3a3"
            strokeDasharray="3.2 3.2"
            strokeWidth="1.8"
          />
        </svg>
      )
  }
}

/** What {@link TaskRowView} draws. */
interface TaskRowViewProps {
  /** The step. */
  readonly row: TaskRow
  /** The row's kind. */
  readonly kind: RowKind
  /** Whether to reserve two narrow lines for the sentence so tense changes never shift buttons below. */
  readonly reserveTwoLines?: boolean
}

/**
 * One row of the task: a glyph, the sentence in the tense of its kind with the chip of the place it works in, and the
 * result figure whose colour names the state. A word for the kind is read by a screen reader before the sentence, so the
 * glyph and the colour are never the only cue.
 *
 * The task steps specimen draws its list with it and the state key draws a pinned row of each kind.
 *
 * @param props - The step and its kind.
 * @returns The row's content, which the list puts in an item.
 *
 * @example
 * ```tsx
 * <TaskRowView kind="running" row={TASK_ROWS[2]} />
 * ```
 */
export function TaskRowView({
  row,
  kind,
  reserveTwoLines = false,
}: TaskRowViewProps): ReactElement {
  const tone = KIND_TONE[kind]
  return (
    <div className={ROW_CLASS}>
      <RowGlyph kind={kind} />
      <p
        className={`${SENTENCE_CLASS} ${tone.sentence}${reserveTwoLines ? ' min-h-14 @lg:min-h-0' : ''}`}
      >
        <span className="sr-only">{KIND_WORDS[kind]}: </span>
        {leadOf(row, kind)}{' '}
        <span className={CHIP_CLASS}>
          <span
            aria-hidden="true"
            className={`${CHIP_MARK_CLASS} ${CHIP_MARK_TONE[row.chip.letter] ?? 'bg-neutral-700'}`}
          >
            {row.chip.letter}
          </span>
          {row.chip.name}
        </span>
      </p>
      <p className={`${RESULT_CLASS} ${tone.result}`}>{resultOf(row, kind)}</p>
    </div>
  )
}
