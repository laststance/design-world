import { Field } from '@base-ui/react/field'
import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'

import { emailError, passwordError } from './providers-model.ts'
import type { EmailFormState } from './providers-model.ts'
import {
  DIALOG_BOX_CLASS,
  DIALOG_ERROR_ROOM_CLASS,
  DIALOG_FIELD_CLASS,
  FORGOT_BUTTON_CLASS,
  FORGOT_ROW_CLASS,
  LOG_IN_BUTTON_CLASS,
} from './social-class-names.ts'

/** What {@link EmailFields} draws. */
interface EmailFieldsProps {
  /** The form as it is. */
  readonly form: EmailFormState
  /** Called with the box and its new text on each change. */
  readonly onType: (field: 'email' | 'password', value: string) => void
  /** Called when the reader presses the forgotten-password button. */
  readonly onForgot: () => void
}

/**
 * The email route of the dialog: an email box, a password box, a forgotten-password button at the end of its row and
 * the one coloured button of the dialog. Each box has a label that only a screen reader sees, since the placeholder
 * says the same in words, and its error stands beneath it with a cross and the word Error.
 *
 * The providers dialog draws it under its divider.
 *
 * @param props - The form, what a change does and what the forgotten-password button does.
 * @returns The fields and their buttons.
 *
 * @example
 * ```tsx
 * <EmailFields form={form} onForgot={forgot} onType={type} />
 * ```
 */
export function EmailFields({
  form,
  onType,
  onForgot,
}: EmailFieldsProps): ReactElement {
  const emailMessage = form.wasTried ? emailError(form.email) : undefined
  const passwordMessage = form.wasTried
    ? passwordError(form.password)
    : undefined
  return (
    <>
      <Field.Root
        className={DIALOG_FIELD_CLASS}
        invalid={emailMessage !== undefined}
        name="email"
      >
        <Field.Label className="sr-only">Email</Field.Label>
        <Field.Control
          autoComplete="email"
          className={DIALOG_BOX_CLASS}
          inputMode="email"
          onValueChange={(value) => {
            onType('email', value)
          }}
          placeholder="Email"
          type="email"
          value={form.email}
        />
        {/* The error's room is reserved, so that Log in stays where it was pressed */}
        <div className={DIALOG_ERROR_ROOM_CLASS}>
          <Field.Error
            className={FIELD_ERROR_CLASS}
            match={emailMessage !== undefined}
          >
            <ErrorIcon className={ERROR_ICON_CLASS} />
            <span>Error: {emailMessage ?? ''}</span>
          </Field.Error>
        </div>
      </Field.Root>
      <Field.Root
        className={DIALOG_FIELD_CLASS}
        invalid={passwordMessage !== undefined}
        name="password"
      >
        <Field.Label className="sr-only">Password</Field.Label>
        <Field.Control
          autoComplete="current-password"
          className={DIALOG_BOX_CLASS}
          onValueChange={(value) => {
            onType('password', value)
          }}
          placeholder="Password"
          type="password"
          value={form.password}
        />
        {/* The error's room is reserved, so that Log in stays where it was pressed */}
        <div className={DIALOG_ERROR_ROOM_CLASS}>
          <Field.Error
            className={FIELD_ERROR_CLASS}
            match={passwordMessage !== undefined}
          >
            <ErrorIcon className={ERROR_ICON_CLASS} />
            <span>Error: {passwordMessage ?? ''}</span>
          </Field.Error>
        </div>
      </Field.Root>
      <div className={FORGOT_ROW_CLASS}>
        <button
          className={FORGOT_BUTTON_CLASS}
          onClick={onForgot}
          type="button"
        >
          Forgot password?
        </button>
      </div>
      <button className={LOG_IN_BUTTON_CLASS} type="submit">
        Log in
      </button>
    </>
  )
}
