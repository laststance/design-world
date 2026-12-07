import type { ReactElement, RefObject } from 'react'

import type { BarControls } from './bar-controls.ts'
import {
  IDLE_DISC_CLASS,
  ROUND_BUTTON_CLASS,
  STOP_DISC_CLASS,
} from './class-names.ts'
import { FadeStack } from './FadeStack.tsx'
import type { FadeLayer } from './FadeStack.tsx'
import { Glyph } from './Glyph.tsx'
import { isStoppable } from './macro-model.ts'

/** What {@link StopControls} draws. */
interface StopControlsProps {
  /** The desk's controls: the phase and what the presses do. */
  readonly bar: BarControls
  /** The id of the element that names the stop under the pointer, when the layout has one; none by default. */
  readonly describedBy?: string
  /** Goes on the disc's button, so that a button that goes away when it is pressed can hand the focus to it. */
  readonly buttonRef?: RefObject<HTMLButtonElement | null>
}

/** The two drawings of the disc, laid on each other: the stop square and the return arrow of the clear-stop. */
const DISC_LAYERS: readonly FadeLayer[] = [
  { id: 'stop', node: <Glyph name="stop" /> },
  { id: 'clear', node: <Glyph name="clear" /> },
]

/**
 * Draws the round control that ends or undoes a run: a red stop disc while the macro plays or waits, an outlined
 * clear-stop disc once it is stopped, and a quiet dimmed disc while it is idle. Each disc is 44 px and is named in words.
 * It is one button in every phase, so that its colour and its drawing change in place (the red fades to the outline while
 * the square fades into the arrow) and the keyboard's place on it is never lost: while the macro is idle the button is
 * `aria-disabled` and not `disabled`, which would drop the focus to the page after the press that cleared the stop
 * (`DESIGN.md`, "Focus never falls to the page body").
 *
 * The notch island and the leading chip draw it.
 *
 * @param props - The desk's controls, the id of the element that names the stop and the ref of its button.
 * @returns The disc that fits the phase.
 *
 * @example
 * ```tsx
 * <StopControls bar={bar} />
 * ```
 */
export function StopControls({
  bar,
  describedBy,
  buttonRef,
}: StopControlsProps): ReactElement {
  const isIdle = bar.phase === 'idle'
  const isStopped = bar.phase === 'stopped'
  return (
    <button
      aria-describedby={
        isStoppable(bar.phase) && !bar.isPinned ? describedBy : undefined
      }
      aria-disabled={isIdle ? 'true' : undefined}
      aria-label={discNameOf(bar)}
      className={discClassOf(bar)}
      onClick={isIdle ? undefined : isStopped ? bar.onClear : bar.onStop}
      ref={buttonRef}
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

/**
 * Finds the accessible name of the disc in the phase the macro is in.
 *
 * @param bar - The desk's controls.
 * @returns "Clear the stop", "Nothing to stop" or "Stop the macro".
 */
function discNameOf(bar: BarControls): string {
  // Stopped: the disc clears the stop
  if (bar.phase === 'stopped') {
    return 'Clear the stop'
  }
  // Idle: nothing is left to stop
  if (bar.phase === 'idle') {
    return 'Nothing to stop'
  }
  return 'Stop the macro'
}

/**
 * Finds the classes of the disc in the phase the macro is in.
 *
 * @param bar - The desk's controls.
 * @returns The quiet disc while idle, the outlined one while stopped and the red one while the macro plays or waits.
 */
function discClassOf(bar: BarControls): string {
  // Stopped: an outlined disc, the same size as the red one
  if (bar.phase === 'stopped') {
    return `${ROUND_BUTTON_CLASS} border-red-300`
  }
  return bar.phase === 'idle' ? IDLE_DISC_CLASS : STOP_DISC_CLASS
}
