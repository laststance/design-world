// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import AddressFinder from './AddressFinder.tsx'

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
    root.render(<AddressFinder />)
  })
}

/**
 * Finds the finder's input.
 *
 * @returns The combobox input.
 * @throws When the specimen has none.
 */
function finderInput(): HTMLInputElement {
  const found = container.querySelector<HTMLInputElement>('#address-finder')
  // A specimen without its input is a mistake the test must show
  if (found === null) {
    throw new Error('The specimen has no finder input.')
  }
  return found
}

/**
 * Types text into the finder's input, as a person does: the input holds it and fires an input event.
 *
 * @param element - The input.
 * @param value - What it holds after the typing.
 */
function typeInto(element: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    setter?.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses a key in an element.
 *
 * @param element - The element that has the focus.
 * @param key - The key's `key` value.
 * @returns Whether the page cancelled the key.
 */
function pressKey(element: HTMLElement, key: string): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Finds a button by the words on it.
 *
 * @param words - The text of the button.
 * @returns The button.
 * @throws When no button has the words.
 */
function buttonNamed(words: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === words,
  )
  // A button the specimen does not have is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The specimen has no button named ${words}.`)
  }
  return found
}

/**
 * Presses a button, as a click does.
 *
 * @param button - The button.
 */
function press(button: HTMLElement): void {
  act(() => {
    button.click()
  })
}

/**
 * Reads the field values of the four structured fields.
 *
 * @returns The values in the order of the fields.
 */
function fieldValues(): string[] {
  return Array.from(
    container.querySelectorAll<HTMLInputElement>('fieldset input'),
    (input) => input.value,
  )
}

/**
 * Reads the name of the state the specimen is in.
 *
 * @returns The text of the state line.
 */
function phaseText(): string {
  return container.querySelector('[data-finder-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the input is a combobox with a shut list and no fields before anything is typed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const input = finderInput()

  // Assert
  expect(input.getAttribute('role')).toBe('combobox')
  expect(input.getAttribute('aria-expanded')).toBe('false')
  expect(input.getAttribute('aria-controls')).toBe('address-listbox')
  expect(input.getAttribute('autocomplete')).toBe('off')
  expect(container.querySelector('fieldset')).toBeNull()
  expect(phaseText()).toBe('Empty')
})

test('typing a postcode opens the list, expands the combobox and says how many addresses it found', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeInto(finderInput(), 'QX7 4TB')

  // Assert
  expect(finderInput().getAttribute('aria-expanded')).toBe('true')
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(5)
  expect(phaseText()).toBe('Suggestions')
  expect(statusText()).toBe(
    '5 addresses found. Use the Up and Down arrows to move and Enter to choose.',
  )
})

test('two characters keep the list shut and the status says the finder needs three', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeInto(finderInput(), 'QX')

  // Assert
  expect(finderInput().getAttribute('aria-expanded')).toBe('false')
  expect(phaseText()).toBe('Typing')
  expect(statusText()).toBe('Keep typing: the finder looks from 3 characters.')
})

test('the Down Arrow highlights the first match and points aria-activedescendant at it', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')

  // Act
  const wasCancelled = pressKey(finderInput(), 'ArrowDown')

  // Assert
  expect(wasCancelled).toBe(true)
  expect(finderInput().getAttribute('aria-activedescendant')).toBe(
    'address-option-0',
  )
  expect(
    container.querySelector('#address-option-0')?.getAttribute('aria-selected'),
  ).toBe('true')
  expect(
    container.querySelector('#address-option-1')?.getAttribute('aria-selected'),
  ).toBe('false')
})

test('the Up Arrow from nothing highlights the last match', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')

  // Act
  pressKey(finderInput(), 'ArrowUp')

  // Assert
  expect(finderInput().getAttribute('aria-activedescendant')).toBe(
    'address-option-1',
  )
})

