import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import {
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  STATUS_PANEL_CLASS,
  SUBLINE_CLASS,
} from '../shared/transport-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import { CARET_STYLES, HERO_CLASS, LINE_CLASS } from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { TypedLine } from './TypedLine.tsx'
import {
  controlsOf,
  delayOf,
  initialTypewriterState,
  isCaretBlinking,
  LINES,
  lineOf,
  PHASE_NAMES,
  phaseOf,
  shownTextOf,
  typewriterReducer,
} from './typewriter-model.ts'
import { TypewriterControls } from './TypewriterControls.tsx'

/**
 * Typewriter: a headline typed one character at a time behind a caret that is solid while it types and blinks while it
 * waits; a finished line rests, is deleted, and the next line is typed, until the last line stays. Pause and Play,
 * Replay and Skip to end are real buttons, and the headline carries every line once as text for a screen reader, so
 * that the typing is never read out character by character. The room for the tallest line is kept from the start, so
 * nothing below it moves. A system that asks for less motion gets the first line whole with a steady caret and no
 * typing. A live region says what each press did, and a key under the controls names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `typewriter--headline`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The line, its controls and its key.
 *
 * @example
 * ```tsx
 * <Typewriter />
 * ```
 */
export default function Typewriter(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    typewriterReducer,
    isReducedMotion,
    initialTypewriterState,
  )
  const phase = phaseOf(state)
  const delay = delayOf(state)

  // The clock types the next character as long as the state says, and follows the system's motion setting
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delay,
    restartKey: state,
  })

  return (
    <AppScreen>
      <style>{CARET_STYLES}</style>
      <div className={PAGE_COLUMN_CLASS}>
        <section aria-label="Typewriter" className="flex flex-col gap-4">
          <div className={HERO_CLASS}>
            <p className={EYEBROW_CLASS}>Weekly planner</p>
            <h1 className={LINE_CLASS} data-typewriter-line="">
              {/* A screen reader gets every line once, whole, and never hears a character typed */}
              <span className="sr-only">{LINES.join(' ')}</span>
              <TypedLine
                isBlinking={isCaretBlinking(state)}
                line={lineOf(state.lineIndex)}
                reserve={LINES}
                typed={shownTextOf(state)}
              />
            </h1>
            <p className={SUBLINE_CLASS}>
              Lists, due dates and reminders for a team of any size.
            </p>
          </div>
          <EffectStatus
            detail={`Line ${String(state.lineIndex + 1)} of ${String(LINES.length)}`}
            message={state.message}
            panelClassName={`${STATUS_PANEL_CLASS} tabular-nums`}
            phaseName={PHASE_NAMES[phase]}
          />
          <TypewriterControls
            available={controlsOf(state)}
            dispatch={dispatch}
            isPaused={state.isPaused}
          />
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
