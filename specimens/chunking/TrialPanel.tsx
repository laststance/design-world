import { useId } from 'react'
import type { Dispatch, ReactElement } from 'react'

import {
  RECALL_HINT,
  RECALL_LABEL,
  canCheck,
  countdownText,
  currentCode,
  formOfTrial,
  nextButtonLabel,
  scoreAttempt,
  scoreSentence,
  studyTimeLine,
} from './chunking-model.ts'
import type { ChunkingAction, ChunkingState } from './chunking-model.ts'
import {
  ACTIONS_CLASS,
  COUNTDOWN_CLASS,
  FIELD_CLASS,
  FIELD_LABEL_CLASS,
  FORM_CLASS,
  HINT_CLASS,
  PANEL_CLASS,
  PRIMARY_BUTTON_CLASS,
  SCORE_CLASS,
} from './class-names.ts'
import { CodePlaceholder, CodeView } from './CodeView.tsx'
import { Marks } from './Marks.tsx'
import { useFocusOnMount } from './use-focus-on-mount.ts'

/** What each phase of the panel draws. */
interface PhaseProps {
  /** The state. */
  readonly state: ChunkingState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<ChunkingAction>
  /** Whether the phase's main control takes the focus when the phase starts. It is `false` on the page's first render. */
  readonly takesFocus: boolean
}

/**
 * The trial waits for its code: an empty box and Show the code. It serves the first trial's Ready, each later Ready, and
 * the Reset that follows a clear.
 *
 * {@link TrialPanel} mounts it with a key of its own for each phase, so that Show the code takes the focus again after a
 * Reset.
 *
 * @param props - The state, the dispatch and whether the button takes the focus.
 * @returns The empty stage and the button.
 */
function ReadyControls({ dispatch, takesFocus }: PhaseProps): ReactElement {
  const showRef = useFocusOnMount<HTMLButtonElement>(takesFocus)
  return (
    <>
      <CodePlaceholder words="Not shown yet" />
      <p aria-hidden="true" className={`${COUNTDOWN_CLASS} invisible`}>
        0 seconds left
      </p>
      <div className={ACTIONS_CLASS}>
        <button
          className={PRIMARY_BUTTON_CLASS}
          data-chunking-show=""
          onClick={() => {
            dispatch({ type: 'begin' })
          }}
          ref={showRef}
          type="button"
        >
          Show the code
        </button>
      </div>
    </>
  )
}

/**
 * The code is on screen: the digits, the countdown as plain text, and Hide now. The countdown stays out of the live line,
 * which would say it every second.
 *
 * @param props - The state and the dispatch.
 * @returns The stage with the code, the countdown and the button.
 */
function StudyControls({ state, dispatch }: PhaseProps): ReactElement {
  const hideRef = useFocusOnMount<HTMLButtonElement>(true)
  return (
    <>
      <CodeView
        digits={currentCode(state)}
        form={formOfTrial(state.trialIndex)}
      />
      <p className={COUNTDOWN_CLASS} data-chunking-countdown="">
        {countdownText(state.secondsLeft)}
      </p>
      <div className={ACTIONS_CLASS}>
        <button
          className={PRIMARY_BUTTON_CLASS}
          data-chunking-hide=""
          onClick={() => {
            dispatch({ type: 'hide' })
          }}
          ref={hideRef}
          type="button"
        >
          Hide now
        </button>
      </div>
    </>
  )
}

/**
 * The code is hidden and the field is open: a labelled text field and Check. Enter in the field submits the form. Check
 * says disabled while no digit is typed, and stays in the tab order.
 *
 * @param props - The state and the dispatch.
 * @returns The empty stage, the field and the button.
 */
