// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import FullScreenQuestion from './FullScreenQuestion.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<FullScreenQuestion />)
  })
}

/**
 * Reads the words of the question on screen, which are the label of the field.
 *
 * @returns The label's words, or an empty string when no question is on screen.
 */
function questionOnScreen(): string {
  return container.querySelector('label')?.textContent ?? ''
}

/**
 * Finds the answer field.
 *
 * @returns The field.
 * @throws When no question is on screen.
 */
function field(): HTMLInputElement {
  const input = container.querySelector('input')
  // A page with no field is a mistake of the test
  if (input === null) {
    throw new Error('The page has no field.')
  }
  return input
}

/**
 * Types into the field the way a person does, so that React sees the change.
 *
 * @param value - The text the field holds afterwards.
 */
function type(value: string): void {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    setValue?.call(field(), value)
    field().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses a button by its accessible name.
 *
 * @param name - The button's name: its words, or its label.
 * @throws When the page has no such button.
 */
function press(name: string): void {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  act(() => {
    button.click()
  })
}

test('shows the first question alone, with the words that say it is required', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const heading = questionOnScreen()
  const position = container.querySelector('section > p')?.textContent

  // Assert
  expect(heading).toBe('What should we call you?')
  expect(position).toBe('Question 1 of 3')
  expect(container.textContent).toContain('Required')
})

test('keeps a wrong address on its question and says what to change under the field', async () => {
  // Arrange
  await drawSpecimen()
  type('Mira')
  press('Next question')
  type('mira.example.org')

  // Act
  press('Next question')

  // Assert
  expect(questionOnScreen()).toBe('Where can we send your invitation?')
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    'That address needs an @ sign and a domain, such as you@example.org.',
  )
  expect(field().getAttribute('aria-invalid')).toBe('true')
})

test('goes back to the first question with the earlier answer still in the field', async () => {
  // Arrange
  await drawSpecimen()
  type('Mira')
  press('Next question')

  // Act
  press('Previous question')

  // Assert
  expect(questionOnScreen()).toBe('What should we call you?')
  expect(field().value).toBe('Mira')
})

test('does not go back from the first question: the Previous arrow stays but is marked as doing nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Previous question')

  // Assert
  expect(questionOnScreen()).toBe('What should we call you?')
  const previous = container.querySelector('[aria-label="Previous question"]')
  expect(previous?.getAttribute('aria-disabled')).toBe('true')
})

test('sends the last answer, says Sending on the button, and ends on a done screen that offers Answer again', async () => {
  // Arrange
  await drawSpecimen()
  type('Mira')
  press('Next question')
  type('mira@example.org')
  press('Next question')

  // Act
  press('OK')
  const whileSending = container.querySelector(
    'button[type="submit"]',
  )?.textContent
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })

  // Assert
  expect(whileSending).toBe('Sending')
  expect(container.querySelector('h1')?.textContent).toBe('You are on the list')
  expect(container.textContent).toContain('Answer again')
})
