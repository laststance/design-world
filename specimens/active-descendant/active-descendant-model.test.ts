import { expect, test } from 'vitest'

import {
  actionForKey,
  comboReducer,
  initialComboState,
  phaseOf,
  reportOf,
  targetOf,
  visibleTrails,
} from './active-descendant-model.ts'
import type { ComboAction, ComboState } from './active-descendant-model.ts'

/**
 * Runs a list of actions through the reducer from the state the list starts in.
 *
 * @param actions - What happens, in order.
 * @param start - The state to start from; the first state by default.
 * @returns The state after the last action.
 */
function run(
  actions: readonly ComboAction[],
  start: ComboState = initialComboState(),
): ComboState {
  return actions.reduce(comboReducer, start)
}

test('a list that has just started is closed, shows all eight trails and holds no id on the field', () => {
  // Arrange
  const state = initialComboState()

  // Act
  const names = visibleTrails(state).map((trail) => trail.name)
  const report = reportOf(state)

  // Assert
  expect(phaseOf(state)).toBe('closed')
  expect(names).toEqual([
    'Alder Bend',
    'Birch Hollow',
    'Cedar Ridge',
    'Dune Walk',
    'Elm Meadow',
    'Fern Gully',
    'Granite Step',
    'Heron Marsh',
  ])
  expect(report.activeDescendant).toBeNull()
  expect(report.isExpanded).toBe(false)
})

test('typing narrows the list to the trails whose name holds the words, whatever the case', () => {
  // Arrange
  const typed = run([{ type: 'type', query: 'RIDGE' }])

  // Act
  const names = visibleTrails(typed).map((trail) => trail.name)

  // Assert
  expect(names).toEqual(['Cedar Ridge'])
  expect(typed.isOpen).toBe(true)
  expect(typed.activeId).toBeNull()
})

test('words that match no trail give the No results state and say so in words', () => {
  // Arrange
  const typed = run([{ type: 'type', query: 'zzz' }])

  // Act
  const report = reportOf(typed)

  // Assert
  expect(phaseOf(typed)).toBe('no-results')
  expect(typed.message).toBe('No trail matches "zzz".')
  expect(report.announcement).toBe('No trails match "zzz".')
  expect(report.isExpanded).toBe(false)
})

test('Down Arrow on a closed list opens it and highlights the first trail', () => {
  // Arrange
  const closed = initialComboState()

  // Act
  const moved = run([{ type: 'move', key: 'ArrowDown' }], closed)

  // Assert
  expect(moved.isOpen).toBe(true)
  expect(moved.activeId).toBe('trail-alder-bend')
  expect(phaseOf(moved)).toBe('option-active')
  expect(moved.message).toBe('Down Arrow highlighted Alder Bend (1 of 8).')
})

test('Up Arrow on a closed list opens it and highlights the last trail', () => {
  // Arrange
  const closed = initialComboState()

  // Act
  const moved = run([{ type: 'move', key: 'ArrowUp' }], closed)

  // Assert
  expect(moved.activeId).toBe('trail-heron-marsh')
  expect(moved.message).toBe('Up Arrow highlighted Heron Marsh (8 of 8).')
})

test('Down Arrow steps one trail at a time and stops on the last trail', () => {
  // Arrange
  const downs: ComboAction[] = Array.from({ length: 10 }, () => ({
    type: 'move',
    key: 'ArrowDown',
  }))

  // Act
  const afterTwo = run(downs.slice(0, 2))
  const afterTen = run(downs)

  // Assert
  expect(afterTwo.activeId).toBe('trail-birch-hollow')
  expect(afterTen.activeId).toBe('trail-heron-marsh')
})

