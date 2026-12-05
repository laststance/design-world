/**
 * The rules of a searchable list that keeps its focus in the text field: which options the typed words leave, which
 * option the arrow keys highlight, what `aria-activedescendant` holds, which of the six named states the list is in and
 * what a screen reader would say. The specimen's component only draws what these functions return.
 */

import { idForListKey } from '../shared/list-navigation.ts'

/** Where the keyboard focus lives while the list is open: in the field (virtual focus) or on the option (real focus). */
export type FocusMode = 'virtual' | 'real'

/** One option of the made-up list: a trail of a made-up park. */
interface Trail {
  /** The option's `id`, which `aria-activedescendant` holds while the option is highlighted. */
  readonly id: string
  /** The words of the option. */
  readonly name: string
  /** Whether the trail is closed: the option stays in the list, but it cannot be chosen. */
  readonly isClosed: boolean
}

/** The options, in the order the list shows them. One of them is closed, so that the list has a disabled option. */
const TRAILS: readonly Trail[] = [
  { id: 'trail-alder-bend', name: 'Alder Bend', isClosed: false },
  { id: 'trail-birch-hollow', name: 'Birch Hollow', isClosed: false },
  { id: 'trail-cedar-ridge', name: 'Cedar Ridge', isClosed: false },
  { id: 'trail-dune-walk', name: 'Dune Walk', isClosed: true },
  { id: 'trail-elm-meadow', name: 'Elm Meadow', isClosed: false },
  { id: 'trail-fern-gully', name: 'Fern Gully', isClosed: false },
  { id: 'trail-granite-step', name: 'Granite Step', isClosed: false },
  { id: 'trail-heron-marsh', name: 'Heron Marsh', isClosed: false },
]

/** The name of the field, which a screen reader says first. */
export const FIELD_NAME = 'Find a trail'

/** One of the six named states of the list, which the page says in words. */
export type Phase =
  | 'closed'
  | 'open'
  | 'option-active'
  | 'option-chosen'
  | 'no-results'
  | 'disabled-option'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  closed: 'Closed',
  open: 'Open',
  'option-active': 'Option active',
  'option-chosen': 'Option chosen',
  'no-results': 'No results',
  'disabled-option': 'Disabled option',
}

/** Everything the list's rules know. */
export interface ComboState {
  /** Where the focus lives while the list is open. */
  readonly mode: FocusMode
  /** The words in the field. */
  readonly query: string
  /** Whether the list is asked to be shown. */
  readonly isOpen: boolean
  /** The id of the highlighted option, `null` while none is. */
  readonly activeId: string | null
  /** The id of the option that was chosen last, `null` before the first choice. */
  readonly chosenId: string | null
  /** The sentence that says what the last key or press did. */
  readonly message: string
}

/** What can happen to the list. */
export type ComboAction =
  | { readonly type: 'type'; readonly query: string }
  | { readonly type: 'open' }
  | { readonly type: 'close' }
  | {
      readonly type: 'move'
      readonly key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End'
    }
  | { readonly type: 'leave-list' }
  | { readonly type: 'choose'; readonly id: string | null }
  | { readonly type: 'mode'; readonly mode: FocusMode }
  | { readonly type: 'lost-typing'; readonly key: string }

/** What the page and a screen reader hold about the list at one moment. */
export interface ListReport {
  /** The value of `aria-expanded` on the field. */
  readonly isExpanded: boolean
  /** The value of `aria-activedescendant` on the field, `null` where the attribute is not set. */
  readonly activeDescendant: string | null
  /** The element that holds the DOM focus, in words. */
  readonly focusHolder: string
  /** Where a letter typed now goes. */
  readonly typingGoesTo: string
  /** What a screen reader says, written out. */
  readonly announcement: string
}

/**
 * Builds the state the list starts in: closed, empty, with the focus kept in the field.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialComboState().isOpen // => false
 * ```
 */
export function initialComboState(): ComboState {
  return {
    mode: 'virtual',
    query: '',
    isOpen: false,
    activeId: null,
    chosenId: null,
    message: 'Click the field or press Down Arrow to open the list.',
  }
}

/**
 * Finds a trail by its id.
 *
 * @param id - A trail's id, or `null`.
 * @returns The trail, or `undefined` for `null` and for an id the list does not hold.
 *
 * @example
 * ```ts
 * trailOf('trail-cedar-ridge')?.name // => 'Cedar Ridge'
 * ```
 */
