import { expect, test } from 'vitest'

import {
  ADDRESSES,
  actionForKey,
  fieldsNoteOf,
  finderReducer,
  initialFinderState,
  optionIdOf,
  phaseOf,
  searchAddresses,
  secondaryActionOf,
  summaryOf,
} from './address-model.ts'
import type { FinderState } from './address-model.ts'

/**
 * Types a query into the finder, as the input's change handler does.
 *
 * @param state - The state before.
 * @param query - What the input holds after the typing.
 * @returns The state after.
 */
function typed(state: FinderState, query: string): FinderState {
  return finderReducer(state, { type: 'type', query })
}

test('a postcode matches by its start, with or without the space and in any case', () => {
  // Arrange
  const queries = ['QX7 4TB', 'qx74tb', 'QX7 4']

  // Act
  const counts = queries.map((query) => searchAddresses(query).total)

  // Assert
  expect(counts).toEqual([5, 5, 5])
})

test('words of a street match in any order and the matches come in the database order', () => {
  // Arrange
  const query = 'close corvane'

  // Act
  const result = searchAddresses(query)

  // Assert
  expect(result.shown.map((record) => record.line1)).toEqual([
    '1 Corvane Close',
    '4 Corvane Close',
  ])
})

test('a query under three characters finds nothing', () => {
  // Arrange
  const query = 'QX'

  // Act
  const result = searchAddresses(query)

  // Assert
  expect(result).toEqual({ shown: [], total: 0 })
})

test('the list shows six matches and counts all of them', () => {
  // Arrange
  const query = 'QX7'

  // Act
  const result = searchAddresses(query)

  // Assert
  expect(result.shown).toHaveLength(6)
  expect(result.total).toBe(7)
  expect(result.shown.at(-1)?.line1).toBe('2 Brindlemere Lane')
})

test('an address with a second line is written on one line with every part', () => {
  // Arrange
  const record = {
    line1: '14 Chertwhorl Row',
    line2: 'Flat 3',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  }

  // Act
  const line = summaryOf(record)

  // Assert
  expect(line).toBe('14 Chertwhorl Row, Flat 3, Marrowby, QX7 4TB')
})

test('an address with no second line is written without an empty part', () => {
  // Arrange
  const record = ADDRESSES.find((candidate) => candidate.id === 'a06')

  // Act
  const line = summaryOf({
    line1: record?.line1 ?? '',
    line2: record?.line2 ?? '',
    town: record?.town ?? '',
    postcode: record?.postcode ?? '',
  })

  // Assert
  expect(line).toBe('1 Corvane Close, Lower Ashwick, QZ2 1HN')
})

test('option ids are the index after a fixed word', () => {
  // Arrange
  const index = 4

  // Act
  const id = optionIdOf(index)

  // Assert
  expect(id).toBe('address-option-4')
})

test('a finder nobody used is empty with its list shut and no highlight', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('empty')
  expect(state.isOpen).toBe(false)
  expect(state.activeIndex).toBe(-1)
})

test('one or two characters are typing, the list stays shut and the message says how far the finder waits', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const after = typed(state, 'QX')

  // Assert
  expect(phaseOf(after)).toBe('typing')
  expect(after.isOpen).toBe(false)
  expect(after.message).toBe('Keep typing: the finder looks from 3 characters.')
})

test('three characters that match open the list and the message gives the count and the keys', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const after = typed(state, 'Corvane')

  // Assert
  expect(phaseOf(after)).toBe('suggestions')
  expect(after.isOpen).toBe(true)
  expect(after.message).toBe(
    '2 addresses found. Use the Up and Down arrows to move and Enter to choose.',
  )
})

test('one match is said in the singular', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const after = typed(state, '14 chertwhorl')

  // Assert
  expect(after.message).toBe(
    '1 address found. Use the Up and Down arrows to move and Enter to choose.',
  )
})

test('a query with no match is none found and says the way out', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const after = typed(state, 'ZZ9 9ZZ')

  // Assert
  expect(phaseOf(after)).toBe('none-found')
  expect(after.isOpen).toBe(false)
  expect(after.message).toBe(
    'No address found for ZZ9 9ZZ. Check what you typed, or enter the address by hand.',
  )
})

