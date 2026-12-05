import type { ReactElement } from 'react'

import { ROUND_BUTTON_CLASS, STOP_DISC_CLASS } from './class-names.ts'
import type { BarControls } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'
import { isStoppable } from './macro-model.ts'

/** What {@link StopControls} draws. */
interface StopControlsProps {
  /** The desk's controls: the phase and what the presses do. */
  readonly bar: BarControls
  /** The id of the element that names the stop under the pointer, when the layout has one; none by default. */
  readonly describedBy?: string
}

/**
 * Draws the round control that ends or undoes a run: a red stop disc while the macro plays or waits, and an outlined
 * clear-stop disc once it is stopped. Idle, it draws nothing. Each disc is 44 px and is named in words.
 *
 * The notch island and the leading chip draw it.
 *
 * @param props - The desk's controls and the id of the element that names the stop.
 * @returns The disc that fits the phase, or nothing.
 *
 * @example
 * ```tsx
 * <StopControls bar={bar} />
 * ```
 */
export function StopControls({
  bar,
  describedBy,
}: StopControlsProps): ReactElement {
  return (
    <>
      {isStoppable(bar.phase) ? (
        <button
          aria-describedby={describedBy}
          aria-label="Stop the macro"
          className={STOP_DISC_CLASS}
          onClick={bar.onStop}
          type="button"
        >
          <Glyph name="stop" />
        </button>
      ) : null}
      {bar.phase === 'stopped' ? (
        <button
          aria-label="Clear the stop"
          className={`${ROUND_BUTTON_CLASS} border-red-300`}
          onClick={bar.onClear}
          type="button"
        >
          <Glyph name="clear" />
        </button>
      ) : null}
    </>
  )
}
