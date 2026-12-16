import { FIELDS, fieldOf } from './keyboard-layouts.ts'
import type {
  Field,
  FieldId,
  InputMode,
  Key,
  Layer,
  ShiftState,
} from './keyboard-layouts.ts'

/** What the status line says when a layer key shows its set of keys: the layer's name, then "keys". */
const LAYER_MESSAGES: Readonly<Record<Layer, string>> = {
  letters: 'Letters keys.',
  numbers: 'Numbers keys.',
  symbols: 'Symbols keys.',
}

/** The text of every field of the card, by field. */
type FieldValues = Readonly<Record<FieldId, string>>

/** Where the text caret is in a field: the start and the end of what is selected (equal for a bare caret). */
interface Selection {
  /** The offset where the selection starts. */
  readonly start: number
  /** The offset where the selection ends. */
  readonly end: number
}

/** What the keyboard remembers. */
export interface TypingState {
  /** The field the keyboard is raised for, or `null` while the keyboard is put away. */
  readonly activeField: FieldId | null
  /** The text of each field. */
  readonly values: FieldValues
  /** The layer on show. */
  readonly layer: Layer
  /** The state of the shift key. */
  readonly shift: ShiftState
  /** The words on the last key pressed, or `null` before any: a readout that is not announced. */
  readonly lastKey: string | null
  /** The sentence the live region says: what the last key that is not a character did. */
  readonly message: string
  /** Where the caret goes after the last edit, with a count that changes at every edit, or `null` before any. */
  readonly caret: {
    readonly field: FieldId
    readonly position: number
    readonly edits: number
  } | null
}

/** What a reader can do. */
type TypingEvent =
  | { readonly type: 'raise'; readonly field: FieldId }
  | { readonly type: 'hide' }
  | { readonly type: 'press'; readonly key: Key; readonly selection: Selection }
  | { readonly type: 'change'; readonly field: FieldId; readonly value: string }

/** What the return key does for a field. */
type ReturnOutcome =
  | { readonly kind: 'newline'; readonly message: string }
  | {
      readonly kind: 'next'
      readonly nextField: FieldId
      readonly message: string
    }
  | { readonly kind: 'hide'; readonly message: string }
  | { readonly kind: 'submit'; readonly message: string }
  | { readonly kind: 'none'; readonly message: string }

/** The sentence the live region starts with while the keyboard is put away. */
const HIDDEN_MESSAGE = 'Keyboard hidden. Focus a field to raise it.'

/** What each kind of field is called in the sentence that says the keyboard was raised. */
const LAYOUT_WORDS: Readonly<Record<InputMode, string>> = {
  text: 'the full keyboard',
  email: 'the email keyboard with an at sign and a full stop',
  url: 'the web address keyboard with a slash and a dot com key',
  numeric: 'the number pad',
  tel: 'the phone pad',
  search: 'the full keyboard',
}

/**
 * Gives the state the specimen starts in.
 *
 * @param isRaised - Whether the keyboard starts raised, for the PIN field, which has the number pad.
 * @returns Every field empty, the letters layer, and the keyboard raised or put away.
 *
 * @example
 * ```ts
 * initialTypingState(true).activeField // => 'pin'
 * initialTypingState(false).activeField // => null
 * ```
 */
export function initialTypingState(isRaised: boolean): TypingState {
  return {
    activeField: isRaised ? 'pin' : null,
    values: {
      note: '',
      email: '',
      website: '',
      phone: '',
      pin: '',
      search: '',
    },
    layer: 'letters',
    shift: 'off',
    lastKey: null,
    message: isRaised
      ? `Keyboard raised for ${fieldOf('pin').label}: ${LAYOUT_WORDS.numeric}.`
      : HIDDEN_MESSAGE,
    caret: null,
  }
}

/**
 * Says whether the shift key starts on for a field: a capital starts a note and a sentence in it, and nothing else.
 *
 * Keyboards do this on their own, so a reader who writes a sentence meets a capital after a full stop without pressing
 * shift. The specimen calls it when a field is focused and after every edit.
 *
 * @param inputMode - The kind of value the field asks for.
 * @param text - The field's text.
 * @returns `once` for an empty note or one that ends a sentence, `off` otherwise.
 *
 * @example
 * ```ts
 * autoShift('text', '') // => 'once'
 * autoShift('text', 'Done. ') // => 'once'
 * autoShift('email', '') // => 'off'
 * ```
 */
