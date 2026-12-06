import { expect, test } from 'vitest'

import {
  announcementFor,
  charactersWords,
  counterReducer,
  counterWords,
  countCharacters,
  initialCounterState,
  LONG_SAMPLE,
  NEAR_SAMPLE,
  statusOf,
} from './counter-model.ts'
import { AT_LIMIT_SAMPLE, OVER_LIMIT_SAMPLE } from './named-states.tsx'

test('counts a letter with its accent and an emoji with its skin tone as one character each, as a reader sees them', () => {
  // Arrange
  const accentedLetter = 'é'
  const waveWithSkinTone = '\u{1F44B}\u{1F3FD}'

  // Act
  const counts = [
    countCharacters(accentedLetter),
    countCharacters(waveWithSkinTone),
    countCharacters('abc'),
    countCharacters(''),
  ]

  // Assert
  expect(counts).toEqual([1, 1, 3, 0])
})

test('puts a note at empty, under, near, at or over by its length, with the edges at 102, 120 and 121 characters', () => {
  // Arrange
  const lengths = [0, 1, 101, 102, 119, 120, 121]

  // Act
  const statuses = lengths.map((length) => statusOf(length))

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

test('writes the count alone far from the limit, and adds how many are left, that the limit is reached, or how many are over', () => {
  // Arrange
  const lengths = [34, 110, 120, 132]

  // Act
  const words = lengths.map((length) => counterWords(length))

  // Assert
  expect(words).toEqual([
    '34 / 120',
    '110 / 120 · 10 left',
    '120 / 120 · limit reached',
    '132 / 120 · 12 over',
  ])
})

test('says something only where a threshold is crossed: near, at, over and back within the limit', () => {
  // Arrange
  // Each row is the status before, the status after and the count

  // Act
  const spoken = [
    announcementFor('under', 'near', 102),
    announcementFor('near', 'at', 120),
    announcementFor('at', 'over', 125),
    announcementFor('over', 'near', 118),
    announcementFor('near', 'under', 90),
    announcementFor('empty', 'under', 1),
  ]

  // Assert
  expect(spoken).toEqual([
    '18 characters left.',
    'Limit reached. 0 characters left.',
    '5 characters over the limit. Shorten the note to send it.',
    'Back within the limit. 2 characters left.',
    '',
    '',
  ])
})

test('says "1 character", not "1 characters", where the count is one', () => {
  // Arrange
  // One character past the limit, one character short of the limit, and one character short coming back from over

  // Act
  const spoken = [
    announcementFor('at', 'over', 121),
    announcementFor('under', 'near', 119),
    announcementFor('over', 'near', 119),
  ]

  // Assert
  expect(spoken).toEqual([
    '1 character over the limit. Shorten the note to send it.',
    '1 character left.',
    'Back within the limit. 1 character left.',
  ])
})

test('counts characters in words: "1 character" for one, "0 characters" for none, "26 characters" for more', () => {
  // Arrange
  const counts = [1, 0, 26]

  // Act
  const words = counts.map((count) => charactersWords(count))

  // Assert
  expect(words).toEqual(['1 character', '0 characters', '26 characters'])
})

test('keeps the sentence of the status line while typing stays inside one status, so that a key says nothing', () => {
  // Arrange
  const nearTheLimit = counterReducer(initialCounterState(), {
    type: 'changed',
    text: NEAR_SAMPLE,
    pastedCount: null,
  })

  // Act
  const oneKeyLater = counterReducer(nearTheLimit, {
    type: 'changed',
    text: `${NEAR_SAMPLE}!`,
    pastedCount: null,
  })

  // Assert
  expect(nearTheLimit.announcement).toBe('10 characters left.')
  expect(oneKeyLater.status).toBe('near')
  expect(oneKeyLater.announcement).toBe('10 characters left.')
})

test('keeps the text of a paste that carries the note over the limit, and counts what the paste added', () => {
  // Arrange
  const nearTheLimit = counterReducer(initialCounterState(), {
    type: 'changed',
    text: NEAR_SAMPLE,
    pastedCount: null,
  })

  // Act
  const afterPaste = counterReducer(nearTheLimit, {
    type: 'changed',
    text: `${NEAR_SAMPLE}${LONG_SAMPLE}`,
    pastedCount: countCharacters(LONG_SAMPLE),
  })

  // Assert
  expect(afterPaste.text).toHaveLength(224)
  expect(afterPaste.text.endsWith('The spare oars are in the blue shed.')).toBe(
    true,
  )
  expect(afterPaste.status).toBe('over')
  expect(afterPaste.pastedCount).toBe(114)
  expect(afterPaste.announcement).toBe(
    '104 characters over the limit. Shorten the note to send it.',
  )
})

test('has samples of exactly the length the state key says: 110 near, 120 at and 124 over', () => {
  // Arrange
  const samples = [NEAR_SAMPLE, AT_LIMIT_SAMPLE, OVER_LIMIT_SAMPLE]

  // Act
  const lengths = samples.map((sample) => countCharacters(sample))

  // Assert
  expect(lengths).toEqual([110, 120, 124])
})

test('closes the note when it is sent and opens an empty one for another', () => {
  // Arrange
  const written = counterReducer(initialCounterState(), {
    type: 'changed',
    text: 'The key is under the green pot.',
    pastedCount: null,
  })

  // Act
  const sent = counterReducer(written, { type: 'send' })
  const another = counterReducer(sent, { type: 'write-another' })

  // Assert
  expect(sent.isSent).toBe(true)
  expect(sent.announcement).toBe('Note sent.')
  expect(another).toEqual({
    text: '',
    status: 'empty',
    announcement: '',
    pastedCount: null,
    isSent: false,
  })
})
