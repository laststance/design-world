import { expect, test } from 'vitest'

import {
  contrastRows,
  fieldNudgeForKey,
  hexOf,
  hueNudgeForKey,
  initialPickerState,
  inkOn,
  pickerReducer,
  SWATCHES,
} from './picker-model.ts'

test('the picker starts on a mid blue with a hex field that follows it', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const summary = [hexOf(state.hsv), state.hexField.kind, state.message]

  // Assert
  expect(summary).toEqual(['#2f7ed8', 'synced', 'Nothing changed yet.'])
})

test('moving the field sets saturation and brightness and holds them between 0 and 100', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const moved = pickerReducer(state, {
    type: 'set-field',
    saturation: 40,
    value: 60,
  })
  const pastTheEdges = pickerReducer(state, {
    type: 'set-field',
    saturation: 140,
    value: -20,
  })

  // Assert
  expect([moved.hsv.saturation, moved.hsv.value]).toEqual([40, 60])
  expect([pastTheEdges.hsv.saturation, pastTheEdges.hsv.value]).toEqual([
    100, 0,
  ])
  expect(moved.hsv.hue).toBeCloseTo(211.95, 1)
})

test('moving the hue slider sets the degrees and holds the hue between 0 and 360', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const results = [
    pickerReducer(state, { type: 'set-hue', hue: 120.6 }).hsv.hue,
    pickerReducer(state, { type: 'set-hue', hue: -5 }).hsv.hue,
    pickerReducer(state, { type: 'set-hue', hue: 999 }).hsv.hue,
  ]

  // Assert
  expect(results).toEqual([120.6, 0, 360])
})

test('a move of the field or the slider says nothing new in the live region, so that a drag makes no stream of sentences', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const afterField = pickerReducer(state, {
    type: 'set-field',
    saturation: 10,
    value: 10,
  })
  const afterHue = pickerReducer(state, { type: 'set-hue', hue: 10 })

  // Assert
  expect([afterField.message, afterHue.message]).toEqual([
    'Nothing changed yet.',
    'Nothing changed yet.',
  ])
})

test('typing hex keeps the colour until it is committed, and a good text then becomes the colour', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typing = pickerReducer(state, { type: 'type-hex', text: '#e69' })
  const committed = pickerReducer(typing, { type: 'commit-hex' })

  // Assert
  expect(hexOf(typing.hsv)).toBe('#2f7ed8')
  expect(typing.hexField).toEqual({ kind: 'draft', text: '#e69' })
  expect(hexOf(committed.hsv)).toBe('#ee6699')
  expect(committed.hexField).toEqual({ kind: 'synced' })
  expect(committed.message).toBe('Colour set to #ee6699.')
})

test('a text that is no colour is marked invalid with the text kept, the colour stays, and the message names the text', () => {
  // Arrange
  const typing = pickerReducer(initialPickerState(), {
    type: 'type-hex',
    text: ' #zz12 ',
  })

  // Act
  const committed = pickerReducer(typing, { type: 'commit-hex' })

  // Assert
  expect(committed.hexField).toEqual({ kind: 'invalid', text: ' #zz12 ' })
  expect(hexOf(committed.hsv)).toBe('#2f7ed8')
  expect(committed.message).toBe(
    '#zz12 is not a hex colour. Use 3 or 6 hex digits.',
  )
})

test('an empty hex field that is committed says it is empty and is marked invalid', () => {
  // Arrange
  const typing = pickerReducer(initialPickerState(), {
    type: 'type-hex',
    text: '',
  })

  // Act
  const committed = pickerReducer(typing, { type: 'commit-hex' })

  // Assert
  expect(committed.hexField.kind).toBe('invalid')
  expect(committed.message).toBe(
    'The hex field is empty. Type 3 or 6 hex digits.',
  )
})

test('committing a field that follows the colour changes nothing', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const committed = pickerReducer(state, { type: 'commit-hex' })

  // Assert
  expect(committed).toEqual(state)
})

test('typing again after an invalid commit takes the mark off until the next commit', () => {
  // Arrange
  const invalid = pickerReducer(
    pickerReducer(initialPickerState(), { type: 'type-hex', text: 'zz' }),
    { type: 'commit-hex' },
  )

  // Act
  const typing = pickerReducer(invalid, { type: 'type-hex', text: 'zz1' })

  // Assert
  expect(invalid.hexField.kind).toBe('invalid')
  expect(typing.hexField).toEqual({ kind: 'draft', text: 'zz1' })
})

test('typing a grey keeps the hue of the slider where it was', () => {
  // Arrange
  const typing = pickerReducer(initialPickerState(), {
    type: 'type-hex',
    text: '808080',
  })

  // Act
  const committed = pickerReducer(typing, { type: 'commit-hex' })

  // Assert
  expect(hexOf(committed.hsv)).toBe('#808080')
  expect(committed.hsv.hue).toBe(typing.hsv.hue)
  expect(committed.hsv.saturation).toBe(0)
})

