import { expect, test } from 'vitest'

import { fieldOf, layoutFor } from './keyboard-layouts.ts'
import type { FieldId, Key, Layer, ShiftState } from './keyboard-layouts.ts'
import {
  autoShift,
  editText,
  initialTypingState,
  nextShift,
  returnOutcome,
  typingReducer,
} from './typing-model.ts'
import type { TypingState } from './typing-model.ts'

/**
 * Finds a key of the keyboard a field would get, by the words on it.
 *
 * @param fieldId - The field the keyboard is raised for.
 * @param label - The words on the key.
 * @param options - The layer and the shift state; the letters and shift off by default.
 * @returns The key.
 * @throws When the layout has no key with the words.
 */
function keyOf(
  fieldId: FieldId,
  label: string,
  options: { layer?: Layer; shift?: ShiftState; hasText?: boolean } = {},
): Key {
  const field = fieldOf(fieldId)
  const rows = layoutFor({
    inputMode: field.inputMode,
    layer: options.layer ?? 'letters',
    shift: options.shift ?? 'off',
    enterKeyHint: field.enterKeyHint,
    hasText: options.hasText ?? true,
  })
  const key = rows.flat().find((candidate) => candidate.label === label)
  // A key the layout does not have is a mistake of the test
  if (key === undefined) {
    throw new Error(`No key ${label} in the layout of ${fieldId}.`)
  }
  return key
}

/**
 * Raises the keyboard for a field and returns the state.
 *
 * @param field - The field.
 * @returns The state with the keyboard raised.
 */
function raised(field: FieldId): TypingState {
  return typingReducer(initialTypingState(false), { type: 'raise', field })
}

/**
 * Presses a key with the caret at the end of the field's text.
 *
 * @param state - The state before; the keyboard is raised.
 * @param key - The key.
 * @returns The state after.
 */
function pressAtEnd(state: TypingState, key: Key): TypingState {
  const text = state.values[state.activeField ?? 'note']
  return typingReducer(state, {
    type: 'press',
    key,
    selection: { start: text.length, end: text.length },
  })
}

test('adds text at the caret and replaces what is selected', () => {
  // Arrange
  const text = 'abcd'

  // Act
  const atCaret = editText(text, { start: 2, end: 2 }, { insert: 'X' }, null)
  const overSelection = editText(
    text,
    { start: 1, end: 3 },
    { insert: 'X' },
    null,
  )

  // Assert
  expect(atCaret).toEqual({ text: 'abXcd', caret: 3 })
  expect(overSelection).toEqual({ text: 'aXd', caret: 2 })
})

test('stops adding text at the limit of the field and adds only what fits', () => {
  // Arrange
  const text = '12345'

  // Act
  const fits = editText(text, { start: 5, end: 5 }, { insert: '6' }, 6)
  const full = editText('123456', { start: 6, end: 6 }, { insert: '7' }, 6)
  const partial = editText('1234', { start: 4, end: 4 }, { insert: '567' }, 6)

  // Assert
  expect(fits.text).toBe('123456')
  expect(full).toEqual({ text: '123456', caret: 6 })
  expect(partial.text).toBe('123456')
})

test('deletes the character before the caret, or the selection, and does nothing at the start', () => {
  // Arrange
  const text = 'abcd'

  // Act
  const beforeCaret = editText(text, { start: 3, end: 3 }, 'delete', null)
  const selection = editText(text, { start: 1, end: 3 }, 'delete', null)
  const atStart = editText(text, { start: 0, end: 0 }, 'delete', null)

  // Assert
  expect(beforeCaret).toEqual({ text: 'abd', caret: 2 })
  expect(selection).toEqual({ text: 'ad', caret: 1 })
  expect(atStart).toEqual({ text: 'abcd', caret: 0 })
})

test('deletes a character made of two surrogate halves in one press', () => {
  // Arrange
  const text = 'a\u{1F600}'

  // Act
  const result = editText(text, { start: 3, end: 3 }, 'delete', null)

  // Assert
  expect(result).toEqual({ text: 'a', caret: 1 })
})

test('starts a note and a new sentence with a capital by itself, and starts nothing else with one', () => {
  // Arrange
  // (nothing to set up)

  // Act
  const states = [
    autoShift('text', ''),
    autoShift('text', 'Hello.'),
    autoShift('text', 'Hello. '),
    autoShift('text', 'Hello?\n'),
    autoShift('text', 'Hello'),
    autoShift('email', ''),
    autoShift('url', ''),
  ]

  // Assert
  expect(states).toEqual(['once', 'off', 'once', 'once', 'off', 'off', 'off'])
})

