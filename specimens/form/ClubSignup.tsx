import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  GROUP_HEADING_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/form-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { SignupForm } from './SignupForm.tsx'
import { useSignup } from './use-signup.ts'
import { Welcome } from './Welcome.tsx'

/**
 * Form, Club signup: a made-up rowing club's signup, built from a Base UI Form with Field parts. Pressing Join with a
 * field wrong lists the errors in a box above the form, puts an error beside each field, and moves the focus to the
 * first field that is wrong. A correct signup goes to a made-up server: while it answers the fields and the button are
 * off and the button says it is sending; the server refuses a crew code it has already given out, which lands beside
 * that field as well; a signup it takes replaces the form with a welcome. A live status line says each step in words.
 * Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `form--club-signup`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the signup, the sample buttons, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <ClubSignup />
 * ```
 */
export default function ClubSignup(): ReactElement {
  const signup = useSignup()
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Press Join with the fields empty, then fix them. The sample buttons fill the form for you. Nothing is saved or sent."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Club signup"
      >
        <h2 className={GROUP_HEADING_CLASS} id="signup-heading">
          Join Harbour Rowing Club
        </h2>
        {signup.state.phase === 'joined' ? (
          <Welcome signup={signup} />
        ) : (
          <SignupForm signup={signup} />
        )}
        <p className={STATUS_LINE_CLASS}>
          <span className={STATUS_LABEL_CLASS}>Last step: </span>
          <span role="status">{signup.state.message}</span>
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
