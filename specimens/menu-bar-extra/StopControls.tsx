import type { ReactElement } from 'react'

import { ROUND_BUTTON_CLASS, STOP_DISC_CLASS } from './class-names.ts'
import type { BarControls } from './Desk.tsx'
import { FadeStack } from './FadeStack.tsx'
import type { FadeLayer } from './FadeStack.tsx'
import { Glyph } from './Glyph.tsx'

/** What {@link StopControls} draws. */
interface StopControlsProps {
  /** The desk's controls: the phase and what the presses do. */
  readonly bar: BarControls
  /** The id of the element that names the stop under the pointer, when the layout has one; none by default. */
  readonly describedBy?: string
}

/** The two drawings of the disc, laid on each other: the stop square and the return arrow of the clear-stop. */
const DISC_LAYERS: readonly FadeLayer[] = [
  { id: 'stop', node: <Glyph name="stop" /> },
  { id: 'clear', node: <Glyph name="clear" /> },
]

/**
 * Draws the round control that ends or undoes a run: a red stop disc while the macro plays or waits, and an outlined
 * clear-stop disc once it is stopped. Idle, it draws nothing. Each disc is 44 px and is named in words. It is one button
 * from the first press of Stop to the press of Clear, so that its colour and its drawing change in place: the red
 * fades to the outline while the square fades into the arrow.
 *
 * The notch island and the leading chip draw it.
 *
 * @param props - The desk's controls and the id of the element that names the stop.
 * @returns The disc that fits the phase, or nothing while the macro is idle.
 *
 * @example
 * ```tsx
 * <StopControls bar={bar} />
 * ```
 */
export function StopControls({
  bar,
  describedBy,
}: StopControlsProps): ReactElement | null {
  // Idle has nothing to stop and nothing to clear
  if (bar.phase === 'idle') {
    return null
  }
  const isStopped = bar.phase === 'stopped'
  return (
    <button
      aria-describedby={isStopped ? undefined : describedBy}
      aria-label={isStopped ? 'Clear the stop' : 'Stop the macro'}
      className={
        isStopped ? `${ROUND_BUTTON_CLASS} border-red-300` : STOP_DISC_CLASS
      }
      onClick={isStopped ? bar.onClear : bar.onStop}
      type="button"
    >
      <FadeStack
        active={[isStopped ? 'clear' : 'stop']}
        className="size-5"
        layers={DISC_LAYERS}
      />
    </button>
  )
}
