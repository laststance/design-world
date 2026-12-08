import { expect, test } from 'vitest'

import { EMPTY_FORM } from './filter-fields.ts'
import type { FormValues } from './filter-fields.ts'
import {
  chipsOf,
  cleanName,
  cleanWord,
  isEmptyQuery,
  isRealDay,
  readForm,
  removeChip,
  wordsOf,
} from './filter-form.ts'
import type { Chip } from './filter-form.ts'

/**
 * Writes the form's values for a test, from only the fields it is about.
 *
 * @param fields - The fields that are not empty.
 * @returns The form's values.
 */
function formWith(fields: Partial<FormValues>): FormValues {
  return { ...EMPTY_FORM, ...fields }
}

/**
 * Finds a chip by its words.
 *
 * @param form - The form.
 * @param label - The chip's words.
 * @returns The chip.
 * @throws When the form has no such chip.
 */
function chipOf(form: FormValues, label: string): Chip {
  const chip = chipsOf(readForm(form).query).find(
    (candidate) => candidate.label === label,
  )
  // A form without the chip is a mistake the test must show
  if (chip === undefined) {
    throw new Error(`No chip says "${label}".`)
  }
  return chip
}

test('words are split at spaces, and a mark, a leading minus and the word OR are taken out', () => {
  // Arrange
  const text = '  design   -system  (button) OR  "link"  co-op  '

  // Act
  const words = wordsOf(text)

  // Assert
  expect(words).toEqual(['design', 'system', 'button', 'link', 'co-op'])
})

test('a word keeps the letters, digits and marks inside it and loses the rest', () => {
  // Arrange
  const tokens = ['-(modal)', "it's", 'v1.2', '$$', '#tag', '日本語']

  // Act
  const words = tokens.map(cleanWord)

  // Assert
  expect(words).toEqual(['modal', "it's", 'v1.2', '', 'tag', '日本語'])
})

test('an account or tag name loses its mark and anything that is no letter, digit or underscore', () => {
  // Arrange
  const accounts = ['@ana', '@@ana!', 'ana_b']

  // Act
  const names = accounts.map((token) => cleanName(token, '@'))

  // Assert
  expect(names).toEqual(['ana', 'ana', 'ana_b'])
  expect(cleanName('#a-b', '#')).toBe('ab')
})

test('a day that exists is real, and a day that does not, or is written otherwise, is not', () => {
  // Arrange
  const days = [
    '2026-02-28',
    '2024-02-29',
    '2026-02-29',
    '2026-13-01',
    '1/2/26',
    '',
  ]

  // Act
  const reals = days.map(isRealDay)

  // Assert
  expect(reals).toEqual([true, true, false, false, false, false])
})

test('an empty form asks for nothing and has no problem', () => {
  // Arrange
  const form = EMPTY_FORM

  // Act
  const reading = readForm(form)

  // Assert
  expect(reading.query).toEqual({
    all: [],
    phrase: '',
    any: [],
    none: [],
    tags: [],
    language: '',
    from: '',
    to: '',
    mentioning: '',
    minReplies: null,
    minLikes: null,
    minShares: null,
    since: '',
    until: '',
  })
  expect(reading.problems).toEqual([])
  expect(isEmptyQuery(reading.query)).toBe(true)
})

