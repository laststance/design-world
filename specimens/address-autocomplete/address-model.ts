/**
 * The address finder's data and rules: a made-up list of addresses on made-up streets, how a typed postcode or street
 * narrows it, how the combobox's highlight moves through the matches, what a chosen address puts in the structured
 * fields, the by-hand route for an address the list does not hold, and what the live region says after each step. Pure
 * TypeScript with no DOM, so that every rule is tested without a browser; the specimen's components only draw what
 * {@link finderReducer} has decided. Nothing is looked up anywhere: the whole database is in this file.
 */

/** One address of the made-up database, split the way the structured fields are. */
export interface AddressRecord {
  /** The record's id, unique in the list. */
  readonly id: string
  /** The first line: a number and a street. */
  readonly line1: string
  /** The second line (a flat, a unit), or an empty string. */
  readonly line2: string
  /** The town. */
  readonly town: string
  /** The postcode: made up in a pattern no real postcode uses. */
  readonly postcode: string
}

/** The four structured fields of an address. */
export type AddressField = 'line1' | 'line2' | 'town' | 'postcode'

/** The values of the structured fields. */
export type AddressFields = Readonly<Record<AddressField, string>>

/** The made-up database: streets, towns and postcodes that exist nowhere. */
export const ADDRESSES: readonly AddressRecord[] = [
  {
    id: 'a01',
    line1: '3 Chertwhorl Row',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  },
  {
    id: 'a02',
    line1: '5 Chertwhorl Row',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  },
  {
    id: 'a12',
    line1: '9 Chertwhorl Row',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  },
  {
    id: 'a13',
    line1: '11 Chertwhorl Row',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  },
  {
    id: 'a03',
    line1: '14 Chertwhorl Row',
    line2: 'Flat 3',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  },
  {
    id: 'a04',
    line1: '2 Brindlemere Lane',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 5AA',
  },
  {
    id: 'a05',
    line1: '9 Brindlemere Lane',
    line2: '',
    town: 'Marrowby',
    postcode: 'QX7 5AA',
  },
  {
    id: 'a06',
    line1: '1 Corvane Close',
    line2: '',
    town: 'Lower Ashwick',
    postcode: 'QZ2 1HN',
  },
  {
    id: 'a07',
    line1: '4 Corvane Close',
    line2: '',
    town: 'Lower Ashwick',
    postcode: 'QZ2 1HN',
  },
  {
    id: 'a08',
    line1: '22 Thistlewick Road',
    line2: '',
    town: 'Lower Ashwick',
    postcode: 'QZ2 1HP',
  },
  {
    id: 'a09',
    line1: '40 Thistlewick Road',
    line2: '',
    town: 'Lower Ashwick',
    postcode: 'QZ2 1HP',
  },
  {
    id: 'a10',
    line1: '7 Hallowmere Way',
    line2: '',
    town: 'Pellham',
    postcode: 'QV3 9LR',
  },
  {
    id: 'a11',
    line1: '11 Hallowmere Way',
    line2: '',
    town: 'Pellham',
    postcode: 'QV3 9LR',
  },
]

/** The fewest characters a search needs before the finder looks: a shorter query matches too much to help. */
const MIN_QUERY_LENGTH = 3

/** The most matches the list shows at once. */
const MAX_SHOWN = 6

/** What the structured fields hold before anything is chosen or typed: nothing. */
const EMPTY_FIELDS: AddressFields = {
  line1: '',
  line2: '',
  town: '',
  postcode: '',
}

/**
 * Which way the finder works: through the list, or by hand.
 *
 * - `search`: the combobox finds an address and fills the fields
 * - `manual`: the reader types each field, and the finder is put away
 */
type FinderMode = 'search' | 'manual'

/** Everything the specimen's components draw from. */
export interface FinderState {
  /** Whether the finder is searching, or the reader has chosen to type the address. */
  readonly mode: FinderMode
  /** What the reader typed in the finder's input. */
  readonly query: string
  /** Whether the list of matches is open. */
  readonly isOpen: boolean
  /** The index of the highlighted match, or -1 for none. */
  readonly activeIndex: number
  /** The values of the structured fields. */
  readonly fields: AddressFields
  /** Whether the fields hold an address the reader chose from the list. */
  readonly hasChosen: boolean
  /** The sentence the live region says: what the last step did, with the count of matches. */
  readonly message: string
}