test('the field holds the id of the highlighted option while the focus stays in the field', () => {
  // Arrange
  const moved = run([
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const report = reportOf(moved)

  // Assert
  expect(report.activeDescendant).toBe('trail-cedar-ridge')
  expect(report.isExpanded).toBe(true)
  expect(report.focusHolder).toBe('the field')
  expect(report.typingGoesTo).toBe('the field')
  expect(report.announcement).toBe('Cedar Ridge. Option. 3 of 8.')
})

test('the highlight reaches the closed trail, which is named as unavailable', () => {
  // Arrange
  const moved = run([
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const report = reportOf(moved)

  // Assert
  expect(phaseOf(moved)).toBe('disabled-option')
  expect(report.announcement).toBe('Dune Walk. Option. Unavailable. 4 of 8.')
})

test('Enter on the closed trail chooses nothing and keeps the list open', () => {
  // Arrange
  const onClosedTrail = run([
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const entered = run(
    [{ type: 'choose', id: onClosedTrail.activeId }],
    onClosedTrail,
  )

  // Assert
  expect(entered.chosenId).toBeNull()
  expect(entered.isOpen).toBe(true)
  expect(entered.message).toBe(
    'Dune Walk is closed, so nothing was chosen. The list stays open.',
  )
})

test('Enter on an open trail puts its name in the field, closes the list and names the state Option chosen', () => {
  // Arrange
  const onCedar = run([
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const chosen = run([{ type: 'choose', id: onCedar.activeId }], onCedar)

  // Assert
  expect(chosen.query).toBe('Cedar Ridge')
  expect(chosen.isOpen).toBe(false)
  expect(chosen.activeId).toBeNull()
  expect(phaseOf(chosen)).toBe('option-chosen')
  expect(reportOf(chosen).announcement).toBe(
    'Find a trail. Combo box. Collapsed. Cedar Ridge.',
  )
})

test('Enter with no highlighted option chooses nothing and says to press Down Arrow first', () => {
  // Arrange
  const opened = run([{ type: 'open' }])

  // Act
  const entered = run([{ type: 'choose', id: null }], opened)

  // Assert
  expect(entered.chosenId).toBeNull()
  expect(entered.message).toBe(
    'Nothing is highlighted, so nothing was chosen. Press Down Arrow first.',
  )
})

test('after a choice the list opens with every trail again, so that the other trails stay reachable', () => {
  // Arrange
  const chosen = run([{ type: 'choose', id: 'trail-fern-gully' }])

  // Act
  const reopened = run([{ type: 'open' }], chosen)

  // Assert
  expect(visibleTrails(reopened)).toHaveLength(8)
})

test('Escape closes the list and takes the highlight away, and the words stay in the field', () => {
  // Arrange
  const highlighted = run([
    { type: 'type', query: 'e' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const closed = run([{ type: 'close' }], highlighted)

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.activeId).toBeNull()
  expect(closed.query).toBe('e')
})

test('typing after a highlight takes the highlight away, because the options it named have changed', () => {
  // Arrange
  const highlighted = run([{ type: 'move', key: 'ArrowDown' }])

  // Act
  const typed = run([{ type: 'type', query: 'b' }], highlighted)

  // Assert
  expect(typed.activeId).toBeNull()
  expect(phaseOf(typed)).toBe('open')
})

test('with virtual focus Home and End are left to the field, and with real focus the options take them', () => {
  // Arrange
  const virtual = run([{ type: 'move', key: 'ArrowDown' }])
  const real = run([
    { type: 'mode', mode: 'real' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const virtualHome = actionForKey('Home', virtual, true)
  const realEnd = actionForKey('End', real, true)

  // Assert
  expect(virtualHome).toBeNull()
  expect(realEnd).toEqual({ type: 'move', key: 'End' })
})

test('with real focus a letter typed on an option goes nowhere and the list reports it', () => {
  // Arrange
  const onOption = run([
    { type: 'mode', mode: 'real' },
    { type: 'move', key: 'ArrowDown' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const action = actionForKey('r', onOption, true)
  const reported = comboReducer(onOption, { type: 'lost-typing', key: 'r' })
  const report = reportOf(onOption)

  // Assert
  expect(action).toEqual({ type: 'lost-typing', key: 'r' })
  expect(reported.message).toBe(
    'The letter "r" went nowhere: the focus is on an option, not on the field.',
  )
  expect(report.typingGoesTo).toBe('nowhere')
  expect(report.focusHolder).toBe('option "Birch Hollow"')
  expect(report.activeDescendant).toBeNull()
})

test('with real focus Up Arrow on the first option hands the focus back to the field', () => {
  // Arrange
  const onFirst = run([
    { type: 'mode', mode: 'real' },
    { type: 'move', key: 'ArrowDown' },
  ])

  // Act
  const action = actionForKey('ArrowUp', onFirst, true)
  const left = comboReducer(onFirst, { type: 'leave-list' })

  // Assert
  expect(action).toEqual({ type: 'leave-list' })
  expect(left.activeId).toBeNull()
  expect(reportOf(left).focusHolder).toBe('the field')
})

test('a key held with Control, Meta or Alt is left to the browser', () => {
  // Arrange
  const opened = run([{ type: 'open' }])

  // Act
  const action = actionForKey('ArrowDown', opened, false)

  // Assert
  expect(action).toBeNull()
})

test('Enter and Escape do nothing to a list that is closed', () => {
  // Arrange
  const closed = initialComboState()

  // Act
  const enter = actionForKey('Enter', closed, true)
  const escape = actionForKey('Escape', closed, true)

  // Assert
  expect(enter).toBeNull()
  expect(escape).toBeNull()
})

test('switching how the focus lives closes the list and clears the highlight', () => {
  // Arrange
  const highlighted = run([{ type: 'move', key: 'ArrowDown' }])

  // Act
  const switched = run([{ type: 'mode', mode: 'real' }], highlighted)

  // Assert
  expect(switched.mode).toBe('real')
  expect(switched.isOpen).toBe(false)
  expect(switched.activeId).toBeNull()
})

test('the target of a key starts at an end when nothing is highlighted and moves from the highlight otherwise', () => {
  // Arrange
  const ids = ['a', 'b', 'c']

  // Act
  const first = targetOf('ArrowDown', ids, null)
  const last = targetOf('ArrowUp', ids, null)
  const next = targetOf('ArrowDown', ids, 'a')
  const home = targetOf('Home', ids, 'c')

  // Assert
  expect(first).toBe('a')
  expect(last).toBe('c')
  expect(next).toBe('b')
  expect(home).toBe('a')
})
