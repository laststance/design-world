// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Autoplay from './Autoplay.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * Makes the page's `matchMedia` answer that the reader's system asks for less motion, or does not.
 *
 * @param isReduced - Whether the setting is "reduce".
 */
function setReducedMotion(isReduced: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: isReduced && query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
}

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Autoplay />)
  })
}

/**
 * Presses a button or a radio by its words.
 *
 * @param name - The control's words.
 * @throws When the page has none.
 */
async function press(name: string): Promise<void> {
  const control = Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A control the page lacks is a mistake of the test
  if (control === undefined) {
    throw new Error(`The page has no control ${name}.`)
  }
  await act(async () => {
    control.click()
  })
}

/**
 * Reads the state the page names on itself.
 *
 * @returns The state as a data attribute holds it.
 */
function phase(): string | null | undefined {
  return container
    .querySelector('[data-clip-phase]')
    ?.getAttribute('data-clip-phase')
}

test('a page that asks for a muted clip starts playing by itself with a Pause control', async () => {
  // Arrange
  setReducedMotion(false)

  // Act
  await drawSpecimen()

  // Assert
  expect(phase()).toBe('playing')
  expect(container.textContent).toContain('Pause the loop')
  expect(container.textContent).toContain('Sound off')
})

test('Pause stops the loop and the control becomes Play', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()

  // Act
  await press('Pause the loop')

  // Assert
  expect(phase()).toBe('paused')
  expect(container.textContent).toContain('Play the loop')
})

test('asking for sound with no press is refused, and a press on Play grants the sound', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()

  // Act
  await press('With sound')
  const blockedPhase = phase()
  const blockedText = container.querySelector('dl')?.textContent
  await press('Play the loop')

  // Assert
  expect(blockedPhase).toBe('blocked')
  expect(blockedText).toContain('rejected (NotAllowedError)')
  expect(phase()).toBe('playing')
  expect(container.textContent).toContain('Sound on')
})

test('a reader who asked for less motion gets a held clip that does not start by itself', async () => {
  // Arrange
  setReducedMotion(true)

  // Act
  await drawSpecimen()

  // Assert
  expect(phase()).toBe('held')
  expect(container.textContent).toContain('Waiting: reduced motion is on.')
  expect(container.textContent).toContain('Play the loop')
})

test('the Sound switch reports its state as pressed', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()

  // Act
  await press('Sound off')

  // Assert
  const sound = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Sound on',
  )
  expect(sound?.getAttribute('aria-pressed')).toBe('true')
})

test('the key names the four states', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual(['Playing', 'Paused', 'Blocked', 'Held'])
})
