import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

import {
  emptySignup,
  FIELD_ORDER,
  initialSignupState,
  listProblems,
  sendSignup,
  signupReducer,
  validateSignup,
} from './signup-model.ts'
import type {
  FieldName,
  Problem,
  SignupState,
  SignupValues,
} from './signup-model.ts'

/** What {@link useSignup} gives the page that draws the signup. */
export interface SignupControls {
  /** Where the signup stands: its phase, its refusals, its member number and the status line's sentence. */
  readonly state: SignupState
  /** What the reader has entered. */
  readonly values: SignupValues
  /** The problems the error summary lists; none until the button was pressed with a field wrong. */
  readonly problems: readonly Problem[]
  /** Whether the signup is on its way to the server, which turns the fields and the button off. */
  readonly isSending: boolean
  /** The form, so that a field can be found inside it. */
  readonly formRef: RefObject<HTMLFormElement | null>
  /** The welcome's heading, which takes the focus when the form gives way to it. */
  readonly welcomeRef: RefObject<HTMLHeadingElement | null>
  /** Puts the focus on the control of a field. */
  readonly focusField: (field: FieldName) => void
  /** Takes a new value of one field and forgets the server's refusal of it. */
  readonly update: (field: FieldName, value: string | boolean) => void
  /** Replaces every value at once, for the sample buttons. */
  readonly fill: (values: SignupValues) => void
  /** Sends the signup to the made-up server, once the form has passed its own rules. */
  readonly send: () => void
  /** Counts a press of Join made with a field wrong, which never reaches {@link SignupControls.send}. */
  readonly noteAttempt: () => void
  /** Clears the form and starts again. */
  readonly startAgain: () => void
}

/**
 * Keeps the state of the club signup: its values, its phase, what the server refused, and the two places where the
 * focus is put (the welcome when the form gives way, the first field after Start again).
 *
 * {@link ClubSignup} calls it once and hands the result to the parts it draws.
 *
 * @returns The state, the values, the problems and the handlers.
 *
 * @example
 * ```tsx
 * const signup = useSignup()
 * ```
 */
export function useSignup(): SignupControls {
  const [state, dispatch] = useReducer(
    signupReducer,
    undefined,
    initialSignupState,
  )
  const [values, setValues] = useState<SignupValues>(emptySignup)
  const formRef = useRef<HTMLFormElement>(null)
  const welcomeRef = useRef<HTMLHeadingElement>(null)

  const focusField = useCallback((field: FieldName): void => {
    formRef.current
      ?.querySelector<HTMLElement>(`[data-field="${field}"]`)
      ?.focus()
  }, [])

  // The welcome takes the focus when the form is gone, so a keyboard reader is not left on nothing
  useEffect(() => {
    // Only the joined phase moves the focus
    if (state.phase === 'joined') {
      welcomeRef.current?.focus()
    }
  }, [state.phase])

  // Starting again puts the focus back on the first field of the fresh form
  useEffect(() => {
    // Only a restart moves the focus
    if (state.restarts > 0) {
      focusField('name')
    }
  }, [state.restarts, focusField])

  const send = (): void => {
    dispatch({ type: 'send-started' })
    void sendSignup(values).then((answer) => {
      // The server took the signup: the form gives way to the welcome
      if (answer.isAccepted) {
        dispatch({
          type: 'send-accepted',
          memberNumber: answer.memberNumber,
          firstName: values.name.trim().split(/\s+/u)[0] ?? '',
        })
        return
      }
      // The server refused: the fields come back on, then the focus goes to the first one it refused
      flushSync(() => {
        dispatch({ type: 'send-refused', errors: answer.errors })
      })
      const firstRefused = FIELD_ORDER.find(
        (field) => answer.errors[field] !== undefined,
      )
      // A refusal that names a field puts the focus on it
      if (firstRefused !== undefined) {
        focusField(firstRefused)
      }
    })
  }

  return {
    state,
    values,
    // The summary lists the fields' own errors once the button was pressed with one wrong, with the server's laid over them
    problems:
      state.failedAttempts > 0
        ? listProblems(validateSignup(values), state.serverErrors)
        : [],
    isSending: state.phase === 'sending',
    formRef,
    welcomeRef,
    focusField,
    update: (field, value): void => {
      setValues((current) => ({ ...current, [field]: value }))
      dispatch({ type: 'edited', field })
    },
    fill: setValues,
    send,
    noteAttempt: (): void => {
      const wrongNow = listProblems(validateSignup(values), {})
      // Only a press with a field wrong is counted
      if (wrongNow.length > 0) {
        dispatch({ type: 'attempt-failed', problemCount: wrongNow.length })
      }
    },
    startAgain: (): void => {
      setValues(emptySignup())
      dispatch({ type: 'start-again' })
    },
  }
}
