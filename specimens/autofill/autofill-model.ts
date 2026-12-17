/**
 * The autofill specimen's data and rules: which fields the contact form has and the `autocomplete` token each carries,
 * what the pretend browser fills from its saved details, what a field is after a fill (tinted, then edited), which
 * fields the form refuses and why, and what the live region says after each step. Pure TypeScript with no DOM, so that
 * every rule is tested without a browser; the specimen's components only draw what {@link formReducer} has decided.
 * Nothing is saved anywhere: the saved details are one made-up person in this file.
 */

/** The fields of the contact form, in the order the page shows them. */
const FIELD_IDS = [
  'given-name',
  'family-name',
  'email',
  'tel',
  'street-address',
  'postal-code',
  'country-name',
] as const

/** The id of one field of the form: it is also the `autocomplete` token the field carries. */
export type FieldId = (typeof FIELD_IDS)[number]

/** The kind of control a field is drawn with. */
type ControlKind = 'text' | 'email' | 'tel' | 'textarea' | 'select'

/** What the page knows about one field, apart from what the reader typed. */
export interface FieldSpec {
  /** The field's id, which is also its `autocomplete` token. */
  readonly id: FieldId
  /** The label the reader sees. */
  readonly label: string
  /** The control the field is drawn with. */
  readonly control: ControlKind
  /** What the pretend browser has saved for this field. */
  readonly saved: string
  /** Whether the field must hold a value before the form is saved. */
  readonly isRequired: boolean
}

/** The countries of the country list: made up, so that none is a real place. */
export const COUNTRIES: readonly string[] = [
  'Aldermere',
  'Valdrenn',
  'Chertwhorl Isles',
]

/** The fields of the form: each with its label, its control and what the pretend browser has saved for it. */
export const FIELDS: readonly FieldSpec[] = [
  {
    id: 'given-name',
    label: 'Given name',
    control: 'text',
    saved: 'Tamsin',
    isRequired: true,
  },
  {
    id: 'family-name',
    label: 'Family name',
    control: 'text',
    saved: 'Orlefeld',
    isRequired: true,
  },
  {
    id: 'email',
    label: 'Email address',
    control: 'email',
    saved: 'tamsin.orlefeld@mail.test',
    isRequired: true,
  },
  {
    id: 'tel',
    label: 'Phone',
    control: 'tel',
    saved: '555 0142',
    isRequired: false,
  },
  {
    id: 'street-address',
    label: 'Street address',
    control: 'textarea',
    saved: '14 Chertwhorl Row\nFlat 3',
    isRequired: true,
  },
  {
    id: 'postal-code',
    label: 'Postal code',
    control: 'text',
    saved: 'QX7 4TB',
    isRequired: true,
  },
  {
    id: 'country-name',
    label: 'Country',
    control: 'select',
    saved: 'Aldermere',
    isRequired: true,
  },
]

/**
 * Where a field's value came from.
 *
 * - `none`: the field is empty
 * - `typed`: the reader typed it from nothing
 * - `autofilled`: the pretend browser filled it and the reader has not touched it
 * - `edited`: the pretend browser filled it and the reader then changed it
 */
type FieldOrigin = 'none' | 'typed' | 'autofilled' | 'edited'

/** One field's value and where it came from. */
export interface FieldState {
  /** What the field holds. */
  readonly value: string
  /** Where the value came from. */
  readonly origin: FieldOrigin
}

/** Everything the specimen's components draw from. */
export interface FormState {
  /** Each field's value and origin. */
  readonly fields: Readonly<Record<FieldId, FieldState>>
  /** Whether the pretend browser's menu of saved details is open under the Given name field. */
  readonly isSuggestionOpen: boolean
  /** Whether the Phone field is disabled: a field that cannot take a value takes none from a fill. */
  readonly isPhoneDisabled: boolean
  /** The sentence that says what is wrong with each field the last save refused. */
  readonly errors: Readonly<Partial<Record<FieldId, string>>>
  /** Whether the last save went through. */
  readonly isSaved: boolean
  /** The sentence the live region says: what the last step did. */
  readonly message: string
}