test('a negative count is refused with a sentence of its own, and the other counts are still applied', () => {
  // Arrange
  const form = formWith({ minReplies: '-3', minLikes: '20', minShares: '0' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(problems).toEqual([
    {
      field: 'minReplies',
      message: 'A count cannot be negative. Use 0 or more.',
    },
  ])
  expect(query.minReplies).toBeNull()
  expect(query.minLikes).toBe(20)
  expect(query.minShares).toBe(0)
})

test('a count that is no whole number is refused with the sentence for a whole number', () => {
  // Arrange
  const form = formWith({ minLikes: '2.5', minShares: '1e3' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(problems).toEqual([
    { field: 'minLikes', message: 'Use a whole number, like 5.' },
    { field: 'minShares', message: 'Use a whole number, like 5.' },
  ])
  expect(query.minLikes).toBeNull()
  expect(query.minShares).toBeNull()
})

test('a To date before the From date is refused at the To date, and the From date is still applied', () => {
  // Arrange
  const form = formWith({ since: '2026-03-01', until: '2026-02-01' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(problems).toEqual([
    {
      field: 'until',
      message:
        'The To date is before the From date. Choose 2026-03-01 or a later day.',
    },
  ])
  expect(query.since).toBe('2026-03-01')
  expect(query.until).toBe('')
})

test('the same day as the From date and the To date is a range of one day', () => {
  // Arrange
  const form = formWith({ since: '2026-03-01', until: '2026-03-01' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(problems).toEqual([])
  expect(query.since).toBe('2026-03-01')
  expect(query.until).toBe('2026-03-01')
})

test('a day that does not exist is refused at its own field', () => {
  // Arrange
  const form = formWith({ since: '2026-02-30', until: '2026-13-01' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(problems.map(({ field }) => field)).toEqual(['since', 'until'])
  expect(problems[0]?.message).toBe(
    'Write the day as year-month-day, like 2026-01-31.',
  )
  expect(query.since).toBe('')
  expect(query.until).toBe('')
})

test('a language the posts do not use is left out without a problem, since the form can only choose from the list', () => {
  // Arrange
  const form = formWith({ language: 'fr' })

  // Act
  const { query, problems } = readForm(form)

  // Assert
  expect(query.language).toBe('')
  expect(problems).toEqual([])
})

test('the form is read into words, a phrase, tags, accounts and a language, with spaces and marks taken out', () => {
  // Arrange
  const form = formWith({
    all: ' design  system ',
    phrase: ' "focus"   ring ',
    any: 'button OR link',
    none: 'modal',
    tags: '#a11y motion',
    language: 'ja',
    from: ' @ana extra',
    to: 'bo',
    mentioning: '@cy',
  })

  // Act
  const { query } = readForm(form)

  // Assert
  expect(query).toEqual({
    all: ['design', 'system'],
    phrase: 'focus ring',
    any: ['button', 'link'],
    none: ['modal'],
    tags: ['a11y', 'motion'],
    language: 'ja',
    from: 'ana',
    to: 'bo',
    mentioning: 'cy',
    minReplies: null,
    minLikes: null,
    minShares: null,
    since: '',
    until: '',
  })
})

test('every applied filter is a chip, in the order of the form, and the OR words are one chip', () => {
  // Arrange
  const form = formWith({
    all: 'design system',
    phrase: 'focus ring',
    any: 'button link',
    none: 'modal',
    tags: '#a11y',
    language: 'en',
    from: '@ana',
    to: '@bo',
    mentioning: '@cy',
    minReplies: '5',
    minLikes: '20',
    minShares: '3',
    since: '2026-01-01',
    until: '2026-06-30',
  })

  // Act
  const chips = chipsOf(readForm(form).query)

  // Assert
  expect(chips.map((chip) => chip.label)).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'not modal',
    '#a11y',
    'in English',
    'from @ana',
    'to @bo',
    'mentions @cy',
    '5+ replies',
    '20+ likes',
    '3+ shares',
    'since 2026-01-01',
    'until 2026-06-30',
  ])
  expect(chips.map((chip) => chip.id)).toEqual([
    'all:0',
    'all:1',
    'phrase:0',
    'any:0',
    'none:0',
    'tags:0',
    'language:0',
    'from:0',
    'to:0',
    'mentioning:0',
    'minReplies:0',
    'minLikes:0',
    'minShares:0',
    'since:0',
    'until:0',
  ])
  expect(chips[12]?.section).toBe('numbers')
})

test('an empty form has no chip', () => {
  // Arrange
  const query = readForm(EMPTY_FORM).query

  // Act
  const chips = chipsOf(query)

  // Assert
  expect(chips).toEqual([])
})

test('removing the chip of one word takes that word out of its field and leaves the others', () => {
  // Arrange
  const form = formWith({ all: 'design system focus', from: '@ana' })

  // Act
  const after = removeChip(form, chipOf(form, 'system'))

  // Assert
  expect(after.all).toBe('design focus')
  expect(after.from).toBe('@ana')
})

test('removing the OR chip takes every word of the bracket out', () => {
  // Arrange
  const form = formWith({ any: 'button link', none: 'modal' })

  // Act
  const after = removeChip(form, chipOf(form, 'button OR link'))

  // Assert
  expect(after.any).toBe('')
  expect(after.none).toBe('modal')
})

test('removing the chip of a single field empties that field only, and a field with a problem keeps what was typed', () => {
  // Arrange
  const form = formWith({ from: '@ana', minLikes: '-4', phrase: 'focus ring' })

  // Act
  const after = removeChip(form, chipOf(form, 'from @ana'))
  const afterPhrase = removeChip(form, chipOf(form, '"focus ring"'))

  // Assert
  expect(after).toEqual({ ...form, from: '' })
  expect(afterPhrase.minLikes).toBe('-4')
  expect(afterPhrase.phrase).toBe('')
})
