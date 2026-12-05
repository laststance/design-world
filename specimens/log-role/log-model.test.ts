import { expect, test } from 'vitest'

import {
  initialLogState,
  isAtBottom,
  lineOf,
  logReducer,
  phaseOf,
  reportOf,
} from './log-model.ts'
import type { LogAction, LogState } from './log-model.ts'

/**
 * Runs a list of actions through the reducer from the state the log starts in.
 *
 * @param actions - What happens, in order.
 * @param start - The state to start from; the first state by default.
 * @returns The state after the last action.
 */
function run(
  actions: readonly LogAction[],
  start: LogState = initialLogState(),
): LogState {
  return actions.reduce(logReducer, start)
}

test('a log that has just started is empty, has the log role and a polite live region, and has nothing to read', () => {
  // Arrange
  const state = initialLogState()

  // Act
  const report = reportOf(state)

  // Assert
  expect(phaseOf(state)).toBe('empty')
  expect(report.role).toBe('log')
  expect(report.live).toBe('polite (implied by the log role)')
  expect(report.announcement.spoken).toEqual([])
  expect(report.announcement.note).toBe(
    'No lines yet. Taking lines away, as Clear does, is not read.',
  )
})

test('one new line names the state Appending and is the only line a screen reader reads', () => {
  // Arrange
  const state = run([{ type: 'append', count: 1 }])

  // Act
  const report = reportOf(state)

  // Assert
  expect(phaseOf(state)).toBe('appending')
  expect(report.announcement.spoken).toEqual([
    'Sorting crate 1: twelve lanterns',
  ])
  expect(report.announcement.note).toBe(
    'These are the first lines, so there are no older lines to skip.',
  )
})

test('a second line is read alone: the line already there is not read again', () => {
  // Arrange
  const state = run([
    { type: 'append', count: 1 },
    { type: 'append', count: 1 },
  ])

  // Act
  const announcement = reportOf(state).announcement

  // Assert
  expect(state.lines).toHaveLength(2)
  expect(announcement.spoken).toEqual(['Sealing crate 2 with blue tape'])
  expect(announcement.note).toBe(
    'Not read again: the 1 older line already there.',
  )
})

test('a burst of five names the state Burst and is read as five lines in order', () => {
  // Arrange
  const state = run([
    { type: 'append', count: 1 },
    { type: 'append', count: 5 },
  ])

  // Act
  const announcement = reportOf(state).announcement

  // Assert
  expect(phaseOf(state)).toBe('burst')
  expect(announcement.headline).toBe(
    'Read aloud when the reader is idle (polite), 5 lines in order:',
  )
  expect(announcement.spoken).toEqual([
    'Sealing crate 2 with blue tape',
    'Weighing crate 3: 8.4 kg',
    'Labelling crate 4 for Pier 3',
    'Loading crate 5 onto the cart',
    'Cart 6 left the dock',
  ])
  expect(announcement.note).toBe(
    'Not read again: the 1 older line already there.',
  )
})

test('a plain container has no live region, so nothing that arrives is read', () => {
  // Arrange
  const state = run([
    { type: 'mode', mode: 'plain' },
    { type: 'append', count: 5 },
  ])

  // Act
  const report = reportOf(state)

  // Assert
  expect(report.role).toBe('group')
  expect(report.live).toBe('(not set)')
  expect(report.announcement.headline).toBe('Nothing is read.')
  expect(report.announcement.spoken).toEqual([])
})

test('Clear empties the log, names the state Cleared, reads nothing and starts the numbering again', () => {
  // Arrange
  const full = run([{ type: 'append', count: 5 }])

  // Act
  const cleared = run([{ type: 'clear' }], full)
  const next = run([{ type: 'append', count: 1 }], cleared)

  // Assert
  expect(cleared.lines).toEqual([])
  expect(phaseOf(cleared)).toBe('cleared')
  expect(reportOf(cleared).announcement.spoken).toEqual([])
  expect(next.lines.map((line) => line.id)).toEqual([1])
})

test('a reader who scrolls up pauses the view, and lines that arrive meanwhile are counted and still read', () => {
  // Arrange
  const full = run([{ type: 'append', count: 5 }])

  // Act
  const paused = run([{ type: 'scrolled', isAtBottom: false }], full)
  const more = run([{ type: 'append', count: 2 }], paused)

  // Assert
  expect(phaseOf(paused)).toBe('paused')
  expect(more.unseen).toBe(2)
  expect(reportOf(more).announcement.spoken).toHaveLength(2)
  expect(reportOf(more).announcement.note).toBe(
    'Not read again: the 5 older lines already there. Scrolling up changes what is on screen, not what is announced.',
  )
})

test('scrolling back to the bottom, or the jump button, makes the view follow again and forgets the lines counted', () => {
  // Arrange
  const paused = run([
    { type: 'append', count: 3 },
    { type: 'scrolled', isAtBottom: false },
    { type: 'append', count: 2 },
  ])

  // Act
  const scrolledBack = run([{ type: 'scrolled', isAtBottom: true }], paused)
  const jumped = run([{ type: 'jump' }], paused)

  // Assert
  expect(scrolledBack.isFollowing).toBe(true)
  expect(scrolledBack.unseen).toBe(0)
  expect(jumped.isFollowing).toBe(true)
  expect(jumped.unseen).toBe(0)
  expect(phaseOf(jumped)).toBe('burst')
})

test('a scroll that changes nothing leaves the state as it was', () => {
  // Arrange
  const state = run([{ type: 'append', count: 1 }])

  // Act
  const same = run([{ type: 'scrolled', isAtBottom: true }], state)

  // Assert
  expect(same).toBe(state)
})

test('the log keeps its forty newest lines, so that the oldest go as a log allows', () => {
  // Arrange
  const burst: LogAction = { type: 'append', count: 5 }
  const state = run(Array.from({ length: 10 }, () => burst))

  // Act
  const ids = state.lines.map((line) => line.id)

  // Assert
  expect(ids).toHaveLength(40)
  expect(ids[0]).toBe(11)
  expect(ids.at(-1)).toBe(50)
})

test('the made-up lines repeat their six forms and carry the crate number', () => {
  // Arrange
  const ids = [1, 6, 7]

  // Act
  const lines = ids.map((id) => lineOf(id).text)

  // Assert
  expect(lines).toEqual([
    'Sorting crate 1: twelve lanterns',
    'Cart 6 left the dock',
    'Sorting crate 7: twelve lanterns',
  ])
})

test('a box counts as at its bottom within a few pixels and not above that', () => {
  // Arrange
  const atBottom = { scrollTop: 292, scrollHeight: 500, clientHeight: 200 }
  const above = { scrollTop: 100, scrollHeight: 500, clientHeight: 200 }

  // Act
  const results = [isAtBottom(atBottom), isAtBottom(above)]

  // Assert
  expect(results).toEqual([true, false])
})
