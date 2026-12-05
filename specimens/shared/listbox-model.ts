import { idForListKey } from './list-navigation.ts'

/** One option of a listbox: the least a list of options needs to know about each. */
export interface ListboxOption {
  /** The option's id, unique in its list. */
  readonly id: string
  /** The words of the option, which a typed letter is matched against. */
  readonly label: string
  /** The heading of the group the option stands in; options with the same heading that follow each other form a group. */
  readonly group?: string
  /** Whether the option can be focused but not chosen. */
  readonly isDisabled?: boolean
}

/**
 * How a list takes a choice.
 * - `follows-focus`: one option is chosen, and moving the focus chooses it (a quick pick with no extra key).
 * - `single`: one option is chosen, and only Space, Enter or a press chooses it; the arrows only move.
 * - `multiple`: any number are chosen; Space or a press flips one, and Shift extends the choice.
 */
export type ListboxMode = 'follows-focus' | 'single' | 'multiple'

/** What a listbox remembers: where the focus is, what is chosen and where a range of choices starts. */
export interface ListboxState {
  /** The id of the option that has the focus (the one Tab stops on). */
  readonly focusedId: string
  /** The ids of the chosen options, in the order the list has them. */
  readonly selectedIds: readonly string[]
  /** The id of the option chosen last, where Shift+Space starts a range from. */
  readonly anchorId: string
}

/** What can happen to a listbox, as the reducer {@link reduceListbox} takes it. */
export type ListboxEvent =
  | { readonly type: 'focus'; readonly id: string }
  | { readonly type: 'choose'; readonly id: string }
  | { readonly type: 'toggle'; readonly id: string }
  | { readonly type: 'step-toggle'; readonly id: string }
  | {
      readonly type: 'range'
      readonly fromId: string
      readonly toId: string
      readonly focusId: string
    }
  | { readonly type: 'all' }

/** A key press as the listbox reads it: the key and the modifiers that change what it does. */
interface ListboxKeyPress {
  /** The key's name, as `KeyboardEvent.key` gives it. */
  readonly key: string
  /** Whether Shift is held. */
  readonly shiftKey: boolean
  /** Whether Control (or Command on a Mac) is held. */
  readonly ctrlKey: boolean
}

/** How long a pause ends a typed word, in milliseconds: typeahead starts a new word after it. */
const TYPEAHEAD_RESET_MS = 500

/**
 * Gives the state a listbox starts in.
 *
 * Each specimen that has a listbox calls it once, with the ids chosen at the start.
 *
 * @param focusedId - The option that has the focus at the start.
 * @param selectedIds - The ids that are chosen at the start.
 * @returns The starting state, with the focused option as the start of any range.
 *
 * @example
 * ```ts
 * initialListboxState('chime', ['chime']) // => { focusedId: 'chime', selectedIds: ['chime'], anchorId: 'chime' }
 * ```
 */
export function initialListboxState(
  focusedId: string,
  selectedIds: readonly string[],
): ListboxState {
  return { focusedId, selectedIds, anchorId: focusedId }
}

/**
 * Finds the option with an id.
 *
 * @param options - The listbox's options.
 * @param id - The id to look for.
 * @returns The option, or `undefined` when no option has the id.
 *
 * @example
 * ```ts
 * optionOf([{ id: 'a', label: 'A' }], 'a') // => { id: 'a', label: 'A' }
 * ```
 */
function optionOf(
  options: readonly ListboxOption[],
  id: string,
): ListboxOption | undefined {
  return options.find((option) => option.id === id)
}

/**
 * Keeps the chosen ids in the order the list has them, so that two ways to the same choice give the same state.
 *
 * @param options - The listbox's options.
 * @param ids - Any ids that are chosen, in any order.
 * @returns The same ids in the list's order, without a repeat.
 *
 * @example
 * ```ts
 * inListOrder([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], ['b', 'a']) // => ['a', 'b']
 * ```
 */
function inListOrder(
  options: readonly ListboxOption[],
  ids: readonly string[],
): readonly string[] {
  return options
    .filter((option) => ids.includes(option.id))
    .map((option) => option.id)
}

/**
 * Gives the ids between two options of the list, both included, in list order, whichever of the two comes first.
 *
 * @param options - The listbox's options.
 * @param fromId - One end of the range.
 * @param toId - The other end of the range.
 * @returns The ids of the options in the range that can be chosen (a disabled option is left out).
 *
 * @example
 * ```ts
 * rangeBetween([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], 'c', 'a') // => ['a', 'b', 'c']
 * ```
 */
