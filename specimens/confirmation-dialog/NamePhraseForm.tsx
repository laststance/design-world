import { AlertDialog } from '@base-ui/react/alert-dialog'
import type { ReactElement, RefObject, SubmitEvent } from 'react'

import {
  DIALOG_BODY_CLASS,
  DIALOG_DESCRIPTION_CLASS,
  DIALOG_TITLE_CLASS,
} from '../shared/dialog-class-names.ts'
import { SpinnerIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import {
  DANGER_SIZED_BUTTON_CLASS,
  QUIET_SIZED_BUTTON_CLASS,
} from '../shared/sized-button-class-names.ts'

import {
  ACTIONS_OVER_LINE_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  GATE_HINT_CLASS,
} from './class-names.ts'
import {
  DANGER_BAR_CLASS,
  FAILURE_CLASS,
  FIELD_BLOCK_CLASS,
  MATCH_MARK_CLASS,
} from './name-phrase-class-names.ts'
import {
  CONFIRM_PHRASE,
  PROJECT_NAME,
  gateLineOf,
  isGateMet,
} from './name-phrase-model.ts'
import type { NamePhraseState } from './name-phrase-model.ts'
import { WorkingLine } from './WorkingLine.tsx'

/** The id of the name field, which its label names. */
const NAME_FIELD_ID = 'confirm-project-name'

/** The id of the phrase field, which its label names. */
const PHRASE_FIELD_ID = 'confirm-phrase'

/** What the line under the buttons says while the work runs. */
const WORKING_SENTENCE = `Deleting ${PROJECT_NAME}. Please wait.`

/** The id of the line that says what turns Delete on, which the fields and the button name as their description. */
const GATE_LINE_ID = 'confirm-gate-line'

/** What {@link NamePhraseForm} draws. */
interface NamePhraseFormProps {
  /** What the confirmation's rules know. */
  readonly state: NamePhraseState
  /** Where the name field's element goes, so that the dialog can put focus on it when it opens. */
  readonly nameField: RefObject<HTMLInputElement | null>
  /** Called with the text of the name field after each change. */
  readonly onName: (text: string) => void
  /** Called with the text of the phrase field after each change. */
  readonly onPhrase: (text: string) => void
  /** Called when the form is submitted: the Delete button's press, or Enter in a field. */
  readonly onConfirm: () => void
}

/** What {@link TypedField} draws. */
interface TypedFieldProps {
  /** The field's id, which the label names. */
  readonly id: string
  /** The words before the text to type. */
  readonly before: string
  /** The text to type, which the label shows in the mono face. */
  readonly required: string
  /** The words after the text to type. */
  readonly after: string
  /** What the reader typed. */
  readonly value: string
  /** Whether the field is read-only: the work runs. */
  readonly isReadOnly: boolean
  /** Called with the new text after each change. */
  readonly onChange: (text: string) => void
  /** Where the field's element goes, for the field that takes focus first; none for the other. */
  readonly fieldRef?: RefObject<HTMLInputElement | null>
}

/**
 * One labelled field of the gate: the label says what to type, in words and in the mono face (the text to type is never
 * only a placeholder), and the field's edge turns green with a tick in the label while the text is exact.
 *
 * {@link NamePhraseForm} draws one for the name and one for the phrase.
 *
 * @param props - The words, the value, whether it is read-only and the change handler.
 * @returns The label and the field.
 *
 * @example
 * ```tsx
 * <TypedField after="to continue" before="Type" id="a" isReadOnly={false} onChange={write} required="ledger-notes" value="" />
 * ```
 */
function TypedField({
  id,
  before,
  required,
  after,
  value,
  isReadOnly,
  onChange,
  fieldRef,
}: TypedFieldProps): ReactElement {
  const isMatch = value === required
  return (
    <div className={FIELD_BLOCK_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor={id}>
        {before}{' '}
        <strong className="font-mono leading-4 font-semibold">
          {required}
        </strong>{' '}
        {after}
        {isMatch ? (
          <CheckIcon className={`size-4 ${MATCH_MARK_CLASS}`} />
        ) : null}
      </label>
      <input
        aria-describedby={GATE_LINE_ID}
        autoCapitalize="off"
        autoComplete="off"
        className={FIELD_INPUT_CLASS}
        data-matched={isMatch ? '' : undefined}
        id={id}
        onChange={(event) => {
          onChange(event.currentTarget.value)
        }}
        readOnly={isReadOnly}
        ref={fieldRef}
        spellCheck={false}
        type="text"
        value={value}
      />
    </div>
  )
}

/**
 * The inside of the delete confirmation's card: the title, what goes with the project, the bar that says it cannot be
 * undone, the two labelled fields, the line that says what turns Delete on, the live region of the work, and the two
 * buttons. It is a form, so that Enter in a field presses Delete, which only works once both fields are exact.
 *
 * While the work runs the fields keep what was typed and turn read-only, Delete says Deleting with a spinner and cannot
 * be pressed again, and a live region says what is happening. A failed delete keeps the dialog open with everything
 * typed and a message that says nothing was removed and what to press.
 *
 * {@link NamePhraseConfirm} draws it inside its dialog's popup, which Base UI's title, description and close parts need.
 *
 * @param props - The state, the name field's ref and the three handlers.
 * @returns The form.
 *
 * @example
 * ```tsx
 * <NamePhraseForm nameField={ref} onConfirm={confirm} onName={setName} onPhrase={setPhrase} state={state} />
 * ```
 */
export function NamePhraseForm({
  state,
  nameField,
  onName,
  onPhrase,
  onConfirm,
}: NamePhraseFormProps): ReactElement {
  const isWorking = state.phase === 'working'
  const isMet = isGateMet(state)
  const isOff = !isMet || isWorking

  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()
    onConfirm()
  }

  return (
    <form
      aria-busy={isWorking}
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={submit}
    >
      <div className={DIALOG_BODY_CLASS}>
        <AlertDialog.Title className={DIALOG_TITLE_CLASS}>
          Delete {PROJECT_NAME}?
        </AlertDialog.Title>
        <AlertDialog.Description className={DIALOG_DESCRIPTION_CLASS}>
          The project goes with its 14 builds, its 3 environments and its
          settings.
        </AlertDialog.Description>
        <p className={DANGER_BAR_CLASS}>
          <strong className="font-semibold">Warning:</strong> this cannot be
          undone.
        </p>
        <TypedField
          after="to name the project"
          before="Type"
          fieldRef={nameField}
          id={NAME_FIELD_ID}
          isReadOnly={isWorking}
          onChange={onName}
          required={PROJECT_NAME}
          value={state.typedName}
        />
        <TypedField
          after="to verify"
          before="Type"
          id={PHRASE_FIELD_ID}
          isReadOnly={isWorking}
          onChange={onPhrase}
          required={CONFIRM_PHRASE}
          value={state.typedPhrase}
        />
        <p className={GATE_HINT_CLASS} id={GATE_LINE_ID} role="status">
          {gateLineOf(state)}
        </p>
        {state.phase === 'failed' ? (
          <p className={FAILURE_CLASS} role="alert">
            Could not delete {PROJECT_NAME}. Nothing was removed, and what you
            typed is still here. Press Delete to try again.
          </p>
        ) : null}
      </div>
      <div className={ACTIONS_OVER_LINE_CLASS}>
        <AlertDialog.Close
          aria-disabled={isWorking ? true : undefined}
          className={`${QUIET_SIZED_BUTTON_CLASS} sm:min-w-24`}
        >
          Cancel
        </AlertDialog.Close>
        <button
          aria-busy={isWorking}
          aria-describedby={isMet ? undefined : GATE_LINE_ID}
          aria-disabled={isOff ? true : undefined}
          className={`${DANGER_SIZED_BUTTON_CLASS} sm:min-w-40`}
          type="submit"
        >
          {isWorking ? (
            <>
              <SpinnerIcon className="size-4" />
              Deleting
            </>
          ) : (
            'Delete project'
          )}
        </button>
      </div>
      {/* What the work says stands under the buttons, with its room from the first frame, so that the press moves nothing */}
      <WorkingLine isWorking={isWorking} sentence={WORKING_SENTENCE} />
    </form>
  )
}