/** What can happen to the form. */
type FormAction =
  | { readonly type: 'offer' }
  | { readonly type: 'dismiss' }
  | { readonly type: 'fill' }
  | { readonly type: 'input'; readonly id: FieldId; readonly value: string }
  | { readonly type: 'clear' }
  | { readonly type: 'submit' }
  | { readonly type: 'phone-disabled'; readonly isDisabled: boolean }

/** What the form is doing, in the words the page names the state with. */
type FormPhase =
  | 'empty'
  | 'suggestion-offered'
  | 'typed'
  | 'autofilled'
  | 'edited-after-fill'
  | 'error'
  | 'saved'

/** The name the page gives each {@link FormPhase}. */
const PHASE_NAMES: Readonly<Record<FormPhase, string>> = {
  empty: 'Empty',
  'suggestion-offered': 'Suggestion offered',
  typed: 'Typed by hand',
  autofilled: 'Autofilled',
  'edited-after-fill': 'Edited after fill',
  error: 'Error',
  saved: 'Saved',
}

/** What the live region says before anything has happened. */
const READY_MESSAGE =
  'Ready. Press Fill from saved details, or focus the Given name field to see the browser offer them.'

/** The shortest phone number the form takes, in digits. */
const MIN_PHONE_DIGITS = 5

/** What an empty field is: no value, no origin. */
const EMPTY_FIELD: FieldState = { value: '', origin: 'none' }

/**
 * Finds the spec of a field.
 *
 * @param id - The field's id.
 * @returns The field's spec.
 * @throws When no field has the id, which a typed id cannot be.
 *
 * @example
 * ```ts
 * specOf('tel').label // => 'Phone'
 * ```
 */
function specOf(id: FieldId): FieldSpec {
  const found = FIELDS.find((field) => field.id === id)
  // An id outside the list cannot come from the types, so it is a mistake to show
  if (found === undefined) {
    throw new Error(`The form has no field ${id}.`)
  }
  return found
}

/**
 * Says how the one saved entry shows in the browser's menu: the person's name, and the first line of the address.
 *
 * The menu under the Given name field calls it, so that what the menu says is what a fill puts in the fields.
 *
 * @returns The two lines of the entry.
 *
 * @example
 * ```ts
 * savedEntryOf() // => { name: 'Tamsin Orlefeld', firstLine: '14 Chertwhorl Row' }
 * ```
 */
export function savedEntryOf(): { name: string; firstLine: string } {
  const street = specOf('street-address').saved
  return {
    name: `${specOf('given-name').saved} ${specOf('family-name').saved}`,
    firstLine: street.split('\n')[0] ?? street,
  }
}

/**
 * Makes the state the page opens in: every field empty, the menu closed, the phone field enabled.
 *
 * `useReducer` calls it once when the specimen starts.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFormState().isSaved // => false
 * ```
 */
export function initialFormState(): FormState {
  return {
    fields: {
      'given-name': EMPTY_FIELD,
      'family-name': EMPTY_FIELD,
      email: EMPTY_FIELD,
      tel: EMPTY_FIELD,
      'street-address': EMPTY_FIELD,
      'postal-code': EMPTY_FIELD,
      'country-name': EMPTY_FIELD,
    },
    isSuggestionOpen: false,
    isPhoneDisabled: false,
    errors: {},
    isSaved: false,
    message: READY_MESSAGE,
  }
}

/**
 * Tells whether a field is disabled: only the Phone field can be, by the toggle above the form.
 *
 * @param state - The state.
 * @param id - The field's id.
 * @returns Whether the field takes no value.
 *
 * @example
 * ```ts
 * isFieldDisabled({ ...initialFormState(), isPhoneDisabled: true }, 'tel') // => true
 * ```
 */
export function isFieldDisabled(
  state: Pick<FormState, 'isPhoneDisabled'>,
  id: FieldId,
): boolean {
  return id === 'tel' && state.isPhoneDisabled
}

