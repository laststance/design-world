import type { ReactElement, SubmitEvent } from 'react'

import { ErrorIcon, SpinnerIcon } from '../shared/form-icons.tsx'
import { ArrowIcon } from '../shared/popup-icons.tsx'

import {
  AGAIN_BUTTON_CLASS,
  DONE_HEADING_CLASS,
  ENTER_BACK_CLASS,
  ENTER_FORWARD_CLASS,
  ERROR_CLASS,
  FIELD_CLASS,
  HINT_CLASS,
  KEY_CAP_CLASS,
  KEY_HINT_CLASS,
  NAV_BUTTON_CLASS,
  NAV_CLASS,
  NUMBER_CLASS,
  OK_BUTTON_CLASS,
  PROMPT_CLASS,
  QUESTION_BLOCK_CLASS,
  REQUIRED_TAG_CLASS,
  SUBMIT_ROW_CLASS,
} from './class-names.ts'
import { questionAt } from './questions-model.ts'
import type { QuestionsState } from './questions-model.ts'

/** The id of the answer field, which the question's label names. */
const FIELD_ID = 'question-field'

/** The id of the words under the question, which the field names as its description. */
const HINT_ID = 'question-hint'

/** The id of the message under the field, which the field names as its description while there is one. */
const ERROR_ID = 'question-error'

/**
 * A key that the Return key draws: a line that goes down and turns left, with an arrow head. It is a picture; the
 * words "press Enter" beside it say it.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <EnterIcon />
 * ```
 */
function EnterIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M19 6v6a2 2 0 0 1-2 2H6" />
      <path d="m9.5 10.5-3.5 3.5 3.5 3.5" />
    </svg>
  )
}

/** What {@link QuestionPanel} draws. */
interface QuestionPanelProps {
  /** What the form's rules know. */
  readonly state: QuestionsState
  /** Called with each new value of the field. */
  readonly onType: (value: string) => void
  /** Called when the form is submitted: Enter in the field, or the OK button. */
  readonly onSubmit: () => void
}

/**
 * One question on a screen of its own: the number of the question with an arrow, the question as the field's label,
 * the words under it, one bare field and the OK button with the key hint beside it. It is a form, so that Enter in the
 * field sends the answer. A new question is a new block (it is keyed by its place), which slides in only where motion
 * is welcome, from the side the reader came from.
 *
 * {@link FullScreenQuestion} draws it while the reader is answering or while the last answer is on its way.
 *
 * @param props - The state, the typing handler and the submit handler.
 * @returns The question's block.
 *
 * @example
 * ```tsx
 * <QuestionPanel onSubmit={send} onType={write} state={state} />
 * ```
 */
export function QuestionPanel({
  state,
  onType,
  onSubmit,
}: QuestionPanelProps): ReactElement {
  const question = questionAt(state.index)
  const isSending = state.phase === 'sending'
  const describedBy = state.error === null ? HINT_ID : `${HINT_ID} ${ERROR_ID}`

  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form
      aria-busy={isSending}
      className={`${QUESTION_BLOCK_CLASS} ${state.direction === 'forward' ? ENTER_FORWARD_CLASS : ENTER_BACK_CLASS}`}
      key={state.index}
      noValidate
      onSubmit={submit}
    >
      <p className={NUMBER_CLASS}>
        <span>{state.index + 1}</span>
        <ArrowIcon className="size-4" direction="right" />
      </p>
      <div className="min-w-0 flex-1 md:max-w-xl">
        {/* The question is the page's heading and the field's label at once: the heading holds the label */}
        <h1>
          <label className={PROMPT_CLASS} htmlFor={FIELD_ID}>
            {question.prompt}
          </label>
        </h1>
        <p className={HINT_CLASS} id={HINT_ID}>
          {question.hint}
        </p>
        <p className={REQUIRED_TAG_CLASS}>
          {question.isRequired ? 'Required' : 'Optional'}
        </p>
        <input
          aria-describedby={describedBy}
          aria-invalid={state.error === null ? undefined : true}
          aria-required={question.isRequired}
          autoComplete={question.autoComplete}
          className={FIELD_CLASS}
          data-focus-target=""
          // The stage puts the reader's keyboard on the field when it lets them in
          data-specimen-start=""
          id={FIELD_ID}
          onChange={(event) => {
            onType(event.currentTarget.value)
          }}
          placeholder={question.placeholder}
          readOnly={isSending}
          spellCheck={false}
          type={question.inputType}
          value={state.answers[question.id]}
        />
        <div className={SUBMIT_ROW_CLASS}>
          <button
            aria-disabled={isSending ? true : undefined}
            className={OK_BUTTON_CLASS}
            type="submit"
          >
            {isSending ? (
              <>
                <SpinnerIcon className="size-4" />
                Sending
              </>
            ) : (
              'OK'
            )}
          </button>
          <span className={KEY_HINT_CLASS}>
            press <kbd className={KEY_CAP_CLASS}>Enter</kbd>
            <EnterIcon />
          </span>
        </div>
        {/* What a failed press brings stands under the button, so that OK is still in its window (DESIGN.md, "A press moves nothing under the pointer") */}
        {state.error === null ? null : (
          <p className={ERROR_CLASS} id={ERROR_ID} role="alert">
            <ErrorIcon className="mt-0.5 size-4 shrink-0" />
            {state.error}
          </p>
        )}
      </div>
    </form>
  )
}

