import type { ReactElement } from 'react'

import { SECONDARY_BUTTON_CLASS } from '../shared/form-class-names.ts'

import { SUCCESS_CLASS, SUCCESS_TITLE_CLASS } from './class-names.ts'
import type { SignupControls } from './use-signup.ts'

/** What {@link Welcome} draws. */
interface WelcomeProps {
  /** The signup's controls: its values, its state, the welcome's ref and Start again. */
  readonly signup: Pick<
    SignupControls,
    'state' | 'values' | 'welcomeRef' | 'startAgain'
  >
}

/**
 * The welcome that replaces the form once the club has taken the signup: the reader's first name, the member number
 * the server gave and the address the welcome note goes to, with a button to start again. Its heading takes the focus
 * the moment it appears.
 *
 * {@link ClubSignup} draws it in place of the form while the signup is joined.
 *
 * @param props - The signup's controls.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <Welcome signup={signup} />
 * ```
 */
export function Welcome({ signup }: WelcomeProps): ReactElement {
  const { state, values } = signup
  return (
    <section
      aria-labelledby="welcome-heading"
      className={SUCCESS_CLASS}
      data-phase="joined"
    >
      <h3
        className={SUCCESS_TITLE_CLASS}
        id="welcome-heading"
        ref={signup.welcomeRef}
        tabIndex={-1}
      >
        {`Welcome aboard, ${values.name.trim().split(/\s+/u)[0] ?? ''}`}
      </h3>
      <p className="text-sm text-neutral-100">
        {`Your member number is ${state.memberNumber ?? ''}. A welcome note is on its way to ${values.email.trim()}.`}
      </p>
      <div>
        <button
          className={SECONDARY_BUTTON_CLASS}
          onClick={signup.startAgain}
          type="button"
        >
          Start again
        </button>
      </div>
    </section>
  )
}
