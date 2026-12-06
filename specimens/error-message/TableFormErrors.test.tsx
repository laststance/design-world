// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TableFormErrors from './TableFormErrors.tsx'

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
    root.render(<TableFormErrors />)
  })
}

/**
 * Finds a box of the form by the id of its part.
 *
 * @param id - The part's id.
 * @returns The box.
 * @throws When the form has none.
 */
function boxOf(id: string): HTMLInputElement | HTMLSelectElement {
  const found = container.querySelector(`[data-part="${id}"]`)
  // A part the form does not have is a mistake of the test
  if (!(
    found instanceof HTMLInputElement || found instanceof HTMLSelectElement
  )) {
    throw new Error(`The form has no box ${id}.`)
  }
  return found
}

/**
 * Types a value into a box the way a browser does, so that React sees the change.
 *
 * @param id - The part's id.
 * @param value - What the box holds after the change.
 */
async function typeInto(id: string, value: string): Promise<void> {
  const box = boxOf(id)
  const prototype =
    box instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype
  const setValue = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  await act(async () => {
    setValue?.call(box, value)
    box.dispatchEvent(
      new Event(box instanceof HTMLSelectElement ? 'change' : 'input', {
        bubbles: true,
      }),
    )
  })
}

/**
 * Presses the send button.
 */
async function send(): Promise<void> {
  await act(async () => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

/**
 * Reads the sentences under the form, in order.
 *
 * @returns The text of each sentence.
 */
function sentences(): string[] {
  return Array.from(container.querySelectorAll('ul li[id^="message-"]')).map(
    (item) => item.textContent,
  )
}

/**
 * Finds the lookup button.
 *
 * @returns The button.
 * @throws When the form has none.
 */
function lookupButton(): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === 'Look up the address',
  )
  // The form always has its lookup button
  if (found === undefined) {
    throw new Error('The form has no lookup button.')
  }
  return found
}

test('shows no sentence and keeps the lookup dim before a send', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const shown = sentences()

  // Assert
  expect(shown).toEqual([])
  expect(lookupButton().disabled).toBe(true)
})

test('reports every wrong part at once after a refused send, each sentence tied to its own box', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await send()

  // Assert
  expect(sentences()).toHaveLength(10)
  expect(sentences()[0]).toBe('Error: Enter the given name.')
  expect(boxOf('given').getAttribute('aria-invalid')).toBe('true')
  expect(boxOf('given').getAttribute('aria-describedby')).toBe('message-given')
  expect(boxOf('club').getAttribute('aria-invalid')).toBeNull()
})

test('says which part of a split value is wrong and leaves its filled neighbour plain', async () => {
  // Arrange
  await drawSpecimen()
  await typeInto('post-area', '12')

  // Act
  await send()

  // Assert
  expect(boxOf('post-area').getAttribute('aria-invalid')).toBeNull()
  expect(boxOf('post-block').getAttribute('aria-invalid')).toBe('true')
  expect(sentences()).toContain('Error: Enter part 2 of the postcode.')
  expect(sentences()).not.toContain('Error: Enter part 1 of the postcode.')
})

test('takes the sentence away as soon as its part is put right, and keeps the others', async () => {
  // Arrange
  await drawSpecimen()
  await send()

  // Act
  await typeInto('given', 'Alder')

  // Assert
  expect(sentences()).toHaveLength(9)
  expect(boxOf('given').getAttribute('aria-invalid')).toBeNull()
  expect(boxOf('family').getAttribute('aria-invalid')).toBe('true')
})

test('lights the lookup once both parts of the postcode are complete, and the lookup fills the region and the town', async () => {
  // Arrange
  await drawSpecimen()
  await typeInto('post-area', '12')
  const waiting = lookupButton().disabled

  // Act
  await typeInto('post-block', '345')
  const lit = !lookupButton().disabled
  await act(async () => {
    lookupButton().click()
  })

  // Assert
  expect(waiting).toBe(true)
  expect(lit).toBe(true)
  expect(boxOf('region').value).toBe('Northvale')
  expect(boxOf('town').value).toBe('Alderford')
})

test('keeps only digits in a digit box', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeInto('phone-1', '1a2b3c4')

  // Assert
  expect(boxOf('phone-1').value).toBe('123')
})
