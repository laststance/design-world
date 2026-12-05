// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Autosave from './Autosave.tsx'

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
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Autosave />)
  })
}

/**
 * Reads the status line.
 *
 * @returns The words of the live region that holds it.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Types a new text into the note's box, as a key press does.
 *
 * @param text - The words the box holds after the key.
 */
async function type(text: string): Promise<void> {
  const box = container.querySelector('textarea')
  // A page with no box is a mistake of the test
  if (box === null) {
    throw new Error('The page has no note box.')
  }
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )?.set
    setter?.call(box, text)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Lets the clock run in steps of 100 ms, each inside its own act(), so that React draws and sets the next timer between
 * two steps, as it does in a browser.
 *
 * @param ms - How many milliseconds pass.
 */
async function wait(ms: number): Promise<void> {
  // One step at a time, so that a state that sets a timer has drawn before the next step
  for (let passed = 0; passed < ms; passed += 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
  }
}

/**
 * Presses the radio of the connection with the given words.
 *
 * @param name - The radio's words, `Online` or `Offline`.
 */
async function chooseConnection(name: string): Promise<void> {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A radio the page lacks is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The page has no radio ${name}.`)
  }
  await act(async () => {
    radio.click()
  })
}

test('the note starts saved and the status line quotes version 1', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const line = statusText()

  // Assert
  expect(line).toBe('All changes saved. Version 1.')
})

test('typing shows Unsaved changes, and the note saves by itself after a pause', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await type('Pack the tent.')
  const whileTyping = statusText()
  await wait(1300)
  const whileSaving = statusText()
  await wait(1000)

  // Assert
  expect(whileTyping).toBe('Unsaved changes. Saving after you stop typing.')
  expect(whileSaving).toBe('Saving.')
  expect(statusText()).toBe('All changes saved. Version 2.')
})

test('every key starts the wait again, so a note typed in bursts saves once', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await type('Pack')
  await wait(800)
  await type('Pack the tent.')
  await wait(800)
  const stillWaiting = statusText()
  await wait(2000)

  // Assert
  expect(stillWaiting).toBe('Unsaved changes. Saving after you stop typing.')
  expect(statusText()).toBe('All changes saved. Version 2.')
})

test('offline, a save fails, the words stay in the box and Retry is offered', async () => {
  // Arrange
  await drawSpecimen()
  await chooseConnection('Offline')

  // Act
  await type('Pack the tent.')
  await wait(2400)

  // Assert
  expect(statusText()).toBe(
    'Not saved. You are offline. Your changes are kept here.',
  )
  expect(container.querySelector('textarea')?.value).toBe('Pack the tent.')
  expect(container.textContent).toContain('Retry')
})

test('going back online after a failure saves the kept words by itself', async () => {
  // Arrange
  await drawSpecimen()
  await chooseConnection('Offline')
  await type('Pack the tent.')
  await wait(2400)

  // Act
  await chooseConnection('Online')
  await wait(2600)

  // Assert
  expect(statusText()).toBe('All changes saved. Version 2.')
})

test('the key under the facts names the four states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual(['Saved', 'Unsaved', 'Saving', 'Not saved'])
})

test('the dot stacks the four shapes and only the state of the note is active', async () => {
  // Arrange
  await drawSpecimen()
  const activeShapes = (): (string | null)[] =>
    Array.from(
      container.querySelectorAll('[role="status"] [data-active="true"]'),
    ).map((layer) => layer.getAttribute('data-shape'))
  const shapeCount = container.querySelectorAll(
    '[role="status"] [data-shape]',
  ).length

  // Act
  const atStart = activeShapes()
  await type('Pack the tent.')
  const whileUnsaved = activeShapes()
  await wait(1300)
  const whileSaving = activeShapes()

  // Assert
  expect(shapeCount).toBe(4)
  expect(atStart).toEqual(['saved'])
  expect(whileUnsaved).toEqual(['unsaved'])
  expect(whileSaving).toEqual(['saving'])
})

test('Retry hands the focus to the note box, so that the focus does not fall to the page when the button goes', async () => {
  // Arrange
  await drawSpecimen()
  await chooseConnection('Offline')
  await type('Pack the tent.')
  await wait(2400)
  const retry = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Retry',
  )
  retry?.focus()

  // Act
  await act(async () => {
    retry?.click()
  })

  // Assert
  expect(document.activeElement).toBe(container.querySelector('textarea'))
})

test('the key draws its saving ring as a still ring with no animation class', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const key = container.querySelector('#states-heading ~ ul')?.innerHTML ?? ''

  // Assert
  expect(key).not.toContain('animate-')
})