export function autoShift(inputMode: InputMode, text: string): ShiftState {
  // Only running text starts with a capital; an address or a code does not
  if (inputMode !== 'text') {
    return 'off'
  }
  return text === '' || /[.!?]\s$/u.test(text) || text.endsWith('\n')
    ? 'once'
    : 'off'
}

/**
 * Moves the shift key one step: off to once, once to locked, locked to off.
 *
 * @param shift - The state before.
 * @returns The state after.
 *
 * @example
 * ```ts
 * nextShift('off') // => 'once'
 * nextShift('caps') // => 'off'
 * ```
 */
export function nextShift(shift: ShiftState): ShiftState {
  // Off turns on for one letter
  if (shift === 'off') {
    return 'once'
  }
  return shift === 'once' ? 'caps' : 'off'
}

/**
 * Applies an insertion or a deletion to a field's text at the caret, as a text field does.
 *
 * An insertion replaces what is selected and stops at the field's limit; a deletion removes what is selected, or the
 * code point before the caret (a pair of surrogate halves counts as one).
 *
 * @param text - The field's text.
 * @param selection - Where the caret or the selection is.
 * @param change - What to do: add text, or delete.
 * @param maxLength - The field's limit, or `null` for none.
 * @returns The new text and where the caret goes.
 *
 * @example
 * ```ts
 * editText('ab', { start: 1, end: 1 }, { insert: 'X' }, null) // => { text: 'aXb', caret: 2 }
 * editText('ab', { start: 1, end: 1 }, 'delete', null) // => { text: 'b', caret: 0 }
 * ```
 */
export function editText(
  text: string,
  selection: Selection,
  change: { readonly insert: string } | 'delete',
  maxLength: number | null,
): { readonly text: string; readonly caret: number } {
  const before = text.slice(0, selection.start)
  const after = text.slice(selection.end)
  // A deletion takes what is selected, or the character before a bare caret
  if (change === 'delete') {
    // A selection is removed whole
    if (selection.start !== selection.end) {
      return { text: `${before}${after}`, caret: before.length }
    }
    // A character made of two surrogate halves is one code point, so it goes in one press
    const kept = Array.from(before).slice(0, -1).join('')
    return { text: `${kept}${after}`, caret: kept.length }
  }
  // An insertion stops at the limit: only what fits is added
  const room =
    maxLength === null
      ? change.insert.length
      : Math.max(maxLength - (before.length + after.length), 0)
  const inserted = change.insert.slice(0, room)
  return {
    text: `${before}${inserted}${after}`,
    caret: before.length + inserted.length,
  }
}

/**
 * Says what the return key does for a field, from its `enterkeyhint`: `enter` adds a line in a box of several lines and
 * does nothing in a single line, `next` goes to the next field, `done` puts the keyboard away, and `go`, `search` and
 * `send` act on the text (here they only say so).
 *
 * The reducer calls it for the message and the specimen calls it to know which field to move to.
 *
 * @param field - The field the keyboard is raised for.
 * @param text - The field's text.
 * @returns The kind of outcome, the sentence for the live region, and the next field for `next`.
 *
 * @example
 * ```ts
 * returnOutcome(fieldOf('email'), '').kind // => 'next'
 * returnOutcome(fieldOf('note'), 'Hi').kind // => 'newline'
 * ```
 */
export function returnOutcome(field: Field, text: string): ReturnOutcome {
  // `enter` is a new line in a note and nothing in a line
  if (field.enterKeyHint === 'enter') {
    return field.isMultiline
      ? { kind: 'newline', message: `Return: a new line in ${field.label}.` }
      : {
          kind: 'none',
          message: `Return: ${field.label} is one line, so there is nothing to add.`,
        }
  }
  // `next` goes round the fields in their order
  if (field.enterKeyHint === 'next') {
    const index = FIELDS.findIndex((candidate) => candidate.id === field.id)
    const nextField = FIELDS[(index + 1) % FIELDS.length]
    // The list is never empty, so a next field always exists
    if (nextField === undefined) {
      return { kind: 'none', message: 'Next: there is no other field.' }
    }
    return {
      kind: 'next',
      nextField: nextField.id,
      message: `Next: moved to ${nextField.label}.`,
    }
  }
  // `done` puts the keyboard away
  if (field.enterKeyHint === 'done') {
    return { kind: 'hide', message: 'Done: the keyboard is put away.' }
  }
  const phrases = {
    go: 'Go: opening',
    search: 'Search: looking for',
    send: 'Send: sending',
  } as const
  return {
    kind: 'submit',
    message: `${phrases[field.enterKeyHint]} "${text}" (a pretend, nothing leaves this page).`,
  }
}

