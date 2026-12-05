import {
  clearSegment,
  endTyping,
  jumpSegment,
  neighbourOf,
  stepSegment,
  typeDigit,
  typePeriod,
} from './time-model.ts'
import type { SegmentName, TimeState } from './time-model.ts'

/** How far PageUp and PageDown step each segment: a quarter of an hour, three hours, and nothing for a period (it flips). */
const PAGE_STEP: Readonly<Record<SegmentName, number>> = {
  hour: 3,
  minute: 15,
  period: 1,
}

/** What one key press did to a field. */
interface KeyResult {
  /** Whether the field took the key: the segment then stops the browser from using it. */
  readonly handled: boolean
  /** The field after the key. */
  readonly state: TimeState
  /** Which neighbouring segment to move focus to, or `null` to stay. */
  readonly focus: 'next' | 'previous' | null
}

/** What a key does in a segment, by the kind of key it is: the field after it and where focus goes. */
type KeyHandler = (
  state: TimeState,
  segment: SegmentName,
  key: string,
) => KeyResult

/** The kinds of key a segment takes. */
type KeyKind =
  | 'move'
  | 'enter'
  | 'digit'
  | 'letter'
  | 'step'
  | 'page'
  | 'end'
  | 'erase'
  | 'separator'

/** The keys that are known by their names, each with its kind: the arrows, the paging keys, the erasers and the separators. */
const NAMED_KEY_KINDS: ReadonlyMap<string, KeyKind> = new Map([
  ['ArrowLeft', 'move'],
  ['ArrowRight', 'move'],
  ['Enter', 'enter'],
  ['ArrowUp', 'step'],
  ['ArrowDown', 'step'],
  ['PageUp', 'page'],
  ['PageDown', 'page'],
  ['Home', 'end'],
  ['End', 'end'],
  ['Backspace', 'erase'],
  ['Delete', 'erase'],
  [':', 'separator'],
  [';', 'separator'],
  ['.', 'separator'],
  [',', 'separator'],
  [' ', 'separator'],
])

/**
 * Sorts a key by what it is for.
 *
 * {@link applyKey} calls it before it decides what the key does.
 *
 * @param key - The key's `key` value.
 * @returns The key's kind, or `null` for a key that is not for editing (Tab, Escape, the function keys).
 *
 * @example
 * ```ts
 * keyKindOf('7') // => 'digit'
 * keyKindOf('Tab') // => null
 * ```
 */
function keyKindOf(key: string): KeyKind | null {
  const named = NAMED_KEY_KINDS.get(key)
  // A key known by its name has its kind
  if (named !== undefined) {
    return named
  }
  // A digit fills a segment
  if (/^[0-9]$/u.test(key)) {
    return 'digit'
  }
  return /^[A-Za-z]$/u.test(key) ? 'letter' : null
}

/** What each kind of key does. A read-only field answers only `move`, and {@link applyKey} sees to that. */
const KEY_HANDLERS: Readonly<Record<KeyKind, KeyHandler>> = {
  // The arrows left and right move focus to the segment beside
  move: (state, _segment, key) => ({
    handled: true,
    state: endTyping(state),
    focus: key === 'ArrowRight' ? 'next' : 'previous',
  }),
  // Enter would start a new line in an editable segment: it finishes the segment instead
  enter: (state) => ({
    handled: true,
    state: endTyping(state),
    focus: null,
  }),
  // A digit fills the segment, and a full one moves focus on
  digit: (state, segment, key) => {
    const { state: next, advance } = typeDigit(state, segment, key)
    return { handled: true, state: next, focus: advance ? 'next' : null }
  },
  // Letters set a period and are ignored anywhere else
  letter: (state, segment, key) => ({
    handled: true,
    state: segment === 'period' ? typePeriod(state, key) : state,
    focus: null,
  }),
  // The arrows up and down step by one
  step: (state, segment, key) => ({
    handled: true,
    state: stepSegment(state, segment, key === 'ArrowUp' ? 1 : -1),
    focus: null,
  }),
  // PageUp and PageDown step by a larger amount
  page: (state, segment, key) => ({
    handled: true,
    state: stepSegment(
      state,
      segment,
      key === 'PageUp' ? PAGE_STEP[segment] : -PAGE_STEP[segment],
    ),
    focus: null,
  }),
  // Home and End jump to the ends
  end: (state, segment, key) => ({
    handled: true,
    state: jumpSegment(state, segment, key === 'Home' ? 'min' : 'max'),
    focus: null,
  }),
  // Backspace and Delete empty the segment
  erase: (state, segment) => ({
    handled: true,
    state: clearSegment(state, segment),
    focus: null,
  }),
  // A separator finishes the segment and moves on
  separator: (state) => ({
    handled: true,
    state: endTyping(state),
    focus: 'next',
  }),
}

