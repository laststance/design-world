import { expect, test } from 'vitest'

import {
  activeCountOf,
  addDays,
  addMonths,
  categoryLabelOf,
  dayLabelOf,
  jobsIn,
  jobsOf,
  navigatorLabelOf,
  rangeOfNavigator,
  rangeOfPeriod,
  startOfMonth,
  startOfWeek,
  stepNavigator,
  TODAY,
  winsIn,
} from './filter-model.ts'
import type { NavigatorState } from './filter-model.ts'

test('This week and This month are calendar periods: a week runs Monday to Sunday and a month from its first day', () => {
  // Arrange
  const periods = ['week', 'month', 'year', 'last30', 'all'] as const

  // Act
  const ranges = periods.map(rangeOfPeriod)

  // Assert
  expect(ranges).toEqual([
    { from: '2026-12-07', before: '2026-12-14' },
    { from: '2026-12-01', before: '2027-01-01' },
    { from: '2026-01-01', before: '2027-01-01' },
    { from: '2026-11-10', before: '2026-12-10' },
    null,
  ])
})

test('a period and a category narrow the finished jobs, newest first', () => {
  // Arrange
  const week = jobsOf({ period: 'week', category: 'all' })

  // Act
  const counts = [
    jobsOf({ period: 'all', category: 'all' }).length,
    week.length,
    jobsOf({ period: 'week', category: 'garden' }).length,
    jobsOf({ period: 'month', category: 'all' }).length,
    jobsOf({ period: 'month', category: 'garden' }).length,
    jobsOf({ period: 'year', category: 'all' }).length,
    jobsOf({ period: 'last30', category: 'all' }).length,
  ]

  // Assert
  expect(counts).toEqual([30, 5, 2, 10, 3, 28, 16])
  expect(week.map((job) => job.title).slice(0, 2)).toEqual([
    'Repot the lemon seedlings',
    'Sketch the cover for the zine',
  ])
})

test('a range is half-open: its last day is in and the day after it is out', () => {
  // Arrange
  const range = { from: '2026-12-01', before: '2026-12-03' }

  // Act
  const titles = jobsIn(range, 'all').map((job) => job.doneOn)

  // Assert
  expect(titles).toEqual(['2026-12-02', '2026-12-01'])
})

test('the count of filters in force is the number of the two that are not All', () => {
  // Arrange
  const states = [
    { period: 'all', category: 'all' },
    { period: 'month', category: 'all' },
    { period: 'month', category: 'garden' },
  ] as const

  // Act
  const counts = states.map(activeCountOf)

  // Assert
  expect(counts).toEqual([0, 1, 2])
})

test('weeks start on Monday and a month on its first day, across month and year ends', () => {
  // Arrange
  const days = ['2026-12-09', '2026-12-13', '2026-12-07', '2027-01-01']

  // Act
  const weekStarts = days.map(startOfWeek)

  // Assert
  expect(weekStarts).toEqual([
    '2026-12-07',
    '2026-12-07',
    '2026-12-07',
    '2026-12-28',
  ])
  expect(startOfMonth('2026-12-09')).toBe('2026-12-01')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addMonths('2026-12-09', 1)).toBe('2027-01-01')
  expect(addMonths('2026-12-09', -1)).toBe('2026-11-01')
})

test('the navigator steps one week or one month at a time and Today comes back to the day the specimen is set on', () => {
  // Arrange
  const week: NavigatorState = {
    span: 'week',
    anchor: TODAY,
    category: 'all',
  }
  const month: NavigatorState = { ...week, span: 'month' }

  // Act
  const back = stepNavigator(week, -1)
  const forward = stepNavigator(month, 1)
  const home = stepNavigator(back, 0)

  // Assert
  expect(back.anchor).toBe('2026-12-02')
  expect(forward.anchor).toBe('2027-01-01')
  expect(home.anchor).toBe('2026-12-09')
})

test('the navigator names a month, or a week by its first and last day, and shows the jobs of that range', () => {
  // Arrange
  const month: NavigatorState = {
    span: 'month',
    anchor: '2026-12-09',
    category: 'garden',
  }
  const week: NavigatorState = { ...month, span: 'week' }

  // Act
  const labels = [navigatorLabelOf(month), navigatorLabelOf(week)]

  // Assert
  expect(labels).toEqual(['December 2026', '7 Dec to 13 Dec 2026'])
  expect(rangeOfNavigator(week)).toEqual({
    from: '2026-12-07',
    before: '2026-12-14',
  })
  expect(jobsIn(rangeOfNavigator(month), month.category)).toHaveLength(3)
  expect(jobsIn(rangeOfNavigator(stepNavigator(month, 1)), 'all')).toHaveLength(
    0,
  )
})

test('a week that crosses a month end is named with both months', () => {
  // Arrange
  const week: NavigatorState = {
    span: 'week',
    anchor: '2026-12-30',
    category: 'all',
  }

  // Act
  const label = navigatorLabelOf(week)

  // Assert
  expect(label).toBe('28 Dec to 3 Jan 2027')
})

test('a day is written for the heading of its group, and counts and categories are written in words', () => {
  // Arrange
  const day = '2026-12-09'

  // Act
  const label = dayLabelOf(day)

  // Assert
  expect(label).toBe('Wednesday, 9 December 2026')
  expect([1, 6].map(winsIn)).toEqual(['1 win', '6 wins'])
  expect(categoryLabelOf('garden')).toBe('Garden')
  expect(categoryLabelOf('all')).toBe('All categories')
})
