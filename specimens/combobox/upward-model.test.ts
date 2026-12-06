import { expect, test } from 'vitest'

import {
  initialUpward,
  keyEventOf,
  matchTokens,
  readoutOf,
  scrollTopFor,
  upwardReducer,
} from './upward-model.ts'

test('one letter lists every token that begins with it, in the tool order, nine for pad', () => {
  // Arrange
  const query = 'pad'

  // Act
  const names = matchTokens(query).map((token) => token.name)

  // Assert
  expect(names).toEqual([
    'pad-1',
    'pad-2',
    'pad-3',
    'pad-4',
    'pad-5',
    'pad-6',
    'pad-7',
    'pad-8',
    'pad-9',
  ])
})

test('a longer query narrows the list live to three rows, each with the effect it previews', () => {
  // Arrange
  const query = 'fa'

  // Act
  const rows = matchTokens(query).map(
    (token) => `${token.name} ${token.effect}`,
  )

  // Assert
  expect(rows).toEqual([
    'fade-25 opacity: 0.25;',
    'fade-50 opacity: 0.5;',
    'fade-75 opacity: 0.75;',
  ])
})

test('a query that no token holds lists nothing, and names that begin with it come before names that hold it', () => {
  // Arrange
  const nothing = 'zq'
  const mixed = 'l'

  // Act
  const none = matchTokens(nothing)
  const names = matchTokens(mixed).map((token) => token.name)

  // Assert
  expect(none).toEqual([])
  expect(names).toEqual([
    'lift-1',
    'lift-2',
    'lift-3',
    'round-lg',
    'round-full',
  ])
})

test('typing opens the list at its first row, and clearing the input shuts it', () => {
  // Arrange
  const start = initialUpward(false)

  // Act
  const typed = upwardReducer(start, { type: 'type', query: 'fa' })
  const cleared = upwardReducer(typed, { type: 'type', query: '' })

  // Assert
  expect(typed.isOpen).toBe(true)
  expect(typed.highlight).toBe(0)
  expect(cleared.isOpen).toBe(false)
})

test('Down and Up wrap round the list, and Down on a shut list opens it', () => {
  // Arrange
  const typed = upwardReducer(initialUpward(false), {
    type: 'type',
    query: 'fa',
  })
  const shut = upwardReducer(typed, { type: 'close' })

  // Act
  const upFromFirst = upwardReducer(typed, { type: 'move', step: -1 })
  const downFromLast = upwardReducer(
    { ...typed, highlight: 2 },
    { type: 'move', step: 1 },
  )
  const reopened = upwardReducer(shut, { type: 'move', step: 1 })

  // Assert
  expect(upFromFirst.highlight).toBe(2)
  expect(downFromLast.highlight).toBe(0)
  expect(reopened.isOpen).toBe(true)
})

test('Enter adds the highlighted token as a chip that is on, empties the input and shuts the list', () => {
  // Arrange
  const typed = upwardReducer(initialUpward(false), {
    type: 'type',
    query: 'fa',
  })
  const second = upwardReducer(typed, { type: 'move', step: 1 })

  // Act
  const added = upwardReducer(second, { type: 'add-highlighted' })

  // Assert
  expect(added.chips.map((chip) => chip.name)).toEqual([
    'gap-2',
    'round-md',
    'fade-50',
  ])
  expect(added.query).toBe('')
  expect(added.isOpen).toBe(false)
  expect(added.note).toBe('Added fade-50.')
})

test('the plus button adds exactly what is typed, even a name no token has', () => {
  // Arrange
  const typed = upwardReducer(initialUpward(false), {
    type: 'type',
    query: 'tilt-2',
  })

  // Act
  const added = upwardReducer(typed, { type: 'add-typed' })

  // Assert
  expect(added.chips.map((chip) => chip.name)).toEqual([
    'gap-2',
    'round-md',
    'tilt-2',
  ])
})

test('a name that is already a chip is not added twice, and the note says so', () => {
  // Arrange
  const typed = upwardReducer(initialUpward(false), {
    type: 'type',
    query: 'gap-2',
  })

  // Act
  const after = upwardReducer(typed, { type: 'add-typed' })

  // Assert
  expect(after.chips).toHaveLength(2)
  expect(after.note).toBe('gap-2 is already in the panel.')
})

test('a name with a capital or a space is refused with a note that gives the rule', () => {
  // Arrange
  const typed = upwardReducer(initialUpward(false), {
    type: 'type',
    query: 'Big Pad',
  })

  // Act
  const after = upwardReducer(typed, { type: 'add-typed' })

  // Assert
  expect(after.chips).toHaveLength(2)
  expect(after.note).toBe(
    'Big Pad is not a token name. Use lowercase letters, digits and hyphens.',
  )
})

test('a chip turns off and on again, and its remove button takes it out of the panel', () => {
  // Arrange
  const start = initialUpward(false)

  // Act
  const off = upwardReducer(start, { type: 'toggle', name: 'gap-2' })
  const on = upwardReducer(off, { type: 'toggle', name: 'gap-2' })
  const removed = upwardReducer(on, { type: 'remove', name: 'round-md' })

  // Assert
  expect(off.chips[0]?.isOn).toBe(false)
  expect(off.note).toBe('gap-2 is off.')
  expect(on.chips[0]?.isOn).toBe(true)
  expect(removed.chips.map((chip) => chip.name)).toEqual(['gap-2'])
})

test('the readout counts the chips that are on and the ones that are off', () => {
  // Arrange
  const chips = [
    { name: 'gap-2', isOn: true },
    { name: 'round-md', isOn: false },
    { name: 'fade-50', isOn: true },
  ]

  // Act
  const readout = readoutOf(chips)

  // Assert
  expect(readout).toBe('2 on, 1 off')
})

test('the list scrolls only as far as a highlighted row needs: up to its top, down to its foot, not at all when it shows', () => {
  // Arrange
  const rowHeight = 40
  const viewHeight = 240

  // Act
  const above = scrollTopFor(80, rowHeight, 200, viewHeight)
  const below = scrollTopFor(400, rowHeight, 0, viewHeight)
  const inside = scrollTopFor(120, rowHeight, 100, viewHeight)

  // Assert
  expect(above).toBe(80)
  expect(below).toBe(200)
  expect(inside).toBe(100)
})

test('Down and Up always move the highlight, Home and End only while the list is open, Enter adds, and Escape is the input only while the list is open', () => {
  // Arrange
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', 'Escape', 'a']

  // Act
  const whileOpen = keys.map((key) => keyEventOf(key, true))
  const whileShut = keys.map((key) => keyEventOf(key, false))

  // Assert
  expect(whileOpen).toEqual([
    { type: 'move', step: 1 },
    { type: 'move', step: -1 },
    { type: 'move', step: 'first' },
    { type: 'move', step: 'last' },
    { type: 'add-highlighted' },
    { type: 'close' },
    null,
  ])
  expect(whileShut).toEqual([
    { type: 'move', step: 1 },
    { type: 'move', step: -1 },
    null,
    null,
    { type: 'add-highlighted' },
    null,
    null,
  ])
})
