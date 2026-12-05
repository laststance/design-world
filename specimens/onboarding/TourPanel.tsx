import type { Dispatch, ReactElement } from 'react'

import {
  ACTIONS_CLASS,
  ACTIONS_END_CLASS,
  BODY_CLASS,
  COUNT_CLASS,
  HEADING_CLASS,
  PANEL_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
  SEGMENTS_CLASS,
  SEGMENT_CLASS,
} from './class-names.ts'
import {
  LAST_INDEX,
  TOUR_STEPS,
  isBackDisabled,
  isSegmentReached,
  stepCountOf,
} from './steps-model.ts'
import type { TourAction, TourState } from './steps-model.ts'

/** What {@link ProgressSegments} draws. */
interface ProgressSegmentsProps {
  /** The welcome's state, which says how far the reader has got. */
  readonly state: TourState
}

/**
 * The row of progress segments, one for each step: filled up to the furthest step the reader has reached. It is a
 * picture, because the count in words stands above it, so it is hidden from assistive technology.
 *
 * The open panel and the notices that stand in its place draw it.
 *
 * @param props - The welcome's state.
 * @returns The row of segments.
 *
 * @example
 * ```tsx
 * <ProgressSegments state={state} />
 * ```
 */
export function ProgressSegments({
  state,
}: ProgressSegmentsProps): ReactElement {
  return (
    <div aria-hidden="true" className={SEGMENTS_CLASS}>
      {TOUR_STEPS.map((step, index) => (
        <span
          className={SEGMENT_CLASS}
          data-reached={isSegmentReached(state, index) ? '' : undefined}
          key={step.id}
        />
      ))}
    </div>
  )
}

/** What {@link TourPanel} draws. */
interface TourPanelProps {
  /** The welcome's state, open on one of its steps. */
  readonly state: TourState
  /** Where the buttons send what the reader pressed. */
  readonly dispatch: Dispatch<TourAction>
}

/**
 * The open welcome: the count and the progress of the steps, the step's heading (which takes focus when the step comes
 * up), its words and its hint, and the buttons. Skip tour and Close for now are always there, so the reader can leave from
 * any step; Back keeps its place and goes dashed on the first step; Next becomes Done on the last.
 *
 * The specimen draws it while the welcome is open. It is a region of the page, not a dialog, so the app behind it stays
 * reachable and nothing traps the keyboard.
 *
 * @param props - The welcome's state and the dispatch of its reducer.
 * @returns The open panel, or nothing for a step index outside the list.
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
    <section
      aria-label="Welcome to Quillmark"
      className={PANEL_CLASS}
      data-tour-step={step.id}
    >
      <p className={COUNT_CLASS}>{stepCountOf(state.stepIndex)}</p>
      <ProgressSegments state={state} />
      <h2 className={HEADING_CLASS} data-onboarding-focus="" tabIndex={-1}>
        {step.title}
      </h2>
      <p className={BODY_CLASS}>{step.body}</p>
      <p className="rounded-md border border-dashed border-white/20 px-3 py-2 text-sm text-neutral-200">
        {step.hint}
      </p>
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
    </section>
  )
}
