// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ArcMotion from './ArcMotion.tsx'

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
    root.render(<ArcMotion />)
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

/**
 * Lists the captions that name a curve, as the page writes them.
 *
 * @returns The text of each `code` element.
 */
function curveCaptions(): string[] {
  return Array.from(container.querySelectorAll('code')).map(
    (code) => code.textContent,
  )
}

test('the captions name the three curves the cards run, as CSS writes them', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const captions = curveCaptions()

  // Assert
  expect(captions).toEqual([
    'cubic-bezier(0.4, 0, 0.2, 1)',
    'cubic-bezier(0, 0, 0.2, 1)',
    'cubic-bezier(0.4, 0, 1, 1)',
    'cubic-bezier(0.4, 0, 0.2, 1)',
  ])
})

test('each stage stands with nine dots, one for the start and one after every eighth of the time', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const stages = Array.from(
    container.querySelectorAll('[aria-hidden="true"].overflow-hidden'),
  )
  const dotsOfStages = stages.map(
    (stage) => stage.querySelectorAll('span.rounded-full').length,
  )

  // Assert
  expect(dotsOfStages).toEqual([9, 9, 9])
})

test('Move puts the page in the moved phase, and Replay gives the cards new elements so that their animations start over', async () => {
  // Arrange
  await drawSpecimen()
  const root = container.querySelector('[data-am-phase]')
  const cardBefore = container.querySelector('.am-straight')

  // Act
  press('Move')
  const cardAfterMove = container.querySelector('.am-straight')
  press('Replay')
  const cardAfterReplay = container.querySelector('.am-straight')

  // Assert
  expect(root?.getAttribute('data-am-phase')).toBe('moved')
  expect(cardAfterMove).not.toBe(cardBefore)
  expect(cardAfterReplay).not.toBe(cardAfterMove)
})

test('Four times slower makes the captions and the duration property say 4000 ms', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Four times slower')
  const duration = container
    .querySelector<HTMLElement>('[data-am-phase]')
    ?.style.getPropertyValue('--am-duration')

  // Assert
  expect(duration).toBe('4000ms')
  expect(container.textContent).toContain('4000 ms')
})

test('the status line says the cards are at their start, then for how long they move', async () => {
  // Arrange
  await drawSpecimen()
  const before = container.querySelector('[role="status"]')?.textContent

  // Act
  press('Move')
  const after = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(before).toBe('The cards are at their start.')
  expect(after).toBe('The cards move for 1000 ms each.')
})