export function rangeBetween(
  options: readonly ListboxOption[],
  fromId: string,
  toId: string,
): readonly string[] {
  const from = options.findIndex((option) => option.id === fromId)
  const to = options.findIndex((option) => option.id === toId)
  // An id that is not in the list gives no range
  if (from < 0 || to < 0) {
    return []
  }
  return options
    .slice(Math.min(from, to), Math.max(from, to) + 1)
    .filter((option) => option.isDisabled !== true)
    .map((option) => option.id)
}

/**
 * Moves the focus onto an option, and keeps the choice as it was, except in a list where the focus chooses.
 *
 * @param mode - How the list takes a choice.
 * @param state - The state before.
 * @param id - The option the focus lands on.
 * @param isChoosable - Whether the option can be chosen.
 * @returns The state after.
 */
function focusOnto(
  mode: ListboxMode,
  state: ListboxState,
  id: string,
  isChoosable: boolean,
): ListboxState {
  // In a list where the focus chooses, arriving on an option chooses it
  return mode === 'follows-focus' && isChoosable
    ? { focusedId: id, selectedIds: [id], anchorId: id }
    : { ...state, focusedId: id }
}

/**
 * Flips one option of a list of several choices; a disabled option only takes the focus.
 *
 * @param options - The listbox's options.
 * @param state - The state before.
 * @param id - The option to flip.
 * @param isChoosable - Whether the option can be chosen.
 * @returns The state after.
 */
function flipOption(
  options: readonly ListboxOption[],
  state: ListboxState,
  id: string,
  isChoosable: boolean,
): ListboxState {
  // A disabled option only takes the focus
  if (!isChoosable) {
    return { ...state, focusedId: id }
  }
  const wasSelected = state.selectedIds.includes(id)
  const nextIds = wasSelected
    ? state.selectedIds.filter((selectedId) => selectedId !== id)
    : [...state.selectedIds, id]
  return {
    focusedId: id,
    selectedIds: inListOrder(options, nextIds),
    // The anchor is the option that was chosen last: a range starts from it
    anchorId: wasSelected ? state.anchorId : id,
  }
}

/**
 * Chooses every option that can be chosen, or clears them all when they all were; a disabled option keeps the choice it
 * had.
 *
 * @param options - The listbox's options.
 * @param state - The state before.
 * @returns The state after.
 */
function flipAll(
  options: readonly ListboxOption[],
  state: ListboxState,
): ListboxState {
  const chooseable = options.filter((option) => option.isDisabled !== true)
  const isEveryOneChosen = chooseable.every((option) =>
    state.selectedIds.includes(option.id),
  )
  const kept = options
    .filter(
      (option) =>
        option.isDisabled === true && state.selectedIds.includes(option.id),
    )
    .map((option) => option.id)
  return {
    ...state,
    selectedIds: isEveryOneChosen
      ? kept
      : inListOrder(options, [
          ...kept,
          ...chooseable.map((option) => option.id),
        ]),
  }
}

/**
 * Works out the state after something happens to a listbox. Moving the focus never changes a choice, except in a list
 * where the focus chooses; a disabled option takes the focus but never a choice.
 *
 * The listbox view calls it for every key, press and typed letter, and the action list's choice modes do too.
 *
 * @param options - The listbox's options.
 * @param mode - How the list takes a choice.
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * reduceListbox(options, 'multiple', initialListboxState('a', []), { type: 'toggle', id: 'a' }).selectedIds // => ['a']
 * ```
 */
export function reduceListbox(
  options: readonly ListboxOption[],
  mode: ListboxMode,
  state: ListboxState,
  event: ListboxEvent,
): ListboxState {
  // Select all flips every option that can be chosen
  if (event.type === 'all') {
    return flipAll(options, state)
  }
  // A range chooses everything between its two ends
  if (event.type === 'range') {
    return {
      focusedId: event.focusId,
      selectedIds: inListOrder(options, [
        ...state.selectedIds,
        ...rangeBetween(options, event.fromId, event.toId),
      ]),
      anchorId: event.fromId,
    }
  }
  // The option the event is about: a disabled one may be focused, never chosen
  const target = optionOf(options, event.id)
  const isChoosable = target !== undefined && target.isDisabled !== true
  // The focus moves, and where the focus chooses it chooses too
  if (event.type === 'focus') {
    return focusOnto(mode, state, event.id, isChoosable)
  }
  // Choosing replaces the earlier choice with this option
  if (event.type === 'choose') {
    return isChoosable
      ? { focusedId: event.id, selectedIds: [event.id], anchorId: event.id }
      : { ...state, focusedId: event.id }
  }
  // Toggle and step-toggle both flip one option
  return flipOption(options, state, event.id, isChoosable)
}

