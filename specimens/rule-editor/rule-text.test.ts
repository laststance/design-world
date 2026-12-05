import { expect, test } from 'vitest'

import { operatorLabelOf, operatorsOf } from './criteria.ts'
import { DOCUMENTS } from './documents.ts'
import { exampleRuleOf } from './examples.ts'
import { newCondition, ROOT_ID } from './rule-model.ts'
import type { Condition, Group } from './rule-model.ts'
import {
  countUnusable,
  describeCondition,
  describeRule,
  summaryOf,
  valueTextOf,
} from './rule-text.ts'

/**
 * Writes a row for a test, with the fields a test cares about.
 *
 * @param fields - The fields that differ from a new Name row.
 * @returns The row.
 */
function row(fields: Partial<Condition> & { id: string }): Condition {
  return { ...newCondition(fields.id), ...fields }
}

test('words are quoted, a number carries its unit and a choice is written as it is', () => {
  // Arrange
  const words = row({ id: 'a', value: ' report ' })
  const size = row({
    id: 'b',
    criterion: 'size',
    operator: 'greater',
    value: 200,
  })
  const days = row({ id: 'c', criterion: 'edited', operator: 'less', value: 7 })
  const kind = row({
    id: 'd',
    criterion: 'kind',
    operator: 'is',
    value: 'Slides',
  })

  // Act
  const texts = [words, size, days, kind].map(valueTextOf)

  // Assert
  expect(texts).toEqual(['“report”', '200 KB', '7 days', 'Slides'])
})

test('a row is written as its criterion, its operator and its value', () => {
  // Arrange
  const notArchive = row({
    id: 'a',
    criterion: 'kind',
    operator: 'is-not',
    value: 'Archive',
  })
  const bigger = row({
    id: 'b',
    criterion: 'size',
    operator: 'greater',
    value: 200,
  })

  // Act
  const sentences = [notArchive, bigger].map(describeCondition)

  // Assert
  expect(sentences).toEqual([
    'Kind is not Archive',
    'Size is greater than 200 KB',
  ])
})

test('the nested example reads as one sentence with its group in parentheses', () => {
  // Arrange
  const rule = exampleRuleOf('nested')

  // Act
  const sentence = describeRule(rule)

  // Assert
  expect(sentence).toBe(
    'Show files that match all of the following: Kind is not Archive; Days since edit is less than 30 days; (any of: Tag is “urgent”; Status is Draft).',
  )
})

test('a rule with no rows says that every file is shown', () => {
  // Arrange
  const rule = exampleRuleOf('empty')

  // Act
  const sentence = describeRule(rule)

  // Assert
  expect(sentence).toBe('No rule filters yet, so every file is shown.')
})

test('one row that is not usable is named as left out, in the singular', () => {
  // Arrange
  const rule: Group = {
    type: 'group',
    id: ROOT_ID,
    match: 'any',
    children: [
      row({ id: 'a', criterion: 'kind', operator: 'is', value: 'Image' }),
      newCondition('b'),
    ],
  }

  // Act
  const sentence = describeRule(rule)

  // Assert
  expect(sentence).toBe(
    'Show files that match any of the following: Kind is Image. 1 row is left out until its value is usable.',
  )
})

test('two rows that are not usable are named as left out, in the plural', () => {
  // Arrange
  const rule: Group = {
    type: 'group',
    id: ROOT_ID,
    match: 'all',
    children: [
      newCondition('a'),
      row({ id: 'b', criterion: 'size', operator: 'greater', value: -5 }),
    ],
  }

  // Act
  const sentence = describeRule(rule)

  // Assert
  expect(sentence).toBe(
    'No rule filters yet, so every file is shown. 2 rows are left out until their values are usable.',
  )
  expect(countUnusable(rule)).toBe(2)
})

test('a group none of whose rows is usable is left out of the sentence', () => {
  // Arrange
  const rule: Group = {
    type: 'group',
    id: ROOT_ID,
    match: 'none',
    children: [
      row({ id: 'a', criterion: 'kind', operator: 'is', value: 'Image' }),
      { type: 'group', id: 'g1', match: 'all', children: [newCondition('b')] },
    ],
  }

  // Act
  const sentence = describeRule(rule)

  // Assert
  expect(sentence).toBe(
    'Show files that match none of the following: Kind is Image. 1 row is left out until its value is usable.',
  )
})

test('the summary counts the files that pass, out of all of them', () => {
  // Arrange
  const nested = exampleRuleOf('nested')
  const noRules = exampleRuleOf('empty')
  const noMatch = exampleRuleOf('none-match')

  // Act
  const summaries = [nested, noRules, noMatch].map((rule) =>
    summaryOf(rule, DOCUMENTS),
  )

  // Assert
  expect(summaries).toEqual([
    '7 of 14 files match.',
    '14 of 14 files match.',
    '0 of 14 files match.',
  ])
})

test('each example of the buttons filters the files the way its button says', () => {
  // Arrange
  const examples = ['one', 'several', 'invalid', 'locked'] as const

  // Act
  const summaries = examples.map((example) =>
    summaryOf(exampleRuleOf(example), DOCUMENTS),
  )

  // Assert
  expect(summaries).toEqual([
    '3 of 14 files match.',
    '3 of 14 files match.',
    '2 of 14 files match.',
    '2 of 14 files match.',
  ])
})

test('an operator is labelled for its criterion, and an operator the criterion lacks falls back to its id', () => {
  // Arrange
  const sizeOperators = operatorsOf('size').map((operator) => operator.label)

  // Act
  const known = operatorLabelOf('size', 'less')
  const unknown = operatorLabelOf('size', 'begins-with')

  // Assert
  expect(sizeOperators).toEqual(['is greater than', 'is less than', 'is'])
  expect(known).toBe('is less than')
  expect(unknown).toBe('begins-with')
})