test('steps shift from off to once to locked and back to off', () => {
  // Arrange
  const start: ShiftState = 'off'

  // Act
  const once = nextShift(start)
  const caps = nextShift(once)
  const off = nextShift(caps)

  // Assert
  expect([once, caps, off]).toEqual(['once', 'caps', 'off'])
})

test('says what the return key does for each field: a line in the note, the next field, put away, or an act on the text', () => {
  // Arrange
  const note = fieldOf('note')
  const email = fieldOf('email')
  const phone = fieldOf('phone')
  const pin = fieldOf('pin')
  const website = fieldOf('website')
  const search = fieldOf('search')

  // Act
  const outcomes = [
    returnOutcome(note, 'Hi').kind,
    returnOutcome(email, '').kind,
    returnOutcome(pin, '1').kind,
    returnOutcome(website, 'example.test').kind,
    returnOutcome(search, 'tide').kind,
  ]

  // Assert
  expect(outcomes).toEqual(['newline', 'next', 'hide', 'submit', 'submit'])
  expect(returnOutcome(email, '')).toEqual({
    kind: 'next',
    nextField: 'website',
    message: 'Next: moved to Website.',
  })
  expect(returnOutcome(phone, '')).toMatchObject({
    kind: 'next',
    nextField: 'pin',
  })
  expect(returnOutcome(website, 'example.test/page').message).toBe(
    'Go: opening "example.test/page" (a pretend, nothing leaves this page).',
  )
  expect(returnOutcome(search, 'tide').message).toBe(
    'Search: looking for "tide" (a pretend, nothing leaves this page).',
  )
})

test('gives the return key of a one-line field that says enter nothing to do, and wraps from the last field to the first', () => {
  // Arrange
  const oneLine = { ...fieldOf('email'), enterKeyHint: 'enter' as const }
  const last = { ...fieldOf('search'), enterKeyHint: 'next' as const }

  // Act
  const plain = returnOutcome(oneLine, '')
  const wrapped = returnOutcome(last, '')

  // Assert
  expect(plain).toEqual({
    kind: 'none',
    message: 'Return: Email is one line, so there is nothing to add.',
  })
  expect(wrapped).toMatchObject({ kind: 'next', nextField: 'note' })
})

test('raises the keyboard for a field with the letters layer and says which keyboard it is', () => {
  // Arrange
  const before = initialTypingState(false)

  // Act
  const after = typingReducer(before, { type: 'raise', field: 'email' })

  // Assert
  expect(before.activeField).toBeNull()
  expect(after.activeField).toBe('email')
  expect(after.layer).toBe('letters')
  expect(after.message).toBe(
    'Keyboard raised for Email: the email keyboard with an at sign and a full stop.',
  )
})

test('starts a note with shift on for one letter, so that the first letter is a capital', () => {
  // Arrange
  const before = initialTypingState(false)

  // Act
  const after = typingReducer(before, { type: 'raise', field: 'note' })

  // Assert
  expect(after.shift).toBe('once')
})

test('keeps the layer when the keyboard is raised again for the field it is already raised for, and resets it for another field', () => {
  // Arrange
  const onNumbers = typingReducer(raised('email'), {
    type: 'press',
    key: keyOf('email', '123'),
    selection: { start: 0, end: 0 },
  })

  // Act
  const sameField = typingReducer(onNumbers, { type: 'raise', field: 'email' })
  const otherField = typingReducer(onNumbers, {
    type: 'raise',
    field: 'website',
  })

  // Assert
  expect(onNumbers.layer).toBe('numbers')
  expect(sameField.layer).toBe('numbers')
  expect(otherField.layer).toBe('letters')
})

test('types the letter on a key into the active field and remembers the last key', () => {
  // Arrange
  const state = raised('email')

  // Act
  const after = pressAtEnd(
    pressAtEnd(state, keyOf('email', 'a')),
    keyOf('email', '@'),
  )

  // Assert
  expect(after.values.email).toBe('a@')
  expect(after.lastKey).toBe('@')
  expect(after.caret).toEqual({ field: 'email', position: 2, edits: 2 })
})

test('makes the next letter a capital after shift is pressed once and then goes back to small letters', () => {
  // Arrange
  const shifted = pressAtEnd(raised('email'), keyOf('email', '⇧'))

  // Act
  const capital = pressAtEnd(shifted, keyOf('email', 'A', { shift: 'once' }))
  const small = pressAtEnd(capital, keyOf('email', 'b'))

  // Assert
  expect(shifted.shift).toBe('once')
  expect(capital.values.email).toBe('A')
  expect(capital.shift).toBe('off')
  expect(small.values.email).toBe('Ab')
})

