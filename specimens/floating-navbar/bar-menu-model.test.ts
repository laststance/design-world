import { expect, test } from 'vitest'

import {
  arrowStop,
  hasScrolledAway,
  initialBarMenuState,
  isScrolled,
  nextBarMenuState,
} from './bar-menu-model.ts'
import type { BarMenuEvent, BarMenuState } from './bar-menu-model.ts'

test('starts with the panel open and pinned in the open state, so that a pointer far away does not take it', () => {
  // Arrange
  const start = 'open'

  // Act
  const state = initialBarMenuState(start)

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: true })
})

test('starts with the panel closed in the closed state', () => {
  // Arrange
  const start = 'closed'

  // Act
  const state = initialBarMenuState(start)

  // Assert
  expect(state).toEqual({ isOpen: false, isPinned: false })
})

test('opens the panel, unpinned, when a mouse comes onto the trigger', () => {
  // Arrange
  const closed: BarMenuState = { isOpen: false, isPinned: false }

  // Act
  const state = nextBarMenuState(closed, 'hover-enter')

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: false })
})

test('keeps a pinned panel pinned when the mouse crosses it again', () => {
  // Arrange
  const pinned: BarMenuState = { isOpen: true, isPinned: true }

  // Act
  const state = nextBarMenuState(pinned, 'hover-enter')

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: true })
})

test('closes a panel that only the mouse opened when the mouse leaves', () => {
  // Arrange
  const hovered: BarMenuState = { isOpen: true, isPinned: false }

  // Act
  const state = nextBarMenuState(hovered, 'hover-leave')

  // Assert
  expect(state).toEqual({ isOpen: false, isPinned: false })
})

test('keeps a pinned panel open when the mouse leaves, so that a reader who clicked can read on', () => {
  // Arrange
  const pinned: BarMenuState = { isOpen: true, isPinned: true }

  // Act
  const state = nextBarMenuState(pinned, 'hover-leave')

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: true })
})

test('pins a panel that the mouse opened when the trigger is pressed, instead of closing it under the finger', () => {
  // Arrange
  const hovered: BarMenuState = { isOpen: true, isPinned: false }

  // Act
  const state = nextBarMenuState(hovered, 'press')

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: true })
})

test('opens and pins a closed panel on a press, which is all a touch screen and the keyboard have', () => {
  // Arrange
  const closed: BarMenuState = { isOpen: false, isPinned: false }

  // Act
  const state = nextBarMenuState(closed, 'press')

  // Assert
  expect(state).toEqual({ isOpen: true, isPinned: true })
})

test('closes a pinned panel on a second press of the trigger', () => {
  // Arrange
  const pinned: BarMenuState = { isOpen: true, isPinned: true }

  // Act
  const state = nextBarMenuState(pinned, 'press')

  // Assert
  expect(state).toEqual({ isOpen: false, isPinned: false })
})

// Every way out closes a pinned panel
for (const way of [
  'escape',
  'outside-press',
  'focus-left',
  'choose',
  'scroll',
] as const satisfies readonly BarMenuEvent[]) {
  test(`closes a pinned panel on ${way}`, () => {
    // Arrange
    const pinned: BarMenuState = { isOpen: true, isPinned: true }

    // Act
    const state = nextBarMenuState(pinned, way)

    // Assert
    expect(state).toEqual({ isOpen: false, isPinned: false })
  })
}

test('leaves a closed panel as it is, the same object, on a way out', () => {
  // Arrange
  const closed: BarMenuState = { isOpen: false, isPinned: false }

  // Act
  const state = nextBarMenuState(closed, 'escape')

  // Assert
  expect(state).toBe(closed)
})

test('counts the page as scrolled past 8 px and not before', () => {
  // Arrange
  const offsets = [0, 8, 9, 400]

  // Act
  const answers = offsets.map(isScrolled)

  // Assert
  expect(answers).toEqual([false, false, true, true])
})

test('counts a page that moved up to 8 px from where the panel opened as still there, and one that moved more, either way, as gone', () => {
  // Arrange
  const moves = [
    [0, 3],
    [0, 8],
    [0, 9],
    [300, 120],
  ] as const

  // Act
  const answers = moves.map(([topWhenOpened, topNow]) =>
    hasScrolledAway(topWhenOpened, topNow),
  )

  // Assert
  expect(answers).toEqual([false, false, true, true])
})

test('walks the open dropdown by the arrows: ArrowDown from the trigger to the first destination and on, ArrowUp back to the trigger, neither past an end', () => {
  // Arrange
  const stopCount = 5

  // Act
  const fromTrigger = arrowStop('ArrowDown', 0, stopCount)
  const fromSecond = arrowStop('ArrowDown', 2, stopCount)
  const pastLast = arrowStop('ArrowDown', 4, stopCount)
  const backToTrigger = arrowStop('ArrowUp', 1, stopCount)
  const pastTrigger = arrowStop('ArrowUp', 0, stopCount)
  const fromNowhere = arrowStop('ArrowDown', -1, stopCount)

  // Assert
  expect(fromTrigger).toBe(1)
  expect(fromSecond).toBe(3)
  expect(pastLast).toBe(4)
  expect(backToTrigger).toBe(0)
  expect(pastTrigger).toBe(0)
  expect(fromNowhere).toBe(0)
})

test('leaves every key but the two arrows to the page', () => {
  // Arrange
  const keys = ['Tab', 'Enter', 'ArrowLeft', 'Home', ' ']

  // Act
  const stops = keys.map((key) => arrowStop(key, 0, 5))

  // Assert
  expect(stops).toEqual([null, null, null, null, null])
})