test('Down from nothing highlights the first match and Up from nothing the last', () => {
  // Arrange
  const open = typed(initialFinderState(), 'QX7')

  // Act
  const down = finderReducer(open, { type: 'move', step: 1 })
  const up = finderReducer(open, { type: 'move', step: -1 })

  // Assert
  expect(down.activeIndex).toBe(0)
  expect(up.activeIndex).toBe(5)
})

test('the highlight wraps past the last match and past the first', () => {
  // Arrange
  const open = typed(initialFinderState(), 'Corvane')
  const onLast = finderReducer(finderReducer(open, { type: 'move', step: 1 }), {
    type: 'move',
    step: 1,
  })

  // Act
  const wrappedDown = finderReducer(onLast, { type: 'move', step: 1 })
  const wrappedUp = finderReducer(wrappedDown, { type: 'move', step: -1 })

  // Assert
  expect(onLast.activeIndex).toBe(1)
  expect(wrappedDown.activeIndex).toBe(0)
  expect(wrappedUp.activeIndex).toBe(1)
})

test('Down in a shut list with matches opens it', () => {
  // Arrange
  const closed = finderReducer(typed(initialFinderState(), 'QX7'), {
    type: 'close',
  })

  // Act
  const after = finderReducer(closed, { type: 'move', step: 1 })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(after.isOpen).toBe(true)
  expect(after.activeIndex).toBe(0)
})

test('Down with no matches changes nothing', () => {
  // Arrange
  const state = typed(initialFinderState(), 'ZZ9')

  // Act
  const after = finderReducer(state, { type: 'move', step: 1 })

  // Assert
  expect(after).toBe(state)
})

test('choosing the highlighted match fills the four fields, empties the input and shuts the list', () => {
  // Arrange
  const highlighted = finderReducer(
    typed(initialFinderState(), '14 chertwhorl'),
    {
      type: 'move',
      step: 1,
    },
  )

  // Act
  const after = finderReducer(highlighted, { type: 'choose' })

  // Assert
  expect(after.fields).toEqual({
    line1: '14 Chertwhorl Row',
    line2: 'Flat 3',
    town: 'Marrowby',
    postcode: 'QX7 4TB',
  })
  expect(after.query).toBe('')
  expect(after.isOpen).toBe(false)
  expect(phaseOf(after)).toBe('chosen')
  expect(after.message).toBe(
    'Chose 14 Chertwhorl Row, Flat 3, Marrowby, QX7 4TB. The address fields below are filled in, and you can change them.',
  )
})

test('choosing a match by its index works without a highlight, as a press does', () => {
  // Arrange
  const open = typed(initialFinderState(), 'Corvane')

  // Act
  const after = finderReducer(open, { type: 'choose', index: 1 })

  // Assert
  expect(after.fields.line1).toBe('4 Corvane Close')
})

test('choosing with nothing highlighted changes nothing', () => {
  // Arrange
  const open = typed(initialFinderState(), 'Corvane')

  // Act
  const after = finderReducer(open, { type: 'choose' })

  // Assert
  expect(after).toBe(open)
})

test('the first Escape shuts the list and keeps the text, and a second clears it', () => {
  // Arrange
  const open = typed(initialFinderState(), 'Corvane')

  // Act
  const shut = finderReducer(open, { type: 'close' })
  const cleared = finderReducer(shut, { type: 'clear-query' })

  // Assert
  expect(shut.query).toBe('Corvane')
  expect(shut.isOpen).toBe(false)
  expect(phaseOf(shut)).toBe('typing')
  expect(cleared.query).toBe('')
  expect(phaseOf(cleared)).toBe('empty')
})

test('losing the focus shuts the list without a word and keeps the text', () => {
  // Arrange
  const open = typed(initialFinderState(), 'Corvane')

  // Act
  const after = finderReducer(open, { type: 'blur' })

  // Assert
  expect(after.isOpen).toBe(false)
  expect(after.query).toBe('Corvane')
  expect(after.message).toBe(open.message)
})

test('a query with more matches than the list holds says how many are shown', () => {
  // Arrange
  const state = initialFinderState()

  // Act
  const after = typed(state, 'QX7')

  // Assert
  expect(after.message).toBe(
    '7 addresses found, 6 shown. Keep typing to narrow them. Use the Up and Down arrows to move and Enter to choose.',
  )
})

