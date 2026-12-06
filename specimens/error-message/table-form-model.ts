/** The parts of the membership form, in the order a reader meets them. Each part is one box of a row. */
export type PartId =
  | 'given'
  | 'family'
  | 'club'
  | 'post-area'
  | 'post-block'
  | 'region'
  | 'town'
  | 'street'
  | 'phone-1'
  | 'phone-2'
  | 'phone-3'

/** The rows of the table, by the id that the page and the tests name them with. */
export type RowId = 'name' | 'club' | 'postcode' | 'address' | 'phone'

/** What a part holds: free words, a run of digits of a set length, or a choice from a list. */
type PartKind = 'words' | 'digits' | 'choice'

/** One part of a row: the box a reader fills. */
export interface Part {
  /** The part's id. */
  readonly id: PartId
  /** The row the part stands in. */
  readonly row: RowId
  /** The small caption above the box, which is also its name. */
  readonly caption: string
  /** What the part holds. */
  readonly kind: PartKind
  /** The number of digits a digit part holds exactly; zero for any other part. */
  readonly digits: number
  /** Whether the part must be filled. */
  readonly isRequired: boolean
  /** The sentence for a required part that is empty. */
  readonly missing: string
  /** The sentence for a digit part that holds too few digits. */
  readonly tooShort: string
}

/** The parts, in the order of the rows and of each row's boxes. */
export const PARTS: readonly Part[] = [
  {
    id: 'given',
    row: 'name',
    caption: 'Given name',
    kind: 'words',
    digits: 0,
    isRequired: true,
    missing: 'Enter the given name.',
    tooShort: '',
  },
  {
    id: 'family',
    row: 'name',
    caption: 'Family name',
    kind: 'words',
    digits: 0,
    isRequired: true,
    missing: 'Enter the family name.',
    tooShort: '',
  },
  {
    id: 'club',
    row: 'club',
    caption: 'Club or company',
    kind: 'words',
    digits: 0,
    isRequired: false,
    missing: '',
    tooShort: '',
  },
  {
    id: 'post-area',
    row: 'postcode',
    caption: 'Part 1, 2 digits',
    kind: 'digits',
    digits: 2,
    isRequired: true,
    missing: 'Enter part 1 of the postcode.',
    tooShort: 'Part 1 of the postcode is 2 digits.',
  },
  {
    id: 'post-block',
    row: 'postcode',
    caption: 'Part 2, 3 digits',
    kind: 'digits',
    digits: 3,
    isRequired: true,
    missing: 'Enter part 2 of the postcode.',
    tooShort: 'Part 2 of the postcode is 3 digits.',
  },
  {
    id: 'region',
    row: 'address',
    caption: 'Region',
    kind: 'choice',
    digits: 0,
    isRequired: true,
    missing: 'Choose a region.',
    tooShort: '',
  },
  {
    id: 'town',
    row: 'address',
    caption: 'Town',
    kind: 'words',
    digits: 0,
    isRequired: true,
    missing: 'Enter the town.',
    tooShort: '',
  },
  {
    id: 'street',
    row: 'address',
    caption: 'Street and number',
    kind: 'words',
    digits: 0,
    isRequired: true,
    missing: 'Enter the street and number.',
    tooShort: '',
  },
  {
    id: 'phone-1',
    row: 'phone',
    caption: 'Part 1, 3 digits',
    kind: 'digits',
    digits: 3,
    isRequired: true,
    missing: 'Enter part 1 of the phone number.',
    tooShort: 'Part 1 of the phone number is 3 digits.',
  },
  {
    id: 'phone-2',
    row: 'phone',
    caption: 'Part 2, 3 digits',
    kind: 'digits',
    digits: 3,
    isRequired: true,
    missing: 'Enter part 2 of the phone number.',
    tooShort: 'Part 2 of the phone number is 3 digits.',
  },
  {
    id: 'phone-3',
    row: 'phone',
    caption: 'Part 3, 4 digits',
    kind: 'digits',
    digits: 4,
    isRequired: true,
    missing: 'Enter part 3 of the phone number.',
    tooShort: 'Part 3 of the phone number is 4 digits.',
  },
]

/** The rows, in order: the words in the label cell and whether the row must be filled. */
export const ROWS: readonly {
  readonly id: RowId
  readonly label: string
  readonly isRequired: boolean
}[] = [
  { id: 'name', label: 'Name', isRequired: true },
  { id: 'club', label: 'Club or company', isRequired: false },
  { id: 'postcode', label: 'Postcode', isRequired: true },
  { id: 'address', label: 'Address', isRequired: true },
  { id: 'phone', label: 'Phone number', isRequired: true },
]