/**
 * Lists the fields of the form that are in a state, in the form's order.
 *
 * @param state - The state.
 * @param origins - The origins to look for.
 * @returns The ids of the fields whose origin is one of them.
 */
function fieldsWithOrigin(
  state: Pick<FormState, 'fields'>,
  origins: readonly FieldOrigin[],
): FieldId[] {
  return FIELD_IDS.filter((id) => origins.includes(state.fields[id].origin))
}

/**
 * Tells whether every field is empty: only then does the browser offer its saved details under the first field.
 *
 * @param state - The state.
 * @returns Whether no field holds a value.
 *
 * @example
 * ```ts
 * isFormEmpty(initialFormState()) // => true
 * ```
 */
export function isFormEmpty(state: Pick<FormState, 'fields'>): boolean {
  return fieldsWithOrigin(state, ['typed', 'autofilled', 'edited']).length === 0
}

/**
 * Says what is wrong with a value of a field, in words, or that nothing is.
 *
 * The save runs it on every enabled field, and a field that shows an error runs it again on each change, so that the
 * error goes away as soon as the value is right.
 *
 * @param id - The field's id.
 * @param value - What the field holds.
 * @returns The sentence that says what to change, or `null` for a value the form takes.
 *
 * @example
 * ```ts
 * errorOf('email', 'tamsin') // => 'Write the email address with an @ and a dot, such as name@mail.test.'
 * errorOf('tel', '') // => null
 * ```
 */
export function errorOf(id: FieldId, value: string): string | null {
  const trimmed = value.trim()
  const spec = specOf(id)
  // A phone number is optional, so an empty one is fine and a filled one needs enough digits
  if (id === 'tel') {
    const digitCount = trimmed.replace(/\D/gu, '').length
    return trimmed !== '' && digitCount < MIN_PHONE_DIGITS
      ? `Write the phone number with at least ${String(MIN_PHONE_DIGITS)} digits.`
      : null
  }
  // A required field with nothing in it names itself in the sentence
  if (spec.isRequired && trimmed === '') {
    return id === 'country-name'
      ? 'Choose your country.'
      : `Enter your ${spec.label.toLowerCase()}.`
  }
  // An email address needs an at sign and a dot after it
  if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(trimmed)) {
    return 'Write the email address with an @ and a dot, such as name@mail.test.'
  }
  return null
}

/**
 * Checks every enabled field and collects what is wrong.
 *
 * @param state - The state.
 * @returns The sentence of each field that fails, by field id.
 *
 * @example
 * ```ts
 * Object.keys(errorsOf(initialFormState())).length // => 6
 * ```
 */
function errorsOf(
  state: Pick<FormState, 'fields' | 'isPhoneDisabled'>,
): Partial<Record<FieldId, string>> {
  const errors: Partial<Record<FieldId, string>> = {}
  // Each field is checked in the form's order
  for (const id of FIELD_IDS) {
    // A disabled field takes no value, so it is not checked
    if (isFieldDisabled(state, id)) {
      continue
    }
    const sentence = errorOf(id, state.fields[id].value)
    // Only a field with something wrong gets a sentence
    if (sentence !== null) {
      errors[id] = sentence
    }
  }
  return errors
}

/**
 * Writes a number of fields as a phrase: "1 field", "6 fields".
 *
 * @param count - The number.
 * @returns The phrase.
 */
function fieldsPhrase(count: number): string {
  return count === 1 ? '1 field' : `${String(count)} fields`
}

/**
 * Fills every enabled field from the saved details, as a browser does when the reader picks a saved entry.
 *
 * It replaces what the fields held, marks each as autofilled, and drops the errors and the menu. A disabled field is
 * left alone.
 *
 * @param state - The state before.
 * @returns The state after the fill.
 */
