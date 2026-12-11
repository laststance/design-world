/**
 * The rules of the three pretend sign-in forms: which fields each has, what each field does with a paste and why, what a
 * press of Sign in decides, how a code is sent again, which of the named states each form is in, and the sentence each
 * live region says. Pure TypeScript with no DOM, so that every rule is tested without a browser; the specimen's
 * components only draw what {@link authenticationReducer} has decided. Nothing is sent anywhere.
 */

import { countWords } from '../../lib/count-words.ts'

/** The three forms, in the order the page shows them. */
export type FormId = 'blocked' | 'allowed' | 'code'

/** Every field of every form. */
export type FieldId =
  | 'blocked-email'
  | 'blocked-password'
  | 'blocked-puzzle'
  | 'allowed-email'
  | 'allowed-password'
  | 'code-code'

/** What a field does with a paste: it takes it, or it cancels it. */
type PasteVerdict = 'accepted' | 'blocked'

/** What the last paste into a field did. */
export interface PasteResult {
  /** Whether the field took the paste. */
  readonly verdict: PasteVerdict
  /** How many characters the clipboard held. */
  readonly characters: number
}

/** What a press of Sign in, Send a new code or Start again left a form in. */
type Outcome =
  | 'idle'
  | 'incomplete'
  | 'wrong-puzzle'
  | 'wrong-code'
  | 'code-resent'
  | 'signed-in'

/** The named states a form can be in, which the page shows beside the form and in its key. */
type FormPhase =
  | 'empty'
  | 'filled'
  | 'paste-accepted'
  | 'paste-blocked'
  | 'incomplete'
  | 'puzzle-not-solved'
  | 'wrong-code'
  | 'code-resent'
  | 'signed-in'

/** The name the page gives each {@link FormPhase}. */
export const PHASE_NAMES: Readonly<Record<FormPhase, string>> = {
  empty: 'Empty',
  filled: 'Filled',
  'paste-accepted': 'Paste accepted',
  'paste-blocked': 'Paste blocked',
  incomplete: 'Incomplete',
  'puzzle-not-solved': 'Puzzle not solved',
  'wrong-code': 'Wrong code',
  'code-resent': 'Code resent',
  'signed-in': 'Signed in',
}

/** What the page says about one field. */
export interface FieldSpec {
  /** The field's id, which is also the id of its input. */
  readonly id: FieldId
  /** The form the field belongs to. */
  readonly form: FormId
  /** The label the page shows above the field. */
  readonly label: string
  /** The value of the field's `autocomplete` attribute: the word a browser or a password manager reads. */
  readonly token: string
  /** What the field does with a paste. */
  readonly paste: PasteVerdict
  /** The reason that goes with the verdict, in words. */
  readonly reason: string
}

/** The fields, by id. */
export const FIELDS: Readonly<Record<FieldId, FieldSpec>> = {
  'blocked-email': {
    id: 'blocked-email',
    form: 'blocked',
    label: 'Email',
    token: 'off',
    paste: 'accepted',
    reason: 'Nothing cancels the paste in this field.',
  },
  'blocked-password': {
    id: 'blocked-password',
    form: 'blocked',
    label: 'Password',
    token: 'off',
    paste: 'blocked',
    reason:
      'this field cancels the paste, so a password copied from a safe place, or one a password manager hands over through the clipboard, cannot arrive. It has to be remembered and typed.',
  },
  'blocked-puzzle': {
    id: 'blocked-puzzle',
    form: 'blocked',
    label: 'Puzzle answer',
    token: 'off',
    paste: 'blocked',
    reason:
      'this field cancels the paste too, so the answer has to be worked out and typed by hand.',
  },
  'allowed-email': {
    id: 'allowed-email',
    form: 'allowed',
    label: 'Email',
    token: 'username',
    paste: 'accepted',
    reason:
      'nothing cancels the paste, and the username token tells a browser what the field is for.',
  },
  'allowed-password': {
    id: 'allowed-password',
    form: 'allowed',
    label: 'Password',
    token: 'current-password',
    paste: 'accepted',
    reason:
      'nothing cancels the paste, so a password manager or a saved copy can supply the whole password in one piece.',
  },
  'code-code': {
    id: 'code-code',
    form: 'code',
    label: 'Code from your device',
    token: 'one-time-code',
    paste: 'accepted',
    reason:
      'the whole code goes into one field, so a pasted code, or the one a phone offers, arrives in one piece.',
  },
}