/** What {@link QuestionArrows} draws. */
interface QuestionArrowsProps {
  /** The index of the question on screen. */
  readonly index: number
  /** Whether the answers are on their way, when both arrows do nothing. */
  readonly isSending: boolean
  /** Called when the Previous arrow is pressed on a question that has one before it. */
  readonly onPrevious: () => void
  /** Called when the Next arrow is pressed: it asks for the answer as Enter does. */
  readonly onNext: () => void
}

/**
 * The two round arrows at the bottom right of the screen: Previous question and Next question. They are buttons with
 * names, drawn as arrows. Next asks for a good answer as Enter does; Previous never does. At the first question
 * Previous is `aria-disabled`: it stays on the keyboard's path and does nothing, and the way out of the flow is not
 * hidden from a screen reader.
 *
 * {@link FullScreenQuestion} draws them over the question's block, in the screen's corner.
 *
 * @param props - The question's place, whether a send is on its way, and the two handlers.
 * @returns The pair of arrows.
 *
 * @example
 * ```tsx
 * <QuestionArrows index={0} isSending={false} onNext={next} onPrevious={previous} />
 * ```
 */
export function QuestionArrows({
  index,
  isSending,
  onPrevious,
  onNext,
}: QuestionArrowsProps): ReactElement {
  const isFirst = index === 0
  return (
    <div className={NAV_CLASS}>
      <button
        aria-disabled={isFirst || isSending ? true : undefined}
        aria-label="Previous question"
        className={NAV_BUTTON_CLASS}
        onClick={() => {
          // Nothing is before the first question, and nothing moves while the answers are on their way
          if (!isFirst && !isSending) {
            onPrevious()
          }
        }}
        type="button"
      >
        <ArrowIcon className="size-5" direction="up" />
      </button>
      <button
        aria-disabled={isSending ? true : undefined}
        aria-label="Next question"
        className={NAV_BUTTON_CLASS}
        onClick={() => {
          // A send that is on its way is not asked again
          if (!isSending) {
            onNext()
          }
        }}
        type="button"
      >
        <ArrowIcon className="size-5" direction="down" />
      </button>
    </div>
  )
}

/** What {@link DonePanel} draws. */
interface DonePanelProps {
  /** Called when the reader asks to answer the questions again. */
  readonly onRestart: () => void
}

/**
 * The screen that follows the last answer: a heading that takes focus, a sentence that says nothing was sent from the
 * page, and a button that asks the questions again, so that the flow never ends on a blank.
 *
 * {@link FullScreenQuestion} draws it in place of the question once the pretend send has finished.
 *
 * @param props - The restart handler.
 * @returns The done screen's block.
 *
 * @example
 * ```tsx
 * <DonePanel onRestart={restart} />
 * ```
 */
export function DonePanel({ onRestart }: DonePanelProps): ReactElement {
  return (
    <div className={`${QUESTION_BLOCK_CLASS} ${ENTER_FORWARD_CLASS}`}>
      <div className="min-w-0 flex-1 md:pl-16">
        <h1
          className={DONE_HEADING_CLASS}
          data-focus-target=""
          data-specimen-start=""
          tabIndex={-1}
        >
          You are on the list
        </h1>
        <p className={HINT_CLASS}>
          That was the last question. This page sends nothing: it is a specimen.
        </p>
        <button
          className={AGAIN_BUTTON_CLASS}
          onClick={onRestart}
          type="button"
        >
          Answer again
        </button>
      </div>
    </div>
  )
}
