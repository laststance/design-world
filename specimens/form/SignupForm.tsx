import { Form } from '@base-ui/react/form'
import type { ReactElement } from 'react'

import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from '../shared/form-class-names.ts'
import { SpinnerIcon } from '../shared/form-icons.tsx'

import { FORM_CLASS } from './class-names.ts'
import { ErrorSummary } from './ErrorSummary.tsx'
import { TAKEN_SAMPLE, VALID_SAMPLE } from './signup-model.ts'
import { RulesField, SignupTextField } from './SignupFields.tsx'
import type { SignupControls } from './use-signup.ts'

/** What {@link SignupForm} draws. */
interface SignupFormProps {
  /** The signup's controls: its values, its state, its problems and its handlers. */
  readonly signup: SignupControls
}

/**
 * The three buttons that fill the form for the reader: a valid signup, a signup whose crew code is taken, and an empty
 * form. They stand above the form so that every state of it can be reached with a keyboard or a finger.
 *
 * {@link SignupForm} draws them; they are off while the signup is on its way.
 *
 * @param props - The signup's controls.
 * @returns The group of buttons.
 *
 * @example
 * ```tsx
 * <SampleButtons signup={signup} />
 * ```
 */
function SampleButtons({ signup }: SignupFormProps): ReactElement {
  return (
    <div
      aria-label="Sample data"
      className="flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow"
      role="group"
    >
      <button
        className={SECONDARY_BUTTON_CLASS}
        disabled={signup.isSending}
        onClick={() => {
          signup.fill(VALID_SAMPLE)
        }}
        type="button"
      >
        Fill a valid signup
      </button>
      <button
        className={SECONDARY_BUTTON_CLASS}
        disabled={signup.isSending}
        onClick={() => {
          signup.fill(TAKEN_SAMPLE)
        }}
        type="button"
      >
        Fill a taken crew code
      </button>
      <button
        className={SECONDARY_BUTTON_CLASS}
        disabled={signup.isSending}
        onClick={signup.startAgain}
        type="button"
      >
        Clear the form
      </button>
    </div>
  )
}

/**
 * The Join button: the form's one light button. While the signup is on its way it is off, shows a spinner and says
 * Joining.
 *
 * {@link SignupForm} draws it at the end of the fields.
 *
 * @param props - Whether the signup is on its way.
 * @param props.isSending - Whether the signup is on its way.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <JoinButton isSending={false} />
 * ```
 */
function JoinButton({ isSending }: { isSending: boolean }): ReactElement {
  return (
    <button
      className={PRIMARY_BUTTON_CLASS}
      data-scrolls-by-design="Join the club shows the error summary and moves focus to the first wrong field above when validation fails"
      disabled={isSending}
      type="submit"
    >
      {isSending ? <SpinnerIcon className="size-4" /> : null}
      {isSending ? 'Joining…' : 'Join the club'}
    </button>
  )
}

/**
 * The signup form: a Base UI Form with the error summary on top, the four fields and the Join button, under the
 * buttons that fill it. A press of Join with a field wrong is counted by the page and judged by each field; a correct one
 * goes to the made-up server. The server's refusals come in through the form's `errors`, so they land beside the field
 * they are about.
 *
 * {@link ClubSignup} draws it while the signup is not joined.
 *
 * @param props - The signup's controls.
 * @returns The sample buttons and the form.
 *
 * @example
 * ```tsx
 * <SignupForm signup={signup} />
 * ```
 */
export function SignupForm({ signup }: SignupFormProps): ReactElement {
  const { state, values, isSending } = signup
  return (
    <>
      <SampleButtons signup={signup} />
      <Form
        aria-busy={isSending}
        aria-labelledby="signup-heading"
        className={FORM_CLASS}
        data-phase={state.phase}
        errors={state.serverErrors}
        onFormSubmit={signup.send}
        // A press with a field wrong never reaches onFormSubmit, so the page counts it here
        onSubmitCapture={signup.noteAttempt}
        ref={signup.formRef}
      >
        {signup.problems.length > 0 ? (
          <ErrorSummary onJump={signup.focusField} problems={signup.problems} />
        ) : null}
        <SignupTextField
          field="name"
          hint="First and last name, as on your invitation."
          isDisabled={isSending}
          isStart
          label="Full name"
          onValueChange={(value) => {
            signup.update('name', value)
          }}
          serverError={state.serverErrors.name}
          value={values.name}
        />
        <SignupTextField
          field="email"
          hint="The welcome note is sent here."
          isDisabled={isSending}
          label="Email"
          onValueChange={(value) => {
            signup.update('email', value)
          }}
          serverError={state.serverErrors.email}
          type="email"
          value={values.email}
        />
        <SignupTextField
          field="crewCode"
          hint="Optional. The code on your invitation: 4 to 8 letters."
          isDisabled={isSending}
          label="Crew code"
          onValueChange={(value) => {
            signup.update('crewCode', value)
          }}
          serverError={state.serverErrors.crewCode}
          value={values.crewCode}
        />
        <RulesField
          isChecked={values.rules}
          isDisabled={isSending}
          onCheckedChange={(isChecked) => {
            signup.update('rules', isChecked)
          }}
        />
        <div>
          <JoinButton isSending={isSending} />
        </div>
      </Form>
    </>
  )
}
