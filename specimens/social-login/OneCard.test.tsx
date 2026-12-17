// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import OneCard from './OneCard.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<OneCard />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Finds a button of the live card by the words it shows.
 *
 * @param words - The words.
 * @returns The button.
 * @throws When the card has no such button.
 */
function cardButton(words: string): HTMLButtonElement {
  const button = Array.from(
    container.querySelectorAll('section[aria-labelledby="card-title"] button'),
  ).find((candidate) => candidate.textContent.trim() === words)
  // Words the card does not have are a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The card has no button named ${words}.`)
  }
  return button
}

test('the footer button swaps the heading and its own words and nothing else, so that the card keeps its buttons', async () => {
  // Arrange
  const before = container.querySelector('h1')?.textContent

  // Act
  await act(async () => {
    cardButton('Sign up').click()
  })

  // Assert
  expect(before).toBe('Sign in to Speltquoll')
  expect(container.querySelector('h1')?.textContent).toBe('Create your account')
  expect(cardButton('Sign in').textContent).toBe('Sign in')
  expect(cardButton('Continue with Chertwhorl').textContent).toBe(
    'Continue with Chertwhorl',
  )
})

test('a press on the provider button keeps its words, marks it busy and says what is waited for', async () => {
  // Arrange
  const button = cardButton('Continue with Chertwhorl')

  // Act
  await act(async () => {
    button.click()
  })

  // Assert
  expect(cardButton('Continue with Chertwhorl').getAttribute('aria-busy')).toBe(
    'true',
  )
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Waiting for Chertwhorl…',
  )
})

test('the footer button takes no press while the hand-off is on its way', async () => {
  // Arrange
  await act(async () => {
    cardButton('Continue with Chertwhorl').click()
  })

  // Act
  await act(async () => {
    cardButton('Sign up').click()
  })

  // Assert
  expect(container.querySelector('h1')?.textContent).toBe(
    'Sign in to Speltquoll',
  )
})

test('when the provider agrees the line says who confirmed the person', async () => {
  // Arrange
  await act(async () => {
    cardButton('Continue with Chertwhorl').click()
  })

  // Act
  await act(async () => {
    vi.advanceTimersByTime(2600)
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Chertwhorl confirmed who you are. A real page opens your account here.',
  )
})