/**
 * Reads a movement key: the arrows, Home and End move the focus; in a list of several choices Shift+arrow also flips the
 * option it lands on, and Control+Shift+Home or End chooses from the focus to an end and takes the focus there.
 *
 * @param options - The listbox's options.
 * @param isMultiple - Whether the list takes several choices.
 * @param state - The state before the key.
 * @param press - The key and its modifiers.
 * @returns The event the key makes, or `null` for a key that does not move the focus.
 */
function eventForMovement(
  options: readonly ListboxOption[],
  isMultiple: boolean,
  state: ListboxState,
  press: ListboxKeyPress,
): ListboxEvent | null {
  const ids = options.map((option) => option.id)
  const movedId = idForListKey(press.key, ids, ids.indexOf(state.focusedId))
  // A key that is no movement key has nowhere to move
  if (movedId === null) {
    return null
  }
  const isEnd = press.key === 'Home' || press.key === 'End'
  // Control+Shift+Home or End chooses from the focus to that end
  if (isMultiple && press.ctrlKey && press.shiftKey && isEnd) {
    return {
      type: 'range',
      fromId: state.focusedId,
      toId: movedId,
      focusId: movedId,
    }
  }
  // Shift and an arrow move the focus and flip the option it lands on
  if (isMultiple && press.shiftKey && !isEnd) {
    return { type: 'step-toggle', id: movedId }
  }
  return { type: 'focus', id: movedId }
}

/**
 * Reads a choice key: Space and Enter choose the focused option (Enter only in a list of one choice); in a list of
 * several choices Shift+Space chooses the range from the last choice to the focus, and Control+A chooses all or none.
 *
 * @param isMultiple - Whether the list takes several choices.
 * @param state - The state before the key.
 * @param press - The key and its modifiers.
 * @returns The event the key makes, or `null` for a key that chooses nothing.
 */
function eventForChoice(
  isMultiple: boolean,
  state: ListboxState,
  press: ListboxKeyPress,
): ListboxEvent | null {
  // Control+A chooses everything, or nothing when everything is chosen already
  if (isMultiple && press.ctrlKey && press.key.toLowerCase() === 'a') {
    return { type: 'all' }
  }
  // Space chooses the focused option, and with Shift chooses a range
  if (press.key === ' ') {
    // Shift+Space chooses the range from the last choice to the focused option
    if (isMultiple && press.shiftKey) {
      return {
        type: 'range',
        fromId: state.anchorId,
        toId: state.focusedId,
        focusId: state.focusedId,
      }
    }
    return isMultiple
      ? { type: 'toggle', id: state.focusedId }
      : { type: 'choose', id: state.focusedId }
  }
  // Enter chooses in a list of one choice; in a list of several Space is the key
  return press.key === 'Enter' && !isMultiple
    ? { type: 'choose', id: state.focusedId }
    : null
}

/**
 * Reads a key as the thing it does to a listbox, following the keys of the WAI-ARIA listbox pattern: the arrows, Home
 * and End move the focus; Space and Enter choose; in a list of several choices Shift+arrow moves and flips, Shift+Space
 * chooses the range from the last choice to the focus, Control+Shift+Home or End chooses up to an end, and Control+A
 * chooses all (or none).
 *
 * The listbox view asks it first for every key that is pressed on an option.
 *
 * @param options - The listbox's options.
 * @param mode - How the list takes a choice.
 * @param state - The state before the key.
 * @param press - The key and its modifiers.
 * @returns The event the key makes, or `null` for a key the listbox does not take (Tab, a letter).
 *
 * @example
 * ```ts
 * eventForKey(options, 'multiple', initialListboxState('a', []), { key: ' ', shiftKey: false, ctrlKey: false })
 * // => { type: 'toggle', id: 'a' }
 * ```
 */
export function eventForKey(
  options: readonly ListboxOption[],
  mode: ListboxMode,
  state: ListboxState,
  press: ListboxKeyPress,
): ListboxEvent | null {
  const isMultiple = mode === 'multiple'
  return (
    eventForMovement(options, isMultiple, state, press) ??
    eventForChoice(isMultiple, state, press)
  )
}

