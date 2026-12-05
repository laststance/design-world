import { expect, test } from 'vitest'

import {
  comboReducer,
  markedCount,
  remainingMs,
  starsOf,
  startingComboState,
} from './combo-model.ts'
import type { ComboState } from './combo-model.ts'

/** A reading in which the first `count` blocks are marked, with a best combo of `maxCombo`. */
function readingWith(count: number, maxCombo: number): ComboState {
  return {
    ...startingComboState(),
    marked: [0, 1, 2, 3, 4].map((index) => index < count),
    maxCombo,
  }
}

test('grows the combo to 3 when three marks come within ten seconds of each other', () => {
  // Arrange
  const first = comboReducer(startingComboState(), {
    type: 'toggle',
    index: 0,
    now: 1_000,
  })
  const second = comboReducer(first, { type: 'toggle', index: 1, now: 4_000 })

  // Act
  const third = comboReducer(second, { type: 'toggle', index: 2, now: 9_000 })

  // Assert
  expect(third.combo).toBe(3)
  expect(third.maxCombo).toBe(3)
  expect(markedCount(third)).toBe(3)
})

test('starts a new combo at 1 when a mark comes more than ten seconds after the one before', () => {
  // Arrange
  const first = comboReducer(startingComboState(), {
    type: 'toggle',
    index: 0,
    now: 1_000,
  })

  // Act
  const second = comboReducer(first, { type: 'toggle', index: 1, now: 11_001 })

  // Assert
  expect(second.combo).toBe(1)
  expect(second.maxCombo).toBe(1)
})

test('ends the combo on a tick after the window has passed, and keeps the best combo', () => {
  // Arrange
  const first = comboReducer(startingComboState(), {
    type: 'toggle',
    index: 0,
    now: 1_000,
  })
  const second = comboReducer(first, { type: 'toggle', index: 1, now: 2_000 })

  // Act
  const later = comboReducer(second, { type: 'tick', now: 12_001 })

  // Assert
  expect(later.combo).toBe(0)
  expect(later.maxCombo).toBe(2)
})

test('keeps the state as it is on a tick while the combo still runs and no burst is showing', () => {
  // Arrange
  const marked = comboReducer(startingComboState(), {
    type: 'toggle',
    index: 0,
    now: 1_000,
  })
  const afterBurst = comboReducer(marked, { type: 'tick', now: 3_000 })

  // Act
  const again = comboReducer(afterBurst, { type: 'tick', now: 4_000 })

  // Assert
  expect(afterBurst.lastMarkedIndex).toBeNull()
  expect(afterBurst.combo).toBe(1)
  expect(again).toBe(afterBurst)
})

test('takes a gem back without touching the combo when a marked block is pressed again', () => {
  // Arrange
  const marked = comboReducer(startingComboState(), {
    type: 'toggle',
    index: 2,
    now: 1_000,
  })

  // Act
  const undone = comboReducer(marked, { type: 'toggle', index: 2, now: 2_000 })

  // Assert
  expect(markedCount(undone)).toBe(0)
  expect(undone.combo).toBe(1)
})

test('ignores marks once the page is finished, and starts a new reading on reset', () => {
  // Arrange
  const finished = comboReducer(startingComboState(), { type: 'finish' })

  // Act
  const ignored = comboReducer(finished, { type: 'toggle', index: 0, now: 1 })
  const reset = comboReducer(finished, { type: 'reset' })

  // Assert
  expect(ignored).toBe(finished)
  expect(reset).toEqual({
    marked: [false, false, false, false, false],
    combo: 0,
    maxCombo: 0,
    lastMarkedAt: null,
    lastMarkedIndex: null,
    isFinished: false,
  })
})

test('counts down the window from the last mark, and gives 0 when no combo runs', () => {
  // Arrange
  const running: ComboState = {
    ...startingComboState(),
    combo: 2,
    lastMarkedAt: 0,
  }

  // Act
  const midway = remainingMs(running, 4_000)
  const spent = remainingMs(running, 30_000)
  const idle = remainingMs(startingComboState(), 4_000)

  // Assert
  expect(midway).toBe(6_000)
  expect(spent).toBe(0)
  expect(idle).toBe(0)
})

test('rates one star for a partial reading, two for every block read, and three for every block read with a combo of four', () => {
  // Arrange
  const partial = readingWith(3, 3)
  const complete = readingWith(5, 3)
  const perfect = readingWith(5, 5)

  // Act
  const stars = [partial, complete, perfect].map(starsOf)

  // Assert
  expect(stars).toEqual([1, 2, 3])
})
