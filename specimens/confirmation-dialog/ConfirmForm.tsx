import { AlertDialog } from '@base-ui/react/alert-dialog'
import type { ReactElement, RefObject, SubmitEvent } from 'react'

import {
  DIALOG_BODY_CLASS,
  DIALOG_DANGER_BUTTON_CLASS,
  DIALOG_DESCRIPTION_CLASS,
  DIALOG_QUIET_BUTTON_CLASS,
  DIALOG_STRONG_BUTTON_CLASS,
  DIALOG_TITLE_CLASS,
} from '../shared/dialog-class-names.ts'

import {
  ACTIONS_OVER_LINE_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  GATE_HINT_CLASS,
  TICK_BOX_CLASS,
  TICK_ROW_CLASS,
} from './class-names.ts'
import { gateLineOf, isGateMet } from './confirm-model.ts'
import type { ConfirmCase, ConfirmState } from './confirm-model.ts'
import { WorkingLine } from './WorkingLine.tsx'

/** The id of the name field, which its label names. */
const FIELD_ID = 'confirm-name-field'

/** The id of the line under the gate, which the confirm button names as its description while it is off. */
const GATE_LINE_ID = 'confirm-gate-line'

/** What {@link ConfirmForm} draws. */
interface ConfirmFormProps {
  /** The confirmation that is open: its words, its gate and its buttons. */
  readonly confirmCase: ConfirmCase
  /** What the page remembers: the typed name, the box, and whether the work runs. */
  readonly state: ConfirmState
  /** Where the safe button's element goes, so that the dialog can put focus on it when it opens. */
  readonly cancelButton: RefObject<HTMLButtonElement | null>
  /** Where the name field's element goes, so that the dialog can put focus on it when it opens. */
  readonly nameField: RefObject<HTMLInputElement | null>
  /** Called with the text of the name field after each change. */
  readonly onType: (text: string) => void
  /** Called with the box's state after each press on it. */
  readonly onTick: (isTicked: boolean) => void
  /** Called when the form is submitted: the confirm button's press, or Enter in the name field. */
  readonly onConfirm: () => void
}

/**
 * The inside of the confirmation dialog's card: the question and its words, the gate (a name to type, a box to tick,
 * or none) with the line that says what turns the confirm on, the live region of the work, and the two buttons. It is a
 * form, so that Enter in the name field presses the confirm, and the confirm only works once the gate is met.
 *
 * The project settings specimen draws it inside its dialog's popup, which Base UI's title, description and close parts
 * need.
 *
 * @param props - The confirmation, the page's state, the two element refs and the three handlers.
 * @returns The form.
 *
 * @example
 * ```tsx
 * <ConfirmForm cancelButton={cancel} confirmCase={confirmCase} nameField={field} onConfirm={confirm} onTick={tick} onType={type} state={state} />
 * ```
 */
export function ConfirmForm({
  confirmCase,
  state,
  cancelButton,
  nameField,
  onType,
  onTick,
  onConfirm,
}: ConfirmFormProps): ReactElement {
  const isMet = isGateMet(confirmCase, state.typed, state.isTicked)

  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()
    onConfirm()
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className={DIALOG_BODY_CLASS}>
        <AlertDialog.Title className={DIALOG_TITLE_CLASS}>
          {confirmCase.title}
        </AlertDialog.Title>
        <AlertDialog.Description className={DIALOG_DESCRIPTION_CLASS}>
          {confirmCase.description}
        </AlertDialog.Description>
        <GateControls
          confirmCase={confirmCase}
          isMet={isMet}
          nameField={nameField}
          onTick={onTick}
          onType={onType}
          state={state}
        />
      </div>
      <ConfirmActions
        cancelButton={cancelButton}
        confirmCase={confirmCase}
        isMet={isMet}
        isWorking={state.isWorking}
      />
      {/* What the work says stands under the buttons, with its room from the first frame, so that the press moves nothing */}
      <WorkingLine
        isWorking={state.isWorking}
        sentence={confirmCase.workingLine}
      />
    </form>
  )
}

/** What {@link GateControls} draws. */
interface GateControlsProps {
  /** The confirmation that is open. */
  readonly confirmCase: ConfirmCase
  /** Whether the reader has done what the confirmation waits for. */
  readonly isMet: boolean
  /** The page's state: the typed name, the box, and whether the work runs. */
  readonly state: ConfirmState
  /** Where the name field's element goes. */
  readonly nameField: RefObject<HTMLInputElement | null>
  /** Called with the text of the name field after each change. */
  readonly onType: (text: string) => void
  /** Called with the box's state after each press on it. */
  readonly onTick: (isTicked: boolean) => void
}