test('Enter on the highlighted match fills the four fields and shuts the list', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), '14 chertwhorl')
  pressKey(finderInput(), 'ArrowDown')

  // Act
  pressKey(finderInput(), 'Enter')

  // Assert
  expect(fieldValues()).toEqual([
    '14 Chertwhorl Row',
    'Flat 3',
    'Marrowby',
    'QX7 4TB',
  ])
  expect(finderInput().getAttribute('aria-expanded')).toBe('false')
  expect(finderInput().value).toBe('')
  expect(phaseText()).toBe('Chosen')
})

test('Enter with nothing highlighted does nothing and lets the key be', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')

  // Act
  const wasCancelled = pressKey(finderInput(), 'Enter')

  // Assert
  expect(wasCancelled).toBe(false)
  expect(container.querySelector('fieldset')).toBeNull()
})

test('pressing a match with the pointer chooses it', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')
  const second = container.querySelector<HTMLElement>('#address-option-1')

  // Act
  press(second as HTMLElement)

  // Assert
  expect(fieldValues()).toEqual([
    '4 Corvane Close',
    '',
    'Lower Ashwick',
    'QZ2 1HN',
  ])
})

test('Escape shuts the list and keeps the text, and a second Escape clears it', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')

  // Act
  pressKey(finderInput(), 'Escape')
  const afterFirst = finderInput().value
  const expandedAfterFirst = finderInput().getAttribute('aria-expanded')
  pressKey(finderInput(), 'Escape')

  // Assert
  expect(afterFirst).toBe('Corvane')
  expect(expandedAfterFirst).toBe('false')
  expect(finderInput().value).toBe('')
  expect(phaseText()).toBe('Empty')
})

test('a query with no match shows the none found notice in words', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeInto(finderInput(), 'ZZ9 9ZZ')

  // Assert
  expect(phaseText()).toBe('None found')
  expect(container.querySelector('[data-none-found]')?.textContent).toBe(
    'No address found for ZZ9 9ZZ. Check what you typed, or enter the address by hand.',
  )
  expect(finderInput().getAttribute('aria-expanded')).toBe('false')
})

test('an example button types its query and the list opens', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(buttonNamed('Corvane'))

  // Assert
  expect(finderInput().value).toBe('Corvane')
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(2)
  expect(document.activeElement).toBe(finderInput())
})

test('Enter it by hand puts the finder away, shows empty fields and moves the focus to the first', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(buttonNamed('Enter it by hand'))

  // Assert
  expect(container.querySelector('#address-finder')).toBeNull()
  expect(fieldValues()).toEqual(['', '', '', ''])
  expect(document.activeElement?.id).toBe('address-line1')
  expect(phaseText()).toBe('Manual entry')
})

test('Search for an address instead brings the finder back and clears the fields', async () => {
  // Arrange
  await drawSpecimen()
  press(buttonNamed('Enter it by hand'))

  // Act
  press(buttonNamed('Search for an address instead'))

  // Assert
  expect(finderInput().value).toBe('')
  expect(container.querySelector('fieldset')).toBeNull()
  expect(document.activeElement).toBe(finderInput())
  expect(phaseText()).toBe('Empty')
})

test('Start again after a chosen address empties the fields', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')
  pressKey(finderInput(), 'ArrowDown')
  pressKey(finderInput(), 'Enter')

  // Act
  press(buttonNamed('Start again'))

  // Assert
  expect(container.querySelector('fieldset')).toBeNull()
  expect(phaseText()).toBe('Empty')
})

test('the fields of a chosen address stay editable and carry their autocomplete tokens', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(finderInput(), 'Corvane')
  pressKey(finderInput(), 'ArrowDown')
  pressKey(finderInput(), 'Enter')
  const line2 = container.querySelector<HTMLInputElement>('#address-line2')

  // Act
  typeInto(line2 as HTMLInputElement, 'Unit 2')

  // Assert
  expect(fieldValues()).toEqual([
    '1 Corvane Close',
    'Unit 2',
    'Lower Ashwick',
    'QZ2 1HN',
  ])
  expect(
    Array.from(container.querySelectorAll('fieldset input'), (input) =>
      input.getAttribute('autocomplete'),
    ),
  ).toEqual(['address-line1', 'address-line2', 'address-level2', 'postal-code'])
})
