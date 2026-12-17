import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { NOTE_CLASS } from './class-names.ts'
import { StatusPanel } from './StatusPanel.tsx'
import {
  PHASE_NAMES,
  initialTourState,
  phaseOf,
  tourReducer,
} from './steps-model.ts'
import { StepsKey } from './StepsKey.tsx'
import { TourCard } from './TourCard.tsx'
import { TourNotice } from './TourNotice.tsx'
import { TourPanel } from './TourPanel.tsx'
import { useFocusRequest } from './use-focus-request.ts'

/** The made-up notes that stand behind the welcome: the application is there to use, whatever the reader does with the welcome. */
const SAMPLE_NOTES: readonly string[] = [
  'Pottery class: bring the blue glaze',
  'Ideas for the allotment shed',
  'Reading list for the long train ride',
]

/**
 * Onboarding, Step by step: a welcome in a made-up notes application, in four steps with a count and progress segments,
 * Back, Next and Done, a Skip tour button that works on every step, and Close for now, which keeps the step so that Resume
 * welcome picks it up again. Each press moves focus to the new step's heading, and a live region says in words what
 * happened. The card, its count, its progress segments and its buttons stay on the page from step to step: only the
 * step's words are new, and they fade in under no-preference. Skipping or finishing leaves a notice in the same card
 * instead of a gap, with the one press that brings the welcome back. A key under the panel names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `onboarding--steps`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its welcome, its status line and its key.
 *
 * @example
 * ```tsx
 * <Steps />
 * ```
 */
export default function Steps(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(tourReducer, undefined, initialTourState)
  const rootRef = useRef<HTMLDivElement>(null)
  useFocusRequest(rootRef, state.focusRequest)
  const phase = phaseOf(state)

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">Madderwren</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            A pretend notes app, with a first-run welcome. Nothing is saved or
            sent.
          </p>
        </header>
        <StatusPanel
          isMotionReduced={isMotionReduced}
          message={state.message}
          phaseName={PHASE_NAMES[phase]}
        />
        {/* One card from step to step; only its words and buttons change, so a press never blinks the card */}
        <TourCard state={state}>
          {state.status === 'open' ? (
            <TourPanel dispatch={dispatch} state={state} />
          ) : (
            <TourNotice dispatch={dispatch} state={state} />
          )}
        </TourCard>
        <section
          aria-labelledby="notes-heading"
          className="flex flex-col gap-2"
        >
          <h2
            className="text-sm font-semibold text-neutral-200"
            id="notes-heading"
          >
            Your notes
          </h2>
          <ul className="flex flex-col gap-2">
            {SAMPLE_NOTES.map((note) => (
              <li className={NOTE_CLASS} key={note}>
                {note}
              </li>
            ))}
          </ul>
        </section>
        <StepsKey />
      </div>
    </AppScreen>
  )
}
