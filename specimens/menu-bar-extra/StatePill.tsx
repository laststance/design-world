import type { ReactElement } from 'react'

import { PILL_CLASS } from './class-names.ts'
import type { BarControls } from './Desk.tsx'
import { FadeStack } from './FadeStack.tsx'
import type { FadeLayer } from './FadeStack.tsx'
import { Glyph } from './Glyph.tsx'
import type { MacroPhase } from './macro-model.ts'

/** What {@link StatePill} draws. */
interface StatePillProps {
  /** The desk's controls: the phase and what the pill's presses do. */
  readonly bar: BarControls
  /** Whether a waiting macro is answered by pressing the pill; when not, the pill only names the state. */
  readonly isAnswerInPill?: boolean
}

/** What a press on the pill does: the name of the control and the function that runs. */
interface PillAction {
  /** The accessible name, which starts with the words the pill shows. */
  readonly label: string
  /** Runs when the pill is pressed. */
  readonly onPress: () => void
}

/**
 * The look of the pill in each phase, as classes: the ground, the line round it, the words' colour and, for a pill that
 * answers a press, the shade under the pointer. Every phase has a line (clear where the pill is filled), so that the
 * pill never changes size and the ground and the line fade into each other.
 */
const PILL_LOOK: Readonly<
  Record<MacroPhase, { readonly rest: string; readonly hover: string }>
> = {
  playing: {
    rest: 'border-transparent bg-red-600 text-white',
    hover: 'hover:bg-red-700 active:bg-red-800',
  },
  waiting: {
    rest: 'border-transparent bg-amber-400 text-neutral-950',
    hover: 'hover:bg-amber-300 active:bg-amber-500',
  },
  stopped: {
    rest: 'border-red-300 bg-transparent text-red-100',
    hover: 'hover:bg-white/15 active:bg-white/30',
  },
  idle: {
    rest: 'border-white/20 bg-transparent text-neutral-300',
    hover: '',
  },
}

/** The four faces of the pill, laid on each other: each phase's words and drawing. */
const PILL_FACES: readonly FadeLayer[] = [
  {
    id: 'playing',
    node: (
      <span className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-neutral-50 motion-safe:animate-pulse" />
        <span className="group-hover:hidden group-has-focus-visible:hidden">
          Playing
        </span>
        <span className="hidden group-hover:inline group-has-focus-visible:inline">
          Stop
        </span>
        <Glyph name="stop" />
      </span>
    ),
  },
  { id: 'waiting', node: <span>Waiting for you</span> },
  {
    id: 'stopped',
    node: (
      <span className="flex items-center gap-2">
        <Glyph name="clear" />
        Clear stop
      </span>
    ),
  },
  { id: 'idle', node: <span>Idle</span> },
]

/**
 * Draws the one pill that is the stop and the state at once. While the macro plays it is a red pill, "Playing" and a
 * stop square, and the whole pill stops the macro; under the pointer or the keyboard its word turns into "Stop". While
 * it waits it is an amber pill that names the state (and answers the question when it is pressed); once stopped it is
 * "Clear stop"; idle, it names the state and does nothing. Its width is the same in every phase, so nothing beside it
 * moves when the state changes.
 *
 * The pill is one box in every phase, and a change of phase fades its ground and its line into the next ones while the
 * old words and drawing cross-fade into the new ({@link FadeStack}); the press is a transparent button laid over it while the
 * phase has an action, so that the box itself never goes and comes back.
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
  const action = pillActionOf(bar, isAnswerInPill)
  const look = PILL_LOOK[bar.phase]
  return (
    <span
      className={`${PILL_CLASS} group ${look.rest} ${action === null ? '' : look.hover}`}
    >
      <FadeStack
        active={[bar.phase]}
        isDecorative={action !== null}
        layers={PILL_FACES}
      />
      {action === null ? null : (
        <button
          aria-label={action.label}
          className="absolute -inset-px cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={action.onPress}
          type="button"
        />
      )}
    </span>
  )
}

/**
 * Finds what a press on the pill does in the phase the macro is in.
 *
 * @param bar - The desk's controls.
 * @param isAnswerInPill - Whether a waiting macro is answered by pressing the pill.
 * @returns The action, or `null` while the pill only names the state.
 */
function pillActionOf(
  bar: BarControls,
  isAnswerInPill: boolean,
): PillAction | null {
  // Playing: the whole pill stops the macro
  if (bar.phase === 'playing') {
    return { label: 'Playing. Stop the macro', onPress: bar.onStop }
  }
  // Waiting: the pill answers only where the layout puts the answer in it
  if (bar.phase === 'waiting') {
    return isAnswerInPill
      ? { label: 'Waiting for you. Answer the question', onPress: bar.onAnswer }
      : null
  }
  // Stopped: the pill takes the macro back to idle
  if (bar.phase === 'stopped') {
    return {
      label: 'Clear stop. Take the macro back to idle',
      onPress: bar.onClear,
    }
  }
  return null
}