/** What can happen to the finder. */
type FinderAction =
  | { readonly type: 'type'; readonly query: string }
  | { readonly type: 'move'; readonly step: 1 | -1 }
  | { readonly type: 'choose'; readonly index?: number }
  | { readonly type: 'close' }
  | { readonly type: 'blur' }
  | { readonly type: 'clear-query' }
  | {
      readonly type: 'field'
      readonly field: AddressField
      readonly value: string
    }
  | { readonly type: 'manual' }
  | { readonly type: 'search-again' }

/** What the finder is doing, in the words the page names the state with. */
type FinderPhase =
  'empty' | 'typing' | 'suggestions' | 'none-found' | 'chosen' | 'manual'

/** The name the page gives each {@link FinderPhase}. */
export const PHASE_NAMES: Readonly<Record<FinderPhase, string>> = {
  empty: 'Empty',
  typing: 'Typing',
  suggestions: 'Suggestions',
  'none-found': 'None found',
  chosen: 'Chosen',
  manual: 'Manual entry',
}

/** What the live region says before anything has happened. */
const READY_MESSAGE =
  'Ready. Type a postcode or a street, or press one of the examples. The finder starts at 3 characters.'

/**
 * Writes a number of addresses as a phrase: "1 address", "6 addresses".
 *
 * @param count - The number.
 * @returns The phrase.
 */
function addressesPhrase(count: number): string {
  return count === 1 ? '1 address' : `${String(count)} addresses`
}

/**
 * Writes an address on one line, the way the live region and the list's options name it.
 *
 * @param record - The address, or the structured fields.
 * @returns The lines joined by commas, with no empty part.
 *
 * @example
 * ```ts
 * summaryOf(ADDRESSES[4]) // => '14 Chertwhorl Row, Flat 3, Marrowby, QX7 4TB'
 * ```
 */
export function summaryOf(
  record: Pick<AddressRecord, 'line1' | 'line2' | 'town' | 'postcode'>,
): string {
  return [record.line1, record.line2, record.town, record.postcode]
    .filter((part) => part !== '')
    .join(', ')
}

/**
 * Makes the DOM id of an option of the list, which the input's `aria-activedescendant` points at.
 *
 * @param index - The option's place in the list.
 * @returns The option's id.
 *
 * @example
 * ```ts
 * optionIdOf(2) // => 'address-option-2'
 * ```
 */
export function optionIdOf(index: number): string {
  return `address-option-${String(index)}`
}

/** What a search finds: the matches that fit the list, and how many there are in all. */
interface SearchResult {
  /** The first {@link MAX_SHOWN} matches, in the database's order. */
  readonly shown: readonly AddressRecord[]
  /** How many addresses match in all. */
  readonly total: number
}

/**
 * Looks a typed query up in the database: a postcode matches by its start with or without the space, and any other
 * words match anywhere in the address, in any order.
 *
 * A query shorter than {@link MIN_QUERY_LENGTH} finds nothing. The reducer calls it on every change of the query.
 *
 * @param query - What the reader typed.
 * @returns The matches that fit the list and the count of all of them.
 *
 * @example
 * ```ts
 * searchAddresses('QX7 4').total // => 3
 * searchAddresses('corvane').shown.map((record) => record.line1) // => ['1 Corvane Close', '4 Corvane Close']
 * ```
 */
export function searchAddresses(query: string): SearchResult {
  const trimmed = query.trim().toLowerCase()
  // A query that is too short matches too much to help, so the finder does not look
  if (trimmed.length < MIN_QUERY_LENGTH) {
    return { shown: [], total: 0 }
  }
  const compact = trimmed.replace(/\s+/gu, '')
  const words = trimmed.split(/\s+/u)
  const matches = ADDRESSES.filter((record) => {
    const postcode = record.postcode.toLowerCase().replace(/\s+/gu, '')
    // A postcode, typed whole or in part, matches by its start
    if (postcode.startsWith(compact)) {
      return true
    }
    const haystack = summaryOf(record).toLowerCase()
    // Any other words must each be somewhere in the address
    return words.every((word) => haystack.includes(word))
  })
  return { shown: matches.slice(0, MAX_SHOWN), total: matches.length }
}

/**
 * Makes the state the page opens in: nothing typed, the list shut, the fields empty.
 *
 * `useReducer` calls it once when the specimen starts.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFinderState().mode // => 'search'
 * ```
 */
export function initialFinderState(): FinderState {
  return {
    mode: 'search',
    query: '',
    isOpen: false,
    activeIndex: -1,
    fields: EMPTY_FIELDS,
    hasChosen: false,
    message: READY_MESSAGE,
  }
}

