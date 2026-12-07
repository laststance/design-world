// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { WorkingLine } from './WorkingLine.tsx'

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
})

/**
 * Draws the line.
 *
 * @param isWorking - Whether the work runs.
 */
async function draw(isWorking: boolean): Promise<void> {
  await act(async () => {
    root.render(
      <WorkingLine
        isWorking={isWorking}
        sentence="Deleting ledger-notes. Please wait."
      />,
    )
  })
}

test('before the work the live line is on the page and empty, over an invisible copy of the sentence that holds its room', async () => {
  // Arrange
  const line = (): Element | null => container.querySelector('[role="status"]')

  // Act
  await draw(false)

  // Assert
  expect(line()?.textContent).toBe('')
  expect(
    container
      .querySelector('[aria-hidden="true"]')
      ?.getAttribute('data-sentence'),
  ).toBe('Deleting ledger-notes. Please wait.')
  expect(container.textContent).toBe('')
})

test('while the work runs the live line says the sentence, in the same box that held the room', async () => {
  // Arrange
  await draw(false)
  const line = container.querySelector('[role="status"]')

  // Act
  await draw(true)

  // Assert
  expect(container.querySelector('[role="status"]')).toBe(line)
  expect(line?.textContent).toBe('Deleting ledger-notes. Please wait.')
})
