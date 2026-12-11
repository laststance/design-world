import { useReducer, useRef } from 'react'
import type { ReactElement, SubmitEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/form-class-names.ts'

import {
  BRAND_CLASS,
  HEADING_CLASS,
  LEAD_CLASS,
  PAGE_CLASS,
  ROUTES_CLASS,
  ROUTE_CLASS,
  SAMPLE_FILL_CLASS,
  SIGN_IN_BUTTON_CLASS,
} from './credential-class-names.ts'
import { RouteChevronIcon } from './credential-icons.tsx'
import {
  FIELD_ORDER,
  INITIAL_CREDENTIALS,
  credentialReducer,
  isAcceptable,
  statusSentencesOf,
  wrongFields,
} from './credential-model.ts'
import type { CredentialField } from './credential-model.ts'
import { CredentialBlock } from './CredentialBlock.tsx'
import { CredentialKey } from './CredentialKey.tsx'

/** The two routes for a forgotten password, as rows. */
const RECOVERY_ROUTES = [
  'Forgot your password',
  'Get a reset code by post',
] as const

/**
 * Sign-in page, Credential blocks on a phone: a made-up credit union's sign-in as three ruled blocks, each a branch
 * code, an account number or a password with its Required badge, its rules written above the box and its own error
 * beneath. The password box has a Show control inside it, and the account and password boxes have a button that opens
 * an on-page keypad of digits. Two recovery routes stand as rows under the Sign in button. A live line says each step in
 * words. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `sign-in-page--credential-blocks-on-a-phone`. The state a specimen starts in makes no difference here, so it takes
 * no props.
 *
 * @returns The phone-width page with the blocks, the sign-in button, the routes and the key of states.
 *
 * @example
 * ```tsx
 * <CredentialBlocks />
 * ```
 */
export default function CredentialBlocks(): ReactElement {
  const [state, dispatch] = useReducer(credentialReducer, INITIAL_CREDENTIALS)
  const boxes = useRef(new Map<CredentialField, HTMLInputElement>())

  /**
   * Tries to sign in: the page judges every box, and the focus goes to the first box that is wrong.
   *
   * @param event - The form's submit event.
   */
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault()
    dispatch({ type: 'submit' })
    const [firstWrong] = wrongFields(state.values)
    // A wrong box takes the focus, so that its error is where the reader looks
    if (firstWrong !== undefined) {
      boxes.current.get(firstWrong)?.focus()
    }
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <p className={BRAND_CLASS}>
          <svg
            aria-hidden="true"
            className="size-6 shrink-0"
            viewBox="0 0 24 24"
          >
            <rect fill="#e5e5e5" height="20" rx="6" width="20" x="2" y="2" />
            <path
              d="M7 17l5-10 5 10M9 13.5h6"
              fill="none"
              stroke="#0a0a0a"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
          Alderfold Credit
        </p>
        <h1 className={HEADING_CLASS}>Sign in to online banking</h1>
        <p className={LEAD_CLASS}>
          Your branch code and account number are printed on your card.
        </p>
        <form noValidate onSubmit={submit}>
          {FIELD_ORDER.map((field) => (
            <CredentialBlock
              boxRef={(element) => {
                // The page keeps each box, so that a wrong one can take the focus
                if (element === null) {
                  boxes.current.delete(field)
                } else {
                  boxes.current.set(field, element)
                }
              }}
              field={field}
              isKeypadOpen={state.keypadFor === field}
              isRevealed={state.isRevealed}
              isWrong={
                state.wasTried && !isAcceptable(field, state.values[field])
              }
              key={field}
              onCloseKeypad={() => {
                dispatch({ type: 'closeKeypad' })
              }}
              onKey={(key) => {
                dispatch({ type: 'key', key })
              }}
              onKeypad={() => {
                dispatch({ type: 'keypad', field })
              }}
              onReveal={() => {
                dispatch({ type: 'reveal' })
              }}
              onValueChange={(value) => {
                dispatch({ type: 'type', field, value })
              }}
              value={state.values[field]}
            />
          ))}
          <button
            className={SIGN_IN_BUTTON_CLASS}
            data-scrolls-by-design="Sign in moves focus to the first wrong credential field above when validation fails"
            type="submit"
          >
            Sign in
          </button>
        </form>
        <div className={ROUTES_CLASS}>
          {RECOVERY_ROUTES.map((route) => (
            <button
              className={ROUTE_CLASS}
              key={route}
              onClick={() => {
                dispatch({ type: 'recover', route })
              }}
              type="button"
            >
              <RouteChevronIcon />
              {route}
            </button>
          ))}
        </div>
        {/* The line lies in one cell over an invisible copy of each sentence it can say, so it keeps the longest's room */}
        <div className="mt-5 grid">
          {statusSentencesOf(RECOVERY_ROUTES).map((sentence) => (
            <span
              aria-hidden="true"
              className={`${STATUS_LINE_CLASS} invisible col-start-1 row-start-1 tabular-nums before:font-medium before:content-['Last_step:_'] after:content-[attr(data-sentence)]`}
              data-sentence={sentence}
              key={sentence}
            />
          ))}
          <p className={`${STATUS_LINE_CLASS} col-start-1 row-start-1`}>
            <span className={STATUS_LABEL_CLASS}>Last step: </span>
            <span className="tabular-nums" role="status">
              {state.message}
            </span>
          </p>
        </div>
        <button
          className={`${SAMPLE_FILL_CLASS} mt-3`}
          onClick={() => {
            dispatch({ type: 'fill' })
          }}
          type="button"
        >
          Fill sample details
        </button>
        <div className="mt-8">
          <CredentialKey />
        </div>
      </div>
    </AppScreen>
  )
}