/**
 * Says what the live region says after the query changes: how many matches, how to work them, or why there are none.
 *
 * @param query - What the reader typed.
 * @param result - What the search found.
 * @returns The sentence.
 */
function messageForQuery(query: string, result: SearchResult): string {
  const trimmed = query.trim()
  // An empty input goes back to the opening words
  if (trimmed === '') {
    return READY_MESSAGE
  }
  // Under the minimum the finder waits, and says how much it needs
  if (trimmed.length < MIN_QUERY_LENGTH) {
    return `Keep typing: the finder looks from ${String(MIN_QUERY_LENGTH)} characters.`
  }
  // No match is said in words, with the way out
  if (result.total === 0) {
    return `No address found for ${trimmed}. Check what you typed, or enter the address by hand.`
  }
  const use = 'Use the Up and Down arrows to move and Enter to choose.'
  // More matches than the list holds: say so and ask for more characters
  if (result.total > result.shown.length) {
    return `${addressesPhrase(result.total)} found, ${String(result.shown.length)} shown. Keep typing to narrow them. ${use}`
  }
  return `${addressesPhrase(result.total)} found. ${use}`
}

/**
 * Moves the highlight one step through the matches and opens the list if it is shut.
 *
 * Down from nothing goes to the first match and Up from nothing goes to the last; past either end the highlight wraps.
 *
 * @param state - The state before.
 * @param step - 1 for Down, -1 for Up.
 * @returns The state after the move.
 */
function moved(state: FinderState, step: 1 | -1): FinderState {
  const { shown } = searchAddresses(state.query)
  // With no matches there is nothing to highlight
  if (shown.length === 0) {
    return state
  }
  const last = shown.length - 1
  // From nothing, Down goes to the first and Up to the last; otherwise one step, wrapping at the ends
  let next = step === 1 ? 0 : last
  // With the list open and a match highlighted, the highlight moves one step from where it is
  if (state.isOpen && state.activeIndex >= 0) {
    next = (state.activeIndex + step + shown.length) % shown.length
  }
  return { ...state, isOpen: true, activeIndex: next }
}

/**
 * Puts the chosen address in the structured fields and puts the list away.
 *
 * @param state - The state before.
 * @param index - The match to take, or `undefined` for the highlighted one.
 * @returns The state after the choice, or the same state when nothing is highlighted.
 */
function chosen(state: FinderState, index: number | undefined): FinderState {
  const { shown } = searchAddresses(state.query)
  const record = shown[index ?? state.activeIndex]
  // Enter with nothing highlighted chooses nothing
  if (record === undefined) {
    return state
  }
  return {
    ...state,
    mode: 'search',
    query: '',
    isOpen: false,
    activeIndex: -1,
    fields: {
      line1: record.line1,
      line2: record.line2,
      town: record.town,
      postcode: record.postcode,
    },
    hasChosen: true,
    message: `Chose ${summaryOf(record)}. The address fields below are filled in, and you can change them.`,
  }
}

/**
 * Applies one step to the finder. The specimen's `useReducer` calls it for every action its components send.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * finderReducer(initialFinderState(), { type: 'type', query: 'QX7' }).isOpen // => true
 * ```
 */
export function finderReducer(
  state: FinderState,
  action: FinderAction,
): FinderState {
  // Each kind of action has its own rule
  switch (action.type) {
    case 'type': {
      const result = searchAddresses(action.query)
      return {
        ...state,
        query: action.query,
        isOpen: result.shown.length > 0,
        activeIndex: -1,
        message: messageForQuery(action.query, result),
      }
    }
    case 'move':
      return moved(state, action.step)
    case 'choose':
      return chosen(state, action.index)
    case 'close':
      return state.isOpen
        ? {
            ...state,
            isOpen: false,
            activeIndex: -1,
            message:
              'The list is closed. Press Escape again to clear what you typed.',
          }
        : state
    case 'blur':
      // The focus left the input: the list goes without a word, and the text stays
      return state.isOpen ? { ...state, isOpen: false, activeIndex: -1 } : state
    case 'clear-query':
      return {
        ...state,
        query: '',
        isOpen: false,
        activeIndex: -1,
        message: READY_MESSAGE,
      }
    case 'field':
      return {
        ...state,
        fields: { ...state.fields, [action.field]: action.value },
      }
    case 'manual':
      return {
        ...state,
        mode: 'manual',
        query: '',
        isOpen: false,
        activeIndex: -1,
        hasChosen: false,
        message:
          'Entering the address by hand. Fill in each field below, or go back to the finder.',
      }
    case 'search-again':
      return {
        ...initialFinderState(),
        message: 'Back to the finder. Type a postcode or a street.',
      }
  }
}