/** The fields of each form, in the order the form shows them. */
export const FORM_FIELDS: Readonly<Record<FormId, readonly FieldId[]>> = {
  blocked: ['blocked-email', 'blocked-password', 'blocked-puzzle'],
  allowed: ['allowed-email', 'allowed-password'],
  code: ['code-code'],
}

/** What the page says about one form, apart from its fields. */
interface FormSpec {
  /** The form's short name, which goes into the names of its buttons so that two forms' buttons are told apart. */
  readonly name: string
  /** The form's heading. */
  readonly title: string
  /** A short line that names what the form leaves the person with, in the words of the form and not of a rating. */
  readonly verdict: string
  /** What the form asks of the person, and why it is built so. */
  readonly why: string
  /** What a browser or a password manager can do here. */
  readonly assist: string
}

/** The forms, by id. */
export const FORMS: Readonly<Record<FormId, FormSpec>> = {
  blocked: {
    name: 'form A',
    title: 'A. Paste blocked, puzzle to solve',
    verdict: 'No alternative, no helper',
    why: 'Two steps test the person: the password has to be recalled and typed, and a puzzle has to be solved. Nothing else gets them in.',
    assist:
      'A password manager that fills through the clipboard has nowhere to put the password, and the browser is told not to offer a saved one.',
  },
  allowed: {
    name: 'form B',
    title: 'B. Paste allowed, password manager welcome',
    verdict: 'A helper: paste and autofill work',
    why: 'The password is still a secret to know, but the field takes paste and names its purpose, so a tool can supply it. A button shows the characters.',
    assist:
      'The browser or a password manager can fill both fields, and tell them apart by their autocomplete tokens.',
  },
  code: {
    name: 'form C',
    title: 'C. A code, pasted whole',
    verdict: 'Another way in: a code',
    why: 'No password to recall and no puzzle. A code arrives on a device and goes into one field, and a button asks for a new one if it does not come.',
    assist:
      'A phone or a browser can offer the code it received, because the field carries the one-time-code token.',
  },
}

/** The made-up name of the device that gets the code. */
export const DEVICE_NAME = 'Pocket Slate'

/** The codes the pretend device shows, one for each send: the first is shown at the start, and each resend shows the next. */
const CODES: readonly string[] = ['482913', '715204', '360847', '926150']

/** The sample the page keeps on its pretend clipboard for the email fields. */
const SAMPLE_EMAIL = 'mina@example.test'

/** The sample for the password field of the form that blocks paste and the one that takes it. */
const SAMPLE_PASSWORD = 'plum-harbor-4821'

/** The answer to the puzzle: the number that comes after 4, 8, 12. */
const PUZZLE_ANSWER = '16'

/** What the live region of a field says before a paste has been tried. */
const NO_PASTE_YET =
  'No paste tried yet. Press Ctrl+V or Command+V in the field, or use the button.'

/** Everything the specimen's components draw from. */
export interface AuthState {
  /** What each input holds. */
  readonly values: Readonly<Record<FieldId, string>>
  /** What the last paste into each field did; a field that has had none has no entry. */
  readonly pastes: Readonly<Partial<Record<FieldId, PasteResult>>>
  /** The verdict of the latest paste into each form, or `null` before any. */
  readonly latestPaste: Readonly<Record<FormId, PasteVerdict | null>>
  /** What the last press of a button left each form in. */
  readonly outcomes: Readonly<Record<FormId, Outcome>>
  /** Whether the password of the form that takes paste is shown as text. */
  readonly isPasswordShown: boolean
  /** How many codes the pretend device has sent: 1 at the start. */
  readonly codesSent: number
}

