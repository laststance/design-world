// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { HOLD_MS } from './phone-key-model.ts'
import Phone from './Phone.tsx'
import Watch from './Watch.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Finds a button by its accessible name.
 *
 * @param name - The start of the button's name.
 * @returns The button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (
        candidate.getAttribute('aria-label') ?? candidate.textContent
      ).startsWith(name),
  )
  // A name that no button has is a mistake in the test, not a state of the page
  if (button === undefined) {
    throw new Error(`No button named ${name}`)
  }
  return button
}

/**
 * Reads the words the screen shows about what just happened.
 *
 * @returns The text of the screen's status line.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Sends a pointer event of one type to an element, as a pointer pressing or leaving it would.
 *
 * @param target - The element.
 * @param type - The event's type, such as `pointerdown`.
 * @returns Nothing: the event is sent.
 */
function sendPointer(target: Element, type: string): void {
  act(() => {
    target.dispatchEvent(new Event(type, { bubbles: true }))
  })
}

test('holding the phone key long enough runs the chosen action and shows what it did', () => {
  // Arrange
  act(() => {
    root.render(<Phone />)
  })
  const key = buttonNamed('Action button, hold')

  // Act
  sendPointer(key, 'pointerdown')
  act(() => {
    vi.advanceTimersByTime(HOLD_MS)
  })

  // Assert
  expect(statusText()).toBe('Ringer is silent.')
})

test('letting go of the phone key before the hold is long enough runs nothing', () => {
  // Arrange
  act(() => {
    root.render(<Phone />)
  })
  const key = buttonNamed('Action button, hold')

  // Act
  sendPointer(key, 'pointerdown')
  act(() => {
    vi.advanceTimersByTime(HOLD_MS - 100)
  })
  sendPointer(key, 'pointerup')
  act(() => {
    vi.advanceTimersByTime(HOLD_MS)
  })

  // Assert
  expect(statusText()).toBe(
    'Released too soon, so nothing ran. Hold a little longer.',
  )
})

test('holding the Space key on the phone key works as a hold by pointer does', () => {
  // Arrange
  act(() => {
    root.render(<Phone />)
  })
  const key = buttonNamed('Action button, hold')

  // Act
  act(() => {
    key.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: ' ',
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  act(() => {
    vi.advanceTimersByTime(HOLD_MS)
  })

  // Assert
  expect(statusText()).toBe('Ringer is silent.')
})

test('the Run without holding button runs the action for a reader who cannot hold a key', () => {
  // Arrange
  act(() => {
    root.render(<Phone />)
  })

  // Act
  act(() => {
    buttonNamed('Run without holding').click()
  })

  // Assert
  expect(statusText()).toBe('Ringer is silent.')
})

test('choosing another action in the settings makes the key run that one', () => {
  // Arrange
  act(() => {
    root.render(<Phone />)
  })
  const timerChoice = Array.from(
    container.querySelectorAll('[role="radio"]'),
  ).find((choice) => choice.textContent === 'Start timer')

  // Act
  act(() => {
    timerChoice?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  act(() => {
    buttonNamed('Run without holding').click()
  })

  // Assert
  expect(statusText()).toBe('Timer started: 5 minutes.')
})

test('pressing the watch key once starts the workout and the End button comes alive', () => {
  // Arrange
  act(() => {
    root.render(<Watch />)
  })
  const endButton = buttonNamed('End workout')
  const wasDisabledBefore = endButton.disabled

  // Act
  act(() => {
    buttonNamed('Action button, press once').click()
  })

  // Assert
  expect(wasDisabledBefore).toBe(true)
  expect(endButton.disabled).toBe(false)
  expect(statusText()).toBe('Start run: the workout began.')
})

test('pressing both watch keys together pauses the workout and the End button ends it', () => {
  // Arrange
  act(() => {
    root.render(<Watch />)
  })
  act(() => {
    buttonNamed('Action button, press once').click()
  })

  // Act
  act(() => {
    buttonNamed('Press both keys together').click()
  })
  const pausedStatus = statusText()
  act(() => {
    buttonNamed('End workout').click()
  })

  // Assert
  expect(pausedStatus).toBe('Paused.')
  expect(statusText()).toBe('Workout ended from the screen.')
})
