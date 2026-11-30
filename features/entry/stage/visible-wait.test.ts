// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { afterSeenTime } from './visible-wait.ts'

/** Says where the watched part is, as the browser would; each wait watches one. */
let sayIsOnScreen: (isOnScreen: boolean) => void = () => undefined

/** How many watched parts have been let go. */
let watchesEnded = 0

beforeEach(() => {
  vi.useFakeTimers()
  watchesEnded = 0
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: readonly object[]) => void) {
        sayIsOnScreen = (isIntersecting): void => {
          callback([{ isIntersecting }])
        }
      }

      observe(): void {
        sayIsOnScreen(true)
      }

      disconnect(): void {
        watchesEnded += 1
      }
    },
  )
})

afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState')
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/**
 * Hides or shows the page, as a switch of tabs does.
 *
 * @param state - What the page says of itself from now on.
 */
function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

test('calls back after the time when the page is visible all along', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)

  // Act
  vi.advanceTimersByTime(7999)
  const callsBefore = onElapsed.mock.calls.length
  vi.advanceTimersByTime(1)

  // Assert
  expect([callsBefore, onElapsed.mock.calls.length]).toEqual([0, 1])
})

test('waits only the rest of the time when the reader looks away for long and comes back', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(7000)
  setVisibility('hidden')
  vi.advanceTimersByTime(60_000)
  const callsWhileHidden = onElapsed.mock.calls.length
  setVisibility('visible')

  // Act
  vi.advanceTimersByTime(999)
  const callsBefore = onElapsed.mock.calls.length
  vi.advanceTimersByTime(1)

  // Assert
  expect([callsWhileHidden, callsBefore, onElapsed.mock.calls.length]).toEqual([
    0, 0, 1,
  ])
})

test('starts the time only when a page opened in a background tab is shown', () => {
  // Arrange
  setVisibility('hidden')
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(60_000)
  const callsWhileHidden = onElapsed.mock.calls.length

  // Act
  setVisibility('visible')
  vi.advanceTimersByTime(7999)
  const callsBefore = onElapsed.mock.calls.length
  vi.advanceTimersByTime(1)

  // Assert
  expect([callsWhileHidden, callsBefore, onElapsed.mock.calls.length]).toEqual([
    0, 0, 1,
  ])
})

test('does not start again when the page says once more that it is visible', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(5000)

  // Act
  setVisibility('visible')
  vi.advanceTimersByTime(3000)

  // Assert
  expect(onElapsed.mock.calls.length).toBe(1)
})

test('never calls back once it is stopped, also when the page is shown again later', () => {
  // Arrange
  const onElapsed = vi.fn()
  const stop = afterSeenTime(
    { page: document, part: document.body },
    8000,
    onElapsed,
  )
  vi.advanceTimersByTime(4000)

  // Act
  stop()
  setVisibility('hidden')
  setVisibility('visible')
  vi.advanceTimersByTime(60_000)

  // Assert
  expect(onElapsed.mock.calls.length).toBe(0)
})

test('does not count the time the part is scrolled out of sight, and goes on with the rest when it is back', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(3000)
  sayIsOnScreen(false)
  vi.advanceTimersByTime(60_000)
  const callsWhileOutOfSight = onElapsed.mock.calls.length

  // Act
  sayIsOnScreen(true)
  vi.advanceTimersByTime(4999)
  const callsBefore = onElapsed.mock.calls.length
  vi.advanceTimersByTime(1)

  // Assert
  expect([
    callsWhileOutOfSight,
    callsBefore,
    onElapsed.mock.calls.length,
  ]).toEqual([0, 0, 1])
})

test('counts no time before the browser first says where the part is: a stage out of sight then gets all eight seconds when the reader comes to it', () => {
  // Arrange
  let sayWhere: (isOnScreen: boolean) => void = () => undefined
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: readonly object[]) => void) {
        sayWhere = (isIntersecting): void => {
          callback([{ isIntersecting }])
        }
      }

      observe(): void {
        // The browser says where the part is only later, once it has laid out the page
      }

      disconnect(): void {
        // Nothing was watched that would need letting go
      }
    },
  )
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(2000)
  sayWhere(false)
  vi.advanceTimersByTime(60_000)

  // Act
  sayWhere(true)
  vi.advanceTimersByTime(7999)
  const callsBefore = onElapsed.mock.calls.length
  vi.advanceTimersByTime(1)

  // Assert
  expect([callsBefore, onElapsed.mock.calls.length]).toEqual([0, 1])
})

test('counts nothing while a part in sight is in a tab in the background', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  setVisibility('hidden')

  // Act
  sayIsOnScreen(true)
  vi.advanceTimersByTime(60_000)

  // Assert
  expect(onElapsed.mock.calls.length).toBe(0)
})

test('lets the part go when it is stopped', () => {
  // Arrange
  const stop = afterSeenTime(
    { page: document, part: document.body },
    8000,
    () => undefined,
  )

  // Act
  stop()

  // Assert
  expect(watchesEnded).toBe(1)
})

test('calls back once and lets the page go, whatever the reader does after the time is up', () => {
  // Arrange
  const onElapsed = vi.fn()
  afterSeenTime({ page: document, part: document.body }, 8000, onElapsed)
  vi.advanceTimersByTime(8000)
  const watchesEndedInTime = watchesEnded

  // Act
  setVisibility('hidden')
  setVisibility('visible')
  vi.advanceTimersByTime(60_000)
  sayIsOnScreen(false)
  sayIsOnScreen(true)
  vi.advanceTimersByTime(60_000)

  // Assert
  expect([onElapsed.mock.calls.length, watchesEndedInTime]).toEqual([1, 1])
})
