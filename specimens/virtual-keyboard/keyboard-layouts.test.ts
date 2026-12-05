import { expect, test } from 'vitest'

import { fieldOf, FIELDS, layoutFor } from './keyboard-layouts.ts'
import type {
  EnterKeyHint,
  InputMode,
  Layer,
  Layout,
  ShiftState,
} from './keyboard-layouts.ts'

/**
 * Builds a layout with the defaults a test rarely changes.
 *
 * @param overrides - The parts the test cares about.
 * @returns The rows of keys.
 */
function layout(
  overrides: Partial<{
    inputMode: InputMode
    layer: Layer
    shift: ShiftState
    enterKeyHint: EnterKeyHint
    hasText: boolean
  }>,
): Layout {
  return layoutFor({
    inputMode: 'text',
    layer: 'letters',
    shift: 'off',
    enterKeyHint: 'enter',
    hasText: false,
    ...overrides,
  })
}

/**
 * Lists the faces of one row.
 *
 * @param rows - The layout.
 * @param index - The row's index.
 * @returns The words on the keys of the row, in order.
 */
function labelsOf(rows: Layout, index: number): string[] {
  return (rows[index] ?? []).map((key) => key.label)
}

test('declares the real inputmode and enterkeyhint of each of the six fields of the card, so the keyboard follows what the field asks for', () => {
  // Arrange
  // (the fields are the data under test)

  // Act
  const declared = FIELDS.map(
    (field) => `${field.id}: ${field.inputMode} / ${field.enterKeyHint}`,
  )

  // Assert
  expect(declared).toEqual([
    'note: text / enter',
    'email: email / next',
    'website: url / go',
    'phone: tel / next',
    'pin: numeric / done',
    'search: search / search',
  ])
})

test('finds a field by its id and refuses an id the card does not have', () => {
  // Arrange
  // (an id outside the type can only come from outside the code, so it is passed untyped)

  // Act
  const found = fieldOf('pin')

  // Assert
  expect(found.label).toBe('PIN code')
  expect(() => Reflect.apply(fieldOf, undefined, ['missing'])).toThrow(
    'The card has no field missing.',
  )
})

