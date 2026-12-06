/** What the email form keeps: the two boxes, and whether Log in was pressed once, since errors show only from then on. */
export interface EmailFormState {
  /** What the email box holds. */
  readonly email: string
  /** What the password box holds. */
  readonly password: string
  /** Whether Log in was pressed once. */
  readonly wasTried: boolean
}

/** What can happen to the email form. */
type EmailFormAction =
  /** The reader typed in the email box. */
  | { readonly type: 'email'; readonly value: string }
  /** The reader typed in the password box. */
  | { readonly type: 'password'; readonly value: string }
  /** The reader pressed Log in. */
  | { readonly type: 'try' }
  /** The dialog was closed, so the form starts empty the next time. */
  | { readonly type: 'clear' }

/** The form as it first stands: two empty boxes and no errors. */
export const INITIAL_EMAIL_FORM: EmailFormState = {
  email: '',
  password: '',
  wasTried: false,
}

/** What a made-up login takes as an email address: something, an at sign, something, a dot, something, no space. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u

/** The fewest characters a password has. */
const PASSWORD_MIN = 8

/**
 * Judges the email box.
 *
 * @param email - What the box holds.
 * @returns The sentence of the error, or `undefined` when the address will do.
 *
 * @example
 * ```ts
 * emailError('') // => 'Enter your email address, like name@example.com.'
 * ```
 */
export function emailError(email: string): string | undefined {
  return EMAIL_PATTERN.test(email)
    ? undefined
    : 'Enter your email address, like name@example.com.'
}

/**
 * Judges the password box.
 *
 * @param password - What the box holds.
 * @returns The sentence of the error, or `undefined` when the password will do.
 *
 * @example
 * ```ts
 * passwordError('short') // => 'Enter your password, at least 8 characters.'
 * ```
 */
export function passwordError(password: string): string | undefined {
  return password.length >= PASSWORD_MIN
    ? undefined
    : 'Enter your password, at least 8 characters.'
}

/**
 * Tells whether the form can be sent: both boxes are acceptable.
 *
 * @param form - The form as it is.
 * @returns Whether Log in would go through.
 *
 * @example
 * ```ts
 * isFormValid({ email: 'a@b.co', password: 'longenough', wasTried: false }) // => true
 * ```
 */
export function isFormValid(form: EmailFormState): boolean {
  return (
    emailError(form.email) === undefined &&
    passwordError(form.password) === undefined
  )
}

/**
 * Moves the email form from one moment to the next.
 *
 * @param state - The form as it is.
 * @param action - What happened.
 * @returns The form as it is after.
 *
 * @example
 * ```ts
 * emailFormReducer(INITIAL_EMAIL_FORM, { type: 'try' }).wasTried // => true
 * ```
 */
export function emailFormReducer(
  state: EmailFormState,
  action: EmailFormAction,
): EmailFormState {
  // Each action is read against the form as it stands
  switch (action.type) {
    case 'email':
      return { ...state, email: action.value }
    case 'password':
      return { ...state, password: action.value }
    case 'try':
      return { ...state, wasTried: true }
    case 'clear':
      return INITIAL_EMAIL_FORM
  }
}
