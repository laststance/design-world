/** The four fields of the made-up club signup, in the order the page shows them. */
export const FIELD_ORDER = ['name', 'email', 'crewCode', 'rules'] as const

/** The name of one field: a `name` of a Base UI `Field.Root`, and the key of its value and its error. */
export type FieldName = (typeof FIELD_ORDER)[number]

/** What the reader has entered. */
export interface SignupValues {
  /** The full name. */
  readonly name: string
  /** The email address. */
  readonly email: string
  /** The crew code from the invitation; empty when the reader has none. */
  readonly crewCode: string
  /** Whether the club rules are accepted. */
  readonly rules: boolean
}

/** The error message of each field that has one; a field with none is absent. */
type FieldErrors = Partial<Record<FieldName, string>>

/** One problem as the error summary lists it. */
export interface Problem {
  /** The field the problem is in. */
  readonly field: FieldName
  /** The sentence that says what to do. */
  readonly message: string
}

/** The words that name each field, which the error summary repeats. */
export const FIELD_LABELS: Record<FieldName, string> = {
  name: 'Full name',
  email: 'Email',
  crewCode: 'Crew code',
  rules: 'Club rules',
}

/** The crew codes the made-up server has already given out. */
const TAKEN_CODES: readonly string[] = ['ORCA']

/** How long the made-up server takes to answer, so that the sending state can be seen. */
const SEND_DELAY_MS = 1400

/** The member number the made-up server hands the first reader to join. */
const FIRST_MEMBER_NUMBER = 'HRC-1043'

/** The most characters of a crew code. */
const CODE_LENGTH_MAX = 8

/** The fewest characters of a crew code. */
const CODE_LENGTH_MIN = 4

/** The fewest characters of a name. */
const NAME_LENGTH_MIN = 2

/** What a sample of the made-up server's answer looks like when it takes the signup. */
interface SignupAccepted {
  /** Tells an accepted signup from a refused one. */
  readonly isAccepted: true
  /** The member number the server gave. */
  readonly memberNumber: string
}

/** What the made-up server answers when it refuses the signup. */
interface SignupRefused {
  /** Tells an accepted signup from a refused one. */
  readonly isAccepted: false
  /** The errors the server found, by field. */
  readonly errors: FieldErrors
}

/** The made-up server's answer to a signup. */
type SignupAnswer = SignupAccepted | SignupRefused

/** Where the signup stands. */
type SignupPhase = 'filling' | 'sending' | 'joined'

/** What the specimen remembers beyond the values. */
export interface SignupState {
  /** Whether the reader is filling the form, waiting for the server, or done. */
  readonly phase: SignupPhase
  /** How many times the reader pressed the button while a field was wrong; the error summary shows after the first. */
  readonly failedAttempts: number
  /** What the server refused, by field; an edit of a field takes its error away. */
  readonly serverErrors: FieldErrors
  /** The member number once the server accepted the signup. */
  readonly memberNumber: string | null
  /** How many times the reader started again, so that the page can move the focus back to the first field. */
  readonly restarts: number
  /** The sentence the polite status line says. */
  readonly message: string
}

/** What a reader or the server can do. */
type SignupEvent =
  | { readonly type: 'attempt-failed'; readonly problemCount: number }
  | { readonly type: 'send-started' }
  | { readonly type: 'send-refused'; readonly errors: FieldErrors }
  | {
      readonly type: 'send-accepted'
      readonly memberNumber: string
      readonly firstName: string
    }
  | { readonly type: 'edited'; readonly field: FieldName }
  | { readonly type: 'start-again' }

/** The sentence the status line starts with, before anything is pressed. */
const FIRST_MESSAGE = 'Nothing sent yet.'

/** A signup that passes every rule: the "Fill a valid signup" button types it. */
export const VALID_SAMPLE: SignupValues = {
  name: 'Mira Okafor',
  email: 'mira@example.com',
  crewCode: 'TERN',
  rules: true,
}

/** A signup whose crew code the made-up server has already given out. */
export const TAKEN_SAMPLE: SignupValues = { ...VALID_SAMPLE, crewCode: 'ORCA' }

/**
 * Gives the values the form starts with: every text empty and the rules not accepted.
 *
 * @returns The empty signup.
 *
 * @example
 * ```ts
 * emptySignup().rules // => false
 * ```
 */
export function emptySignup(): SignupValues {
  return { name: '', email: '', crewCode: '', rules: false }
}

/**
 * Judges one field. Base UI's `Field.Root` calls it as its `validate`, on submit and then on each change, and the
 * error summary calls it for every field, so that the line beside a field and the line in the summary cannot differ.
 *
 * @param field - Which field the value is of.
 * @param value - What the field holds: a string for the texts, a boolean for the rules.
 * @returns The sentence that says what to do, or `null` when the value is fine.
 *
 * @example
 * ```ts
 * errorOf('email', 'mira@') // => 'Write the email like name@example.com.'
 * errorOf('crewCode', '') // => null
 * ```
 */
export function errorOf(field: FieldName, value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : ''
  // Each field has its own rule; the crew code is the only one that may be left empty
  switch (field) {
    case 'name':
      return text.length < NAME_LENGTH_MIN ? 'Enter your full name.' : null
    case 'email':
      // An empty email is asked for, and a broken one is shown how to be written
      if (text === '') {
        return 'Enter your email address.'
      }
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(text)
        ? null
        : 'Write the email like name@example.com.'
    case 'crewCode':
      // The crew code may stay empty
      if (text === '') {
        return null
      }
      return new RegExp(
        `^[A-Za-z]{${String(CODE_LENGTH_MIN)},${String(CODE_LENGTH_MAX)}}$`,
        'u',
      ).test(text)
        ? null
        : 'A crew code is 4 to 8 letters.'
    case 'rules':
      return value === true ? null : 'Tick the box to accept the club rules.'
  }
}