/** The regions the list offers: made up, with an empty first choice that asks for the choice. */
export const REGIONS: readonly string[] = ['Northvale', 'Eastmere', 'Southfen']

/** What every part holds. */
export type PartValues = Readonly<Record<PartId, string>>

/** The sentence under each part, or an empty string for a part with nothing wrong. */
export type PartErrors = Readonly<Record<PartId, string>>

/** Where the form stands. */
type TablePhase = 'editing' | 'rejected' | 'sent'

/** What the specimen remembers about the form. */
export interface TableState {
  /** What every part holds. */
  readonly values: PartValues
  /** The sentence under each part that was found wrong at a send, and still is. */
  readonly errors: PartErrors
  /** Where the form stands. */
  readonly phase: TablePhase
  /** The sentence the polite status line says. */
  readonly announcement: string
}

/** What a reader can do. */
type TableEvent =
  | {
      readonly type: 'changed'
      readonly id: PartId
      readonly value: string
    }
  | { readonly type: 'send' }
  | { readonly type: 'lookup' }
  | { readonly type: 'clear' }

/** A made-up region and town that the lookup button fills from a complete postcode. */
const LOOKUP_REGION = 'Northvale'
const LOOKUP_TOWN = 'Alderford'

/**
 * Finds a part's definition.
 *
 * @param id - The part's id.
 * @returns The part.
 * @throws When no part has the id, which a typed id never does.
 *
 * @example
 * ```ts
 * partOf('phone-3').digits // => 4
 * ```
 */
export function partOf(id: PartId): Part {
  const found = PARTS.find((part) => part.id === id)
  // An id outside the type is a mistake of the caller
  if (found === undefined) {
    throw new Error(`The form has no part ${id}.`)
  }
  return found
}

/**
 * Cleans what a reader typed into a part: a digit part keeps only its digits, and no more of them than it holds.
 *
 * {@link tableReducer} calls it on every change.
 *
 * @param part - The part.
 * @param raw - What the box holds after the key.
 * @returns The value the form keeps.
 *
 * @example
 * ```ts
 * cleanValue(partOf('post-block'), '12a34') // => '123'
 * cleanValue(partOf('given'), 'Alder') // => 'Alder'
 * ```
 */
export function cleanValue(part: Part, raw: string): string {
  // Only a digit part is cleaned: words and choices are kept as they are
  if (part.kind !== 'digits') {
    return raw
  }
  return raw.replaceAll(/\D/gu, '').slice(0, part.digits)
}

/**
 * Judges one part, and says in one sentence what is wrong with it, naming the part.
 *
 * @param part - The part.
 * @param value - What it holds.
 * @returns The sentence, or an empty string when the part is fine.
 *
 * @example
 * ```ts
 * validatePart(partOf('given'), '') // => 'Enter the given name.'
 * validatePart(partOf('post-block'), '12') // => 'Part 2 of the postcode is 3 digits.'
 * validatePart(partOf('club'), '') // => ''
 * ```
 */
export function validatePart(part: Part, value: string): string {
  const trimmed = value.trim()
  // A part that may stay empty is never wrong
  if (!part.isRequired) {
    return ''
  }
  // An empty required part asks for itself by name
  if (trimmed === '') {
    return part.missing
  }
  // A digit part that has too few digits says how many it needs
  if (part.kind === 'digits' && trimmed.length < part.digits) {
    return part.tooShort
  }
  return ''
}

/**
 * Lists the lines that the area under a part's box keeps room for: one line, holding every sentence the part can say as
 * the page writes it ("Error: ..."), or none for a part that may stay empty. {@link TableRow} reserves the room of them,
 * so that the press on Send membership that brings the sentences moves nothing under it.
 *
 * @param part - The part.
 * @returns One line with the part's sentences, or no line.
 *
 * @example
 * ```ts
 * reservedSentencesOf(partOf('post-area')) // => [['Error: Enter part 1 of the postcode.', 'Error: Part 1 of the postcode is 2 digits.']]
 * reservedSentencesOf(partOf('club')) // => []
 * ```
 */
export function reservedSentencesOf(part: Part): string[][] {
  // A part that may stay empty is never wrong, so it keeps no room
  if (!part.isRequired) {
    return []
  }
  return [
    [part.missing, part.tooShort]
      .filter((words) => words !== '')
      .map((words) => `Error: ${words}`),
  ]
}

/**
 * Gives a record that holds an empty string for every part.
 *
 * @returns A fresh record, which the caller may fill.
 *
 * @example
 * ```ts
 * emptyValues().given // => ''
 * ```
 */
