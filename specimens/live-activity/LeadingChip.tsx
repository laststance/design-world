import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { BAR_ROW_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import type { BarControls, DeskState } from './Desk.tsx'
import { isStoppable, PHASE_WORDS } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'
import { PhaseMark } from './PhaseMark.tsx'
import { StopControls } from './StopControls.tsx'

/** The states of the leading chip, named. */
const STATES: readonly DeskState[] = [
  {
    name: 'Playing',
    text: 'The chip at the start of the status line says "Playing" with a turning ring. The red stop stands at the far end of the bar.',
  },
  {
    name: 'Waiting for you',
    text: 'The chip says it in words with a pause mark, and a small Answer button follows it.',
  },
  {
    name: 'Stopped',
    text: 'The chip says "Stopped"; the stop slot becomes a clear-stop disc.',
  },
  {
    name: 'Idle',
    text: 'The chip says "Idle"; the stop slot stays, empty, so nothing moves when it fills again.',
  },
  {
    name: 'Hover and focus',
    text: 'The stop shows its name under it ("Stop the macro") while the pointer rests on it or the keyboard is on it.',
  },
  {
    name: 'Same width',
    text: 'The chip has one width, so the status line beside it never jumps when the state changes.',
  },
]

/**
 * Draws the chip at the start of the status line: the phase's mark and words, one width in every phase, and an Answer
 * button after it while the macro waits. It names the state first, where the eye starts reading.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The chip.
 */
function Chip({ bar }: { readonly bar: BarControls }): ReactElement {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="inline-flex min-h-11 w-36 items-center gap-2 rounded-full bg-slate-950 px-3 text-sm font-semibold">
        <PhaseMark phase={bar.phase} />
        {PHASE_WORDS[bar.phase]}
      </span>
      {bar.phase === 'waiting' ? (
        <button
          className="inline-flex min-h-11 items-center rounded-full bg-amber-400 px-3 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
          onClick={bar.onAnswer}
          type="button"
        >
          Answer
        </button>
      ) : null}
    </div>
  )
}

/**
 * Draws the stop slot at the far end of the bar: a red disc while the macro plays or waits, a clear-stop disc once it is
 * stopped, and nothing while it is idle. The slot keeps its 44 px in every phase, and the disc shows its name under it
 * while the pointer or the keyboard is on it.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The slot.
 */
function StopSlot({ bar }: { readonly bar: BarControls }): ReactElement {
  return (
    <span className="group relative size-11 shrink-0">
      <StopControls bar={bar} describedBy="stop-name" />
      {isStoppable(bar.phase) ? (
        <span
          className="pointer-events-none absolute top-full right-0 z-20 mt-1 hidden rounded-md bg-neutral-950 px-2 py-1 text-xs whitespace-nowrap ring-1 ring-white/25 group-focus-within:block group-hover:block"
          id="stop-name"
          role="tooltip"
        >
          Stop the macro
        </span>
      ) : null}
    </span>
  )
}

/**
 * Live activity as a leading chip: whose turn it is moves to a chip at the start of the status line, in words and in one
 * width, and the right end keeps only the panel buttons and a stop slot that stays reserved when it is empty. A made-up
 * screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `live-activity--leading-chip`.
 *
 * @returns The desk with the chip.
 *
 * @example
 * ```tsx
 * <LeadingChip />
 * ```
 */
export default function LeadingChip(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Leading chip"
        intro="The state is read first, in a chip at the start of the status line. The right end keeps the panel buttons and the stop."
        lead={(bar) => <Chip bar={bar} />}
        states={STATES}
      >
        {(bar) => (
          <div className={BAR_ROW_CLASS}>
            <PanelButtons bar={bar} />
            <StopSlot bar={bar} />
          </div>
        )}
      </Desk>
    </AppScreen>
  )
}
