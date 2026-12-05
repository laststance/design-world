import type { Dispatch, ReactElement } from 'react'

import {
  ACTIONS_CLASS,
  BODY_CLASS,
  COUNT_CLASS,
  HEADING_CLASS,
  PANEL_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
} from './class-names.ts'
import { TOUR_STEPS, stepCountOf } from './steps-model.ts'
import type { TourAction, TourState } from './steps-model.ts'
import { ProgressSegments } from './TourPanel.tsx'

/** What {@link TourNotice} draws. */
interface TourNoticeProps {
  /** The welcome's state: closed for later, skipped or done. */
  readonly state: TourState
  /** Where the buttons send what the reader pressed. */
  readonly dispatch: Dispatch<TourAction>
}

/** What a notice says for each way the welcome was left. */
interface NoticeWords {
  /** The heading, which takes focus when the notice comes up. */
  readonly title: string
  /** The sentence under it. */
  readonly body: string
  /** The name of the main button. */
  readonly mainName: string
  /** What the main button sends. */
  readonly main: TourAction
  /** The name of the second button, or `null` when the notice has only one. */
  readonly otherName: string | null
}

/**
 * Works out what a notice says for the way the welcome was left.
 *
 * @param state - The welcome's state: closed, skipped or done.
 * @returns The notice's words, or `null` for an open welcome, which has a panel instead of a notice.
 */
function wordsOf(state: TourState): NoticeWords | null {
  const step = TOUR_STEPS[state.stepIndex]
  // A welcome closed for later keeps its step, so the notice says where it is
  if (state.status === 'paused') {
    return {
      title: 'Welcome closed for now',
      body: `Your place is kept: ${stepCountOf(state.stepIndex).toLowerCase()}, ${step?.title ?? ''}.`,
      mainName: 'Resume welcome',
      main: { type: 'resume' },
      otherName: 'Start over',
    }
  }
  // A skipped welcome loses nothing, and the notice says so
  if (state.status === 'skipped') {
    return {
      title: 'Welcome skipped',
      body: 'Nothing was lost. The welcome waits under Help, and Quillmark works the same without it.',
      mainName: 'Take the welcome again',
      main: { type: 'restart' },
      otherName: null,
    }
  }
  // A finished welcome says the reader is all set
  if (state.status === 'done') {
    return {
      title: 'You are all set',
      body: 'That was the last step. Your notebooks are ready, and the welcome stays under Help.',
      mainName: 'Replay welcome',
      main: { type: 'restart' },
      otherName: null,
    }
  }
  return null
}

/**
 * The notice that takes the open panel's place when the reader closes the welcome for later, skips it or finishes it. It
 * says where things stand, and what one press brings the welcome back: the reader is never left with a gap where the
 * panel was. Its heading takes focus, so a keyboard and a screen reader user hear what happened.
 *
 * The specimen draws it whenever the welcome is not open.
 *
 * @param props - The welcome's state and the dispatch of its reducer.
 * @returns The notice, or nothing for an open welcome.
 *
 * @example
 * ```tsx
 * <TourNotice dispatch={dispatch} state={state} />
 * ```
 */
export function TourNotice({
  state,
  dispatch,
}: TourNoticeProps): ReactElement | null {
  const words = wordsOf(state)
  // An open welcome has a panel, not a notice
  if (words === null) {
    return null
  }
  return (
    <section
      aria-label="Welcome status"
      className={PANEL_CLASS}
      data-tour-notice={state.status}
    >
      <p className={COUNT_CLASS}>
        {state.status === 'done' ? 'Finished' : stepCountOf(state.stepIndex)}
      </p>
      <ProgressSegments state={state} />
      <h2 className={HEADING_CLASS} data-onboarding-focus="" tabIndex={-1}>
        {words.title}
      </h2>
      <p className={BODY_CLASS}>{words.body}</p>
      <div className={ACTIONS_CLASS}>
        <button
          className={PRIMARY_CLASS}
          onClick={() => {
            dispatch(words.main)
          }}
          type="button"
        >
          {words.mainName}
        </button>
        {words.otherName === null ? null : (
          <button
            className={QUIET_CLASS}
            onClick={() => {
              dispatch({ type: 'restart' })
            }}
            type="button"
          >
            {words.otherName}
          </button>
        )}
      </div>
    </section>
  )
}