export function emptyValues(): Record<PartId, string> {
  return {
    given: '',
    family: '',
    club: '',
    'post-area': '',
    'post-block': '',
    region: '',
    town: '',
    street: '',
    'phone-1': '',
    'phone-2': '',
    'phone-3': '',
  }
}

/**
 * Judges every part at once, as a send does.
 *
 * @param values - What every part holds.
 * @returns The sentence under each part.
 *
 * @example
 * ```ts
 * validateAll(emptyValues()).given // => 'Enter the given name.'
 * ```
 */
export function validateAll(values: PartValues): PartErrors {
  const errors = emptyValues()
  // Each part is judged on its own, so that every wrong part is reported at once and exactly
  for (const part of PARTS) {
    errors[part.id] = validatePart(part, values[part.id])
  }
  return errors
}

/**
 * Finds the first part that has a sentence under it, in the order of the form, which is where a refused send puts the
 * focus.
 *
 * @param errors - The sentence under each part.
 * @returns The part's id, or `null` when every part is fine.
 *
 * @example
 * ```ts
 * firstWrongPart(validateAll(emptyValues())) // => 'given'
 * ```
 */
export function firstWrongPart(errors: PartErrors): PartId | null {
  return PARTS.find((part) => errors[part.id] !== '')?.id ?? null
}

/**
 * Counts the parts that have a sentence under them.
 *
 * @param errors - The sentence under each part.
 * @returns How many parts are wrong.
 *
 * @example
 * ```ts
 * wrongCount(validateAll(emptyValues())) // => 10
 * ```
 */
export function wrongCount(errors: PartErrors): number {
  return PARTS.filter((part) => errors[part.id] !== '').length
}

/**
 * Tells whether both parts of the postcode are complete, which is what lights the lookup button.
 *
 * @param values - What every part holds.
 * @returns Whether the postcode is complete.
 *
 * @example
 * ```ts
 * postcodeIsComplete({ ...emptyValues(), 'post-area': '12', 'post-block': '345' }) // => true
 * ```
 */
export function postcodeIsComplete(values: PartValues): boolean {
  return (
    validatePart(partOf('post-area'), values['post-area']) === '' &&
    validatePart(partOf('post-block'), values['post-block']) === ''
  )
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns An empty form with nothing wrong and nothing said.
 *
 * @example
 * ```ts
 * initialTableState().phase // => 'editing'
 * ```
 */
export function initialTableState(): TableState {
  return {
    values: emptyValues(),
    errors: emptyValues(),
    phase: 'editing',
    announcement: '',
  }
}

/**
 * Moves the form on by one thing the reader did. A send judges every part at once and says how many are wrong; a part
 * that was wrong is judged again as it is typed, so its sentence changes with the value and goes once it is right. A part
 * that was never reported stays quiet while it is typed.
 *
 * The specimen's `useReducer` runs it.
 *
 * @param state - The state before.
 * @param event - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * tableReducer(initialTableState(), { type: 'send' }).errors.given // => 'Enter the given name.'
 * ```
 */
export function tableReducer(state: TableState, event: TableEvent): TableState {
  // Starting over empties the form
  if (event.type === 'clear') {
    return initialTableState()
  }
  // The lookup fills the address from a complete postcode, and the parts it fills are no longer wrong
  if (event.type === 'lookup') {
    // A lookup that is pressed before the postcode is complete does nothing
    if (!postcodeIsComplete(state.values)) {
      return state
    }
    return {
      ...state,
      values: { ...state.values, region: LOOKUP_REGION, town: LOOKUP_TOWN },
      errors: { ...state.errors, region: '', town: '' },
      announcement: 'Region and town filled from the postcode.',
    }
  }
  // A send judges every part at once
  if (event.type === 'send') {
    const errors = validateAll(state.values)
    const count = wrongCount(errors)
    // A form with nothing wrong is sent
    if (count === 0) {
      return {
        ...state,
        errors,
        phase: 'sent',
        announcement: 'Membership sent. Nothing leaves this page.',
      }
    }
    return {
      ...state,
      errors,
      phase: 'rejected',
      announcement: `${String(count)} ${count === 1 ? 'part needs' : 'parts need'} attention. The focus is on the first.`,
    }
  }
  const part = partOf(event.id)
  const value = cleanValue(part, event.value)
  return {
    ...state,
    values: { ...state.values, [event.id]: value },
    phase: state.phase === 'sent' ? 'editing' : state.phase,
    // Only a part that was reported is judged as it is typed: its sentence follows the value, and goes when it is right
    errors:
      state.errors[event.id] === ''
        ? state.errors
        : { ...state.errors, [event.id]: validatePart(part, value) },
  }
}
