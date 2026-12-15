import { expect, test } from 'vitest'

import {
  foldedAbove,
  headerReportOf,
  openValuesAfterSwitch,
  summaryOf,
} from './accordion-model.ts'

test('a header whose panel stands open reports aria-expanded true', () => {
  // Arrange
  const section = {
    value: 'delivery',
    title: 'Delivery times',
    body: 'Parcels leave on weekdays.',
    isDisabled: false,
  }
  const openValues = ['delivery']

  // Act
  const report = headerReportOf(section, openValues)

  // Assert
  expect(report).toEqual({ title: 'Delivery times', expandedValue: 'true' })
})

test('a header whose panel is hidden reports aria-expanded false', () => {
  // Arrange
  const section = {
    value: 'returns',
    title: 'Returns',
    body: 'An unused item can come back.',
    isDisabled: false,
  }
  const openValues = ['delivery']

  // Act
  const report = headerReportOf(section, openValues)

  // Assert
  expect(report).toEqual({ title: 'Returns', expandedValue: 'false' })
})

test('a switched-off header reports that it is disabled even when its value is in the open list', () => {
  // Arrange
  const section = {
    value: 'wrapping',
    title: 'Gift wrapping',
    body: 'Not offered this month.',
    isDisabled: true,
  }
  const openValues = ['wrapping']

  // Act
  const report = headerReportOf(section, openValues)

  // Assert
  expect(report).toEqual({ title: 'Gift wrapping', expandedValue: 'disabled' })
})

test('switching to one at a time keeps only the first open panel', () => {
  // Arrange
  const openValues = ['returns', 'delivery', 'sizing']

  // Act
  const kept = openValuesAfterSwitch(openValues, 'one')

  // Assert
  expect(kept).toEqual(['returns'])
})

test('switching to several at once keeps every open panel', () => {
  // Arrange
  const openValues = ['returns', 'delivery']

  // Act
  const kept = openValuesAfterSwitch(openValues, 'several')

  // Assert
  expect(kept).toEqual(['returns', 'delivery'])
})

test('switching to one at a time with nothing open leaves nothing open', () => {
  // Arrange
  const openValues: string[] = []

  // Act
  const kept = openValuesAfterSwitch(openValues, 'one')

  // Assert
  expect(kept).toEqual([])
})

test('the summary names each open section by its title in the order of the list', () => {
  // Arrange
  const openValues = ['sizing', 'delivery']

  // Act
  const summary = summaryOf(openValues)

  // Assert
  expect(summary).toBe('Open now: Delivery times, Sizing guide.')
})

test('the summary says every panel is closed when nothing is open', () => {
  // Arrange
  const openValues: string[] = []

  // Act
  const summary = summaryOf(openValues)

  // Assert
  expect(summary).toBe('Every panel is closed.')
})

test('one at a time, a press on Returns under the open Delivery times folds Delivery times above it, so its room is held', () => {
  // Arrange
  const openValues = ['delivery']

  // Act
  const folded = foldedAbove(openValues, 'one', 'returns')

  // Assert
  expect(folded).toEqual(['delivery'])
})

test('a press folds nothing above its header with several at once, on an open header, on a header above the open one or on the switched-off one', () => {
  // Arrange
  const openValues = ['returns']

  // Act
  const folded = [
    foldedAbove(['delivery'], 'several', 'returns'),
    foldedAbove(openValues, 'one', 'returns'),
    foldedAbove(openValues, 'one', 'delivery'),
    foldedAbove(openValues, 'one', 'wrapping'),
  ]

  // Assert
  expect(folded).toEqual([[], [], [], []])
})
