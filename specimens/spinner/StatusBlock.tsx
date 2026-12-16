import type { ReactElement } from 'react'

import {
  BLOCK_CLASS,
  COMMAND_ROW_CLASS,
  CORNER_CLASS,
  COUNTERS_CLASS,
  DIM_LINE_CLASS,
  GLYPH_CELL_CLASS,
  STATUS_ROW_CLASS,
  TIP_ROW_CLASS,
} from './glyph-status-class-names.ts'
import {
  formatTokens,
  labelOf,
  labelRoomLeftOf,
  tokensAt,
} from './glyph-status-model.ts'
import type { StatusState } from './glyph-status-model.ts'

/** What {@link Glyph} draws. */
interface GlyphProps {
  /** Whether the glyph breathes: only a job that is working and running, where the reader allows motion. */
  readonly isMoving: boolean
  /** Whether the job is done, which draws a check mark in place of the glyph. */
  readonly isDone: boolean
}

/**
 * The glyph in front of the status line: an asterisk of four strokes that grows from a speck to its full size and back
 * in place, in one cell. Drawn, since the served faces have no such character. A finished job shows a check mark in the
 * same cell.
 *
 * The status block draws it and its state key draws pinned ones.
 *
 * @param props - Whether it breathes and whether the job is done.
 * @returns The glyph.
 *
 * @example
 * ```tsx
 * <Glyph isDone={false} isMoving />
 * ```
 */
function Glyph({ isMoving, isDone }: GlyphProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="gs-glyph"
      data-moving={isMoving}
      fill="none"
      height="14"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 12 14"
      width="12"
    >
      {/* A finished job stops breathing and shows a check mark */}
      {isDone ? (
        <path d="M2 7.5l3 3 5-6.5" />
      ) : (
        <g>
          <path d="M6 1.5v11M0.8 7h10.4M2.3 3.2l7.4 7.6M9.7 3.2l-7.4 7.6" />
        </g>
      )}
    </svg>
  )
}

/** What {@link StatusBlock} draws. */
interface StatusBlockProps {
  /** The job's state: it picks the label, the counters and whether the glyph breathes. */
  readonly state: StatusState
}

/**
 * The two-row block of a long wait in a terminal: a glyph that breathes in place, a label with a band of light over
 * it, a timer and a token count that climb, and under it a dim tip row. Above them the terminal waits and the typed
 * command stands in a filled row. Nothing in it changes size as the numbers change.
 *
 * The label is a live region, so a change of condition is said once; the counters are plain text that a reader can
 * read when they choose and are never announced.
 *
 * The glyph status specimen draws the live block with it and its state key draws pinned ones.
 *
 * @param props - The job's state.
 * @returns The block.
 *
 * @example
 * ```tsx
 * <StatusBlock state={initialStatusState(false)} />
 * ```
 */
export function StatusBlock({ state }: StatusBlockProps): ReactElement {
  const isDone = state.phase === 'done'
  const isMoving = state.phase === 'working' && state.isPlaying
  const label = labelOf(state)
  const tokens = tokensAt(state.seconds)
  return (
    <div aria-label="Indexing status" className={BLOCK_CLASS} role="group">
      <p className={DIM_LINE_CLASS}>Waiting for the index worker to start</p>
      <p className={COMMAND_ROW_CLASS}>
        <svg
          aria-hidden="true"
          className="shrink-0 text-neutral-400"
          fill="none"
          height="12"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
          viewBox="0 0 8 12"
          width="8"
        >
          <path d="M1.5 1.5L6 6l-4.5 4.5" />
        </svg>
        <span>/index notes</span>
      </p>
      <div className={`${STATUS_ROW_CLASS} gs-line`} data-done={isDone}>
        <span className={GLYPH_CELL_CLASS}>
          <Glyph isDone={isDone} isMoving={isMoving} />
        </span>
        <span className="status-shimmer" data-moving={isMoving} role="status">
          {label}
        </span>
        <span className={COUNTERS_CLASS}>
          <span>{`(${String(state.seconds)}s ·`}</span>
          <svg
            aria-hidden="true"
            className="shrink-0"
            fill="none"
            height="10"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
            viewBox="0 0 10 10"
            width="10"
          >
            <path d="M5 1v8M2 6l3 3 3-3" />
          </svg>
          {/* One token reads in the singular */}
          <span>{`${formatTokens(tokens)} ${tokens === 1 ? 'token' : 'tokens'})`}</span>
          {/* The rest of the longest label's room, after the counters and less the counters' gap: the row wraps alike
              whatever the label says, so Pause and Stop move nothing below it on a phone (#657) */}
          <span
            aria-hidden="true"
            className="-ms-1 shrink-0"
            style={{ width: `${String(labelRoomLeftOf(label))}ch` }}
          />
        </span>
      </div>
      <div className={TIP_ROW_CLASS}>
        <span aria-hidden="true" className={CORNER_CLASS} />
        <p>Tip: Use --watch to keep the index fresh</p>
      </div>
    </div>
  )
}
