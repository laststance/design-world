import { countWords } from '../../lib/count-words.ts'

/** The three credentials of the made-up bank's sign-in, each in a ruled block of its own. */
export type CredentialField = 'branch' | 'account' | 'password'

/** What the three boxes hold. */
type CredentialValues = Readonly<Record<CredentialField, string>>

/** What the reader can press on the on-page keypad. */
export type KeypadKey = 'delete' | `${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`

/** What the sign-in page keeps: the boxes, the show control, the keypad, and whether a sign-in was tried. */
interface CredentialState {
  /** What the three boxes hold. */
  readonly values: CredentialValues
  /** Whether the password box shows its letters. */
  readonly isRevealed: boolean
  /** The box the keypad is open for, or `null` while it is closed. */
  readonly keypadFor: CredentialField | null
  /** Whether Sign in was pressed once: errors show only from then on, so that an empty form is not scolded. */
  readonly wasTried: boolean
  /** The sentence of the live line: what the last step did. */
  readonly message: string
}

/** What can happen to the sign-in page. */
type CredentialAction =
  /** The reader typed in a box. */
  | {
      readonly type: 'type'
      readonly field: CredentialField
      readonly value: string
    }
  /** The reader pressed the Show or Hide control of the password box. */
  | { readonly type: 'reveal' }
  /** The reader opened the keypad of a box, or closed it by pressing its button again. */
  | { readonly type: 'keypad'; readonly field: CredentialField }
  /** The reader pressed a key of the keypad. */
  | { readonly type: 'key'; readonly key: KeypadKey }
  /** The reader pressed the keypad's own Close. */
  | { readonly type: 'closeKeypad' }
  /** The reader pressed Sign in. */
  | { readonly type: 'submit' }
  /** The reader chose a route for a forgotten password. */
  | { readonly type: 'recover'; readonly route: string }
  /** The reader pressed the specimen's own button that fills the boxes with sample details. */
  | { readonly type: 'fill' }

/** What one block says of its box: its words, its rules and how many characters it takes at most. */
interface BlockWords {
  /** The label of the block. */
  readonly label: string
  /** The rules written above the box, one line each, so that nobody finds them out by failing. */
  readonly rules: readonly string[]
  /** The most characters the box takes. */
  readonly maxLength: number
  /** The sentence an error says. */
  readonly error: string
}

/** The words of every block, as a table, so that no branch in the page chooses a sentence. */
export const BLOCKS: Readonly<Record<CredentialField, BlockWords>> = {
  branch: {
    label: 'Branch code',
    rules: ['Three digits, printed on your card.'],
    maxLength: 3,
    error: 'Enter the three digits of your branch code.',
  },
  account: {
    label: 'Account number',
    rules: ['Seven digits, printed on your card.'],
    maxLength: 7,
    error: 'Enter the seven digits of your account number.',
  },
  password: {
    label: 'Login password',
    rules: [
      'Letters, digits and symbols, 8 to 32 characters.',
      'Capital and small letters are different.',
      'Symbols you can use: # $ + - . / : ? @ [ ] ^ _ |',
    ],
    maxLength: 32,
    error:
      'Enter 8 to 32 letters, digits or the symbols listed above, with no space.',
  },
}

/** The order the blocks stand in, which the page and the first error follow. */
export const FIELD_ORDER: readonly CredentialField[] = [
  'branch',
  'account',
  'password',
]

/** The boxes that have a keypad button under them. */
export const KEYPAD_FIELDS: readonly CredentialField[] = ['account', 'password']

