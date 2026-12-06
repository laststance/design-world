import { expect, test } from 'vitest'

import {
  easesFill,
  labelOf,
  regionOf,
  reportOf,
  steppedValue,
  valueTextOf,
} from './meter-model.ts'

test('a low value is the optimum when a lower value is the good one', () => {
  // Arrange
  const value = 30

  // Act
  const region = regionOf(value, 'lower')

  // Assert
  expect(region).toBe('optimum')
})

test('a high value is the optimum when a higher value is the good one', () => {
  // Arrange
  const value = 90

  // Act
  const region = regionOf(value, 'higher')

  // Assert
  expect(region).toBe('optimum')
})

test('the same high value is even less good when a lower value is the good one', () => {
  // Arrange
  const value = 90

  // Act
  const region = regionOf(value, 'lower')

  // Assert
  expect(region).toBe('even-less-good')
})

test('a value in the middle of the range is sub-optimal whichever end is good', () => {
  // Arrange
  const value = 62

  // Act
  const regions = [regionOf(value, 'lower'), regionOf(value, 'higher')]

  // Assert
  expect(regions).toEqual(['suboptimal', 'suboptimal'])
})

test('a value exactly on the low limit is in the low part and a value exactly on the high limit is in the high part', () => {
  // Arrange
  const onLow = 40
  const onHigh = 80

  // Act
  const regions = [regionOf(onLow, 'lower'), regionOf(onHigh, 'lower')]

  // Assert
  expect(regions).toEqual(['optimum', 'even-less-good'])
})

test('the minimum is the optimum for a drive and even less good for a battery', () => {
  // Arrange
  const value = 0

  // Act
  const regions = [regionOf(value, 'lower'), regionOf(value, 'higher')]

  // Assert
  expect(regions).toEqual(['optimum', 'even-less-good'])
})

test('the label names a drive when low is good and a battery when high is good', () => {
  // Arrange
  const directions = ['lower', 'higher'] as const

  // Act
  const labels = directions.map(labelOf)

  // Assert
  expect(labels).toEqual(['Drive used', 'Battery charge'])
})

test('the value text reads the same number as a drive and as a battery', () => {
  // Arrange
  const value = 62

  // Act
  const texts = [valueTextOf(value, 'lower'), valueTextOf(value, 'higher')]

  // Assert
  expect(texts).toEqual([
    '62 percent of the drive is used',
    '62 percent charged',
  ])
})

test('the report holds the value, its words, the region and the sentence about the region', () => {
  // Arrange
  const value = 92

  // Act
  const report = reportOf(value, 'lower')

  // Assert
  expect(report).toEqual({
    valueNow: 92,
    valueText: '92 percent of the drive is used',
    region: 'even-less-good',
    regionName: 'Even less good',
    regionSentence: 'The value is in the bad part of the range.',
  })
})

test('a step up from just under the maximum stops at 100 and a step down from just over the minimum stops at 0', () => {
  // Arrange
  const nearTop = 98
  const nearBottom = 3

  // Act
  const results = [steppedValue(nearTop, 5), steppedValue(nearBottom, -5)]

  // Assert
  expect(results).toEqual([100, 0])
})

test('the fill stands on every value the slider passes through, so that it never lags behind a drag', () => {
  // Arrange
  const source = 'slider'

  // Act
  const eases = easesFill(source)

  // Assert
  expect(eases).toBe(false)
})

test('the fill eases to the jump of a button, which has no held control to follow', () => {
  // Arrange
  const source = 'button'

  // Act
  const eases = easesFill(source)

  // Assert
  expect(eases).toBe(true)
})