/**
 * Tells what one key press does in a segment: digits fill it, letters set a period, ArrowUp and ArrowDown (and PageUp and
 * PageDown) step it, Home and End jump to its ends, Backspace and Delete empty it, ArrowLeft and ArrowRight move to the
 * segment beside it, and a separator moves on. Any other character is taken and ignored, so that a segment never holds
 * text the reader typed; keys that are not for editing (Tab, Escape, the function keys) are left to the browser.
 *
 * Every segment's `keydown` handler, and its `beforeinput` handler for the keyboard of a phone, call it.
 *
 * @param state - The field.
 * @param segment - The segment that has focus.
 * @param key - The key's `key` value.
 * @param isEditable - Whether the field takes edits; a read-only one still moves between segments.
 * @returns Whether the key was taken, the new state and where focus goes.
 *
 * @example
 * ```ts
 * applyKey(emptyTime(12), 'hour', '9', true) // => { handled: true, state: hour 9, focus: 'next' }
 * applyKey(emptyTime(12), 'hour', 'Tab', true).handled // => false
 * ```
 */
export function applyKey(
  state: TimeState,
  segment: SegmentName,
  key: string,
  isEditable: boolean,
): KeyResult {
  const kind = keyKindOf(key)
  // A key that is not for editing is the browser's
  if (kind === null) {
    return { handled: false, state, focus: null }
  }
  // A read-only field takes every editing key and changes nothing, but its arrows still move between the segments
  if (!isEditable && kind !== 'move') {
    return { handled: true, state, focus: null }
  }
  return KEY_HANDLERS[kind](state, segment, key)
}

/**
 * Finds the segment that focus moves to after a key.
 *
 * {@link feedKeys} calls it with the {@link KeyResult}'s direction.
 *
 * @param state - The field.
 * @param segment - The segment that has focus.
 * @param focus - The direction the key asked for.
 * @returns The segment to focus, or `null` when there is no neighbour or the key asked for none.
 *
 * @example
 * ```ts
 * targetSegment(emptyTime(24), 'hour', 'next') // => 'minute'
 * ```
 */
export function targetSegment(
  state: TimeState,
  segment: SegmentName,
  focus: KeyResult['focus'],
): SegmentName | null {
  return focus === null ? null : neighbourOf(state.cycle, segment, focus)
}

/** Where a run of keys left the field and focus. */
interface FedKeys {
  /** The field after every key. */
  readonly state: TimeState
  /** The segment the last key ended in, which focus moves to. */
  readonly segment: SegmentName
}

/**
 * Feeds keys to the field one after the other, the way a person types them: a key that fills a segment moves on, so the
 * next key lands in the next segment.
 *
 * A segment's key handler calls it with one key, and its handler of a phone's keyboard with the whole text it sent.
 *
 * @param state - The field.
 * @param segment - The segment the first key lands in.
 * @param keys - The `key` values, in the order typed.
 * @param isEditable - Whether the field takes edits.
 * @returns The field after the keys and the segment focus ends in.
 *
 * @example
 * ```ts
 * feedKeys(emptyTime(12), 'hour', ['0', '9', '3', '0'], true) // => { state: 9:30, segment: 'period' }
 * ```
 */
export function feedKeys(
  state: TimeState,
  segment: SegmentName,
  keys: readonly string[],
  isEditable: boolean,
): FedKeys {
  let current = state
  let active = segment
  // Each key goes to the segment the typing has reached
  for (const key of keys) {
    const result = applyKey(current, active, key, isEditable)
    current = result.state
    active = targetSegment(current, active, result.focus) ?? active
  }
  return { state: current, segment: active }
}

/**
 * Reads the keys out of an input event that a phone's keyboard sent before the text lands in the element: a delete is a
 * Backspace, and typed or pasted text is a run of characters.
 *
 * A segment's `beforeinput` handler calls it.
 *
 * @param inputType - The event's `inputType`.
 * @param data - The event's `data`, the text, or `null`.
 * @returns The keys, none for an input that carries no text.
 *
 * @example
 * ```ts
 * keysOfInput('insertText', '09') // => ['0', '9']
 * keysOfInput('deleteContentBackward', null) // => ['Backspace']
 * ```
 */
export function keysOfInput(inputType: string, data: string | null): string[] {
  // A delete is a Backspace
  if (inputType.startsWith('delete')) {
    return ['Backspace']
  }
  return data === null ? [] : Array.from(data)
}