function RecallControls({ state, dispatch }: PhaseProps): ReactElement {
  const fieldRef = useFocusOnMount<HTMLInputElement>(true)
  const fieldId = useId()
  const hintId = `${fieldId}-hint`
  return (
    <>
      <CodePlaceholder words="Hidden" />
      <form
        className={FORM_CLASS}
        onSubmit={(event) => {
          event.preventDefault()
          dispatch({ type: 'check' })
        }}
      >
        <label className={FIELD_LABEL_CLASS} htmlFor={fieldId}>
          {RECALL_LABEL}
        </label>
        <input
          aria-describedby={hintId}
          autoComplete="off"
          autoCorrect="off"
          className={FIELD_CLASS}
          data-chunking-field=""
          id={fieldId}
          inputMode="numeric"
          onChange={(event) => {
            dispatch({ type: 'type', text: event.target.value })
          }}
          ref={fieldRef}
          spellCheck={false}
          type="text"
          value={state.typedText}
        />
        <p className={HINT_CLASS} id={hintId}>
          {RECALL_HINT}
        </p>
        <div className={ACTIONS_CLASS}>
          <button
            aria-disabled={!canCheck(state)}
            className={PRIMARY_BUTTON_CLASS}
            data-chunking-check=""
            type="submit"
          >
            Check
          </button>
        </div>
      </form>
    </>
  )
}

/**
 * A trial is scored: the typed digits against the code, the score sentence, how long the code was on screen, and the
 * button that leaves the trial. Check left the page, so Next trial takes the focus.
 *
 * @param props - The state and the dispatch.
 * @returns The marks, the sentences and the button.
 */
function MarkedControls({ state, dispatch }: PhaseProps): ReactElement {
  const nextRef = useFocusOnMount<HTMLButtonElement>(true)
  const code = currentCode(state)
  return (
    <>
      <Marks
        code={code}
        form={formOfTrial(state.trialIndex)}
        typedText={state.typedText}
      />
      <div>
        <p className={SCORE_CLASS} data-chunking-score="">
          {scoreSentence({
            digitsRight: scoreAttempt(code, state.typedText),
          })}
        </p>
        <p className={HINT_CLASS}>{studyTimeLine(state.secondsUsed)}</p>
      </div>
      <div className={ACTIONS_CLASS}>
        <button
          className={PRIMARY_BUTTON_CLASS}
          data-chunking-next=""
          onClick={() => {
            dispatch({ type: 'next' })
          }}
          ref={nextRef}
          type="button"
        >
          {nextButtonLabel(state)}
        </button>
      </div>
    </>
  )
}

/**
 * Draws the phase the state is in.
 *
 * @param props - The state, the dispatch and whether the phase's main control takes the focus.
 * @returns The phase's controls.
 */
function PhaseView(props: PhaseProps): ReactElement {
  // Each phase shows its own controls
  switch (props.state.phase) {
    case 'ready':
    case 'reset':
      return <ReadyControls {...props} />
    case 'studying':
      return <StudyControls {...props} />
    case 'recalling':
      return <RecallControls {...props} />
    case 'marked':
      return <MarkedControls {...props} />
    case 'finished':
      return <CodePlaceholder words="All trials scored" />
  }
}

/** What {@link TrialPanel} draws. */
interface TrialPanelProps {
  /** The state. */
  readonly state: ChunkingState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<ChunkingAction>
}

/**
 * The panel of the trial: the stage and the one control the phase needs. Each phase mounts on its own when it starts, and
 * its main control takes the focus, except on the page's first render, so that the keyboard never loses its place when a
 * button leaves the page.
 *
 * The chunking specimen draws it beside the summary.
 *
 * @param props - The state and the reducer's dispatch.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <TrialPanel dispatch={dispatch} state={state} />
 * ```
 */
export function TrialPanel({ state, dispatch }: TrialPanelProps): ReactElement {
  // Only the page's very first render leaves the focus alone: Ready of the first trial before anything happened
  const takesFocus = state.phase !== 'ready' || state.trialIndex > 0
  return (
    <section aria-label="Trial" className={PANEL_CLASS}>
      <PhaseView
        dispatch={dispatch}
        // Another phase or trial is a new mount, so its control takes the focus again
        key={`${state.phase}-${state.trialIndex}`}
        state={state}
        takesFocus={takesFocus}
      />
    </section>
  )
}
