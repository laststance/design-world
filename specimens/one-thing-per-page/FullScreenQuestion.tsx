import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'

import {
  PROGRESS_FILL_CLASS,
  PROGRESS_TRACK_CLASS,
  QUESTION_KEYFRAMES,
  SCREEN_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { DonePanel, QuestionArrows, QuestionPanel } from './QuestionParts.tsx'
import {
  initialQuestionsState,
  positionLabel,
  questionCount,
  questionsReducer,
} from './questions-model.ts'

/** How long the pretend send takes, in milliseconds: long enough to read the button say Sending. */
const SEND_MS = 1000

/** The selector of the one element that takes focus when the screen moves on: the field, or the done heading. */
const FOCUS_TARGET = '[data-focus-target]'

/**
 * One thing per page, Full-screen question: a made-up waitlist that asks three questions, one on a screen of its own.
 * Each screen has the number of the question, the question as the label of one bare field, a few words under it,
 * whether the answer is required (in words), and an OK button with a hint that Enter does the same. Enter sends the
 * answer and puts focus in the next question; a wrong address stays on its screen with a message under the field; the
 * two arrows in the corner go to the question before (which asks nothing of the answer on screen) and the next one
 * (which asks as Enter does). A polite live region says which question is on screen. The last answer is sent with a
 * pretend wait, then a done screen offers to answer again. Nothing is sent anywhere.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `one-thing-per-page--full-screen-question`. The state a specimen starts in makes no difference here, so it takes no
 * props.
 *
 * @returns The fake application with the waitlist screen and the key of states.
 *
 * @example
 * ```tsx
 * <FullScreenQuestion />
 * ```
 */
export default function FullScreenQuestion(): ReactElement {
  const [state, dispatch] = useReducer(
    questionsReducer,
    undefined,
    initialQuestionsState,
  )
  const screenRef = useRef<HTMLElement>(null)
  const isSending = state.phase === 'sending'

  // The pretend server answers once, and then the done screen comes
  usePendingTask(
    isSending,
    () => {
      dispatch({ type: 'finish' })
    },
    SEND_MS,
  )

  // Focus follows the reader to the new question's field or to the done heading, but never moves on arrival
  useEffect(() => {
    // The counter is 0 until the reader's first press, so a page that opens takes no focus
    if (state.focusRequest === 0) {
      return
    }
    screenRef.current?.querySelector<HTMLElement>(FOCUS_TARGET)?.focus()
  }, [state.focusRequest])

  const fraction =
    state.phase === 'done' ? 1 : (state.index + 1) / questionCount()

  return (
    <AppScreen>
      <style>{QUESTION_KEYFRAMES}</style>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
        <section
          aria-label="Tarnquoll waitlist"
          className={SCREEN_CLASS}
          ref={screenRef}
        >
          <div aria-hidden="true" className={PROGRESS_TRACK_CLASS}>
            <div
              className={PROGRESS_FILL_CLASS}
              style={{ transform: `scaleX(${String(fraction)})` }}
            />
          </div>
          <p className="mb-4 text-sm font-medium text-neutral-100">
            {state.phase === 'done'
              ? 'All questions answered'
              : positionLabel(state.index)}
          </p>
          {state.phase === 'done' ? (
            <DonePanel
              onRestart={() => {
                dispatch({ type: 'restart' })
              }}
            />
          ) : (
            <>
              <QuestionPanel
                onSubmit={() => {
                  dispatch({ type: 'submit' })
                }}
                onType={(value) => {
                  dispatch({ type: 'type', value })
                }}
                state={state}
              />
              <QuestionArrows
                index={state.index}
                isSending={isSending}
                onNext={() => {
                  dispatch({ type: 'submit' })
                }}
                onPrevious={() => {
                  dispatch({ type: 'previous' })
                }}
              />
            </>
          )}
          <p className="sr-only" role="status">
            {state.message}
          </p>
        </section>
        <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
      </div>
    </AppScreen>
  )
}
