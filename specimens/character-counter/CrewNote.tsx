import { Field } from '@base-ui/react/field'
import { useReducer, useRef } from 'react'
import type { ClipboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  FIELD_HINT_CLASS,
  FIELD_LABEL_CLASS,
  GROUP_HEADING_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  COUNT_CLASS,
  COUNTER_ROW_CLASS,
  PASTE_NOTE_CLASS,
  TEXTAREA_CLASS,
} from './class-names.ts'
import {
  charactersWords,
  counterReducer,
  counterWords,
  countCharacters,
  initialCounterState,
  LONG_SAMPLE,
  NEAR_SAMPLE,
  NOTE_LIMIT,
} from './counter-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/**
 * Character counter, Note to the crew: a made-up message box for a rowing club's shift note, with a limit of 120
 * characters. The count under the box says how many are used; near the limit it says how many are left, and past it the
 * box is marked invalid with an error line, though a paste is never cut. A polite status line speaks only where a
 * threshold is crossed (near, at, over, and back), never on a key, so typing is not read out as a stream of numbers.
 * Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `character-counter--crew-note`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the note, its counter, the buttons that fill it and the key of states.
 *
 * @example
 * ```tsx
 * <CrewNote />
 * ```
 */
export default function CrewNote(): ReactElement {
  const [state, dispatch] = useReducer(
    counterReducer,
    undefined,
    initialCounterState,
  )
  // A paste event comes just before the change it makes: the number waits here until that change arrives
  const pendingPasteRef = useRef<number | null>(null)
  const count = countCharacters(state.text)
  const isOver = state.status === 'over'

  const notePaste = (event: ClipboardEvent<HTMLElement>): void => {
    pendingPasteRef.current = countCharacters(
      event.clipboardData.getData('text'),
    )
  }

  const changeText = (nextText: string): void => {
    dispatch({
      type: 'changed',
      text: nextText,
      pastedCount: pendingPasteRef.current,
    })
    pendingPasteRef.current = null
  }

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Type a note, or fill one with the buttons. The count under the box turns amber near the limit and rose past it. A paste is never cut. Nothing is sent."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Shift note"
      >
        <h2 className={GROUP_HEADING_CLASS} id="fill-heading">
          Fill the note
        </h2>
        <div
          aria-labelledby="fill-heading"
          className="flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow"
          role="group"
        >
          <button
            className={SECONDARY_BUTTON_CLASS}
            disabled={state.isSent}
            onClick={() => {
              dispatch({
                type: 'changed',
                text: NEAR_SAMPLE,
                pastedCount: null,
              })
            }}
            type="button"
          >
            Fill a note
          </button>
          <button
            className={SECONDARY_BUTTON_CLASS}
            disabled={state.isSent}
            onClick={() => {
              dispatch({
                type: 'changed',
                text: `${state.text}${LONG_SAMPLE}`,
                pastedCount: countCharacters(LONG_SAMPLE),
              })
            }}
            type="button"
          >
            Paste a long text
          </button>
          <button
            className={SECONDARY_BUTTON_CLASS}
            disabled={state.isSent}
            onClick={() => {
              dispatch({ type: 'changed', text: '', pastedCount: null })
            }}
            type="button"
          >
            Clear
          </button>
        </div>
        <Field.Root
          className="grid gap-1.5"
          disabled={state.isSent}
          invalid={isOver}
          name="note"
        >
          <Field.Label className={FIELD_LABEL_CLASS}>
            Note to the crew
          </Field.Label>
          <Field.Description className={FIELD_HINT_CLASS}>
            {`A message for tonight's shift, up to ${String(NOTE_LIMIT)} characters.`}
          </Field.Description>
          <Field.Control
            className={`${TEXT_CONTROL_CLASS} ${TEXTAREA_CLASS}`}
            data-specimen-start=""
            onPaste={notePaste}
            onValueChange={changeText}
            placeholder="Write a note…"
            render={<textarea rows={4} />}
            value={state.text}
          />
          <div className={COUNTER_ROW_CLASS}>
            {/* The count is a description of the box: read when the box takes focus, never announced on a key */}
            <Field.Description
              className={COUNT_CLASS[state.status]}
              data-counter=""
            >
              {counterWords(count)}
            </Field.Description>
          </div>
          {isOver ? (
            <Field.Error className={FIELD_ERROR_CLASS} match>
              <ErrorIcon className={ERROR_ICON_CLASS} />
              <span>
                {`Error: the note is ${charactersWords(count - NOTE_LIMIT)} too long to send.`}
              </span>
            </Field.Error>
          ) : null}
        </Field.Root>
        {state.pastedCount === null ? null : (
          <p className={PASTE_NOTE_CLASS} data-paste-note="">
            {`Pasted ${charactersWords(state.pastedCount)}. Nothing was cut.`}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow">
          <button
            className={PRIMARY_BUTTON_CLASS}
            disabled={state.isSent || state.status === 'empty' || isOver}
            onClick={() => {
              dispatch({ type: 'send' })
            }}
            type="button"
          >
            Send note
          </button>
          {state.isSent ? (
            <button
              className={SECONDARY_BUTTON_CLASS}
              onClick={(event) => {
                const note =
                  event.currentTarget.ownerDocument.querySelector<HTMLElement>(
                    'textarea[data-specimen-start]',
                  )
                // The button goes with the sent note, and the box it opens for the next one takes the focus, with no
                // scroll: the focus fell to the page body (DESIGN.md, "Focus never falls to the page body"; #657)
                flushSync(() => {
                  dispatch({ type: 'write-another' })
                })
                handFocus(note, { preventScroll: true })
              }}
              type="button"
            >
              Write another
            </button>
          ) : null}
        </div>
        <p className={STATUS_LINE_CLASS}>
          <span className={STATUS_LABEL_CLASS}>Said aloud: </span>
          <span role="status">{state.announcement}</span>
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
