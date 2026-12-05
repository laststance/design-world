import { expect, test } from 'vitest'

import { fieldMarksOf, segmentAttributesOf } from './segment-attributes.ts'
import { emptyTime, spinValueOf, timeFromMinutes } from './time-model.ts'

test('an editable segment of a filled field takes focus, takes edits and shows a number keyboard', () => {
  // Arrange
  const spin = spinValueOf(timeFromMinutes(870, 12), 'hour')

  // Act
  const attributes = segmentAttributesOf({
    segment: 'hour',
    spin,
    isEditable: true,
    isDisabled: false,
    isStart: false,
  })

  // Assert
  expect(attributes).toEqual({
    'aria-disabled': undefined,
    'aria-readonly': undefined,
    contentEditable: true,
    'data-empty': undefined,
    'data-specimen-start': undefined,
    inputMode: 'numeric',
    tabIndex: 0,
  })
})

test('the AM/PM segment shows a text keyboard, an empty segment is marked empty and the start segment is marked', () => {
  // Arrange
  const spin = spinValueOf(emptyTime(12), 'period')

  // Act
  const attributes = segmentAttributesOf({
    segment: 'period',
    spin,
    isEditable: true,
    isDisabled: false,
    isStart: true,
  })

  // Assert
  expect(attributes.inputMode).toBe('text')
  expect(attributes['data-empty']).toBe('')
  expect(attributes['data-specimen-start']).toBe('')
})

test('a read-only segment keeps its focus and says it is read-only, and a disabled one loses its focus and says it is disabled', () => {
  // Arrange
  const spin = spinValueOf(timeFromMinutes(870, 12), 'minute')

  // Act
  const readOnly = segmentAttributesOf({
    segment: 'minute',
    spin,
    isEditable: false,
    isDisabled: false,
    isStart: false,
  })
  const disabled = segmentAttributesOf({
    segment: 'minute',
    spin,
    isEditable: false,
    isDisabled: true,
    isStart: false,
  })

  // Assert
  expect([
    readOnly.tabIndex,
    readOnly['aria-readonly'],
    readOnly.contentEditable,
  ]).toEqual([0, true, false])
  expect([
    disabled.tabIndex,
    disabled['aria-readonly'],
    disabled['aria-disabled'],
  ]).toEqual([undefined, undefined, true])
})

test('the box of segments is marked disabled, read-only or invalid, and a disabled field is not also read-only', () => {
  // Arrange
  const disabledAndReadOnly = {
    isDisabled: true,
    isReadOnly: true,
    hasProblem: false,
  }
  const readOnly = { isDisabled: false, isReadOnly: true, hasProblem: false }
  const invalid = { isDisabled: false, isReadOnly: false, hasProblem: true }

  // Act
  const marks = [disabledAndReadOnly, readOnly, invalid].map(fieldMarksOf)

  // Assert
  expect(marks).toEqual([
    {
      'data-disabled': '',
      'data-invalid': undefined,
      'data-readonly': undefined,
    },
    {
      'data-disabled': undefined,
      'data-invalid': undefined,
      'data-readonly': '',
    },
    {
      'data-disabled': undefined,
      'data-invalid': '',
      'data-readonly': undefined,
    },
  ])
})