/**
 * Names what the finder is doing. By hand outranks everything; then the open list, then a search that found nothing,
 * then a query typed so far, then a chosen address, then nothing at all.
 *
 * @param state - The state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialFinderState()) // => 'empty'
 * ```
 */
export function phaseOf(state: FinderState): FinderPhase {
  // The reader put the finder away
  if (state.mode === 'manual') {
    return 'manual'
  }
  // An open list is what the reader is working with
  if (state.isOpen && searchAddresses(state.query).shown.length > 0) {
    return 'suggestions'
  }
  const trimmed = state.query.trim()
  // A long enough query that matches nothing is its own state
  if (
    trimmed.length >= MIN_QUERY_LENGTH &&
    searchAddresses(trimmed).total === 0
  ) {
    return 'none-found'
  }
  // Something typed, so far or with the list shut
  if (trimmed !== '') {
    return 'typing'
  }
  return state.hasChosen ? 'chosen' : 'empty'
}

/** The one button under the finder: its words, and what it does. */
interface SecondaryAction {
  /** The words on the button. */
  readonly label: string
  /** What a press does: put the finder away (`manual`), or bring it back with nothing chosen (`search-again`). */
  readonly kind: 'manual' | 'search-again'
}

/**
 * Says which button stands under the finder: Enter it by hand while the finder works, Start again once an address is
 * chosen, and Search for an address instead while the reader types by hand.
 *
 * The specimen draws the one button it returns.
 *
 * @param state - The state.
 * @returns The button's words and what it does.
 *
 * @example
 * ```ts
 * secondaryActionOf(initialFinderState()) // => { label: 'Enter it by hand', kind: 'manual' }
 * ```
 */
export function secondaryActionOf(
  state: Pick<FinderState, 'mode' | 'hasChosen'>,
): SecondaryAction {
  // By hand, the way back to the finder is the button
  if (state.mode === 'manual') {
    return { label: 'Search for an address instead', kind: 'search-again' }
  }
  // A chosen address is dropped by starting again
  if (state.hasChosen) {
    return { label: 'Start again', kind: 'search-again' }
  }
  return { label: 'Enter it by hand', kind: 'manual' }
}

/**
 * Says where the structured fields' values came from, for the note under them.
 *
 * @param mode - Whether the finder works or the reader types by hand.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * fieldsNoteOf('search') // => 'Chosen from the list. Check it, and change anything that is wrong.'
 * ```
 */
export function fieldsNoteOf(mode: FinderState['mode']): string {
  return mode === 'manual'
    ? 'Entered by hand: the finder is put away until you ask for it.'
    : 'Chosen from the list. Check it, and change anything that is wrong.'
}

/**
 * Says what a key does in the combobox's input, as the action to apply: the Down and Up arrows move the highlight,
 * Enter chooses the highlighted match, and Escape shuts an open list and, when the list is already shut, clears the
 * input.
 *
 * The input's key handler calls it on each key down and dispatches what it returns.
 *
 * @param key - The key's `key` value.
 * @param isListOpen - Whether the list is open.
 * @param hasHighlight - Whether a match is highlighted.
 * @param hasQuery - Whether the input holds text.
 * @returns The action to apply, or `null` for a key the input keeps for itself.
 *
 * @example
 * ```ts
 * actionForKey('Escape', true, false, true) // => { type: 'close' }
 * actionForKey('Enter', true, true, true) // => { type: 'choose' }
 * ```
 */
export function actionForKey(
  key: string,
  isListOpen: boolean,
  hasHighlight: boolean,
  hasQuery: boolean,
): FinderAction | null {
  // Each key the combobox uses has one action; every other key types
  switch (key) {
    case 'ArrowDown':
      return { type: 'move', step: 1 }
    case 'ArrowUp':
      return { type: 'move', step: -1 }
    case 'Enter':
      // Enter only chooses a highlighted match; otherwise it does nothing and does not send the form
      return isListOpen && hasHighlight ? { type: 'choose' } : null
    case 'Escape':
      // The first Escape shuts the list, the next one clears the text
      if (isListOpen) {
        return { type: 'close' }
      }
      return hasQuery ? { type: 'clear-query' } : null
    default:
      return null
  }
}