/**
 * Tells whether a key is a letter, a digit or a sign that typeahead takes: one printable character, with no Control,
 * Command or Alt held, and not Space (which chooses).
 *
 * @param event - The key event, or the least of it that is read.
 * @returns Whether the key adds to the typed word.
 *
 * @example
 * ```ts
 * isTypeaheadKey({ key: 'd', ctrlKey: false, metaKey: false, altKey: false }) // => true
 * isTypeaheadKey({ key: ' ', ctrlKey: false, metaKey: false, altKey: false }) // => false
 * ```
 */
export function isTypeaheadKey(event: {
  readonly key: string
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly altKey: boolean
}): boolean {
  return (
    event.key.length === 1 &&
    event.key !== ' ' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  )
}

/**
 * Adds a typed character to the word typeahead is building, or starts a new word when the reader paused.
 *
 * @param word - The word typed so far.
 * @param character - The character just typed.
 * @param sinceLastKeyMs - How long ago the last character was typed, in milliseconds.
 * @returns The new word, in lower case.
 *
 * @example
 * ```ts
 * extendTypeahead('ha', 'r', 200) // => 'har'
 * extendTypeahead('ha', 'r', 900) // => 'r'
 * ```
 */
export function extendTypeahead(
  word: string,
  character: string,
  sinceLastKeyMs: number,
): string {
  return sinceLastKeyMs > TYPEAHEAD_RESET_MS
    ? character.toLowerCase()
    : `${word}${character.toLowerCase()}`
}

/**
 * Finds the option a typed word jumps to: the first option after the focused one (wrapping round the end) whose words
 * start with it. One letter typed again and again steps through the options that start with that letter, and a longer
 * word starts its search at the focused option, so that typing on narrows the match instead of leaving it.
 *
 * @param options - The listbox's options.
 * @param focusedId - The option that has the focus.
 * @param word - The word typed so far, in lower case.
 * @returns The id to move the focus to, or `null` when no option starts with the word.
 *
 * @example
 * ```ts
 * typeaheadTarget([{ id: 'a', label: 'Fern' }, { id: 'b', label: 'Gust' }], 'a', 'g') // => 'b'
 * ```
 */
export function typeaheadTarget(
  options: readonly ListboxOption[],
  focusedId: string,
  word: string,
): string | null {
  // A letter typed again and again counts as one letter, so that it steps through the options with that letter
  const isRepeatedLetter =
    word.length > 1 && [...word].every((letter) => letter === word.charAt(0))
  const wanted = isRepeatedLetter ? word.charAt(0) : word
  const focusedIndex = options.findIndex((option) => option.id === focusedId)
  const startIndex = wanted.length === 1 ? focusedIndex + 1 : focusedIndex
  // Each option once, starting where the search begins and wrapping round the end
  for (let offset = 0; offset < options.length; offset++) {
    const option = options[(startIndex + offset) % options.length]
    // The first option whose words start with the typed word is the target
    if (option?.label.toLowerCase().startsWith(wanted)) {
      return option.id
    }
  }
  return null
}

/** The options of one group of a listbox, with the group's heading when it has one. */
interface ListboxGroup<Option extends ListboxOption> {
  /** The heading, or `undefined` for options that stand in no group. */
  readonly label: string | undefined
  /** The group's options, in order. */
  readonly options: readonly Option[]
}

/**
 * Splits the options into the groups the view draws: neighbours with the same group heading go together.
 *
 * The listbox view calls it on every render.
 *
 * @param options - The listbox's options.
 * @returns The groups in order.
 *
 * @example
 * ```ts
 * groupsOf([{ id: 'a', label: 'A', group: 'One' }, { id: 'b', label: 'B', group: 'One' }]).length // => 1
 * ```
 */
export function groupsOf<Option extends ListboxOption>(
  options: readonly Option[],
): readonly ListboxGroup<Option>[] {
  const groups: { label: string | undefined; options: Option[] }[] = []
  // Each option joins the group before it when the heading is the same, and starts a group otherwise
  for (const option of options) {
    const last = groups.at(-1)
    // The option joins the group before it when the heading is the same
    if (last !== undefined && last.label === option.group) {
      last.options.push(option)
    } else {
      groups.push({ label: option.group, options: [option] })
    }
  }
  return groups
}
