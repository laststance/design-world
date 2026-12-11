import { useReducer } from 'react'
import type { ReactElement, SyntheticEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  ERROR_ICON_CLASS,
  FIELD_LABEL_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { FormButton } from '../shared/FormButton.tsx'
import { ReservedLines } from '../shared/ReservedLines.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  CARD_CLASS,
  CARD_HEADING_CLASS,
  CARD_LEAD_CLASS,
  EMAIL_BOX_CLASS,
  FILL_ROW_CLASS,
  FIXED_LINE_CLASS,
  HINT_LINE_CLASS,
  PAGE_LINE_CLASS,
} from './bubble-class-names.ts'
import { InfoIcon, TickIcon } from './bubble-icons.tsx'
import {
  bubbleReducer,
  HINT_WORDS,
  initialBubbleState,
  reservedProblemWords,
  spokenWords,
} from './bubble-model.ts'
import { BUBBLE_STATES, BUBBLE_STATES_INTRO } from './bubble-states.tsx'

/** A made-up address with no @, which the first fill button types. */
const WRONG_ADDRESS = 'alder.brindle'

/** A made-up address of the right shape, on the domain that is kept for examples. */
const GOOD_ADDRESS = 'alder@example.com'

/** What the page's line says once the address is right. */
const FIXED_WORDS = 'Fixed: the address looks right.'

/**
 * Every sentence the page's line can say, so that the line keeps the room of the longest and a press moves nothing under
 * it. The longest is the hint, which fills the room at rest.
 */
const LINE_SENTENCES: readonly string[] = [
  HINT_WORDS,
  ...reservedProblemWords(WRONG_ADDRESS),
  FIXED_WORDS,
]

/**
 * Browser validation bubble: a made-up sign-in card whose email box is a real `type="email"` with `required` inside a
 * real form, and nothing else. A send with a wrong or empty value is refused by the browser itself, which moves the focus
 * to the box and draws its own bubble. That bubble is no part of the page, so the card also says the same thing in a line
 * of its own under the box (tied to it, with an icon and words), and the box takes the browser's `:user-invalid` look.
 * Nothing is sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `error-message--browser-validation-bubble`. The state a specimen starts in makes no difference here, so it takes no
 * props.
 *
 * @returns The page with the card, the buttons that fill the box and the key of states.
 *
 * @example
 * ```tsx
 * <BrowserBubble />
 * ```
 */
export default function BrowserBubble(): ReactElement {
  const [state, dispatch] = useReducer(
    bubbleReducer,
    undefined,
    initialBubbleState,
  )
  const hasProblem = state.phase === 'rejected' && state.problem !== ''
  const isHinting = !hasProblem && state.phase !== 'fixed'
  // The box is described by the line under it that says something about the address: the error, or the hint
  const describedBy = hasProblem
    ? 'email-problem'
    : isHinting
      ? 'email-hint'
      : undefined

  const send = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'sent' })
  }

  return (
    <AppScreen>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <form
          aria-labelledby="sign-in-heading"
          className={CARD_CLASS}
          onSubmit={send}
        >
          <h1 className={CARD_HEADING_CLASS} id="sign-in-heading">
            Sign in
          </h1>
          <p className={CARD_LEAD_CLASS}>
            Press Log in with a wrong address. The browser draws its own bubble
            under the box; the line under the box says the same in the page's
            words.
          </p>
          <div className="grid gap-2">
            <label className={FIELD_LABEL_CLASS} htmlFor="email">
              Email address
            </label>
            <input
              aria-describedby={describedBy}
              aria-invalid={hasProblem ? true : undefined}
              autoComplete="email"
              className={`${TEXT_CONTROL_CLASS} ${EMAIL_BOX_CLASS}`}
              data-specimen-start=""
              id="email"
              name="email"
              onChange={(event) => {
                dispatch({
                  type: 'changed',
                  value: event.currentTarget.value,
                  flags: {
                    valueMissing: event.currentTarget.validity.valueMissing,
                    typeMismatch: event.currentTarget.validity.typeMismatch,
                  },
                })
              }}
              onInvalid={(event) => {
                dispatch({
                  type: 'rejected',
                  value: event.currentTarget.value,
                  flags: {
                    valueMissing: event.currentTarget.validity.valueMissing,
                    typeMismatch: event.currentTarget.validity.typeMismatch,
                  },
                })
              }}
              required
              type="email"
              value={state.value}
            />
            {/* The page's own line: it stands where a reader can come back to it after the bubble is gone, in a room that is kept for the longest sentence it can say */}
            <ReservedLines lines={[LINE_SENTENCES]}>
              {/* While nothing is wrong the hint stands in the room; an error or the fixed line takes its place */}
              {isHinting ? (
                <p className={HINT_LINE_CLASS} id="email-hint">
                  <InfoIcon className={ERROR_ICON_CLASS} />
                  <span>{HINT_WORDS}</span>
                </p>
              ) : null}
              {hasProblem ? (
                <p className={PAGE_LINE_CLASS} id="email-problem">
                  <ErrorIcon className={ERROR_ICON_CLASS} />
                  <span>{state.problem}</span>
                </p>
              ) : null}
              {state.phase === 'fixed' ? (
                <p className={FIXED_LINE_CLASS}>
                  <TickIcon className={ERROR_ICON_CLASS} />
                  <span>{FIXED_WORDS}</span>
                </p>
              ) : null}
            </ReservedLines>
          </div>
          <FormButton type="submit" variant="primary">
            Log in
          </FormButton>
          <div className={FILL_ROW_CLASS}>
            <FormButton
              onClick={() => {
                dispatch({
                  type: 'changed',
                  value: WRONG_ADDRESS,
                  flags: { valueMissing: false, typeMismatch: true },
                })
              }}
              variant="secondary"
            >
              Type a wrong address
            </FormButton>
            <FormButton
              onClick={() => {
                dispatch({
                  type: 'changed',
                  value: GOOD_ADDRESS,
                  flags: { valueMissing: false, typeMismatch: false },
                })
              }}
              variant="secondary"
            >
              Type a good address
            </FormButton>
          </div>
          <p className={STATUS_LINE_CLASS}>
            <span className={STATUS_LABEL_CLASS}>Said aloud: </span>
            <span role="status">{spokenWords(state.phase)}</span>
          </p>
        </form>
        <StateKeyList intro={BUBBLE_STATES_INTRO} states={BUBBLE_STATES} />
      </div>
    </AppScreen>
  )
}
