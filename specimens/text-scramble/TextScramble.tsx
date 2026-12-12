import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import {
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  SUBLINE_CLASS,
} from '../shared/transport-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import { HERO_CLASS, LINE_CLASS } from './class-names.ts'
import {
  frameOf,
  initialScrambleState,
  isChurning,
  PHASE_NAMES,
  phaseOfState,
  phraseOf,
  scrambleReducer,
  TICK_MS,
} from './scramble-model.ts'
import { ScrambleCells } from './ScrambleCells.tsx'
import { ScrambleControls } from './ScrambleControls.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Text scramble: a line of text that churns through random glyphs and settles on its real characters one by one from
 * the left. Hovering the Decode control or arriving on it with the keyboard starts a run, pressing it (it reads Replay
 * after the first run) starts over with other glyphs, and choosing a phrase from the picker decodes into it. The line
 * carries its real text as a hidden string for a screen reader, and the churn is hidden from assistive technology.
 * A system that asks for less motion gets the text at once, with no churn. A live region says what each press did, and a
 * key under the controls names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `text-scramble--decode`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The line, its controls and its key.
 *
 * @example
 * ```tsx
 * <TextScramble />
 * ```
 */
export default function TextScramble(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    scrambleReducer,
    isReducedMotion,
    initialScrambleState,
  )
  const phrase = phraseOf(state.phraseId)
  const phase = phaseOfState(state)
  const isTimerOn = isChurning(state)

  // The clock draws the next step one tick after the last one, and follows the system's motion setting
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: isTimerOn ? TICK_MS : null,
    restartKey: state.step,
  })

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        <section aria-label="Text scramble" className="flex flex-col gap-4">
          <div className={HERO_CLASS}>
            <p className={EYEBROW_CLASS}>Incoming message</p>
            <h1 className={LINE_CLASS} data-scramble-line="">
              {/* A screen reader gets the real text, whatever glyphs the churn is on */}
              <span className="sr-only">{phrase.text}</span>
              <ScrambleCells
                cells={frameOf(phrase.text, state.step, state.seed)}
              />
            </h1>
            <p className={SUBLINE_CLASS}>
              Each letter flickers through stand-in characters before it settles
              on the right one, working from the left.
            </p>
          </div>
          <EffectStatus
            message={state.message}
            phaseName={PHASE_NAMES[phase]}
          />
          <ScrambleControls
            dispatch={dispatch}
            isReducedMotion={state.isReducedMotion}
            phraseId={state.phraseId}
            runs={state.runs}
          />
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