function trailOf(id: string | null): Trail | undefined {
  return TRAILS.find((trail) => trail.id === id)
}

/**
 * Lists the options the words in the field leave. The words are matched anywhere in a name, without regard to case. Once
 * a choice is made the field holds that choice's name, and the list shows every option again, so that the reader sees
 * the others.
 *
 * The reducer and the component both ask it, so the keys and the picture always agree on which options exist.
 *
 * @param state - The list's state.
 * @returns The options that match, in the list's order.
 *
 * @example
 * ```ts
 * visibleTrails({ ...initialComboState(), query: 'ge' }).map((trail) => trail.name) // => ['Alder Bend', 'Birch Hollow', 'Cedar Ridge', ...]
 * ```
 */
export function visibleTrails(state: ComboState): readonly Trail[] {
  const words = state.query.trim().toLowerCase()
  const chosen = trailOf(state.chosenId)
  // A field that holds a choice, or nothing, filters nothing
  if (words === '' || chosen?.name.toLowerCase() === words) {
    return TRAILS
  }
  return TRAILS.filter((trail) => trail.name.toLowerCase().includes(words))
}

/**
 * Names the state the list is in.
 *
 * The status panel and the key read it on every render.
 *
 * @param state - The list's state.
 * @returns One of the six named states.
 *
 * @example
 * ```ts
 * phaseOf({ ...initialComboState(), isOpen: true }) // => 'open'
 * ```
 */
export function phaseOf(state: ComboState): Phase {
  // A closed list is either waiting or holding a choice
  if (!state.isOpen) {
    return state.chosenId === null ? 'closed' : 'option-chosen'
  }
  // An open list with nothing left to show says so in words
  if (visibleTrails(state).length === 0) {
    return 'no-results'
  }
  const active = trailOf(state.activeId)
  // The highlighted option is a closed trail: it is named, but it cannot be chosen
  if (active?.isClosed === true) {
    return 'disabled-option'
  }
  return active === undefined ? 'open' : 'option-active'
}

/**
 * Turns a key into what it does to the list, or says that it does nothing there so that the browser keeps the key.
 *
 * With virtual focus the field keeps Home and End for its caret. With real focus the options take them, and a letter
 * typed on an option goes nowhere, which the list reports.
 *
 * The component asks it for every key press inside the list, and stops the browser's own action when it answers.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param state - The list's state.
 * @param isPlainKey - Whether no Control, Meta or Alt key is held.
 * @returns The action, or `null` for a key the list leaves to the browser.
 *
 * @example
 * ```ts
 * actionForKey('ArrowDown', initialComboState(), true) // => { type: 'move', key: 'ArrowDown' }
 * actionForKey('Enter', initialComboState(), true) // => null
 * ```
 */
export function actionForKey(
  key: string,
  state: ComboState,
  isPlainKey: boolean,
): ComboAction | null {
  const isOnOption =
    state.mode === 'real' && state.isOpen && state.activeId !== null
  // A key with a modifier belongs to the browser
  if (!isPlainKey) {
    return null
  }
  // Up Arrow on the first option, with the focus on it, hands the focus back to the field
  if (
    isOnOption &&
    key === 'ArrowUp' &&
    state.activeId === visibleTrails(state)[0]?.id
  ) {
    return { type: 'leave-list' }
  }
  // One answer for each key the list takes
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    return { type: 'move', key }
  }
  // Home and End belong to the options only while an option has the focus
  if ((key === 'Home' || key === 'End') && isOnOption) {
    return { type: 'move', key }
  }
  // Enter chooses the highlighted option of an open list
  if (key === 'Enter' && state.isOpen) {
    return { type: 'choose', id: state.activeId }
  }
  // Escape closes an open list
  if (key === 'Escape' && state.isOpen) {
    return { type: 'close' }
  }
  // A letter typed while the focus is on an option reaches no field
  if (isOnOption && key.length === 1) {
    return { type: 'lost-typing', key }
  }
  return null
}

