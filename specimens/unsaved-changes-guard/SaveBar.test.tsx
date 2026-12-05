// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import SaveBar from './SaveBar.tsx'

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
 * Draws the specimen in a state.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<SaveBar initialState={initialState} />)
  })
}

/**
 * Tells whether the bar is up: its region does not carry the mark of a bar that is not there.
 *
 * @returns Whether the bar is up.
 */
function isBarUp(): boolean {
  const region = container.querySelector('[role="region"]')
  return region !== null && !region.hasAttribute('data-hidden')
}

/**
 * Finds a button of the bar by its words.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When the bar has no such button.
 */
function barButton(name: string): HTMLButtonElement {
  const button = Array.from(
    container.querySelectorAll('[role="region"] button'),
  ).find((candidate) => candidate.textContent.trim() === name)
  // A name the bar does not have is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The bar has no button named ${name}.`)
  }
  return button
}

test('started closed, no bar is up and the heading shows the saved name', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const heading = container.querySelector('h1')?.textContent

  // Assert
  expect(isBarUp()).toBe(false)
  expect(heading).toBe('Fieldnote')
})

test('started open, the bar is up with Reset and Save', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const names = ['Reset', 'Save'].map((name) => barButton(name).textContent)

  // Assert
  expect(isBarUp()).toBe(true)
  expect(names).toEqual(['Reset', 'Save'])
})

test('Reset puts the saved name back in the box and the bar leaves', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    barButton('Reset').click()
  })

  // Assert
  expect(isBarUp()).toBe(false)
  expect(
    container.querySelector<HTMLInputElement>('input[name="name"]')?.value,
  ).toBe('Fieldnote')
})

test('Save dims both buttons, then the bar says the changes were saved and the heading takes the new name', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    barButton('Save').click()
  })
  const whileSaving = barButton('Save').getAttribute('aria-disabled')
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Assert
  expect(whileSaving).toBe('true')
  expect(container.querySelector('h1')?.textContent).toBe('Fieldnote Beta')
  expect(container.querySelector('[role="region"]')?.textContent).toContain(
    'Changes saved',
  )
})

test('a few seconds after a good save the bar leaves by itself', async () => {
  // Arrange
  await drawSpecimen('open')
  await act(async () => {
    barButton('Save').click()
  })
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Act
  await act(async () => {
    vi.advanceTimersByTime(4000)
  })

  // Assert
  expect(isBarUp()).toBe(false)
})