test('escape puts the hex field back on the colour and says so', () => {
  // Arrange
  const invalid = pickerReducer(
    pickerReducer(initialPickerState(), { type: 'type-hex', text: 'zz' }),
    { type: 'commit-hex' },
  )

  // Act
  const reverted = pickerReducer(invalid, { type: 'revert-hex' })

  // Assert
  expect(reverted.hexField).toEqual({ kind: 'synced' })
  expect(reverted.message).toBe('Hex value put back to #2f7ed8.')
})

test('moving the field takes an invalid hex text away, because the field then follows the colour again', () => {
  // Arrange
  const invalid = pickerReducer(
    pickerReducer(initialPickerState(), { type: 'type-hex', text: 'zz' }),
    { type: 'commit-hex' },
  )

  // Act
  const moved = pickerReducer(invalid, {
    type: 'set-field',
    saturation: 50,
    value: 50,
  })

  // Assert
  expect(moved.hexField).toEqual({ kind: 'synced' })
})

test('pressing a swatch sets its colour and names it', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const picked = pickerReducer(state, { type: 'pick-swatch', id: 'amber' })

  // Assert
  expect(hexOf(picked.hsv)).toBe('#e69f00')
  expect(picked.message).toBe('Picked Amber, #e69f00.')
})

test('a swatch id that the row does not hold changes nothing', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const picked = pickerReducer(state, { type: 'pick-swatch', id: 'nothing' })

  // Assert
  expect(picked).toEqual(state)
})

test('every swatch of the row is a hex colour the picker can read back to the same text', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const hexes = SWATCHES.map((swatch) =>
    hexOf(pickerReducer(state, { type: 'pick-swatch', id: swatch.id }).hsv),
  )

  // Assert
  expect(hexes).toEqual([
    '#e69f00',
    '#56b4e9',
    '#009e73',
    '#f0e442',
    '#0072b2',
    '#d55e00',
    '#cc79a7',
    '#475569',
  ])
})

test('the copy button says what it copied, or says that copying is not available here', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const copied = pickerReducer(state, { type: 'copied' })
  const failed = pickerReducer(state, { type: 'copy-failed' })

  // Assert
  expect(copied.message).toBe('Copied #2f7ed8 to the clipboard.')
  expect(failed.message).toBe(
    'Copy is not available here. Select the hex value and copy it by hand.',
  )
})

test('the field takes the arrows by one and with Shift by ten, Page keys by ten and Home and End to the ends', () => {
  // Arrange
  const keys: readonly [string, boolean][] = [
    ['ArrowRight', false],
    ['ArrowLeft', true],
    ['ArrowUp', false],
    ['ArrowDown', true],
    ['PageUp', false],
    ['PageDown', true],
    ['Home', false],
    ['End', false],
    ['Tab', false],
  ]

  // Act
  const nudges = keys.map(([key, hasShift]) => fieldNudgeForKey(key, hasShift))

  // Assert
  expect(nudges).toEqual([
    { saturation: 1, value: 0 },
    { saturation: -10, value: 0 },
    { saturation: 0, value: 1 },
    { saturation: 0, value: -10 },
    { saturation: 0, value: 10 },
    { saturation: 0, value: -10 },
    { saturation: -100, value: 0 },
    { saturation: 100, value: 0 },
    null,
  ])
})

test('the hue slider takes the arrows by one degree and with Shift by ten, Page keys by ten and Home and End to the ends', () => {
  // Arrange
  const keys: readonly [string, boolean][] = [
    ['ArrowRight', false],
    ['ArrowUp', true],
    ['ArrowLeft', false],
    ['ArrowDown', true],
    ['PageUp', false],
    ['PageDown', false],
    ['Home', false],
    ['End', false],
    ['Enter', false],
  ]

  // Act
  const nudges = keys.map(([key, hasShift]) => hueNudgeForKey(key, hasShift))

  // Assert
  expect(nudges).toEqual([1, 10, -1, -10, 10, -10, -360, 360, null])
})

test('the contrast note gives white text 4.1 to 1 and black text 5.1 to 1 on the starting blue, each with its grade', () => {
  // Arrange
  const hex = '#2f7ed8'

  // Act
  const rows = contrastRows(hex)

  // Assert
  expect(rows).toEqual([
    {
      label: 'White text',
      ink: '#ffffff',
      ratio: '4.1',
      grade: 'Large text only',
    },
    { label: 'Black text', ink: '#000000', ratio: '5.1', grade: 'Passes AA' },
  ])
})

test('the contrast note fails white text on yellow and black text on navy', () => {
  // Arrange
  const colours = ['#f0e442', '#001a4d']

  // Act
  const grades = colours.map((hex) =>
    contrastRows(hex).map((row) => `${row.label}: ${row.grade}`),
  )

  // Assert
  expect(grades).toEqual([
    ['White text: Fails', 'Black text: Passes AA'],
    ['White text: Passes AA', 'Black text: Fails'],
  ])
})

test('words on a light colour are black and words on a dark one are white', () => {
  // Arrange
  const colours = ['#f0e442', '#0072b2']

  // Act
  const inks = colours.map((hex) => inkOn(hex))

  // Assert
  expect(inks).toEqual(['#000000', '#ffffff'])
})
