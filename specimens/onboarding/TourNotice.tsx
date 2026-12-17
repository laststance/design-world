import type { Dispatch, ReactElement } from 'react'

import {
  ACTIONS_CLASS,
  BODY_CLASS,
  HEADING_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
  STEP_WORDS_CLASS,
} from './class-names.ts'
import { TOUR_STEPS, stepCountOf } from './steps-model.ts'
import type { TourAction, TourState } from './steps-model.ts'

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
      body: 'Nothing was lost. The welcome waits under Help, and Madderwren works the same without it.',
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
 * The notice that takes the open step's place in the welcome's card when the reader closes the welcome for later, skips
 * it or finishes it. It says where things stand, and what one press brings the welcome back: the reader is never left
 * with a gap where the panel was. Its heading takes focus, so a keyboard and a screen reader user hear what happened.
 *
 * The card, its count and its progress segments stay as they were, so a Skip does not take the card out and back: only
 * the notice's words arrive.
 *
 * The specimen draws it inside {@link TourCard} whenever the welcome is not open.
 *
 * @param props - The welcome's state and the dispatch of its reducer.
 * @returns The notice's words and buttons, or nothing for an open welcome.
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
    <>
      {/* A notice's words are new elements, so that they fade in when motion is allowed */}
      <div className={STEP_WORDS_CLASS} data-tour-words="" key={state.status}>
        <h2 className={HEADING_CLASS} data-onboarding-focus="" tabIndex={-1}>
          {words.title}
        </h2>
        <p className={BODY_CLASS}>{words.body}</p>
      </div>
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
    </>
  )
}
