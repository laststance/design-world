import type { ClipboardEvent, Dispatch, ReactElement, ReactNode } from 'react'

import {
  FIELDS,
  FORMS,
  pasteNoteOf,
  pasteNotesOf,
  sampleOf,
} from './authentication-model.ts'
import type {
  AuthAction,
  AuthState,
  FieldId,
  FieldSpec,
  PasteResult,
} from './authentication-model.ts'
import {
  ACTION_ROW_CLASS,
  BUTTON_CLASS,
  FIELD_LABEL_CLASS,
  INPUT_CLASS,
  PASTE_NOTE_CLASS,
  PASTE_NOTE_ROOM_CLASS,
  TOKEN_CLASS,
} from './class-names.ts'

/** What {@link PasteField} draws. */
interface PasteFieldProps {
  /** What the page says about the field: its id, label, token and what it does with a paste. */
  readonly spec: FieldSpec
  /** What the input holds. */
  readonly value: string
  /** What the last paste into the field did, or `undefined` before any. */
  readonly result: PasteResult | undefined
  /** Whether the field holds a wrong or a missing answer: it gets a rose border and `aria-invalid`. */
  readonly isInvalid: boolean
  /** The `type` of the input. */
  readonly type: 'text' | 'email' | 'password'
  /** The keyboard a touch screen shows, when it differs from the type's. */
  readonly inputMode?: 'numeric'
  /** The id of the form's live region, which the input is also described by. */
  readonly statusId: string
  /** Called with the new text when the person types or a paste is let through. */
  readonly onValue: (value: string) => void
  /** Called with the clipboard's text when a paste is tried, by the keys or by the sample button. */
  readonly onPaste: (text: string, source: 'clipboard' | 'sample') => void
  /** The sample the "Paste a sample" button puts through the field's paste rule. */
  readonly sample: string
  /** Another button for the row under the input: the show-password toggle of the form that takes paste. */
  readonly extraAction?: ReactNode
}

/**
 * One field of a sign-in form: its label, its input, the `autocomplete` token the input carries, a button that puts a
 * sample through the field's paste rule, and a live region that says whether the paste was accepted and why.
 *
 * A real Ctrl+V or Command+V goes through the input's own paste event: a field that blocks paste cancels the event, as
 * pages that block paste do, and one that takes it lets the browser insert the text. The sample button is for a phone, or
 * a keyboard with nothing on its clipboard, and follows the same rule.
 *
 * The three forms draw every field with it.
 *
 * @param props - The field's facts, its value and result, and the handlers.
 * @returns The field's block.
 *
 * @example
 * ```tsx
 * <PasteField {...bindField(state, dispatch, 'allowed-email')} statusId="allowed-status" type="email" />
 * ```
 */
export function PasteField({
  spec,
  value,
  result,
  isInvalid,
  type,
  inputMode,
  statusId,
  onValue,
  onPaste,
  sample,
  extraAction,
}: PasteFieldProps): ReactElement {
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    const text = event.clipboardData.getData('text')
    // A field that blocks paste cancels the event, which is the pattern the entry is about
    if (spec.paste === 'blocked') {
      event.preventDefault()
    }
    onPaste(text, 'clipboard')
  }

  return (
    <div>
      <label className={FIELD_LABEL_CLASS} htmlFor={spec.id}>
        {spec.label}
      </label>
      <input
        aria-describedby={`${spec.id}-token ${spec.id}-note ${statusId}`}
        aria-invalid={isInvalid}
        autoComplete={spec.token}
        className={INPUT_CLASS}
        id={spec.id}
        inputMode={inputMode}
        name={spec.id}
        onChange={(event) => {
          onValue(event.currentTarget.value)
        }}
        onPaste={handlePaste}
        spellCheck={false}
        type={type}
        value={value}
      />
      <p className={TOKEN_CLASS} id={`${spec.id}-token`}>
        autocomplete=<code className="text-neutral-100">{spec.token}</code>
      </p>
      <div className={ACTION_ROW_CLASS}>
        <button
          aria-label={`Paste a sample into the ${spec.label} field (${FORMS[spec.form].name})`}
          className={BUTTON_CLASS}
          onClick={() => {
            onPaste(sample, 'sample')
          }}
          type="button"
        >
          Paste a sample
        </button>
        {extraAction}
      </div>
      {/* The region lies in one cell over an invisible copy of each sentence it can say, so a paste moves nothing below it */}
      <div className="grid">
        {pasteNotesOf(spec.id, sample).map((sentence) => (
          <span
            aria-hidden="true"
            className={PASTE_NOTE_ROOM_CLASS}
            data-sentence={sentence}
            key={sentence}
          />
        ))}
        <p
          className={`${PASTE_NOTE_CLASS} col-start-1 row-start-1`}
          data-paste={result?.verdict}
          id={`${spec.id}-note`}
          role="status"
        >
          {pasteNoteOf(spec.id, result)}
        </p>
      </div>
    </div>
  )
}

/**
 * Works out the props of a field that come from the page's state, so that each form draws a field in one line.
 *
 * @param state - The page's state.
 * @param dispatch - The reducer's dispatch.
 * @param field - The field's id.
 * @returns The field's spec, value, result, validity, sample and handlers.
 *
 * @example
 * ```tsx
 * <PasteField {...bindField(state, dispatch, 'code-code')} statusId="code-status" type="text" />
 * ```
 */
export function bindField(
  state: AuthState,
  dispatch: Dispatch<AuthAction>,
  field: FieldId,
): Pick<
  PasteFieldProps,
  'spec' | 'value' | 'result' | 'isInvalid' | 'sample' | 'onValue' | 'onPaste'
> {
  const spec = FIELDS[field]
  const value = state.values[field]
  const outcome = state.outcomes[spec.form]
  // A field is invalid when the form is incomplete and it is empty, or when it holds the answer that was wrong
  const isInvalid =
    (outcome === 'incomplete' && value.trim() === '') ||
    (outcome === 'wrong-code' && field === 'code-code') ||
    (outcome === 'wrong-puzzle' && field === 'blocked-puzzle')
  return {
    spec,
    value,
    result: state.pastes[field],
    isInvalid,
    sample: sampleOf(field, state),
    onValue: (next): void => {
      dispatch({ type: 'type', field, value: next })
    },
    onPaste: (text, source): void => {
      dispatch({ type: 'paste', field, text, source })
    },
  }
}
