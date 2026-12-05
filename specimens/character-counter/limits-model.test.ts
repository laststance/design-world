import { expect, test } from 'vitest'

import {
  fieldOf,
  initialLimitsState,
  LONG_VALUES,
  limitAnnouncement,
  limitStatusOf,
  limitsReducer,
  limitWords,
  NAME_FIELDS,
  SHORT_VALUES,
} from './limits-model.ts'

test('gives the written names a limit of 20 and the said forms a limit of 40, so that the limits differ from box to box', () => {
  // Arrange
  const ids = NAME_FIELDS.map((field) => field.id)

  // Act
  const limits = ids.map((id) => fieldOf(id).limit)

  // Assert
  expect(ids).toEqual(['family', 'given', 'family-said', 'given-said'])
  expect(limits).toEqual([20, 20, 40, 40])
})

test('puts a box at empty, under, near, at or over by its own limit, with the edges at 17, 20 and 21 of 20', () => {
  // Arrange
  const counts = [0, 1, 16, 17, 19, 20, 21]

  // Act
  const statuses = counts.map((count) => limitStatusOf(count, 20))

  // Assert
  expect(statuses).toEqual([
    'empty',
    'under',
    'under',
    'near',
    'near',
    'at',
    'over',
  ])
})

test('judges the same count by the limit of its own box: 21 characters are over 20 and still under 40', () => {
  // Arrange
  const count = 21

  // Act
  const statuses = [limitStatusOf(count, 20), limitStatusOf(count, 40)]

  // Assert
  expect(statuses).toEqual(['over', 'under'])
})

test('writes the count alone far from the limit, and adds how many are left, that the limit is reached, or how many are over', () => {
  // Arrange
  const counts = [4, 18, 20, 23]

  // Act
  const words = counts.map((count) => limitWords(count, 20))

  // Assert
  expect(words).toEqual([
    '4 / 20',
    '18 / 20 · 2 left',
    '20 / 20 · limit reached',
    '23 / 20 · 3 over',
  ])
})

test('names the box in what the status line says, and says nothing for a move that stays in one band', () => {
  // Arrange
  const label = 'Given name'

  // Act
  const spoken = [
    limitAnnouncement(label, 'under', 'near', 17, 20),
    limitAnnouncement(label, 'near', 'at', 20, 20),
    limitAnnouncement(label, 'at', 'over', 23, 20),
    limitAnnouncement(label, 'over', 'near', 18, 20),
    limitAnnouncement(label, 'empty', 'under', 1, 20),
  ]

  // Assert
  expect(spoken).toEqual([
    'Given name: 3 characters left.',
    'Given name: limit reached. 0 characters left.',
    'Given name: 3 characters over the limit of 20.',
    'Given name: back within the limit. 2 characters left.',
    '',
  ])
})

test('keeps what is said while a key stays inside one band, and replaces it where a box crosses the line', () => {
  // Arrange
  const start = initialLimitsState()

  // Act
  const typedOne = limitsReducer(start, {
    type: 'changed',
    id: 'given',
    text: 'A',
  })
  const typedNear = limitsReducer(typedOne, {
    type: 'changed',
    id: 'given',
    text: 'Alder-of-the-hall',
  })

  // Assert
  expect(typedOne.announcement).toBe('')
  expect(typedNear.announcement).toBe('Given name: 3 characters left.')
  expect(typedNear.values.given).toBe('Alder-of-the-hall')
})

test('counts one box without touching the others', () => {
  // Arrange
  const start = initialLimitsState()

  // Act
  const after = limitsReducer(start, {
    type: 'changed',
    id: 'family',
    text: 'Brindle',
  })

  // Assert
  expect(after.values).toEqual({
    family: 'Brindle',
    given: '',
    'family-said': '',
    'given-said': '',
  })
})

test('fills all four boxes at once and says nothing aloud, with the short values under every limit and the long values over each', () => {
  // Arrange
  const start = initialLimitsState()

  // Act
  const filled = limitsReducer(start, { type: 'set-all', values: SHORT_VALUES })
  const overfilled = limitsReducer(filled, {
    type: 'set-all',
    values: LONG_VALUES,
  })
  const shortStatuses = NAME_FIELDS.map((field) =>
    limitStatusOf(Array.from(filled.values[field.id]).length, field.limit),
  )
  const longStatuses = NAME_FIELDS.map((field) =>
    limitStatusOf(Array.from(overfilled.values[field.id]).length, field.limit),
  )

  // Assert
  expect(filled.announcement).toBe('')
  expect(overfilled.announcement).toBe('')
  expect(shortStatuses).toEqual(['under', 'under', 'under', 'under'])
  expect(longStatuses).toEqual(['over', 'over', 'over', 'over'])
})
