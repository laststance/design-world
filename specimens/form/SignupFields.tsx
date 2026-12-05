import { Checkbox } from '@base-ui/react/checkbox'
import { Field } from '@base-ui/react/field'
import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  FIELD_HINT_CLASS,
  FIELD_LABEL_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  CHECK_LABEL_CLASS,
  CHECKBOX_CLASS,
  FIELD_CLASS,
} from './class-names.ts'
import { errorOf } from './signup-model.ts'
import type { FieldName } from './signup-model.ts'

/** What {@link SignupTextField} draws. */
interface SignupTextFieldProps {
  /** The field: its `name` in the form, the key of its value and its error. */
  readonly field: Exclude<FieldName, 'rules'>
  /** The words of the label. */
  readonly label: string
  /** The helper line under the label: what to enter and in which shape. */
  readonly hint: string
  /** What the field holds. */
  readonly value: string
  /** What the server refused this field with, or `undefined` when it did not. */
  readonly serverError: string | undefined
  /** Whether the field is off, while the signup is on its way. */
  readonly isDisabled: boolean
  /** The browser's `type` of the input; `text` by default. */
  readonly type?: 'text' | 'email'
  /** Whether this is the field the stage's frame puts the focus on first. */
  readonly isStart?: boolean
  /** Called with the new text on each change. */
  readonly onValueChange: (value: string) => void
}

/**
 * One text field of the signup: a Base UI `Field` with its label, its helper line, its control and its error. The field
 * judges itself with {@link errorOf} when the form is submitted and again on each change after that, and shows the server's
 * refusal, if there is one, in the same place. The error is a line with an icon and the word Error, so colour is not the
 * only sign. Base UI ties the label, the helper line and the error to the control.
 *
 * The signup specimen draws one for the name, the email and the crew code.
 *
 * @param props - The field, its words, its value, the server's error and the handler of a change.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <SignupTextField field="name" hint="As on your passport." isDisabled={false} label="Full name" onValueChange={setName} serverError={undefined} value={name} />
 * ```
 */
export function SignupTextField({
  field,
  label,
  hint,
  value,
  serverError,
  isDisabled,
  type = 'text',
  isStart = false,
  onValueChange,
}: SignupTextFieldProps): ReactElement {
  const message = serverError ?? errorOf(field, value)
  return (
    <Field.Root
      className={FIELD_CLASS}
      disabled={isDisabled}
      name={field}
      validate={(fieldValue) => errorOf(field, fieldValue)}
    >
      <Field.Label className={FIELD_LABEL_CLASS}>{label}</Field.Label>
      <Field.Description className={FIELD_HINT_CLASS}>{hint}</Field.Description>
      <Field.Control
        autoComplete="off"
        className={TEXT_CONTROL_CLASS}
        data-field={field}
        data-specimen-start={isStart ? '' : undefined}
        onValueChange={onValueChange}
        type={type}
        value={value}
      />
      <Field.Error className={FIELD_ERROR_CLASS}>
        <ErrorIcon className={ERROR_ICON_CLASS} />
        <span>Error: {message ?? ''}</span>
      </Field.Error>
    </Field.Root>
  )
}

/** What {@link RulesField} draws. */
interface RulesFieldProps {
  /** Whether the rules are accepted. */
  readonly isChecked: boolean
  /** Whether the field is off, while the signup is on its way. */
  readonly isDisabled: boolean
  /** Called with the new state of the box on each change. */
  readonly onCheckedChange: (isChecked: boolean) => void
}

/**
 * The signup's last field: a Base UI checkbox inside a `Field`, so that "I accept the club rules" is required like any
 * text field. The label is a row 44 px tall and the box's target is stretched to 44 px as well.
 *
 * The signup specimen draws it after the crew code.
 *
 * @param props - Whether the box is ticked, whether it is off and the handler of a change.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <RulesField isChecked={false} isDisabled={false} onCheckedChange={setRules} />
 * ```
 */
export function RulesField({
  isChecked,
  isDisabled,
  onCheckedChange,
}: RulesFieldProps): ReactElement {
  return (
    <Field.Root
      className={FIELD_CLASS}
      disabled={isDisabled}
      name="rules"
      validate={(value) => errorOf('rules', value)}
    >
      <Field.Label className={CHECK_LABEL_CLASS}>
        <Checkbox.Root
          checked={isChecked}
          className={CHECKBOX_CLASS}
          data-field="rules"
          onCheckedChange={onCheckedChange}
        >
          <Checkbox.Indicator>
            <CheckIcon className="size-4" />
          </Checkbox.Indicator>
        </Checkbox.Root>
        I accept the club rules
      </Field.Label>
      <Field.Error className={FIELD_ERROR_CLASS}>
        <ErrorIcon className={ERROR_ICON_CLASS} />
        <span>Error: {errorOf('rules', isChecked) ?? ''}</span>
      </Field.Error>
    </Field.Root>
  )
}
