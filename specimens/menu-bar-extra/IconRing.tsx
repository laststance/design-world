import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  BAR_ROW_CLASS,
  ROUND_BUTTON_CLASS,
  STOP_DISC_CLASS,
} from './class-names.ts'
import { Desk } from './Desk.tsx'
import type { BarControls, DeskState } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'
import { PHASE_WORDS } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'
import { PhaseMark } from './PhaseMark.tsx'

/** How long the words stay under the ring after the phase changes, in milliseconds. */
const WORDS_MS = 5000

/** The states of the icon ring, named. */
const STATES: readonly DeskState[] = [
  {
    name: 'Playing',
    text: 'A red stop disc with an orange arc running around it. One press stops the macro.',
  },
  {
    name: 'Words after a change',
    text: 'For five seconds after the phase changes, its words open under the ring; then they fold away and only the mark stays.',
  },
  {
    name: 'Hover and focus',
    text: 'The words open again while the pointer rests on the ring or the keyboard is on it.',
  },
  {
    name: 'Waiting for you',
    text: 'A pause mark in an amber ring; pressing it answers the question.',
  },
  {
    name: 'Stopped',
    text: 'An outlined ring with a return arrow; pressing it clears the stop.',
  },
  {
    name: 'Idle',
    text: 'A grey dot in a plain ring that holds no action.',
  },
]

/**
 * Draws the ring, the one 44 px control that carries the state and the stop, and the words that open under it for a few
 * seconds after a change and while it is hovered or focused. The words are a picture of what a live region says in text,
 * so the visible words are hidden from assistive technology.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The ring with its words.
 */
function Ring({ bar }: { readonly bar: BarControls }): ReactElement {
  const [seenPhase, setSeenPhase] = useState(bar.phase)
  const [isRecent, setIsRecent] = useState(false)
  // A change of phase opens the words, in the render that sees it
  if (seenPhase !== bar.phase) {
    setSeenPhase(bar.phase)
    setIsRecent(true)
  }
  // The words fold away a few seconds after the last change
  useEffect(() => {
    // Nothing is shown, so no timer is needed
    if (!isRecent) {
      return undefined
    }
    const timer = setTimeout(() => {
      setIsRecent(false)
    }, WORDS_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isRecent, seenPhase])
  const wordsClass = isRecent
    ? 'translate-y-0 opacity-100'
    : '-translate-y-1 opacity-0 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100'
  let ring: ReactElement
  // Each phase has its own ring: playing stops, waiting answers, stopped clears and idle is plain
  if (bar.phase === 'playing') {
    ring = (
      <button
        aria-label="Playing. Stop the macro"
        className={STOP_DISC_CLASS}
        onClick={bar.onStop}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-11 motion-safe:animate-spin"
          viewBox="0 0 44 44"
        >
          <circle
            cx="22"
            cy="22"
            fill="none"
            r="20"
            stroke="#fb923c"
            strokeDasharray="36 90"
            strokeLinecap="round"
            strokeWidth="3"
          />
        </svg>
        <Glyph name="stop" />
      </button>
    )
  } else if (bar.phase === 'waiting') {
    ring = (
      <button
        aria-label="Waiting for you. Answer the question"
        className={`${ROUND_BUTTON_CLASS} border-amber-300`}
        onClick={bar.onAnswer}
        type="button"
      >
        <PhaseMark phase="waiting" />
      </button>
    )
  } else if (bar.phase === 'stopped') {
    ring = (
      <button
        aria-label="Clear the stop"
        className={`${ROUND_BUTTON_CLASS} border-red-300`}
        onClick={bar.onClear}
        type="button"
      >
        <Glyph name="clear" />
      </button>
    )
  } else {
    ring = (
      <span
        aria-label="Idle"
        className="inline-grid size-11 shrink-0 place-items-center rounded-full border border-white/20"
        role="img"
      >
        <PhaseMark phase="idle" />
      </span>
    )
  }
  return (
    <div className="group relative">
      {ring}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-full right-0 z-20 mt-1 rounded-full bg-black px-3 py-1.5 text-sm font-medium whitespace-nowrap ring-1 ring-white/25 motion-safe:transition motion-safe:duration-200 ${wordsClass}`}
      >
        {PHASE_WORDS[bar.phase]}
      </span>
    </div>
  )
}

/**
 * Menu bar extra as an icon ring: the state and the stop shrink to one 44 px ring at the right end of the bar, and the
 * state's words open under it for five seconds after each change and while it is hovered or focused. The panel buttons
 * stay beside it, without plates. A made-up screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--icon-ring`.
 *
 * @returns The desk with the ring.
 *
 * @example
 * ```tsx
 * <IconRing />
 * ```
 */
export default function IconRing(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Icon ring"
        intro="The state and the stop are one ring at the right end of the menu bar. Its words open under it for a few seconds after a change, and while you hover it or focus it."
        states={STATES}
      >
        {(bar) => (
          <div className={BAR_ROW_CLASS}>
            <PanelButtons bar={bar} />
            <Ring bar={bar} />
          </div>
        )}
      </Desk>
    </AppScreen>
  )
}
