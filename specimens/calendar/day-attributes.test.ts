import { expect, test } from 'vitest'

import { dayAttributes } from './day-attributes.ts'

test('today with the keyboard on it is the one tab stop, says it is the current date and carries the ring', () => {
  // Arrange
  const today = '2026-12-09'

  // Act
  const attributes = dayAttributes(today, today, { kind: 'none' })

  // Assert
  expect(attributes).toEqual({
    'aria-current': 'date',
    'aria-disabled': undefined,
    'aria-label': 'Wednesday 9 December 2026, today, 2 events',
    'data-chosen': undefined,
    'data-date': '2026-12-09',
    'data-in-range': undefined,
    'data-specimen-start': '',
    'data-today': '',
    'data-unavailable': undefined,
    tabIndex: 0,
  })
})

test('a closed day away from the keyboard says aria-disabled, is struck through and is not a tab stop', () => {
  // Arrange
  const closed = '2026-12-25'

  // Act
  const attributes = dayAttributes(closed, '2026-12-09', { kind: 'none' })

  // Assert
  expect(attributes['aria-disabled']).toBe(true)
  expect(attributes['data-unavailable']).toBe('')
  expect(attributes['aria-current']).toBeUndefined()
  expect(attributes.tabIndex).toBe(-1)
})

test('the ends of a range are filled and a day between them is tinted', () => {
  // Arrange
  const range = {
    kind: 'range',
    start: '2026-12-07',
    end: '2026-12-09',
  } as const

  // Act
  const start = dayAttributes('2026-12-07', '2026-12-09', range)
  const between = dayAttributes('2026-12-08', '2026-12-09', range)
  const outside = dayAttributes('2026-12-10', '2026-12-09', range)

  // Assert
  expect([
    start['data-chosen'],
    between['data-chosen'],
    outside['data-chosen'],
  ]).toEqual(['', undefined, undefined])
  expect([
    start['data-in-range'],
    between['data-in-range'],
    outside['data-in-range'],
  ]).toEqual([undefined, '', undefined])
})