/**
 * Finds the option a key moves the highlight to, through {@link idForListKey}: it steps by one, stops at the ends and
 * goes to the ends for Home and End. A closed option is a stop like the others, so that a reader learns it is there.
 *
 * @param key - The arrow, Home or End key.
 * @param ids - The ids of the options the list shows, in order.
 * @param activeId - The highlighted option's id, `null` while none is.
 * @returns The id to highlight, `null` for an empty list.
 *
 * @example
 * ```ts
 * targetOf('ArrowDown', ['a', 'b', 'c'], 'a') // => 'b'
 * targetOf('ArrowUp', ['a', 'b', 'c'], null) // => 'c'
 * ```
 */
export function targetOf(
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
  ids: readonly string[],
  activeId: string | null,
): string | null {
  // Nothing is highlighted yet: the first key down or the last key up starts at an end
  if (activeId === null) {
    return (key === 'ArrowUp' || key === 'End' ? ids.at(-1) : ids[0]) ?? null
  }
  return idForListKey(key, ids, ids.indexOf(activeId))
}

/**
 * Writes the sentence that says which option a key highlighted.
 *
 * @param key - The key that moved the highlight.
 * @param name - The highlighted option's name.
 * @param place - Its place in the list shown, from 1.
 * @param total - How many options the list shows.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * movedMessage('ArrowDown', 'Cedar Ridge', 3, 8) // => 'Down Arrow highlighted Cedar Ridge (3 of 8).'
 * ```
 */
function movedMessage(
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
  name: string,
  place: number,
  total: number,
): string {
  const keyNames = {
    ArrowDown: 'Down Arrow',
    ArrowUp: 'Up Arrow',
    Home: 'Home',
    End: 'End',
  } as const
  return `${keyNames[key]} highlighted ${name} (${String(place)} of ${String(total)}).`
}

/** The sentence that says what each way of keeping the focus does, which a switch of the way shows. */
const MODE_MESSAGES: Readonly<Record<FocusMode, string>> = {
  virtual:
    'Virtual focus: the field keeps the focus and aria-activedescendant names the option.',
  real: 'Real focus: each highlighted option takes the DOM focus, and the field loses it.',
}

/**
 * Handles words typed in the field: the list opens, the highlight goes (the options it named may be gone) and the
 * sentence says how many trails are left.
 *
 * @param state - The state before.
 * @param query - The words in the field now.
 * @returns The state after.
 *
 * @example
 * ```ts
 * typeWords(initialComboState(), 'ridge').message // => '1 of 8 trails match. Nothing is highlighted yet.'
 * ```
 */
function typeWords(state: ComboState, query: string): ComboState {
  const next = { ...state, query, isOpen: true, activeId: null }
  const left = visibleTrails(next).length
  const message =
    left === 0
      ? `No trail matches "${query}".`
      : `${String(left)} of ${String(TRAILS.length)} trails match. Nothing is highlighted yet.`
  return { ...next, message }
}

/**
 * Handles an arrow key, Home or End: the list opens if it was closed and the highlight goes to the option the key names.
 *
 * @param state - The state before.
 * @param key - The key that moved.
 * @returns The state after.
 *
 * @example
 * ```ts
 * moveHighlight(initialComboState(), 'ArrowDown').activeId // => 'trail-alder-bend'
 * ```
 */
function moveHighlight(
  state: ComboState,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
): ComboState {
  const ids = visibleTrails(state).map((trail) => trail.id)
  const target = targetOf(key, ids, state.isOpen ? state.activeId : null)
  const name = trailOf(target)?.name
  // An empty list has nothing to highlight
  if (target === null || name === undefined) {
    return { ...state, isOpen: true }
  }
  const place = ids.indexOf(target) + 1
  return {
    ...state,
    isOpen: true,
    activeId: target,
    message: movedMessage(key, name, place, ids.length),
  }
}

/**
 * Handles Enter and a click on an option: an open trail is chosen, a closed one is named and stays unchosen, and nothing
 * highlighted chooses nothing.
 *
 * @param state - The state before.
 * @param id - The id of the option that was pressed or highlighted, `null` for none.
 * @returns The state after.
 *
 * @example
 * ```ts
 * chooseTrail(initialComboState(), 'trail-cedar-ridge').query // => 'Cedar Ridge'
 * ```
 */