/** What can happen to the forms. */
export type AuthAction =
  | { readonly type: 'type'; readonly field: FieldId; readonly value: string }
  | {
      readonly type: 'paste'
      readonly field: FieldId
      readonly text: string
      readonly source: 'clipboard' | 'sample'
    }
  | { readonly type: 'submit'; readonly form: FormId }
  | { readonly type: 'toggle-password' }
  | { readonly type: 'resend' }
  | { readonly type: 'reset'; readonly form: FormId }

/**
 * Makes the state the page starts in: every field empty, no paste tried, no form signed in, the first code on the device.
 *
 * The specimen calls it once, and Start again calls it for one form through {@link authenticationReducer}.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialAuthState().codesSent // => 1
 * ```
 */
export function initialAuthState(): AuthState {
  return {
    values: {
      'blocked-email': '',
      'blocked-password': '',
      'blocked-puzzle': '',
      'allowed-email': '',
      'allowed-password': '',
      'code-code': '',
    },
    pastes: {},
    latestPaste: { blocked: null, allowed: null, code: null },
    outcomes: { blocked: 'idle', allowed: 'idle', code: 'idle' },
    isPasswordShown: false,
    codesSent: 1,
  }
}

/**
 * Tells which code the pretend device shows now.
 *
 * @param state - The page's state.
 * @returns The code of the latest send, six digits.
 *
 * @example
 * ```ts
 * currentCodeOf(initialAuthState()) // => '482913'
 * ```
 */
export function currentCodeOf(state: AuthState): string {
  return CODES[(state.codesSent - 1) % CODES.length] ?? ''
}

/**
 * Tells what the page keeps on its pretend clipboard for a field, which the button "Paste a sample" puts through the
 * same paste rule as a real Ctrl+V.
 *
 * @param field - The field.
 * @param state - The page's state, which says which code is on the device.
 * @returns The sample text for the field.
 *
 * @example
 * ```ts
 * sampleOf('allowed-password', initialAuthState()) // => 'plum-harbor-4821'
 * ```
 */
export function sampleOf(field: FieldId, state: AuthState): string {
  // Each field has the one kind of text it would be given from a safe place
  const samples: Readonly<Record<FieldId, string>> = {
    'blocked-email': SAMPLE_EMAIL,
    'blocked-password': SAMPLE_PASSWORD,
    'blocked-puzzle': PUZZLE_ANSWER,
    'allowed-email': SAMPLE_EMAIL,
    'allowed-password': SAMPLE_PASSWORD,
    'code-code': currentCodeOf(state),
  }
  return samples[field]
}

/**
 * Writes what a field's live region says: the verdict of the last paste and the reason, or an invitation to try one.
 *
 * @param field - The field.
 * @param result - What the last paste into it did, or `undefined` before any.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * pasteNoteOf('blocked-password', { verdict: 'blocked', characters: 16 })
 * // => 'Paste blocked: this field cancels the paste, so a password copied ...'
 * ```
 */
export function pasteNoteOf(
  field: FieldId,
  result: PasteResult | undefined,
): string {
  // Before a paste, the field says how to try one
  if (result === undefined) {
    return NO_PASTE_YET
  }
  const { reason } = FIELDS[field]
  // A blocked field says nothing arrived, and why
  if (result.verdict === 'blocked') {
    return `Paste blocked: ${reason}`
  }
  const arrived =
    result.characters === 0
      ? 'The clipboard held no text, so nothing arrived.'
      : `${countWords(result.characters, 'character', 'characters')} arrived in one piece.`
  return `Paste accepted: ${arrived} ${reason.charAt(0).toUpperCase()}${reason.slice(1)}`
}