function filled(state: FormState): FormState {
  const fields = { ...state.fields }
  let filledCount = 0
  // Each enabled field takes its saved value
  for (const spec of FIELDS) {
    // A disabled field takes nothing
    if (isFieldDisabled(state, spec.id)) {
      continue
    }
    fields[spec.id] = { value: spec.saved, origin: 'autofilled' }
    filledCount += 1
  }
  const skipped = state.isPhoneDisabled
    ? ' The Phone field is disabled, so the fill left it empty.'
    : ''
  return {
    ...state,
    fields,
    isSuggestionOpen: false,
    errors: {},
    isSaved: false,
    message: `Filled ${fieldsPhrase(filledCount)} from the saved details. The pale blue tint marks what the browser filled.${skipped}`,
  }
}

/**
 * Copies the errors without the one of a field.
 *
 * @param errors - The errors the form shows.
 * @param id - The field whose error goes.
 * @returns A new object with every other error.
 *
 * @example
 * ```ts
 * withoutError({ email: 'Enter your email address.' }, 'email') // => {}
 * ```
 */
function withoutError(
  errors: Readonly<Partial<Record<FieldId, string>>>,
  id: FieldId,
): Partial<Record<FieldId, string>> {
  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => key !== id),
  )
}

/**
 * Takes a change the reader made to one field: the field is typed or edited, its error goes if the new value is right,
 * and the live region speaks only when the tint ends.
 *
 * @param state - The state before.
 * @param id - The field that changed.
 * @param value - What the field holds now.
 * @returns The state after the change.
 */
function changed(state: FormState, id: FieldId, value: string): FormState {
  const before = state.fields[id]
  const wasFilled = before.origin === 'autofilled' || before.origin === 'edited'
  // A field the reader emptied is empty again; a filled one the reader changed is edited; any other is typed
  let origin: FieldOrigin = wasFilled ? 'edited' : 'typed'
  // An emptied field has no origin to keep
  if (value === '') {
    origin = 'none'
  }
  const errors = withoutError(state.errors, id)
  const sentence = errorOf(id, value)
  // A field that showed an error keeps one only while its value is still wrong, and the sentence follows the value
  if (state.errors[id] !== undefined && sentence !== null) {
    errors[id] = sentence
  }
  // The first change to a filled field ends its tint, and that is worth saying once
  const endsTint = before.origin === 'autofilled' && value !== ''
  return {
    ...state,
    fields: { ...state.fields, [id]: { value, origin } },
    isSuggestionOpen: false,
    errors,
    isSaved: false,
    message: endsTint
      ? `You changed the ${specOf(id).label} field the browser filled, so its tint is gone.`
      : state.message,
  }
}

/**
 * Checks the form and saves it, or refuses it and names the fields.
 *
 * @param state - The state before.
 * @returns The state after the save.
 */
function submitted(state: FormState): FormState {
  const errors = errorsOf(state)
  const failing = FIELD_IDS.filter((id) => errors[id] !== undefined)
  // A form with something wrong is refused, and the sentence names the fields
  if (failing.length > 0) {
    const names = failing.map((id) => specOf(id).label).join(', ')
    return {
      ...state,
      isSuggestionOpen: false,
      errors,
      isSaved: false,
      message: `Not saved. ${fieldsPhrase(failing.length)} ${failing.length === 1 ? 'needs' : 'need'} attention: ${names}.`,
    }
  }
  return {
    ...state,
    isSuggestionOpen: false,
    errors: {},
    isSaved: true,
    message: 'Saved. Nothing was sent: this is a pretend form.',
  }
}

/**
 * Applies one step to the form. The specimen's `useReducer` calls it for every action its components send.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * formReducer(initialFormState(), { type: 'fill' }).fields.email.origin // => 'autofilled'
 * ```
 */
