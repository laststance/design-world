import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { focusField, focusSignedIn } from './auth-dom.ts'
import {
  FORM_FIELDS,
  authenticationReducer,
  initialAuthState,
} from './authentication-model.ts'
import type { FormId } from './authentication-model.ts'
import { FORMS_GRID_CLASS } from './class-names.ts'
import { AllowedForm, BlockedForm, CodeForm } from './SignInForms.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Accessible authentication, Three forms: three pretend sign-in forms side by side (stacked on a phone). Form A cancels
 * paste in the password and the puzzle answer and sets a number puzzle; form B takes paste, carries the autocomplete
 * tokens a browser reads and has a Show password button; form C takes a one-time code whole into one field and asks the
 * pretend device for a new one. Paste into any field with Ctrl+V or Command+V, or press Paste a sample, and the field's
 * live region says in words whether the paste was accepted or blocked and why. Each form has a live region for what Sign
 * in or Send a new code did, a line about what a browser or a password manager can do there, and a state name. Nothing is
 * sent anywhere. A key under the forms names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `accessible-authentication--three-forms`. The state a specimen starts in makes no difference here, so it takes no
 * props.
 *
 * @returns The fake application with its three forms and its key.
 *
 * @example
 * ```tsx
 * <AccessibleAuthentication />
 * ```
 */
export default function AccessibleAuthentication(): ReactElement {
  const [state, dispatch] = useReducer(
    authenticationReducer,
    undefined,
    initialAuthState,
  )
  const rootRef = useRef<HTMLDivElement>(null)

  const submit = (form: FormId): void => {
    // The signed-in panel is drawn before focus goes to it, because the button that held focus is gone with the form
    flushSync(() => {
      dispatch({ type: 'submit', form })
    })
    focusSignedIn(rootRef.current, form)
  }

  const reset = (form: FormId): void => {
    // The form is drawn again before focus goes to its first field
    flushSync(() => {
      dispatch({ type: 'reset', form })
    })
    const [first] = FORM_FIELDS[form]
    // A form with no field has nowhere to send focus
    if (first !== undefined) {
      focusField(rootRef.current, first)
    }
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <header className="flex max-w-3xl flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Three ways to sign in
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Three pretend forms of a made-up app. Nothing is sent. Paste into
            each field with Ctrl+V or Command+V, or press Paste a sample, and
            read what the field says. The forms show what a person meets; the
            criterion&apos;s own words, at the source named on the entry page,
            say when a test is allowed.
          </p>
        </header>
        <div className={FORMS_GRID_CLASS}>
          <BlockedForm
            dispatch={dispatch}
            onReset={reset}
            onSubmit={submit}
            state={state}
          />
          <AllowedForm
            dispatch={dispatch}
            onReset={reset}
            onSubmit={submit}
            state={state}
          />
          <CodeForm
            dispatch={dispatch}
            onReset={reset}
            onSubmit={submit}
            state={state}
          />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