function chooseTrail(state: ComboState, id: string | null): ComboState {
  const trail = trailOf(id)
  // Enter with nothing highlighted chooses nothing
  if (trail === undefined) {
    return {
      ...state,
      message:
        'Nothing is highlighted, so nothing was chosen. Press Down Arrow first.',
    }
  }
  // A closed trail stays in the list and cannot be chosen
  if (trail.isClosed) {
    return {
      ...state,
      activeId: trail.id,
      message: `${trail.name} is closed, so nothing was chosen. The list stays open.`,
    }
  }
  return {
    ...state,
    query: trail.name,
    isOpen: false,
    activeId: null,
    chosenId: trail.id,
    message: `Chose ${trail.name}. The list closed and the field holds its name.`,
  }
}

/**
 * The reducer of the list: what each key, each press and each change of the words does to its state.
 *
 * `useReducer` runs it for every action the component dispatches.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * comboReducer(initialComboState(), { type: 'move', key: 'ArrowDown' }).activeId // => 'trail-alder-bend'
 * ```
 */
export function comboReducer(
  state: ComboState,
  action: ComboAction,
): ComboState {
  // One answer for each kind of action
  switch (action.type) {
    case 'type':
      return typeWords(state, action.query)
    case 'open':
      return {
        ...state,
        isOpen: true,
        message: state.isOpen
          ? state.message
          : 'The list is open. Nothing is highlighted yet.',
      }
    case 'close':
      return {
        ...state,
        isOpen: false,
        activeId: null,
        message: state.isOpen ? 'The list is closed.' : state.message,
      }
    case 'move':
      return moveHighlight(state, action.key)
    case 'leave-list':
      return {
        ...state,
        activeId: null,
        message:
          'Up Arrow on the first option gave the focus back to the field.',
      }
    case 'choose':
      return chooseTrail(state, action.id)
    case 'mode':
      return {
        ...state,
        mode: action.mode,
        isOpen: false,
        activeId: null,
        message: MODE_MESSAGES[action.mode],
      }
    case 'lost-typing':
      return {
        ...state,
        message: `The letter "${action.key}" went nowhere: the focus is on an option, not on the field.`,
      }
  }
}

/**
 * Says what the DOM and a screen reader hold about the list now: the attribute on the field, the element that has the
 * focus, where typing goes, and the words a screen reader says, written out.
 *
 * The report strip draws it, and the component sets `aria-expanded` and `aria-activedescendant` from the same values.
 *
 * @param state - The list's state.
 * @returns The report.
 *
 * @example
 * ```ts
 * reportOf({ ...initialComboState(), isOpen: true, activeId: 'trail-cedar-ridge' }).activeDescendant // => 'trail-cedar-ridge'
 * ```
 */
export function reportOf(state: ComboState): ListReport {
  const shown = visibleTrails(state)
  const isExpanded = state.isOpen && shown.length > 0
  const active = trailOf(state.activeId)
  const isOnOption = state.mode === 'real' && isExpanded && active !== undefined
  const place = shown.findIndex((trail) => trail.id === state.activeId) + 1
  return {
    isExpanded,
    activeDescendant:
      state.mode === 'virtual' && isExpanded ? state.activeId : null,
    focusHolder: isOnOption ? `option "${active.name}"` : 'the field',
    typingGoesTo: isOnOption ? 'nowhere' : 'the field',
    announcement: announcementOf(state, shown, place),
  }
}

/**
 * Writes what a screen reader says, written out: the name of the field when the focus reaches it, then the highlighted
 * option with its place. A real screen reader's words differ from one program to another; this is the shape they share.
 *
 * @param state - The list's state.
 * @param shown - The options the list shows.
 * @param place - The highlighted option's place among them, from 1; 0 while none is.
 * @returns The words.
 */
function announcementOf(
  state: ComboState,
  shown: readonly Trail[],
  place: number,
): string {
  const active = trailOf(state.activeId)
  // The highlighted option is the news: its name, its kind and its place
  if (state.isOpen && active !== undefined) {
    const closedWord = active.isClosed ? ' Unavailable.' : ''
    return `${active.name}. Option.${closedWord} ${String(place)} of ${String(shown.length)}.`
  }
  // Words that match no option are told in words
  if (state.isOpen && shown.length === 0) {
    return `No trails match "${state.query}".`
  }
  const chosen = trailOf(state.chosenId)
  const value = chosen === undefined ? '' : ` ${chosen.name}.`
  const stateWord = state.isOpen ? 'Expanded.' : 'Collapsed.'
  return `${FIELD_NAME}. Combo box. ${stateWord}${value}`
}