/** What a made-up sign-in accepts in the password box: letters, digits and the listed symbols. */
const PASSWORD_PATTERN = /^[A-Za-z0-9#$+\-./:?@[\]^_|]{8,32}$/u

/** The sample details the specimen's own button fills in; they belong to no account. */
const SAMPLE_VALUES: CredentialValues = {
  branch: '104',
  account: '5120381',
  password: 'Birch-Lantern-42',
}

/** What the status line says before anything is pressed. */
const NOTHING_SENT = 'Nothing has been sent.'

/** What the status line says after Sign in, with every box right and with a box wrong. */
const SIGN_IN_SENTENCES = {
  signedIn: 'Signed in. A real page opens your accounts here.',
  notSignedIn: 'Not signed in. Fix the blocks marked Error.',
} as const

/** What the status line says after the sample fill. */
const FILLED = 'The boxes hold sample details.'

/**
 * Writes what the status line says after a key of the keypad: how many characters the box holds, never which.
 *
 * @param field - The box the keypad is open for.
 * @param length - How many characters the box holds now.
 * @returns The sentence.
 */
function keySentenceOf(field: CredentialField, length: number): string {
  const { label, maxLength } = BLOCKS[field]
  return `${label}: ${String(length)} of ${countWords(maxLength, 'character', 'characters')}.`
}

/**
 * Writes what the status line says after a press of a recovery route.
 *
 * @param route - The route's words.
 * @returns The sentence.
 */
function routeSentenceOf(route: string): string {
  return `A real page opens "${route}" here.`
}

/** The page as it first stands: three empty boxes, the password hidden, no keypad. */
export const INITIAL_CREDENTIALS: CredentialState = {
  values: { branch: '', account: '', password: '' },
  isRevealed: false,
  keypadFor: null,
  wasTried: false,
  message: NOTHING_SENT,
}

/**
 * Lists every sentence the status line can say, a keypad's count at its widest (a full box), so that the line keeps the
 * room of the longest from the start: a shorter sentence after a longer one lifted Fill sample details 20px under the
 * pointer (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their room from the start";
 * #657).
 *
 * The credential blocks specimen draws an invisible copy of each in the status line's cell.
 *
 * @param routes - The words of the recovery routes the page offers.
 * @returns The sentences.
 *
 * @example
 * ```ts
 * statusSentencesOf(['Forgot your password']).at(-1) // => 'A real page opens "Forgot your password" here.'
 * ```
 */
export function statusSentencesOf(routes: readonly string[]): string[] {
  return [
    NOTHING_SENT,
    SIGN_IN_SENTENCES.signedIn,
    SIGN_IN_SENTENCES.notSignedIn,
    FILLED,
    ...KEYPAD_FIELDS.map((field) =>
      keySentenceOf(field, BLOCKS[field].maxLength),
    ),
    ...routes.map(routeSentenceOf),
  ]
}

/**
 * Tells whether a box holds what its block asks for.
 *
 * @param field - The box.
 * @param value - What it holds.
 * @returns Whether the value is acceptable.
 *
 * @example
 * ```ts
 * isAcceptable('branch', '104') // => true
 * isAcceptable('branch', '10') // => false
 * ```
 */
export function isAcceptable(field: CredentialField, value: string): boolean {
  // The two number boxes take exactly their digits, and the password takes its rule
  if (field === 'password') {
    return PASSWORD_PATTERN.test(value)
  }
  return value.length === BLOCKS[field].maxLength && /^\d+$/u.test(value)
}

/**
 * Names the boxes that are wrong, in the order they stand.
 *
 * @param values - What the three boxes hold.
 * @returns The fields whose value is not acceptable.
 *
 * @example
 * ```ts
 * wrongFields({ branch: '104', account: '', password: '' }) // => ['account', 'password']
 * ```
 */
export function wrongFields(values: CredentialValues): CredentialField[] {
  return FIELD_ORDER.filter((field) => !isAcceptable(field, values[field]))
}

/**
 * Applies a keypad key to a box's text: a digit is added while the box has room, and Delete takes the last character.
 *
 * @param text - What the box holds.
 * @param key - The key pressed.
 * @param maxLength - The most characters the box takes.
 * @returns The new text.
 *
 * @example
 * ```ts
 * applyKey('51', '2', 7) // => '512'
 * applyKey('512', 'delete', 7) // => '51'
 * ```
 */
export function applyKey(
  text: string,
  key: KeypadKey,
  maxLength: number,
): string {
  // Delete takes one character, and nothing is left to take from an empty box
  if (key === 'delete') {
    return text.slice(0, -1)
  }
  // A box that is full takes no more
  return text.length >= maxLength ? text : `${text}${key}`
}

/**
 * Types a keypad key into the box the keypad is open for, and says in the live line how full the box is: the count of
 * characters and never the characters, since a keypad is used where nobody should read the screen over a shoulder.
 *
 * @param state - The page as it is.
 * @param field - The box the keypad is open for.
 * @param key - The key pressed.
 * @returns The page with the box changed and the line written.
 *
 * @example
 * ```ts
 * withKeyPressed(INITIAL_CREDENTIALS, 'branch', '1').message // => 'Branch code: 1 of 3 characters.'
 * ```
 */
function withKeyPressed(
  state: CredentialState,
  field: CredentialField,
  key: KeypadKey,
): CredentialState {
  const text = applyKey(state.values[field], key, BLOCKS[field].maxLength)
  return {
    ...state,
    values: { ...state.values, [field]: text },
    message: keySentenceOf(field, text.length),
  }
}

/**
 * Moves the sign-in page from one moment to the next.
 *
 * @param state - The page as it is.
 * @param action - What happened.
 * @returns The page as it is after.
 *
 * @example
 * ```ts
 * credentialReducer(INITIAL_CREDENTIALS, { type: 'reveal' }).isRevealed // => true
 * ```
 */
export function credentialReducer(
  state: CredentialState,
  action: CredentialAction,
): CredentialState {
  // Each action is read against the page as it stands
  switch (action.type) {
    case 'type':
      return {
        ...state,
        values: { ...state.values, [action.field]: action.value },
      }
    case 'reveal':
      return { ...state, isRevealed: !state.isRevealed }
    case 'keypad':
      // The same button opens the keypad and closes it
      return {
        ...state,
        keypadFor: state.keypadFor === action.field ? null : action.field,
      }
    case 'closeKeypad':
      return { ...state, keypadFor: null }
    case 'key':
      // A key with no keypad open has no box to type into
      if (state.keypadFor === null) {
        return state
      }
      return withKeyPressed(state, state.keypadFor, action.key)
    case 'submit':
      return {
        ...state,
        wasTried: true,
        message:
          wrongFields(state.values).length === 0
            ? SIGN_IN_SENTENCES.signedIn
            : SIGN_IN_SENTENCES.notSignedIn,
      }
    case 'recover':
      return {
        ...state,
        message: routeSentenceOf(action.route),
      }
    case 'fill':
      return {
        ...state,
        values: SAMPLE_VALUES,
        message: FILLED,
      }
  }
}
