import type { ReactElement } from 'react'

import { PILL_BUTTON_CLASS } from './class-names.ts'
import type { BarControls } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'

/** What {@link StatePill} draws. */
interface StatePillProps {
  /** The desk's controls: the phase and what the pill's presses do. */
  readonly bar: BarControls
  /** Whether a waiting macro is answered by pressing the pill; when not, the pill only names the state. */
  readonly isAnswerInPill?: boolean
}

/**
 * Draws the one pill that is the stop and the state at once. While the macro plays it is a red pill, "Playing" and a
 * stop square, and the whole pill stops the macro; under the pointer or the keyboard its word turns into "Stop". While
 * it waits it is an amber pill that names the state (and answers the question when it is pressed); once stopped it is
 * "Clear stop"; idle, it names the state and does nothing. Its width is the same in every phase, so nothing beside it
 * moves when the state changes.
 *
 * The stop pill and the overflow layouts draw it.
 *
 * @param props - The desk's controls and whether the pill answers a waiting question.
 * @returns The pill.
 *
 * @example
 * ```tsx
 * <StatePill bar={bar} />
 * ```
 */
export function StatePill({
  bar,
  isAnswerInPill = true,
}: StatePillProps): ReactElement {
  // While the macro plays, the pill is the stop
  if (bar.phase === 'playing') {
    return (
      <button
        aria-label="Playing. Stop the macro"
        className={`${PILL_BUTTON_CLASS} group bg-red-600 text-white hover:bg-red-700 active:bg-red-800`}
        onClick={bar.onStop}
        type="button"
      >
        <span aria-hidden="true" className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-neutral-50 motion-safe:animate-pulse" />
          <span className="group-hover:hidden group-focus-visible:hidden">
            Playing
          </span>
          <span className="hidden group-hover:inline group-focus-visible:inline">
            Stop
          </span>
          <Glyph name="stop" />
        </span>
      </button>
    )
  }
  // While it waits, the pill names the state and may answer
  if (bar.phase === 'waiting') {
    return isAnswerInPill ? (
      <button
        aria-label="Waiting for you. Answer the question"
        className={`${PILL_BUTTON_CLASS} bg-amber-400 text-neutral-950 hover:bg-amber-300 active:bg-amber-500`}
        onClick={bar.onAnswer}
        type="button"
      >
        Waiting for you
      </button>
    ) : (
      <span
        className={`${PILL_BUTTON_CLASS} cursor-default bg-amber-400 text-neutral-950`}
      >
        Waiting for you
      </span>
    )
  }
  // Once stopped, the pill clears the stop
  if (bar.phase === 'stopped') {
    return (
      <button
        aria-label="Clear stop. Take the macro back to idle"
        className={`${PILL_BUTTON_CLASS} border border-red-300 text-red-100 hover:bg-white/15 active:bg-white/30`}
        onClick={bar.onClear}
        type="button"
      >
        <Glyph name="clear" />
        Clear stop
      </button>
    )
  }
  return (
    <span
      className={`${PILL_BUTTON_CLASS} cursor-default border border-white/20 text-neutral-300`}
    >
      Idle
    </span>
  )
}