/**
 * Makes a state in which a field's text is replaced and the shift key follows the new text.
 *
 * @param state - The state before.
 * @param field - The field whose text changed.
 * @param text - The field's new text.
 * @param caret - Where the caret goes, or `null` to leave it (the text was typed in the field itself).
 * @returns The state after.
 */
function withText(
  state: TypingState,
  field: Field,
  text: string,
  caret: number | null,
): TypingState {
  return {
    ...state,
    values: { ...state.values, [field.id]: text },
    // A locked shift stays; any other state follows the new text
    shift: state.shift === 'caps' ? 'caps' : autoShift(field.inputMode, text),
    caret:
      caret === null
        ? state.caret
        : {
            field: field.id,
            position: caret,
            edits: (state.caret?.edits ?? 0) + 1,
          },
  }
}

/**
 * Applies a press of one key to the state: the key's text, deletion, shift, layer or return.
 *
 * @param state - The state before; the keyboard is raised for a field.
 * @param field - The field the keyboard is raised for.
 * @param key - The key that was pressed.
 * @param selection - Where the field's caret was.
 * @returns The state after.
 */
function pressKey(
  state: TypingState,
  field: Field,
  key: Key,
  selection: Selection,
): TypingState {
  const text = state.values[field.id]
  const pressed = { ...state, lastKey: key.label }
  const { action } = key
  // A character is added at the caret
  if (action.type === 'insert') {
    const edit = editText(
      text,
      selection,
      { insert: action.text },
      field.maxLength,
    )
    return withText(pressed, field, edit.text, edit.caret)
  }
  // Delete takes the selection or the character before the caret
  if (action.type === 'backspace') {
    const edit = editText(text, selection, 'delete', field.maxLength)
    return withText(pressed, field, edit.text, edit.caret)
  }
  // Shift steps off, once, locked
  if (action.type === 'shift') {
    const shift = nextShift(state.shift)
    const words = {
      off: 'Shift off.',
      once: 'Shift on for the next letter.',
      caps: 'Caps lock on.',
    } as const
    return { ...pressed, shift, message: words[shift] }
  }
  // A layer key shows another set of keys
  if (action.type === 'layer') {
    return {
      ...pressed,
      layer: action.layer,
      message: LAYER_MESSAGES[action.layer],
    }
  }
  const outcome = returnOutcome(field, text)
  // A new line is a character of the note
  if (outcome.kind === 'newline') {
    const edit = editText(text, selection, { insert: '\n' }, field.maxLength)
    return {
      ...withText(pressed, field, edit.text, edit.caret),
      message: outcome.message,
    }
  }
  // Done puts the keyboard away
  if (outcome.kind === 'hide') {
    return { ...pressed, activeField: null, message: outcome.message }
  }
  return { ...pressed, message: outcome.message }
}

/**
 * Applies what a reader did to the keyboard's state.
 *
 * The specimen runs it for every focus, key press, typed character and put-away. A press with the keyboard put away is
 * ignored, and raising it for the field it is already raised for changes nothing, so that moving the caret with a click
 * does not take the reader back to the letters.
 *
 * @param state - The state before.
 * @param event - What was done.
 * @returns The state after.
 *
 * @example
 * ```ts
 * typingReducer(initialTypingState(false), { type: 'raise', field: 'email' }).activeField // => 'email'
 * ```
 */
export function typingReducer(
  state: TypingState,
  event: TypingEvent,
): TypingState {
  // The keyboard is put away
  if (event.type === 'hide') {
    return state.activeField === null
      ? state
      : { ...state, activeField: null, message: 'Keyboard hidden.' }
  }
  // Text typed in the field itself (a physical keyboard, a paste) is the field's new text
  if (event.type === 'change') {
    return withText(state, fieldOf(event.field), event.value, null)
  }
  // Focusing a field raises the keyboard its kind asks for
  if (event.type === 'raise') {
    // The keyboard is already raised for this field: its layer and shift stay
    if (state.activeField === event.field) {
      return state
    }
    const field = fieldOf(event.field)
    return {
      ...state,
      activeField: field.id,
      layer: 'letters',
      shift: autoShift(field.inputMode, state.values[field.id]),
      message: `Keyboard raised for ${field.label}: ${LAYOUT_WORDS[field.inputMode]}.`,
    }
  }
  // A key pressed with no keyboard raised is no press
  if (state.activeField === null) {
    return state
  }
  return pressKey(state, fieldOf(state.activeField), event.key, event.selection)
}
