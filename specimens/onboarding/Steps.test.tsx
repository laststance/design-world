// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Steps from './Steps.tsx'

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
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(isMotionReduced = false): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<Steps />)
  })
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Reads the heading of the panel or the notice that is open.
 *
 * @returns The heading's words, or an empty string when there is none.
 */
function panelHeading(): string {
  return container.querySelector('[data-onboarding-focus]')?.textContent ?? ''
}

/**
 * Reads the words the element that has focus holds.
 *
 * @returns The focused element's text, or an empty string when nothing but the page has focus.
 */
function focusedWords(): string {
  return document.activeElement === document.body
    ? ''
    : (document.activeElement?.textContent ?? '')
}

/**
 * Reads the live region.
 *
 * @returns The sentence the live region says.
 */
function liveSentence(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the welcome opens on step 1 with Back dashed and no focus taken from the page', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const back = buttonNamed('Back')

  // Assert
  expect(panelHeading()).toBe('Welcome to Quillmark')
  expect(back.getAttribute('aria-disabled')).toBe('true')
  expect(focusedWords()).toBe('')
})

test('Next shows step 2, moves focus to its heading and says so in the live region', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Next')

  // Assert
  expect(panelHeading()).toBe('Write a note in one move')
  expect(focusedWords()).toBe('Write a note in one move')
  expect(liveSentence()).toBe(
    'Moved on to Step 2 of 4: Write a note in one move.',
  )
})

test('Back on step 1 changes nothing, and Back on step 2 returns to step 1', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Back')
  const afterBackOnFirst = panelHeading()
  press('Next')
  press('Back')

  // Assert
  expect(afterBackOnFirst).toBe('Welcome to Quillmark')
  expect(panelHeading()).toBe('Welcome to Quillmark')
  expect(buttonNamed('Back').getAttribute('aria-disabled')).toBe('true')
})

test('the last step offers Done in place of Next, and Done says the reader is all set', async () => {
  // Arrange
  await drawSpecimen()
  press('Next')
  press('Next')
  press('Next')

  // Act
  const hadNext = Array.from(container.querySelectorAll('button')).some(
    (button) => button.textContent === 'Next',
  )
  press('Done')

  // Assert
  expect(hadNext).toBe(false)
  expect(panelHeading()).toBe('You are all set')
  expect(focusedWords()).toBe('You are all set')
  expect(liveSentence()).toBe('Welcome finished. You are all set.')
})

test('Skip tour works on a middle step, leaves a notice and takes focus to its heading', async () => {
  // Arrange
  await drawSpecimen()
  press('Next')
  press('Next')

  // Act
  press('Skip tour')

  // Assert
  expect(panelHeading()).toBe('Welcome skipped')
  expect(focusedWords()).toBe('Welcome skipped')
  expect(liveSentence()).toBe(
    'Skipped at step 3 of 4. You can take the welcome again from Help.',
  )
})

test('taking the welcome again after a skip opens step 1 with its heading in focus', async () => {
  // Arrange
  await drawSpecimen()
  press('Next')
  press('Skip tour')

  // Act
  press('Take the welcome again')

  // Assert
  expect(panelHeading()).toBe('Welcome to Quillmark')
  expect(focusedWords()).toBe('Welcome to Quillmark')
})

test('Close for now keeps the step, and Resume welcome opens the same step again', async () => {
  // Arrange
  await drawSpecimen()
  press('Next')
  press('Next')

  // Act
  press('Close for now')
  const closedHeading = panelHeading()
  const closedBody = container.textContent ?? ''
  press('Resume welcome')

  // Assert
  expect(closedHeading).toBe('Welcome closed for now')
  expect(closedBody).toContain(
    'Your place is kept: step 3 of 4, Keep notes in notebooks.',
  )
  expect(panelHeading()).toBe('Keep notes in notebooks')
  expect(liveSentence()).toBe(
    'Resumed at Step 3 of 4: Keep notes in notebooks.',
  )
})

test('Start over after Close for now returns to step 1', async () => {
  // Arrange
  await drawSpecimen()
  press('Next')
  press('Close for now')

  // Act
  press('Start over')

  // Assert
  expect(panelHeading()).toBe('Welcome to Quillmark')
})

test('the status panel names the state and reports reduced motion when the system asks for it', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  const phase = container.querySelector('[data-onboarding-phase]')?.textContent
  const motion = container.querySelector(
    '[data-onboarding-motion]',
  )?.textContent

  // Assert
  expect(phase).toBe('First step')
  expect(motion).toBe('reduced')
})

test('the state key names ten states and hides their samples from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )
  const hiddenSamples = container.querySelectorAll(
    '#states-heading ~ ul [aria-hidden="true"]',
  )

  // Assert
  expect(names).toEqual([
    'First step',
    'Middle step',
    'Last step',
    'Closed for now',
    'Skipped',
    'All set',
    'Hover',
    'Focus',
    'Press',
    'Reduced motion',
  ])
  expect(hiddenSamples).toHaveLength(10)
})
