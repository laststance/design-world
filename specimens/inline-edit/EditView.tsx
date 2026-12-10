import { Input } from '@base-ui/react/input'
import type { ReactElement } from 'react'

import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { SpinnerIcon } from '../shared/form-icons.tsx'
import { CheckIcon, CrossMarkIcon } from '../shared/popup-icons.tsx'

import {
  BUTTON_WORD_CLASS,
  CANCEL_ICON_CLASS,
  EDIT_BOX_CLASS,
  EDIT_BUTTONS_CLASS,
  EDIT_INPUT_CLASS,
} from './class-names.ts'
import type { InlineEditControls } from './use-inline-edit.ts'

/** What {@link EditView} draws. */
interface EditViewProps {
  /** The row's controls: its state, refs and handlers. */
  readonly edit: InlineEditControls
  /** The id of the row's label, which names the input. */
  readonly labelId: string
  /** The id of the hint line, which describes the input while nothing is wrong. */
  readonly hintId: string
  /** The id of the error line, which describes the input while something is wrong. */
  readonly errorId: string
}

/**
 * Stops a press on a button from taking the focus off the input first. Without it the input would blur, and a blur
 * keeps the change before the button is pressed: Cancel would save.
 *
 * {@link EditView} gives it to Save and Cancel as `onMouseDown`.
 *
 * @param event - The press.
 * @param event.preventDefault - Keeps the browser from moving the focus to the button.
 */
function keepInputFocused(event: { preventDefault: () => void }): void {
  event.preventDefault()
}

/**
 * The edit view of a value: the input in the place of the text, with Save and Cancel beside it on the same line, so that
 * the row is as tall open as at rest and nothing under it moves (a phone shows the two by their marks, a check and a
 * cross of one stroke, and names them in words to assistive technology). Nothing is drawn under the input: an error
 * takes the place of the hint, and the row's status line says Saving. While the value is on its way to the server the
 * input is read-only and keeps the focus, a spinner turns in Save where its check stands, and the buttons are off. A
 * value that is not allowed marks the input invalid. The box is marked as the specimen's own overlay while it is open,
 * so that Escape closes the edit and does not leave the specimen.
 *
 * {@link InlineEditRow} draws it while the row is open.
 *
 * @param props - The row's controls and the ids of its label, hint and error.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <EditView edit={edit} errorId="e" hintId="h" labelId="l" />
 * ```
 */
export function EditView({
  edit,
  labelId,
  hintId,
  errorId,
}: EditViewProps): ReactElement {
  const { state } = edit
  const isSaving = state.phase === 'saving'
  const hasError = state.error !== null
  return (
    <div
      className={EDIT_BOX_CLASS}
      data-open=""
      data-specimen-overlay=""
      ref={edit.editBoxRef}
    >
      <Input
        aria-describedby={hasError ? errorId : hintId}
        aria-invalid={hasError ? true : undefined}
        aria-labelledby={labelId}
        autoComplete="off"
        className={`${TEXT_CONTROL_CLASS} ${EDIT_INPUT_CLASS}`}
        data-invalid={hasError ? '' : undefined}
        onBlur={edit.leaveInput}
        onKeyDown={edit.pressKey}
        onValueChange={edit.change}
        readOnly={isSaving}
        ref={edit.inputRef}
        value={state.draft}
      />
      <div className={EDIT_BUTTONS_CLASS}>
        <button
          className={PRIMARY_BUTTON_CLASS}
          disabled={isSaving}
          onClick={edit.commitFromKeyboard}
          onMouseDown={keepInputFocused}
          type="button"
        >
          {/* A save on its way turns a spinner where the check stands, at the check's size, so Save keeps its width */}
          {isSaving ? (
            <SpinnerIcon className="size-4" />
          ) : (
            <CheckIcon className="size-4" />
          )}
          <span className={BUTTON_WORD_CLASS}>Save</span>
        </button>
        <button
          className={SECONDARY_BUTTON_CLASS}
          disabled={isSaving}
          onClick={edit.cancelFromKeyboard}
          onMouseDown={keepInputFocused}
          type="button"
        >
          <CrossMarkIcon className={CANCEL_ICON_CLASS} />
          <span className={BUTTON_WORD_CLASS}>Cancel</span>
        </button>
      </div>
    </div>
  )
}