/**
 * Lists every sentence a field's live region can say with the page's own sample, so that the region keeps the room of
 * the longest from the start: a paste that wrote two more lines, and Send a new code that took them back, moved the
 * buttons under the region 14px (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their
 * room from the start"; #657).
 *
 * The field's {@link PasteField} draws an invisible copy of each in the region's cell. A real paste of a longer text is
 * the reader's own and is not reserved.
 *
 * @param field - The field.
 * @param sample - The sample its "Paste a sample" button puts through the field's paste rule.
 * @returns The sentences, each once: the invitation, and the field's verdict for an empty clipboard and for the sample.
 *
 * @example
 * ```ts
 * pasteNotesOf('code-code', '482913').length // => 3
 * ```
 */
export function pasteNotesOf(field: FieldId, sample: string): string[] {
  const { paste } = FIELDS[field]
  return [
    ...new Set([
      pasteNoteOf(field, undefined),
      pasteNoteOf(field, { verdict: paste, characters: 0 }),
      pasteNoteOf(field, { verdict: paste, characters: sample.length }),
    ]),
  ]
}

/**
 * Writes what a form's own live region says after the last press of a button.
 *
 * @param outcome - What the last press left the form in.
 * @param form - The form.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * outcomeNoteOf('wrong-code', 'code')
 * // => 'Wrong code: that code does not match the one on the device. Check it, or ask for a new one.'
 * ```
 */
export function outcomeNoteOf(outcome: Outcome, form: FormId): string {
  // Each outcome has its own sentence
  switch (outcome) {
    case 'idle':
      return 'Not signed in.'
    case 'incomplete':
      return form === 'code'
        ? 'Enter the code from the device before signing in.'
        : 'Fill in every field before signing in.'
    case 'wrong-puzzle':
      return 'Puzzle not solved: that answer is not right. This form has no other way in.'
    case 'wrong-code':
      return 'Wrong code: that code does not match the one on the device. Check it, or ask for a new one.'
    case 'code-resent':
      return `Code resent: a new code is on ${DEVICE_NAME}, and the old one no longer works.`
    case 'signed-in':
      return 'Signed in. Nothing was sent anywhere.'
  }
}

/** How a form's live region is drawn: plain, a problem, a good result, or a notice. */
export type Tone = 'neutral' | 'bad' | 'good' | 'info'

/**
 * Tells how a form's live region is drawn for an outcome. The words of the sentence say the same, so the tone is never
 * the only mark.
 *
 * @param outcome - What the last press of a button left the form in.
 * @returns `bad` for a missing or wrong answer, `good` for signed in, `info` for a resent code, else `neutral`.
 *
 * @example
 * ```ts
 * toneOf('wrong-code') // => 'bad'
 * ```
 */
export function toneOf(outcome: Outcome): Tone {
  // Each outcome has its own tone
  switch (outcome) {
    case 'incomplete':
    case 'wrong-puzzle':
    case 'wrong-code':
      return 'bad'
    case 'signed-in':
      return 'good'
    case 'code-resent':
      return 'info'
    case 'idle':
      return 'neutral'
  }
}

/**
 * Tells which of the named states a form is in.
 *
 * What the last press of a button left it in comes first, because it is the newest thing the person did; then the verdict
 * of the latest paste; then whether anything has been typed.
 *
 * @param state - The page's state.
 * @param form - The form.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialAuthState(), 'blocked') // => 'empty'
 * ```
 */
export function phaseOf(state: AuthState, form: FormId): FormPhase {
  const outcome = state.outcomes[form]
  // A press of a button comes first: each outcome names its own state
  if (outcome !== 'idle') {
    const phases: Readonly<Record<Exclude<Outcome, 'idle'>, FormPhase>> = {
      incomplete: 'incomplete',
      'wrong-puzzle': 'puzzle-not-solved',
      'wrong-code': 'wrong-code',
      'code-resent': 'code-resent',
      'signed-in': 'signed-in',
    }
    return phases[outcome]
  }
  const paste = state.latestPaste[form]
  // The newest paste says whether the form took it
  if (paste !== null) {
    return paste === 'accepted' ? 'paste-accepted' : 'paste-blocked'
  }
  const hasValue = FORM_FIELDS[form].some((field) => state.values[field] !== '')
  return hasValue ? 'filled' : 'empty'
}

