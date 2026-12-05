import type { Dispatch, ReactElement } from 'react'

import { DEVICE_NAME, currentCodeOf } from './authentication-model.ts'
import type { AuthAction, AuthState, FormId } from './authentication-model.ts'
import {
  BUTTON_CLASS,
  DEVICE_CLASS,
  DEVICE_CODE_CLASS,
  LINK_BUTTON_CLASS,
  PUZZLE_CLASS,
} from './class-names.ts'
import { FormCard } from './FormCard.tsx'
import { PasteField, bindField } from './PasteField.tsx'

/** What every form of the page takes. */
interface SignInFormProps {
  /** The page's state. */
  readonly state: AuthState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<AuthAction>
  /** Called with the form's id when it is submitted. */
  readonly onSubmit: (form: FormId) => void
  /** Called with the form's id when Start again is pressed. */
  readonly onReset: (form: FormId) => void
}

/**
 * Form A: the sign-in that blocks paste and sets a puzzle. The password and the puzzle answer cancel a paste, the fields
 * say `autocomplete=off`, and a number puzzle has to be solved before the form lets the person in.
 *
 * The specimen draws it first, on the left.
 *
 * @param props - The state, the dispatch and the handlers.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <BlockedForm dispatch={dispatch} onReset={reset} onSubmit={submit} state={state} />
 * ```
 */
export function BlockedForm({
  state,
  dispatch,
  onSubmit,
  onReset,
}: SignInFormProps): ReactElement {
  return (
    <FormCard
      form="blocked"
      onReset={() => {
        onReset('blocked')
      }}
      onSubmit={() => {
        onSubmit('blocked')
      }}
      state={state}
      submitLabel="Sign in"
    >
      <PasteField
        {...bindField(state, dispatch, 'blocked-email')}
        statusId="blocked-status"
        type="email"
      />
      <PasteField
        {...bindField(state, dispatch, 'blocked-password')}
        statusId="blocked-status"
        type="password"
      />
      <div>
        <p className={PUZZLE_CLASS}>
          Prove you are human: 4, 8, 12, … which number comes next?
        </p>
        <div className="mt-3">
          <PasteField
            {...bindField(state, dispatch, 'blocked-puzzle')}
            inputMode="numeric"
            statusId="blocked-status"
            type="text"
          />
        </div>
      </div>
    </FormCard>
  )
}

/**
 * Form B: the sign-in that takes paste. The fields carry the `username` and `current-password` tokens, nothing cancels a
 * paste, and a Show password button turns the dots into text so that a person can check what was pasted or typed.
 *
 * The specimen draws it second, in the middle.
 *
 * @param props - The state, the dispatch and the handlers.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <AllowedForm dispatch={dispatch} onReset={reset} onSubmit={submit} state={state} />
 * ```
 */
export function AllowedForm({
  state,
  dispatch,
  onSubmit,
  onReset,
}: SignInFormProps): ReactElement {
  return (
    <FormCard
      form="allowed"
      onReset={() => {
        onReset('allowed')
      }}
      onSubmit={() => {
        onSubmit('allowed')
      }}
      state={state}
      submitLabel="Sign in"
    >
      <PasteField
        {...bindField(state, dispatch, 'allowed-email')}
        statusId="allowed-status"
        type="email"
      />
      <PasteField
        {...bindField(state, dispatch, 'allowed-password')}
        extraAction={
          <button
            aria-pressed={state.isPasswordShown}
            className={BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'toggle-password' })
            }}
            type="button"
          >
            Show password
          </button>
        }
        statusId="allowed-status"
        type={state.isPasswordShown ? 'text' : 'password'}
      />
    </FormCard>
  )
}

/**
 * Form C: the sign-in with a one-time code. A pretend device shows the code, the field carries the `one-time-code` token
 * and takes the whole code in one go, and a button that looks like a link asks the device for a new code, which makes the
 * old one useless.
 *
 * The specimen draws it third, on the right.
 *
 * @param props - The state, the dispatch and the handlers.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <CodeForm dispatch={dispatch} onReset={reset} onSubmit={submit} state={state} />
 * ```
 */
export function CodeForm({
  state,
  dispatch,
  onSubmit,
  onReset,
}: SignInFormProps): ReactElement {
  return (
    <FormCard
      form="code"
      onReset={() => {
        onReset('code')
      }}
      onSubmit={() => {
        onSubmit('code')
      }}
      state={state}
      submitLabel="Sign in with the code"
    >
      <div className={DEVICE_CLASS}>
        <p>A pretend device called {DEVICE_NAME} shows this code:</p>
        <p className={DEVICE_CODE_CLASS} data-device-code="">
          {currentCodeOf(state)}
        </p>
      </div>
      <PasteField
        {...bindField(state, dispatch, 'code-code')}
        inputMode="numeric"
        statusId="code-status"
        type="text"
      />
      <div>
        <button
          className={LINK_BUTTON_CLASS}
          onClick={() => {
            dispatch({ type: 'resend' })
          }}
          type="button"
        >
          Send a new code
        </button>
      </div>
    </FormCard>
  )
}
