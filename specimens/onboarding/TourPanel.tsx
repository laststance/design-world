import type { Dispatch, ReactElement } from 'react'

import {
  ACTIONS_CLASS,
  ACTIONS_END_CLASS,
  BODY_CLASS,
  HEADING_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
  STEP_WORDS_CLASS,
} from './class-names.ts'
import { LAST_INDEX, TOUR_STEPS, isBackDisabled } from './steps-model.ts'
import type { TourAction, TourState } from './steps-model.ts'

/** What {@link TourPanel} draws. */
interface TourPanelProps {
  /** The welcome's state, open on one of its steps. */
  readonly state: TourState
  /** Where the buttons send what the reader pressed. */
  readonly dispatch: Dispatch<TourAction>
}

/**
 * What stands in the welcome's card while a step is open: the step's heading (which takes focus when the step comes up),
 * its words and its hint, and the buttons. Skip tour and Close for now are always there, so the reader can leave from
 * any step; Back keeps its place and goes dashed on the first step; Next becomes Done on the last.
 *
 * The words are one element keyed by the step, so that a new step's words arrive (they fade in under no-preference)
 * while the card, its count, its progress segments and the buttons stay where they are. The buttons are one row that
 * every step shares.
 *
 * The specimen draws it inside {@link TourCard} while the welcome is open.
 *
 * @param props - The welcome's state and the dispatch of its reducer.
 * @returns The words and the buttons of the open step, or nothing for a step index outside the list.
 *
 * @example
 * ```tsx
 * <TourPanel dispatch={dispatch} state={state} />
 * ```
 */
export function TourPanel({
  state,
  dispatch,
}: TourPanelProps): ReactElement | null {
  const step = TOUR_STEPS[state.stepIndex]
  // A step index outside the list has nothing to show
  if (step === undefined) {
    return null
  }
  return (
    <>
      {/* A new step is a new element, so that its words fade in when motion is allowed */}
      <div className={STEP_WORDS_CLASS} data-tour-words="" key={step.id}>
        <h2 className={HEADING_CLASS} data-onboarding-focus="" tabIndex={-1}>
          {step.title}
        </h2>
        <p className={BODY_CLASS}>{step.body}</p>
        <p className="rounded-md border border-dashed border-white/20 px-3 py-2 text-sm text-neutral-200">
          {step.hint}
        </p>
      </div>
      <div className={ACTIONS_CLASS}>
        <button
          className={QUIET_CLASS}
          onClick={() => {
            dispatch({ type: 'skip' })
          }}
          type="button"
        >
          Skip tour
        </button>
        <button
          className={QUIET_CLASS}
          onClick={() => {
            dispatch({ type: 'pause' })
          }}
          type="button"
        >
          Close for now
        </button>
        <div className={ACTIONS_END_CLASS}>
          <button
            aria-disabled={isBackDisabled(state)}
            className={QUIET_CLASS}
            onClick={() => {
              dispatch({ type: 'back' })
            }}
            type="button"
          >
            Back
          </button>
          {state.stepIndex === LAST_INDEX ? (
            <button
              className={PRIMARY_CLASS}
              onClick={() => {
                dispatch({ type: 'finish' })
              }}
              type="button"
            >
              Done
            </button>
          ) : (
            <button
              className={PRIMARY_CLASS}
              onClick={() => {
                dispatch({ type: 'next' })
              }}
              type="button"
            >
              Next
            </button>
          )}
        </div>
      </div>
    </>
  )
}
