import { expect, test } from 'vitest'

import {
  expandingReducer,
  fieldKeyEvent,
  initialExpanding,
} from './expanding-model.ts'

test('a press on the pill grows the field and keeps the section that was current', () => {
  // Arrange
  const closed = initialExpanding(false)

  // Act
  const opened = expandingReducer(closed, { type: 'open' })

  // Assert
  expect(opened).toEqual({
    isOpen: true,
    query: '',
    section: 'Guides',
    openedTitle: null,
    current: null,
  })
})

test('Escape or the Close button shrinks the field and clears what it held', () => {
  // Arrange
  const typed = expandingReducer(initialExpanding(true), {
    type: 'type',
    query: 'soil',
  })

  // Act
  const closed = expandingReducer(typed, { type: 'close' })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.query).toBe('')
})

test('the focus leaving an empty field shrinks it, and leaving one that holds a query keeps the results', () => {
  // Arrange
  const empty = expandingReducer(initialExpanding(false), { type: 'open' })
  const typed = expandingReducer(empty, { type: 'type', query: 'soil' })

  // Act
  const emptyAfterLeaving = expandingReducer(empty, { type: 'leave' })
  const typedAfterLeaving = expandingReducer(typed, { type: 'leave' })

  // Assert
  expect(emptyAfterLeaving.isOpen).toBe(false)
  expect(typedAfterLeaving.isOpen).toBe(true)
  expect(typedAfterLeaving.query).toBe('soil')
})

test('choosing a result shrinks the field, clears it and remembers which page was opened', () => {
  // Arrange
  const searching = initialExpanding(true)

  // Act
  const after = expandingReducer(searching, {
    type: 'choose',
    title: 'Seed storage',
  })

  // Assert
  expect(after.isOpen).toBe(false)
  expect(after.query).toBe('')
  expect(after.openedTitle).toBe('Seed storage')
})

test('pressing another tab makes its section current', () => {
  // Arrange
  const start = initialExpanding(false)

  // Act
  const after = expandingReducer(start, { type: 'section', section: 'Plots' })

  // Assert
  expect(after.section).toBe('Plots')
})

test('ArrowDown and ArrowUp walk the current result through two matches and wrap, and typing starts the walk over (#947)', () => {
  // Arrange
  const typed = expandingReducer(initialExpanding(false), {
    type: 'type',
    query: 'se',
  })
  const steps: (1 | -1)[] = [1, 1, 1, -1]

  // Act
  const walk: (number | null)[] = []
  const walked = steps.reduce((state, step) => {
    const next = expandingReducer(state, { type: 'move', step, count: 2 })
    walk.push(next.current)
    return next
  }, typed)
  const retyped = expandingReducer(walked, { type: 'type', query: 'sea' })

  // Assert
  expect(walk).toEqual([0, 1, 0, 1])
  expect(retyped.current).toBeNull()
})

test('ArrowUp from no current result makes the last one current, and nothing listed leaves no current result (#947)', () => {
  // Arrange
  const typed = expandingReducer(initialExpanding(true), {
    type: 'type',
    query: 'o',
  })

  // Act
  const fromNone = expandingReducer(typed, { type: 'move', step: -1, count: 3 })
  const fromEmpty = expandingReducer(typed, { type: 'move', step: 1, count: 0 })

  // Assert
  expect(fromNone.current).toBe(2)
  expect(fromEmpty.current).toBeNull()
})

test('in the field the arrows move the current result, Enter opens it, and every other key stays with the field (#947)', () => {
  // Arrange
  const results = [{ title: 'Seed storage' }, { title: 'Seasonal checklist' }]

  // Act
  const answers = [
    fieldKeyEvent('ArrowDown', results, null),
    fieldKeyEvent('ArrowUp', results, 0),
    fieldKeyEvent('Enter', results, 1),
    fieldKeyEvent('Enter', results, null),
    fieldKeyEvent('ArrowDown', [], null),
    fieldKeyEvent('a', results, 0),
  ]

  // Assert
  expect(answers).toEqual([
    { type: 'move', step: 1, count: 2 },
    { type: 'move', step: -1, count: 2 },
    { type: 'choose', title: 'Seasonal checklist' },
    null,
    null,
    null,
  ])
})