test('gives a text field the letters in three rows, shift and delete at the ends of the third, and a space bar below', () => {
  // Arrange
  const rows = layout({})

  // Act
  const labels = rows.map((row) => row.map((key) => key.label))

  // Assert
  expect(labels[0]).toEqual(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'])
  expect(labels[1]).toEqual(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'])
  expect(labels[2]).toEqual(['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫'])
  expect(labels[3]).toEqual(['123', 'space', 'return'])
})

test('puts an at sign and a full stop beside the space bar of an email field', () => {
  // Arrange
  const rows = layout({ inputMode: 'email', enterKeyHint: 'next' })

  // Act
  const bottom = labelsOf(rows, 3)

  // Assert
  expect(bottom).toEqual(['123', '@', 'space', '.', 'next'])
})

test('gives a web address field a slash and a whole dot com key and no space bar', () => {
  // Arrange
  const rows = layout({ inputMode: 'url', enterKeyHint: 'go', hasText: true })

  // Act
  const bottom = labelsOf(rows, 3)

  // Assert
  expect(bottom).toEqual(['123', '.', '/', '.com', 'go'])
})

test('gives a numeric field a pad of digits with a wide zero, delete and a wide return key, whatever the layer', () => {
  // Arrange
  const rows = layout({
    inputMode: 'numeric',
    enterKeyHint: 'done',
    layer: 'symbols',
  })

  // Act
  const labels = rows.map((row) => row.map((key) => key.label))

  // Assert
  expect(labels).toEqual([
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['0', '⌫'],
    ['done'],
  ])
  expect(rows[3]?.[0]?.weight).toBe(2)
})

test('gives a tel field the digits with star, zero and pound, and a plus, delete and return below', () => {
  // Arrange
  const rows = layout({ inputMode: 'tel', enterKeyHint: 'next' })

  // Act
  const labels = rows.map((row) => row.map((key) => key.label))

  // Assert
  expect(labels[3]).toEqual(['*', '0', '#'])
  expect(labels[4]).toEqual(['+', '⌫', 'next'])
})

test('turns the letters into capitals while shift is on for one letter or locked, and names the locked key Caps lock', () => {
  // Arrange
  const once = layout({ shift: 'once' })
  const caps = layout({ shift: 'caps' })

  // Act
  const onceShift = once[2]?.[0]
  const capsShift = caps[2]?.[0]

  // Assert
  expect(labelsOf(once, 0).slice(0, 3)).toEqual(['Q', 'W', 'E'])
  expect(onceShift?.name).toBe('Shift')
  expect(onceShift?.isToggled).toBe(true)
  expect(capsShift?.name).toBe('Caps lock')
  expect(layout({})[2]?.[0]?.isToggled).toBe(false)
})

test('shows the digits and the everyday marks on the numbers layer and the rarer symbols on the symbols layer, each with a key to the other', () => {
  // Arrange
  const numbers = layout({ layer: 'numbers' })
  const symbols = layout({ layer: 'symbols' })

  // Act
  const numbersThird = labelsOf(numbers, 2)
  const symbolsThird = labelsOf(symbols, 2)

  // Assert
  expect(labelsOf(numbers, 0)).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '0',
  ])
  expect(numbersThird[0]).toBe('#+=')
  expect(labelsOf(numbers, 3)[0]).toBe('ABC')
  expect(labelsOf(symbols, 0)).toEqual([
    '[',
    ']',
    '{',
    '}',
    '#',
    '%',
    '^',
    '*',
    '+',
    '=',
  ])
  expect(symbolsThird[0]).toBe('123')
})

test('writes the return key with the word of the enterkeyhint and names it for a screen reader', () => {
  // Arrange
  const hints: EnterKeyHint[] = [
    'enter',
    'next',
    'go',
    'done',
    'search',
    'send',
  ]

  // Act
  const returns = hints.map((hint) => {
    const key = layout({ enterKeyHint: hint, hasText: true })[3]?.at(-1)
    return `${key?.label ?? ''}/${key?.name ?? ''}`
  })

  // Assert
  expect(returns).toEqual([
    'return/Return',
    'next/Next',
    'go/Go',
    'done/Done',
    'search/Search',
    'send/Send',
  ])
})

test('turns the return key of a search, a go or a send off until the field has text, and leaves next and done on', () => {
  // Arrange
  const hints: EnterKeyHint[] = [
    'search',
    'go',
    'send',
    'next',
    'done',
    'enter',
  ]

  // Act
  const emptyOff = hints.map(
    (hint) =>
      layout({ enterKeyHint: hint, hasText: false })[3]?.at(-1)?.isDisabled,
  )
  const withTextOff = layout({ enterKeyHint: 'search', hasText: true })[3]?.at(
    -1,
  )?.isDisabled

  // Assert
  expect(emptyOff).toEqual([true, true, true, false, false, false])
  expect(withTextOff).toBe(false)
})

test('names a mark for a screen reader instead of leaving it to say a bare symbol, and shows no preview for a function key or the space bar', () => {
  // Arrange
  const rows = layout({ layer: 'numbers' })

  // Act
  const names = (rows[1] ?? []).map((key) => key.name)
  const space = layout({})[3]?.[1]
  const shift = layout({})[2]?.[0]

  // Assert
  expect(names).toEqual([
    'hyphen',
    'slash',
    'colon',
    'semicolon',
    'left parenthesis',
    'right parenthesis',
    'dollar sign',
    'ampersand',
    'at sign',
    'quotation mark',
  ])
  expect(space?.showsPreview).toBe(false)
  expect(shift?.showsPreview).toBe(false)
  expect(layout({})[0]?.[0]?.showsPreview).toBe(true)
})
