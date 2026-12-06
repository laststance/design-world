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
 * Finds the Sound control, the one button that carries `aria-pressed`.
 *
 * @returns The button.
 * @throws When the page has none.
 */
function soundControl(): HTMLElement {
  const found = container.querySelector<HTMLElement>('button[aria-pressed]')
  // A page with no Sound control is a mistake of the test
  if (found === null) {
    throw new Error('The page has no Sound control.')
  }
  return found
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
  expect(soundControl().getAttribute('aria-pressed')).toBe('false')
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
  expect(soundControl().getAttribute('aria-pressed')).toBe('true')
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

test('the Sound control keeps its name Sound whether sound is off or on, and aria-pressed carries the state', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()
  const nameWhileOff = soundControl().textContent
  const pressedWhileOff = soundControl().getAttribute('aria-pressed')

  // Act
  await press('Sound')

  // Assert
  expect(nameWhileOff).toBe('Sound')
  expect(pressedWhileOff).toBe('false')
  expect(soundControl().textContent).toBe('Sound')
  expect(soundControl().getAttribute('aria-pressed')).toBe('true')
  expect(soundControl().hasAttribute('aria-label')).toBe(false)
})

test('the meter has no bars while sound is off, five bars with five different motions while sound plays, and its room stays', async () => {
  // Arrange
  setReducedMotion(false)
  await drawSpecimen()
  const meter = (): Element | null => soundControl().nextElementSibling

  // Act
  const roomWhileOff = meter()?.className
  const barsWhileOff = meter()?.children.length
  await press('Sound')
  const bars = Array.from(meter()?.children ?? [])
  const motions = new Set(bars.map((bar) => bar.className))

  // Assert
  expect(barsWhileOff).toBe(0)
  expect(bars).toHaveLength(5)
  expect(motions.size).toBe(5)
  expect(meter()?.className).toBe(roomWhileOff)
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
