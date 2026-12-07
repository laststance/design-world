import { useRef } from 'react'
import type { ReactElement, RefObject } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { idOf } from './bar-controls.ts'
import type { BarControls, DeskState } from './bar-controls.ts'
import { BAR_ROW_CLASS, TIP_MOTION_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import { isStoppable, PHASE_WORDS } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'
import { PhaseMark } from './PhaseMark.tsx'
import { StopControls } from './StopControls.tsx'

/** The states of the leading chip, named; each is drawn as a sample of the key by the chip's own parts. */
const STATES: readonly DeskState[] = [
  {
    id: 'playing',
    name: 'Playing',
    text: 'The chip at the start of the status line says "Playing" with a ring (it turns on the live bar). The red stop stands at the far end of the bar.',
    phases: ['playing'],
  },
  {
    id: 'waiting',
    name: 'Waiting for you',
    text: 'The chip says it in words with a pause mark, and a small Answer button stands at the left of the panel buttons.',
    phases: ['waiting'],
  },
  {
    id: 'stopped',
    name: 'Stopped',
    text: 'The chip says "Stopped"; the stop slot becomes a clear-stop disc.',
    phases: ['stopped'],
  },
  {
    id: 'idle',
    name: 'Idle',
    text: 'The chip says "Idle"; the stop slot keeps its place with a dimmed disc that has nothing to do, so nothing moves when it fills again.',
    phases: ['idle'],
  },
  {
    id: 'hover-focus',
    name: 'Hover and focus',
    text: 'The stop shows its name under it ("Stop the macro") while the pointer rests on it or the keyboard is on it.',
    phases: ['playing'],
    isHeld: true,
    roomClass: 'pb-11',
  },
  {
    id: 'same-width',
    name: 'Same width',
    text: 'The chip is as wide in Idle as in Waiting for you, and the panel buttons and the stop stand where they stood, so nothing jumps when the state changes.',
    phases: ['waiting', 'idle'],
  },
]

/**
 * Draws the chip at the start of the status line: the phase's mark and words, one width in every phase, wide enough for
 * the longest phase's words ("Waiting for you") on one line. It names the state first, where the eye starts reading.
 * The Answer button of a waiting macro stands with the controls at the right end ({@link AnswerButton}), so that the
 * chip and the status line keep their places.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The chip.
 */
function Chip({ bar }: { readonly bar: BarControls }): ReactElement {
  return (
    <span className="inline-flex min-h-11 w-40 shrink-0 items-center gap-2 rounded-full bg-slate-950 px-3 text-sm font-semibold whitespace-nowrap">
      <PhaseMark isPinned={bar.isPinned} phase={bar.phase} />
      <span className="min-w-0 truncate">{PHASE_WORDS[bar.phase]}</span>
    </span>
  )
}

/**
 * Draws the small Answer button that follows the chip while the macro waits: it stands at the left of the panel
 * buttons, in the room the controls leave free, so that none of them moves when it comes. The press that answers it takes
 * the button away, so it hands the focus to the stop disc, which stands in every phase (`DESIGN.md`, "Focus never falls to
 * the page body").
 *
 * @param props - The desk's controls and the ref of the stop disc's button.
 * @param props.bar - The desk's controls.
 * @param props.stopRef - The ref of the stop disc's button, which takes the focus.
 * @returns The button, or nothing while the macro does not wait.
 */
function AnswerButton({
  bar,
  stopRef,
}: {
  readonly bar: BarControls
  readonly stopRef: RefObject<HTMLButtonElement | null>
}): ReactElement | null {
  // Only a waiting macro asks a question
  if (bar.phase !== 'waiting') {
    return null
  }
  return (
    <button
      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full bg-amber-400 px-3 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
      onClick={() => {
        bar.onAnswer()
        stopRef.current?.focus()
      }}
      type="button"
    >
      Answer
    </button>
  )
}

/**
 * Draws the stop slot at the far end of the bar: a red disc while the macro plays or waits, a clear-stop disc once it is
 * stopped, and a quiet dimmed disc that has nothing to do while it is idle. The slot keeps its 44 px in every phase, and
 * the disc shows its name under it while the pointer or the keyboard is on it (or, in a sample of the key, while the
 * `data-held` mark of the slot says so).
 *
 * @param props - The desk's controls and the ref of the disc's button.
 * @param props.bar - The desk's controls.
 * @param props.stopRef - Goes on the disc's button.
 * @returns The slot.
 */
function StopSlot({
  bar,
  stopRef,
}: {
  readonly bar: BarControls
  readonly stopRef: RefObject<HTMLButtonElement | null>
}): ReactElement {
  return (
    <span
      className="group relative size-11 shrink-0"
      data-held={bar.isHeld ? '' : undefined}
    >
      <StopControls
        bar={bar}
        buttonRef={stopRef}
        describedBy={idOf(bar, 'stop-name')}
      />
      {isStoppable(bar.phase) ? (
        <span
          className={`pointer-events-none absolute top-full right-0 z-20 mt-1 origin-top-right rounded-md bg-neutral-950 px-2 py-1 text-[13px] whitespace-nowrap ring-1 ring-white/25 ${TIP_MOTION_CLASS}`}
          id={idOf(bar, 'stop-name')}
          role="tooltip"
        >
          Stop the macro
        </span>
      ) : null}
    </span>
  )
}

/**
 * Draws the controls at the right end of the chip layout's bar: the Answer button of a waiting macro, the three panel
 * buttons and the stop slot. It is a component of its own so that the stop disc's ref lives as long as the bar does.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The row of controls.
 */
function ChipControls({ bar }: { readonly bar: BarControls }): ReactElement {
  const stopRef = useRef<HTMLButtonElement>(null)
  return (
    <div className={BAR_ROW_CLASS}>
      <AnswerButton bar={bar} stopRef={stopRef} />
      <PanelButtons bar={bar} />
      <StopSlot bar={bar} stopRef={stopRef} />
    </div>
  )
}

/**
 * Menu bar extra as a leading chip: whose turn it is moves to a chip at the start of the status line, in words and in one
 * width, and the right end keeps only the panel buttons and a stop slot that stays reserved when it is empty. A made-up
 * screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--leading-chip`.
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
        intro="The state is read first, in a chip at the start of the menu bar's status line. The right end keeps the panel buttons and the stop."
        lead={(bar) => <Chip bar={bar} />}
        states={STATES}
      >
        {(bar) => <ChipControls bar={bar} />}
      </Desk>
    </AppScreen>
  )
}