test('editing a field of a chosen address changes only that field', () => {
  // Arrange
  const chosen = finderReducer(typed(initialFinderState(), 'Corvane'), {
    type: 'choose',
    index: 0,
  })

  // Act
  const after = finderReducer(chosen, {
    type: 'field',
    field: 'line2',
    value: 'Unit 2',
  })

  // Assert
  expect(after.fields).toEqual({
    line1: '1 Corvane Close',
    line2: 'Unit 2',
    town: 'Lower Ashwick',
    postcode: 'QZ2 1HN',
  })
  expect(phaseOf(after)).toBe('chosen')
})

test('entering the address by hand puts the finder away and keeps the fields empty', () => {
  // Arrange
  const state = typed(initialFinderState(), 'ZZ9 9ZZ')

  // Act
  const after = finderReducer(state, { type: 'manual' })

  // Assert
  expect(phaseOf(after)).toBe('manual')
  expect(after.query).toBe('')
  expect(after.fields).toEqual({ line1: '', line2: '', town: '', postcode: '' })
  expect(after.message).toBe(
    'Entering the address by hand. Fill in each field below, or go back to the finder.',
  )
})

test('going back to the finder from a hand-typed address starts again', () => {
  // Arrange
  const typedByHand = finderReducer(
    finderReducer(initialFinderState(), { type: 'manual' }),
    { type: 'field', field: 'line1', value: '8 Nowhere Lane' },
  )

  // Act
  const after = finderReducer(typedByHand, { type: 'search-again' })

  // Assert
  expect(phaseOf(after)).toBe('empty')
  expect(after.fields.line1).toBe('')
  expect(after.message).toBe('Back to the finder. Type a postcode or a street.')
})

test('the button under the finder changes with the state: by hand, start again, search instead', () => {
  // Arrange
  const searching = initialFinderState()
  const chosen = finderReducer(typed(searching, 'Corvane'), {
    type: 'choose',
    index: 0,
  })
  const manual = finderReducer(searching, { type: 'manual' })

  // Act
  const buttons = [searching, chosen, manual].map((state) =>
    secondaryActionOf(state),
  )

  // Assert
  expect(buttons).toEqual([
    { label: 'Enter it by hand', kind: 'manual' },
    { label: 'Start again', kind: 'search-again' },
    { label: 'Search for an address instead', kind: 'search-again' },
  ])
})

test('the note under the fields says whether the list or the reader wrote them', () => {
  // Arrange
  const modes = ['search', 'manual'] as const

  // Act
  const notes = modes.map((mode) => fieldsNoteOf(mode))

  // Assert
  expect(notes).toEqual([
    'Chosen from the list. Check it, and change anything that is wrong.',
    'Entered by hand: the finder is put away until you ask for it.',
  ])
})

test('keys of the input: arrows move, Enter chooses only a highlighted match, Escape shuts then clears', () => {
  // Arrange
  const cases = [
    {
      key: 'ArrowDown',
      isListOpen: false,
      hasHighlight: false,
      hasQuery: true,
    },
    { key: 'ArrowUp', isListOpen: true, hasHighlight: true, hasQuery: true },
    { key: 'Enter', isListOpen: true, hasHighlight: true, hasQuery: true },
    { key: 'Enter', isListOpen: true, hasHighlight: false, hasQuery: true },
    { key: 'Escape', isListOpen: true, hasHighlight: true, hasQuery: true },
    { key: 'Escape', isListOpen: false, hasHighlight: false, hasQuery: true },
    { key: 'Escape', isListOpen: false, hasHighlight: false, hasQuery: false },
    { key: 'a', isListOpen: true, hasHighlight: false, hasQuery: true },
  ]

  // Act
  const actions = cases.map((one) =>
    actionForKey(one.key, one.isListOpen, one.hasHighlight, one.hasQuery),
  )

  // Assert
  expect(actions).toEqual([
    { type: 'move', step: 1 },
    { type: 'move', step: -1 },
    { type: 'choose' },
    null,
    { type: 'close' },
    { type: 'clear-query' },
    null,
    null,
  ])
})