test('locks shift on the second press and keeps it through the letters until it is pressed again', () => {
  // Arrange
  const once = pressAtEnd(raised('email'), keyOf('email', '⇧'))
  const caps = pressAtEnd(once, keyOf('email', '⇧', { shift: 'once' }))

  // Act
  const typed = pressAtEnd(caps, keyOf('email', 'Q', { shift: 'caps' }))
  const off = pressAtEnd(typed, keyOf('email', '⇪', { shift: 'caps' }))

  // Assert
  expect(caps.shift).toBe('caps')
  expect(caps.message).toBe('Caps lock on.')
  expect(typed.shift).toBe('caps')
  expect(off.shift).toBe('off')
  expect(off.message).toBe('Shift off.')
})

test('switches to the numbers layer and back, and says which keys are on show', () => {
  // Arrange
  const letters = raised('email')

  // Act
  const numbers = pressAtEnd(letters, keyOf('email', '123'))
  const back = pressAtEnd(numbers, keyOf('email', 'ABC', { layer: 'numbers' }))

  // Assert
  expect(numbers.layer).toBe('numbers')
  expect(numbers.message).toBe('Numbers keys.')
  expect(back.layer).toBe('letters')
})

test('deletes with the delete key and ignores a press at the start of an empty field', () => {
  // Arrange
  const typed = pressAtEnd(
    pressAtEnd(raised('email'), keyOf('email', 'a')),
    keyOf('email', 'b'),
  )

  // Act
  const deleted = pressAtEnd(typed, keyOf('email', '⌫'))
  const emptied = pressAtEnd(
    pressAtEnd(deleted, keyOf('email', '⌫')),
    keyOf('email', '⌫'),
  )

  // Assert
  expect(deleted.values.email).toBe('a')
  expect(emptied.values.email).toBe('')
})

test('stops the PIN at six digits', () => {
  // Arrange
  let state = raised('pin')

  // Act
  for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8']) {
    state = pressAtEnd(state, keyOf('pin', digit))
  }

  // Assert
  expect(state.values.pin).toBe('123456')
})

test('adds a new line in the note with the return key and says so', () => {
  // Arrange
  const withLetter = pressAtEnd(
    raised('note'),
    keyOf('note', 'H', { shift: 'once' }),
  )

  // Act
  const after = pressAtEnd(withLetter, keyOf('note', 'return'))

  // Assert
  expect(after.values.note).toBe('H\n')
  expect(after.message).toBe('Return: a new line in Note.')
  expect(after.shift).toBe('once')
})

test('puts the keyboard away on a done key and when asked to hide, and says so', () => {
  // Arrange
  const onPin = raised('pin')

  // Act
  const done = pressAtEnd(onPin, keyOf('pin', 'done'))
  const hidden = typingReducer(raised('email'), { type: 'hide' })

  // Assert
  expect(done.activeField).toBeNull()
  expect(done.message).toBe('Done: the keyboard is put away.')
  expect(hidden.activeField).toBeNull()
  expect(hidden.message).toBe('Keyboard hidden.')
})

test('ignores a key pressed while the keyboard is put away and a hide of a keyboard that is not raised', () => {
  // Arrange
  const away = initialTypingState(false)

  // Act
  const pressed = typingReducer(away, {
    type: 'press',
    key: keyOf('email', 'a'),
    selection: { start: 0, end: 0 },
  })
  const hiddenAgain = typingReducer(away, { type: 'hide' })

  // Assert
  expect(pressed).toBe(away)
  expect(hiddenAgain).toBe(away)
})

test('takes text typed in the field itself as its new text, keeps a locked shift and restarts the shift of a note', () => {
  // Arrange
  const state = raised('note')

  // Act
  const typed = typingReducer(state, {
    type: 'change',
    field: 'note',
    value: 'Hi. ',
  })
  const lockedState = { ...state, shift: 'caps' as const }
  const locked = typingReducer(lockedState, {
    type: 'change',
    field: 'note',
    value: 'ok',
  })

  // Assert
  expect(typed.values.note).toBe('Hi. ')
  expect(typed.shift).toBe('once')
  expect(locked.shift).toBe('caps')
})

test('starts raised for the PIN field with the number pad when it begins open', () => {
  // Arrange
  // (nothing to set up)

  // Act
  const open = initialTypingState(true)
  const closed = initialTypingState(false)

  // Assert
  expect(open.activeField).toBe('pin')
  expect(open.message).toBe('Keyboard raised for PIN code: the number pad.')
  expect(closed.message).toBe('Keyboard hidden. Focus a field to raise it.')
})