/**
 * Judges every field.
 *
 * The page calls it on each render, to fill the error summary once the reader has pressed the button with a field
 * wrong.
 *
 * @param values - What the reader has entered.
 * @returns The error of each wrong field; an empty object when all are fine.
 *
 * @example
 * ```ts
 * validateSignup(emptySignup()) // => { name: 'Enter your full name.', email: 'Enter your email address.', rules: 'Tick the box to accept the club rules.' }
 * ```
 */
export function validateSignup(values: SignupValues): FieldErrors {
  const errors: FieldErrors = {}
  // Each field in the page's order, so that the summary lists them as the form shows them
  for (const field of FIELD_ORDER) {
    const message = errorOf(field, values[field])
    // Only a wrong field has an entry
    if (message !== null) {
      errors[field] = message
    }
  }
  return errors
}

/**
 * Lists the problems of the form for the error summary: the errors of the fields, with what the server refused laid over
 * them, in the page's order.
 *
 * @param clientErrors - The errors {@link validateSignup} found.
 * @param serverErrors - The errors the server refused with.
 * @returns One problem for each wrong field, in the form's order.
 *
 * @example
 * ```ts
 * listProblems({ email: 'Enter your email address.' }, {}) // => [{ field: 'email', message: 'Enter your email address.' }]
 * ```
 */
export function listProblems(
  clientErrors: FieldErrors,
  serverErrors: FieldErrors,
): Problem[] {
  return FIELD_ORDER.flatMap((field) => {
    const message = serverErrors[field] ?? clientErrors[field]
    return message === undefined ? [] : [{ field, message }]
  })
}

/**
 * Plays the made-up server: it waits, then refuses a crew code it has already given out, or takes the signup.
 *
 * The page calls it once the form has passed its own rules and Base UI has called `onFormSubmit`.
 *
 * @param values - The signup to send.
 * @param delayMs - How long to wait before answering; {@link SEND_DELAY_MS} by default.
 * @returns The server's answer.
 *
 * @example
 * ```ts
 * await sendSignup(TAKEN_SAMPLE, 0) // => { isAccepted: false, errors: { crewCode: 'That crew code is already taken. Ask your coach for another.' } }
 * ```
 */
export async function sendSignup(
  values: SignupValues,
  delayMs: number = SEND_DELAY_MS,
): Promise<SignupAnswer> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs)
  })
  // A code the server gave out already is refused, whatever its case
  if (TAKEN_CODES.includes(values.crewCode.trim().toUpperCase())) {
    return {
      isAccepted: false,
      errors: {
        crewCode:
          'That crew code is already taken. Ask your coach for another.',
      },
    }
  }
  return { isAccepted: true, memberNumber: FIRST_MEMBER_NUMBER }
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns A form being filled, with nothing attempted and nothing refused.
 *
 * @example
 * ```ts
 * initialSignupState().phase // => 'filling'
 * ```
 */
export function initialSignupState(): SignupState {
  return {
    phase: 'filling',
    failedAttempts: 0,
    serverErrors: {},
    memberNumber: null,
    restarts: 0,
    message: FIRST_MESSAGE,
  }
}

/**
 * Takes one field's error out of a set of errors.
 *
 * @param errors - The errors.
 * @param field - The field whose error goes.
 * @returns The other errors, in the page's order.
 *
 * @example
 * ```ts
 * withoutField({ name: 'Enter your full name.' }, 'name') // => {}
 * ```
 */
function withoutField(errors: FieldErrors, field: FieldName): FieldErrors {
  return Object.fromEntries(
    FIELD_ORDER.flatMap((name) => {
      const message = errors[name]
      return name === field || message === undefined ? [] : [[name, message]]
    }),
  )
}

/**
 * Words a number of problems for the status line.
 *
 * @param count - How many problems there are.
 * @returns `1 problem` or `2 problems`.
 *
 * @example
 * ```ts
 * problemWords(1) // => '1 problem'
 * ```
 */
function problemWords(count: number): string {
  return `${String(count)} ${count === 1 ? 'problem' : 'problems'}`
}

/**
 * Moves the signup on by one thing that happened.
 *
 * The page's `useReducer` runs it for a press of the button with a wrong field, for each step of a send, for an edit
 * and for Start again.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * signupReducer(initialSignupState(), { type: 'send-started' }).phase // => 'sending'
 * ```
 */
export function signupReducer(
  state: SignupState,
  event: SignupEvent,
): SignupState {
  // Each thing that can happen moves the signup its own way
  switch (event.type) {
    case 'attempt-failed':
      return {
        ...state,
        failedAttempts: state.failedAttempts + 1,
        message: `${problemWords(event.problemCount)} found. Fix them and send again.`,
      }
    case 'send-started':
      return {
        ...state,
        phase: 'sending',
        serverErrors: {},
        message: 'Sending your signup…',
      }
    case 'send-refused':
      return {
        ...state,
        phase: 'filling',
        failedAttempts: state.failedAttempts + 1,
        serverErrors: event.errors,
        message: `The club refused the signup: ${problemWords(Object.keys(event.errors).length)}.`,
      }
    case 'send-accepted':
      return {
        ...state,
        phase: 'joined',
        memberNumber: event.memberNumber,
        message: `Welcome aboard, ${event.firstName}. Your member number is ${event.memberNumber}.`,
      }
    case 'edited':
      // An edit takes the server's error of that field away: it is about the old value
      return {
        ...state,
        serverErrors: withoutField(state.serverErrors, event.field),
      }
    case 'start-again':
      return {
        ...initialSignupState(),
        restarts: state.restarts + 1,
        message: 'Form cleared.',
      }
  }
}