/**
 * The part of the card that holds what the confirm waits for: a name field with its label, a check box with its row, or
 * nothing, and under it the line that says what turns the confirm on (a live region). While the work runs the field is
 * read-only and the box is off, so that nothing changes under an answer in flight.
 *
 * {@link ConfirmForm} draws it between the words and the buttons.
 *
 * @param props - The confirmation, whether the gate is met, the state, the field's ref and the two handlers.
 * @returns The gate's controls, or nothing but the line for a confirmation with no gate.
 */
function GateControls({
  confirmCase,
  isMet,
  state,
  nameField,
  onType,
  onTick,
}: GateControlsProps): ReactElement | null {
  const { gate } = confirmCase
  // A confirmation with no gate has nothing to type, tick or say
  if (gate.kind === 'none') {
    return null
  }
  return (
    <>
      {/* The gate is a typed name or a ticked box */}
      {gate.kind === 'type-name' ? (
        <div className="mt-4">
          <label className={FIELD_LABEL_CLASS} htmlFor={FIELD_ID}>
            Type{' '}
            <strong className="font-mono leading-4 font-semibold">
              {gate.name}
            </strong>{' '}
            to confirm
          </label>
          <input
            aria-describedby={GATE_LINE_ID}
            autoComplete="off"
            className={FIELD_INPUT_CLASS}
            data-matched={isMet ? '' : undefined}
            id={FIELD_ID}
            onChange={(event) => {
              onType(event.currentTarget.value)
            }}
            readOnly={state.isWorking}
            ref={nameField}
            spellCheck={false}
            type="text"
            value={state.typed}
          />
        </div>
      ) : (
        <label className={TICK_ROW_CLASS}>
          <input
            aria-describedby={GATE_LINE_ID}
            checked={state.isTicked}
            className={TICK_BOX_CLASS}
            disabled={state.isWorking}
            onChange={(event) => {
              onTick(event.currentTarget.checked)
            }}
            type="checkbox"
          />
          {gate.label}
        </label>
      )}
      {/* Both lines of the gate stand in one cell, the one not said kept unseen, so that the dialog keeps its height as the box is ticked and nothing in it moves under the finger */}
      <p className={`grid ${GATE_HINT_CLASS}`} id={GATE_LINE_ID} role="status">
        {[false, true].map((met) => (
          <span
            aria-hidden={met === isMet ? undefined : true}
            className={`col-start-1 row-start-1 ${met === isMet ? '' : 'invisible'}`}
            key={String(met)}
          >
            {gateLineOf(confirmCase, met)}
          </span>
        ))}
      </p>
    </>
  )
}

/** What {@link ConfirmActions} draws. */
interface ConfirmActionsProps {
  /** The confirmation that is open. */
  readonly confirmCase: ConfirmCase
  /** Whether the reader has done what the confirmation waits for. */
  readonly isMet: boolean
  /** Whether the work runs: both buttons go off and the confirm says what is happening. */
  readonly isWorking: boolean
  /** Where the safe button's element goes. */
  readonly cancelButton: RefObject<HTMLButtonElement | null>
}

/**
 * The row of the two buttons: the safe one, which closes the dialog, and the confirm, which submits the form. Both look
 * off while the work runs and the confirm also looks off until the gate is met; they stay focusable (`aria-disabled`),
 * so that the keyboard keeps its place, and the confirm names the line that says why it is off.
 *
 * {@link ConfirmForm} draws it under the live region of the work.
 *
 * @param props - The confirmation, whether the gate is met, whether the work runs and the safe button's ref.
 * @returns The row of buttons.
 */
function ConfirmActions({
  confirmCase,
  isMet,
  isWorking,
  cancelButton,
}: ConfirmActionsProps): ReactElement {
  const isOff = !isMet || isWorking
  return (
    <div className={ACTIONS_OVER_LINE_CLASS}>
      <AlertDialog.Close
        aria-disabled={isWorking ? true : undefined}
        className={DIALOG_QUIET_BUTTON_CLASS}
        ref={cancelButton}
      >
        {confirmCase.cancelLabel}
      </AlertDialog.Close>
      <button
        aria-busy={isWorking}
        aria-describedby={isMet ? undefined : GATE_LINE_ID}
        aria-disabled={isOff ? true : undefined}
        className={
          confirmCase.tone === 'danger'
            ? DIALOG_DANGER_BUTTON_CLASS
            : DIALOG_STRONG_BUTTON_CLASS
        }
        type="submit"
      >
        {isWorking ? confirmCase.workingLabel : confirmCase.confirmLabel}
      </button>
    </div>
  )
}
