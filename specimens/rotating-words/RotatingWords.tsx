import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { canHover, isKeyboardFocus } from '../shared/pointer-kind.ts'
import {
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  STATUS_PANEL_CLASS,
  SUBLINE_CLASS,
} from '../shared/transport-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import { HEADLINE_CLASS, HERO_CLASS } from './class-names.ts'
import { isOutsideBlock } from './rotation-dom.ts'
import {
  INTERVAL_MS,
  initialRotationState,
  isRotating,
  joinWords,
  PHASE_NAMES,
  phaseOf,
  rotationReducer,
  wordsOf,
} from './rotation-model.ts'
import { RotationControls } from './RotationControls.tsx'
import { StateKey } from './StateKey.tsx'
import { WordSlot } from './WordSlot.tsx'

/**
 * Rotating words: a landing page's headline, "Made for ...", whose last word swaps for the next every 2.4 seconds, the
 * old one sliding up and out as the new one rises into its place. The words hold still while a mouse rests on the
 * headline and while the keyboard focus is inside the block; Pause and Play, Previous word and Next word are real
 * buttons; and the headline carries every word once as text for a screen reader, so that nothing is announced when a
 * word swaps. A system that asks for less motion starts it stopped on the first word with no sliding at all. A live
 * region says what each press did, and a key under the controls names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `rotating-words--headline`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The headline, its controls and its key.
 *
 * @example
 * ```tsx
 * <RotatingWords />
 * ```
 */
export default function RotatingWords(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    rotationReducer,
    isReducedMotion,
    initialRotationState,
  )
  const words = wordsOf(state)
  const phase = phaseOf(state)
  const isTimerOn = isRotating(state)

  // The clock swaps the word one interval after the last one came, and follows the system's motion setting
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'advance',
    delayMs: isTimerOn ? INTERVAL_MS : null,
    restartKey: state.index,
  })

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        {/* The keyboard focus anywhere in the block holds the words; focus moving between its controls does not */}
        <section
          aria-label="Rotating headline"
          className="flex flex-col gap-4"
          onBlur={(event) => {
            // Only focus that leaves the block ends the hold
            if (isOutsideBlock(event.currentTarget, event.relatedTarget)) {
              dispatch({ type: 'focus', isInside: false })
            }
          }}
          onFocus={(event) => {
            // Only the keyboard arriving from outside the block starts the hold: a mouse press focuses a button too
            if (
              isOutsideBlock(event.currentTarget, event.relatedTarget) &&
              isKeyboardFocus(event.target)
            ) {
              dispatch({ type: 'focus', isInside: true })
            }
          }}
        >
          <div
            className={HERO_CLASS}
            data-phase={phase}
            data-rotation-hero=""
            onPointerEnter={(event) => {
              // A finger's tap would hold the words for the length of the tap alone
              if (canHover(event.pointerType)) {
                dispatch({ type: 'pointer', isOn: true })
              }
            }}
            onPointerLeave={() => {
              dispatch({ type: 'pointer', isOn: false })
            }}
          >
            <p className={EYEBROW_CLASS}>Booking for small trades</p>
            <h1 className={HEADLINE_CLASS}>
              {/* A screen reader gets the headline once with every word, and never hears a swap */}
              <span className="sr-only">Made for {joinWords(words)}</span>
              <span aria-hidden="true">
                Made for <WordSlot index={state.index} words={words} />
              </span>
            </h1>
            <p className={SUBLINE_CLASS}>
              Book jobs, remind clients and send the invoice from one page.
            </p>
          </div>
          <EffectStatus
            detail={`Word ${String(state.index + 1)} of ${String(words.length)}`}
            message={state.message}
            panelClassName={`${STATUS_PANEL_CLASS} tabular-nums`}
            phaseName={PHASE_NAMES[phase]}
          />
          <RotationControls
            dispatch={dispatch}
            isPlaying={state.isPlaying}
            isSingle={state.isSingle}
          />
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
