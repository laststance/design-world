import { expect, test } from 'vitest'

import {
  cleanValue,
  emptyValues,
  firstWrongPart,
  initialTableState,
  partOf,
  postcodeIsComplete,
  reservedSentencesOf,
  tableReducer,
  validateAll,
  validatePart,
  wrongCount,
} from './table-form-model.ts'
import type { PartId, TableState } from './table-form-model.ts'

/**
 * Types a value into a part of the state the way a box does.
 *
 * @param state - The state before.
 * @param id - The part's id.
 * @param value - What the box holds after the key.
 * @returns The state after.
 */
function typed(state: TableState, id: PartId, value: string): TableState {
  return tableReducer(state, { type: 'changed', id, value })
}

test('keeps only the digits of a digit part and no more of them than it holds', () => {
  // Arrange
  const postBlock = partOf('post-block')
  const given = partOf('given')

  // Act
  const results = [
    cleanValue(postBlock, '12a34'),
    cleanValue(postBlock, '1234'),
    cleanValue(given, 'Alder 2'),
  ]

  // Assert
  expect(results).toEqual(['123', '123', 'Alder 2'])
})

test('asks an empty required part for itself by name, and never calls the optional part wrong', () => {
  // Arrange
  const empty = ''

  // Act
  const sentences = [
    validatePart(partOf('given'), empty),
    validatePart(partOf('post-block'), empty),
    validatePart(partOf('club'), empty),
  ]

  // Assert
  expect(sentences).toEqual([
    'Enter the given name.',
    'Enter part 2 of the postcode.',
    '',
  ])
})

test('says how many digits a digit part needs when it holds too few', () => {
  // Arrange
  const part = partOf('phone-3')

  // Act
  const sentences = [validatePart(part, '123'), validatePart(part, '1234')]

  // Assert
  expect(sentences).toEqual(['Part 3 of the phone number is 4 digits.', ''])
})

test('judges every part of an empty form at once: ten of the eleven are wrong and the optional club is not', () => {
  // Arrange
  const values = emptyValues()

  // Act
  const errors = validateAll(values)

  // Assert
  expect(wrongCount(errors)).toBe(10)
  expect(errors.club).toBe('')
  expect(firstWrongPart(errors)).toBe('given')
})

test('finds no wrong part in a form that is whole', () => {
  // Arrange
  const values = {
    ...emptyValues(),
    given: 'Alder',
    family: 'Brindle',
    'post-area': '12',
    'post-block': '345',
    region: 'Northvale',
    town: 'Alderford',
    street: '4 Mill Row',
    'phone-1': '123',
    'phone-2': '456',
    'phone-3': '7890',
  }

  // Act
  const errors = validateAll(values)

  // Assert
  expect(wrongCount(errors)).toBe(0)
  expect(firstWrongPart(errors)).toBeNull()
})

test('lights the lookup only when both parts of the postcode are complete', () => {
  // Arrange
  const base = emptyValues()

  // Act
  const results = [
    postcodeIsComplete({ ...base, 'post-area': '12' }),
    postcodeIsComplete({ ...base, 'post-area': '12', 'post-block': '34' }),
    postcodeIsComplete({ ...base, 'post-area': '12', 'post-block': '345' }),
  ]

  // Assert
  expect(results).toEqual([false, false, true])
})

test('says nothing under any part while the reader types before a send', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const after = typed(start, 'given', 'A')

  // Assert
  expect(wrongCount(after.errors)).toBe(0)
  expect(after.announcement).toBe('')
})

test('refuses a send of an empty form, tints ten parts and says how many need attention', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const sent = tableReducer(start, { type: 'send' })

  // Assert
  expect(sent.phase).toBe('rejected')
  expect(wrongCount(sent.errors)).toBe(10)
  expect(sent.announcement).toBe(
    '10 parts need attention. The focus is on the first.',
  )
})

test('says one part needs attention in the singular', () => {
  // Arrange
  const fills: readonly (readonly [PartId, string])[] = [
    ['given', 'Alder'],
    ['family', 'Brindle'],
    ['post-area', '12'],
    ['post-block', '345'],
    ['region', 'Northvale'],
    ['town', 'Alderford'],
    ['street', '4 Mill Row'],
    ['phone-1', '123'],
    ['phone-2', '456'],
  ]
  const filled = fills.reduce(
    (state, [id, value]) => typed(state, id, value),
    initialTableState(),
  )

  // Act
  const sent = tableReducer(filled, { type: 'send' })

  // Assert
  expect(sent.announcement).toBe(
    '1 part needs attention. The focus is on the first.',
  )
  expect(sent.errors['phone-3']).toBe('Enter part 3 of the phone number.')
})

test('clears the sentence of a part as it is put right and keeps the others', () => {
  // Arrange
  const refused = tableReducer(initialTableState(), { type: 'send' })

  // Act
  const fixed = typed(refused, 'given', 'Alder')

  // Assert
  expect(fixed.errors.given).toBe('')
  expect(fixed.errors.family).toBe('Enter the family name.')
  expect(wrongCount(fixed.errors)).toBe(9)
})

test('changes the sentence of a reported digit part while it is typed, and clears it once it is complete', () => {
  // Arrange
  const refused = tableReducer(initialTableState(), { type: 'send' })

  // Act
  const partly = typed(refused, 'post-block', '12')
  const complete = typed(partly, 'post-block', '123')

  // Assert
  expect(partly.errors['post-block']).toBe(
    'Part 2 of the postcode is 3 digits.',
  )
  expect(complete.errors['post-block']).toBe('')
})

test('fills the region and the town from a complete postcode and clears their sentences, and does nothing from an incomplete one', () => {
  // Arrange
  const refused = tableReducer(initialTableState(), { type: 'send' })
  const incomplete = typed(refused, 'post-area', '12')
  const complete = typed(incomplete, 'post-block', '345')

  // Act
  const ignored = tableReducer(incomplete, { type: 'lookup' })
  const filled = tableReducer(complete, { type: 'lookup' })

  // Assert
  expect(ignored).toBe(incomplete)
  expect(filled.values.region).toBe('Northvale')
  expect(filled.values.town).toBe('Alderford')
  expect(filled.errors.region).toBe('')
  expect(filled.errors.town).toBe('')
})

test('empties the form again with Clear', () => {
  // Arrange
  const refused = tableReducer(initialTableState(), { type: 'send' })

  // Act
  const cleared = tableReducer(refused, { type: 'clear' })

  // Assert
  expect(cleared).toEqual({
    values: {
      given: '',
      family: '',
      club: '',
      'post-area': '',
      'post-block': '',
      region: '',
      town: '',
      street: '',
      'phone-1': '',
      'phone-2': '',
      'phone-3': '',
    },
    errors: {
      given: '',
      family: '',
      club: '',
      'post-area': '',
      'post-block': '',
      region: '',
      town: '',
      street: '',
      'phone-1': '',
      'phone-2': '',
      'phone-3': '',
    },
    phase: 'editing',
    announcement: '',
  })
})

test('keeps room for every sentence a required part can say, and none for a part that may stay empty', () => {
  // Arrange
  const postArea = partOf('post-area')
  const club = partOf('club')

  // Act
  const reservedForPostArea = reservedSentencesOf(postArea)
  const reservedForClub = reservedSentencesOf(club)

  // Assert
  expect(reservedForPostArea).toEqual([
    [
      'Error: Enter part 1 of the postcode.',
      'Error: Part 1 of the postcode is 2 digits.',
    ],
  ])
  expect(reservedForClub).toEqual([])
})
