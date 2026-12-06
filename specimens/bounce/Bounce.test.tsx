// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Bounce from './Bounce.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // The page reads the setting of reduced motion through matchMedia
  Reflect.set(window, 'matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Bounce />)
  })
}

/**
 * Presses the control that has the words, as a mouse or a finger does.
 *
 * @param words - The control's words.
 * @throws When the page has no such control.
 */
function press(words: string): void {
  const control = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"], button'),
  ).find((candidate) => candidate.textContent === words)
  // A control the page does not have is a mistake of the test
  if (control === undefined) {
    throw new Error(`The page has no control named ${words}.`)
  }
  act(() => {
    control.click()
  })
}

test('the ease-out ball is captioned with the curve it runs, not the keyword ease-out', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const captions = Array.from(container.querySelectorAll('code')).map(
    (code) => code.textContent,
  )

  // Assert
  expect(captions).toEqual(['cubic-bezier(0, 0, 0.2, 1)'])
})

test('the first caption names the heights 100, 25 and 6.25 px that the balls use, and the length in ms', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const text = container.textContent

  // Assert
  expect(text).toContain('heights 100, 25 and 6.25 px: 600 ms in all')
  expect(text).toContain('overshoot 14 px, then back and forth: 700 ms')
})

test('Four times slower makes each caption say the longer time and the page hold 2400, 2800 and 1200 ms', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Four times slower')
  const text = container.textContent
  const style = container.querySelector<HTMLElement>('[data-bn-phase]')?.style

  // Assert
  expect(text).toContain('heights 100, 25 and 6.25 px: 2400 ms in all')
  expect(text).toContain('then back and forth: 2800 ms')
  expect(style?.getPropertyValue('--bn-ease')).toBe('1200ms')
})

test('Drop drops the balls and Replay gives them new elements, so that a second drop is one press', async () => {
  // Arrange
  await drawSpecimen()
  const ballBefore = container.querySelector('.bn-bounce')

  // Act
  press('Drop')
  const ballAfterDrop = container.querySelector('.bn-bounce')
  press('Replay')
  const ballAfterReplay = container.querySelector('.bn-bounce')

  // Assert
  expect(
    container.querySelector('[data-bn-phase]')?.getAttribute('data-bn-phase'),
  ).toBe('moved')
  expect(ballAfterDrop).not.toBe(ballBefore)
  expect(ballAfterReplay).not.toBe(ballAfterDrop)
})

test('the status line says the balls are held up, then how long each falls', async () => {
  // Arrange
  await drawSpecimen()
  const before = container.querySelector('[role="status"]')?.textContent

  // Act
  press('Drop')
  const after = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(before).toBe('The balls are held up.')
  expect(after).toBe('The balls fall: 600, 700 and 300 ms.')
})