export function formReducer(state: FormState, action: FormAction): FormState {
  // Each kind of action has its own rule
  switch (action.type) {
    case 'offer':
      // The browser offers its saved details only under an empty form, and only once
      if (!isFormEmpty(state) || state.isSuggestionOpen) {
        return state
      }
      return {
        ...state,
        isSuggestionOpen: true,
        message:
          'The browser offers one saved entry under the Given name field. Tab to it, or press Escape to leave it.',
      }
    case 'dismiss':
      return state.isSuggestionOpen
        ? { ...state, isSuggestionOpen: false }
        : state
    case 'fill':
      return filled(state)
    case 'input':
      return changed(state, action.id, action.value)
    case 'clear':
      return {
        ...initialFormState(),
        isPhoneDisabled: state.isPhoneDisabled,
        message: 'Cleared every field.',
      }
    case 'submit':
      return submitted(state)
    case 'phone-disabled': {
      // A disabled field loses its value and its error, as a field that takes none
      const tel = action.isDisabled ? EMPTY_FIELD : state.fields.tel
      const errors = withoutError(state.errors, 'tel')
      return {
        ...state,
        fields: { ...state.fields, tel },
        isPhoneDisabled: action.isDisabled,
        errors,
        isSaved: false,
        message: action.isDisabled
          ? 'The Phone field is disabled. A fill leaves it empty.'
          : 'The Phone field is enabled again.',
      }
    }
  }
}

/** What a key does at the Given name field or in the menu under it. */
type MenuKeyAction = 'offer' | 'dismiss' | 'enter-menu'

/**
 * Says what a key does around the browser's menu of saved details: Escape shuts an open menu, the Down Arrow opens a
 * shut menu over an empty form, and the Down Arrow in the field moves into an open menu.
 *
 * The Given name field's wrapper calls it on each key down, and does what it names.
 *
 * @param key - The key's `key` value.
 * @param isOpen - Whether the menu is open.
 * @param isOnField - Whether the key went down in the Given name field (else in the menu).
 * @param isEmpty - Whether the whole form is empty, which is when the browser offers its details.
 * @returns What to do, or `null` for a key that does nothing here.
 *
 * @example
 * ```ts
 * menuKeyActionOf('ArrowDown', false, true, true) // => 'offer'
 * menuKeyActionOf('Escape', true, false, false) // => 'dismiss'
 * ```
 */
export function menuKeyActionOf(
  key: string,
  isOpen: boolean,
  isOnField: boolean,
  isEmpty: boolean,
): MenuKeyAction | null {
  // Escape shuts the menu wherever the focus is in it
  if (key === 'Escape' && isOpen) {
    return 'dismiss'
  }
  // The Down Arrow is only for the field: it opens a shut menu or moves into an open one
  if (key === 'ArrowDown' && isOnField) {
    // In an open menu the arrow moves in; in a shut one it opens the menu, but only over an empty form
    if (isOpen) {
      return 'enter-menu'
    }
    return isEmpty ? 'offer' : null
  }
  return null
}

/**
 * Names what the form is doing. A save outranks an error, which outranks the open menu, which outranks the look of the
 * fields, from an edit after a fill down to an empty form.
 *
 * @param state - The state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialFormState()) // => 'empty'
 * ```
 */
export function phaseOf(state: FormState): FormPhase {
  // A saved form is done, whatever the fields look like
  if (state.isSaved) {
    return 'saved'
  }
  // An error is what the reader has to act on
  if (Object.keys(state.errors).length > 0) {
    return 'error'
  }
  // The open menu is the thing on screen
  if (state.isSuggestionOpen) {
    return 'suggestion-offered'
  }
  // A field the reader changed after the fill outranks the fields that are still filled
  if (fieldsWithOrigin(state, ['edited']).length > 0) {
    return 'edited-after-fill'
  }
  // A field the fill put there and nobody changed
  if (fieldsWithOrigin(state, ['autofilled']).length > 0) {
    return 'autofilled'
  }
  return isFormEmpty(state) ? 'empty' : 'typed'
}

/**
 * Names the phase for the page, and says when the Phone field is disabled, which no phase holds.
 *
 * @param state - The state.
 * @returns The name of the phase, with ", Phone disabled" after it while the toggle is on.
 *
 * @example
 * ```ts
 * phaseNameOf(initialFormState()) // => 'Empty'
 * ```
 */
export function phaseNameOf(state: FormState): string {
  const name = PHASE_NAMES[phaseOf(state)]
  return state.isPhoneDisabled ? `${name}, Phone disabled` : name
}
