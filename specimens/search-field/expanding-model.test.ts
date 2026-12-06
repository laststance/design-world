import { expect, test } from 'vitest'

import { expandingReducer, initialExpanding } from './expanding-model.ts'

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
