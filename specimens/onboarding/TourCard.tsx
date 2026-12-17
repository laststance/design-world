import type { ReactElement, ReactNode } from 'react'

import {
  COUNT_CLASS,
  SEGMENTS_CLASS,
  SEGMENT_CLASS,
  STEP_CARD_CLASS,
} from './class-names.ts'
import { TOUR_STEPS, isSegmentReached, stepCountOf } from './steps-model.ts'
import type { TourState } from './steps-model.ts'

/** What {@link ProgressSegments} draws. */
interface ProgressSegmentsProps {
  /** The welcome's state, which says how far the reader has got. */
  readonly state: TourState
}

/**
 * The row of progress segments, one for each step: filled up to the furthest step the reader has reached. It is a
 * picture, because the count in words stands above it, so it is hidden from assistive technology.
 *
 * The segments are keyed by their step and the card never unmounts them, so a segment that a press fills runs its colour
 * transition (under no-preference) instead of arriving already filled.
 *
 * @param props - The welcome's state.
 * @returns The row of segments.
 *
 * @example
 * ```tsx
 * <ProgressSegments state={state} />
 * ```
 */
function ProgressSegments({ state }: ProgressSegmentsProps): ReactElement {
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

/** What {@link TourCard} draws. */
interface TourCardProps {
  /** The welcome's state: open on a step, closed for later, skipped or done. */
  readonly state: TourState
  /** The words and the buttons of the moment: the open step's, or the notice's. */
  readonly children: ReactNode
}

/**
 * The card of the welcome: its frame, the count of the steps and the progress segments. It is one element from the first
 * draw on, through Next, Back, Skip tour, Close for now, Done and the presses that bring the welcome back, so that a
 * press never takes the whole card out and back: its children (the step's words and its buttons) are the only part
 * that is new.
 *
 * Its label says what the card holds: the welcome while a step is open, its status once it has been left. It is a
 * region of the page, not a dialog, so the app behind it stays reachable and nothing traps the keyboard.
 *
 * The specimen draws it around {@link TourPanel} and {@link TourNotice}, whichever the welcome's status asks for.
 *
 * @param props - The welcome's state and what stands under the count and the segments.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <TourCard state={state}>
 *   <TourPanel dispatch={dispatch} state={state} />
 * </TourCard>
 * ```
 */
export function TourCard({ state, children }: TourCardProps): ReactElement {
  const isOpen = state.status === 'open'
  return (
    <section
      aria-label={isOpen ? 'Welcome to Madderwren' : 'Welcome status'}
      className={STEP_CARD_CLASS}
      data-tour-card=""
      data-tour-notice={isOpen ? undefined : state.status}
      data-tour-step={isOpen ? TOUR_STEPS[state.stepIndex]?.id : undefined}
    >
      <p className={COUNT_CLASS}>
        {state.status === 'done' ? 'Finished' : stepCountOf(state.stepIndex)}
      </p>
      <ProgressSegments state={state} />
      {children}
    </section>
  )
}