/**
 * Decides what a press of Sign in leaves a form in.
 *
 * @param state - The page's state.
 * @param form - The form that was submitted.
 * @returns `incomplete` when a field is empty, `wrong-puzzle` or `wrong-code` when the answer is not right, else
 * `signed-in`.
 *
 * @example
 * ```ts
 * outcomeOfSubmit(initialAuthState(), 'allowed') // => 'incomplete'
 * ```
 */
export function outcomeOfSubmit(state: AuthState, form: FormId): Outcome {
  const isMissing = FORM_FIELDS[form].some(
    (field) => state.values[field].trim() === '',
  )
  // Every field has to hold something before the answers are looked at
  if (isMissing) {
    return 'incomplete'
  }
  // Form A also needs the puzzle to be solved
  if (form === 'blocked') {
    return state.values['blocked-puzzle'].trim() === PUZZLE_ANSWER
      ? 'signed-in'
      : 'wrong-puzzle'
  }
  // Form C also needs the code to match the one on the device
  if (form === 'code') {
    return state.values['code-code'].trim() === currentCodeOf(state)
      ? 'signed-in'
      : 'wrong-code'
  }
  return 'signed-in'
}

/**
 * Applies one action to the page.
 *
 * The specimen's `useReducer` calls it for every keystroke, paste and press.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * authenticationReducer(initialAuthState(), {
 *   type: 'paste', field: 'blocked-password', text: 'abc', source: 'clipboard',
 * }).pastes['blocked-password'] // => { verdict: 'blocked', characters: 3 }
 * ```
 */
export function authenticationReducer(
  state: AuthState,
  action: AuthAction,
): AuthState {
  // Each kind of action changes the state its own way
  switch (action.type) {
    case 'type':
      return {
        ...state,
        values: { ...state.values, [action.field]: action.value },
      }
    case 'paste': {
      const { paste, form } = FIELDS[action.field]
      const result: PasteResult = {
        verdict: paste,
        characters: action.text.length,
      }
      // A sample the page pastes goes in as text; a real paste goes in by the browser, so only a verdict is kept for it
      const isInsertedHere = paste === 'accepted' && action.source === 'sample'
      return {
        ...state,
        values: isInsertedHere
          ? { ...state.values, [action.field]: action.text }
          : state.values,
        pastes: { ...state.pastes, [action.field]: result },
        latestPaste: { ...state.latestPaste, [form]: paste },
      }
    }
    case 'submit':
      return {
        ...state,
        outcomes: {
          ...state.outcomes,
          [action.form]: outcomeOfSubmit(state, action.form),
        },
      }
    case 'toggle-password':
      return { ...state, isPasswordShown: !state.isPasswordShown }
    case 'resend':
      // A new code makes the old one useless, and the field starts empty
      return {
        ...state,
        codesSent: state.codesSent + 1,
        values: { ...state.values, 'code-code': '' },
        pastes: { ...state.pastes, 'code-code': undefined },
        outcomes: { ...state.outcomes, code: 'code-resent' },
      }
    case 'reset': {
      const fresh = initialAuthState()
      // Start again empties one form and leaves the others as they are
      const fields = FORM_FIELDS[action.form]
      return {
        ...state,
        values: {
          ...state.values,
          ...Object.fromEntries(fields.map((field) => [field, ''])),
        },
        pastes: {
          ...state.pastes,
          ...Object.fromEntries(fields.map((field) => [field, undefined])),
        },
        latestPaste: { ...state.latestPaste, [action.form]: null },
        outcomes: { ...state.outcomes, [action.form]: 'idle' },
        isPasswordShown:
          action.form === 'allowed' ? false : state.isPasswordShown,
        codesSent: action.form === 'code' ? fresh.codesSent : state.codesSent,
      }
    }
  }
}
