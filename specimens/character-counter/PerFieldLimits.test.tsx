// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import PerFieldLimits from './PerFieldLimits.tsx'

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
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<PerFieldLimits />)
  })
}

/**
 * Finds the box of a field by its label's words.
 *
 * @param label - The label's words, without the badge.
 * @returns The box.
 * @throws When no box has the label.
 */
function boxLabelled(label: string): HTMLInputElement {
  const found = Array.from(container.querySelectorAll('label')).find(
    (candidate) => candidate.textContent.trim().endsWith(label),
  )?.control
  // A label the specimen does not have is a mistake of the test
  if (!(found instanceof HTMLInputElement)) {
    throw new Error(`The specimen has no box labelled ${label}.`)
  }
  return found
}

/**
 * Types a value into a box the way a browser does, so that React sees the change.
 *
 * @param box - The box.
 * @param value - What the box holds after the change.
 */
async function typeInto(box: HTMLInputElement, value: string): Promise<void> {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(box, value)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the counter under a box.
 *
 * @param id - The box's id.
 * @returns The counter's text.
 */
function counterOf(id: string): string {
  return container.querySelector(`[data-counter="${id}"]`)?.textContent ?? ''
}

/**
 * Finds a button by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button shows them.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Reads what the live region says aloud.
 *
 * @returns The status line's text.
 */
function spoken(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('starts with four empty boxes, each counting against its own limit, and nothing said aloud', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const counters = ['family', 'given', 'family-said', 'given-said'].map(
    counterOf,
  )

  // Assert
  expect(counters).toEqual(['0 / 20', '0 / 20', '0 / 40', '0 / 40'])
  expect(spoken()).toBe('')
})

test('counts the same text against a limit of 20 in one box and 40 in another', async () => {
  // Arrange
  await drawSpecimen()
  const text = 'Alder-of-the-hall-gate-key'

  // Act
  await typeInto(boxLabelled('Given name'), text)
  await typeInto(boxLabelled('Given name, as it is said'), text)

  // Assert
  expect(counterOf('given')).toBe('26 / 20 · 6 over')
  expect(counterOf('given-said')).toBe('26 / 40')
})

test('marks only the box that is over its limit as invalid and shows its error line', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeInto(boxLabelled('Family name'), 'Brindle-Cinderwick-Alderman')

  // Assert
  expect(boxLabelled('Family name').getAttribute('aria-invalid')).toBe('true')
  expect(boxLabelled('Given name').getAttribute('aria-invalid')).not.toBe(
    'true',
  )
  expect(container.textContent).toContain('Error: 7 characters too long.')
})

test('says aloud which box crossed a line, and says nothing for a key inside one band', async () => {
  // Arrange
  await drawSpecimen()
  const box = boxLabelled('Given name')

  // Act
  await typeInto(box, 'Alder')
  const afterShort = spoken()
  await typeInto(box, 'Alder-of-the-hall')

  // Assert
  expect(afterShort).toBe('')
  expect(spoken()).toBe('Given name: 3 characters left.')
})

test('fills all four boxes with the button and empties them with Clear', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Fill the boxes').click()
  })
  const filled = [counterOf('family'), counterOf('given-said')]
  await act(async () => {
    buttonNamed('Clear').click()
  })

  // Assert
  expect(filled).toEqual(['7 / 20', '7 / 40'])
  expect(counterOf('family')).toBe('0 / 20')
})
