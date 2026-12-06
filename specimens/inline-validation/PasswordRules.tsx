import { Field } from '@base-ui/react/field'
import { useReducer, useRef } from 'react'
import type { ReactElement, SyntheticEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  FIELD_LABEL_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { FormButton } from '../shared/FormButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  BOX_PADDING_CLASS,
  BOX_WRAPPER_CLASS,
  CARD_CLASS,
  CARD_HEADING_CLASS,
  REVEAL_BUTTON_CLASS,
  REVEAL_ICON_CLASS,
  RULE_LIST_CLASS,
} from './class-names.ts'
import { EyeIcon } from './EyeIcon.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  initialPasswordState,
  metRules,
  passwordReducer,
  RULES,
  ruleStatuses,
} from './password-rules.ts'
import { RuleRows } from './RuleRows.tsx'

/**
 * Password rule checklist: a made-up "Create a password" card whose rules stand under the box from the start. Each rule
 * has its own mark that switches on as the typed value meets it. A rule that is not met is only waiting while the reader
 * types, and shows as failed once they have left a box that has something in it or tried to send it. The eye inside the
 * box is a real button that shows or hides the characters, and a paste is never blocked. A polite status line speaks only
 * where something is worth saying (all rules met, a rule no longer met, a failure on leaving, a send), never on a key.
 * Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `inline-validation--password-rule-checklist`. The state a specimen starts in makes no difference here, so it takes
 * no props.
 *
 * @returns The page with the card and the key of states.
 *
 * @example
 * ```tsx
 * <PasswordRules />
 * ```
 */
export default function PasswordRules(): ReactElement {
  const [state, dispatch] = useReducer(
    passwordReducer,
    undefined,
    initialPasswordState,
  )
  const boxRef = useRef<HTMLInputElement>(null)
  const results = metRules(state.value)
  const statuses = ruleStatuses(results, state.showFailures)
  const hasFailure = RULES.some((rule) => statuses[rule.id] === 'failed')

  const send = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'submit' })
    // A send that fails puts the reader back in the box, where the rules that failed are
    if (!RULES.every((rule) => results[rule.id])) {
      boxRef.current?.focus()
    }
  }

  return (
    <AppScreen>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <form
          aria-labelledby="password-heading"
          className={CARD_CLASS}
          noValidate
          onSubmit={send}
        >
          <h1 className={CARD_HEADING_CLASS} id="password-heading">
            Create a password
          </h1>
          <Field.Root
            className="grid gap-2"
            invalid={hasFailure}
            name="password"
          >
            <Field.Label className={FIELD_LABEL_CLASS}>Password</Field.Label>
            <div
              className={BOX_WRAPPER_CLASS}
              onBlur={(event) => {
                const nextFocus = event.relatedTarget
                const staysInBox =
                  nextFocus instanceof Node &&
                  event.currentTarget.contains(nextFocus)
                // The focus going from the box to the eye, or back, is not leaving: only a real exit counts
                if (!staysInBox) {
                  dispatch({ type: 'left' })
                }
              }}
            >
              <Field.Control
                autoComplete="new-password"
                className={`${TEXT_CONTROL_CLASS} ${BOX_PADDING_CLASS}`}
                data-specimen-start=""
                onValueChange={(value) => {
                  dispatch({ type: 'changed', value })
                }}
                ref={boxRef}
                type={state.isRevealed ? 'text' : 'password'}
                value={state.value}
              />
              <button
                aria-pressed={state.isRevealed}
                className={REVEAL_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'toggle-reveal' })
                }}
                onPointerDown={(event) => {
                  // The eye does not take the focus from the box, so pressing it is not leaving the box
                  event.preventDefault()
                }}
                type="button"
              >
                <EyeIcon
                  className={REVEAL_ICON_CLASS}
                  isStruck={!state.isRevealed}
                />
                <span className="sr-only">Show password</span>
              </button>
            </div>
            {/* The rules describe the box: read when it takes focus, never announced on a key */}
            <Field.Description
              className={RULE_LIST_CLASS}
              data-rules=""
              render={<ul />}
            >
              <RuleRows statuses={statuses} />
            </Field.Description>
          </Field.Root>
          <FormButton type="submit" variant="primary">
            Set password
          </FormButton>
          <p className={STATUS_LINE_CLASS}>
            <span className={STATUS_LABEL_CLASS}>Said aloud: </span>
            <span role="status">{state.announcement}</span>
          </p>
        </form>
        <StateKeyList
          intro={STATES_INTRO}
          layout="samples-above"
          states={NAMED_STATES}
        />
      </div>
    </AppScreen>
  )
}
