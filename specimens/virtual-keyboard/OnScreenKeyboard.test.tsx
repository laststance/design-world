// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenProps } from '../specimen-state.ts'

import OnScreenKeyboard from './OnScreenKeyboard.tsx'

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
 * @param initialState - The state the specimen starts in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  initialState: SpecimenProps['initialState'],
): Promise<void> {
  await act(async () => {
    root.render(<OnScreenKeyboard initialState={initialState} />)
  })
}

/**
 * Finds a field of the card by its id.
 *
 * @param id - The field's id.
 * @returns The input or the textarea.
 * @throws When the card has no such field.
 */
function field(id: string): HTMLInputElement | HTMLTextAreaElement {
  const element = container.querySelector(`#${id}`)
  // A field the card does not have is a mistake of the test
  if (!(
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  )) {
    throw new Error(`The card has no field ${id}.`)
  }
  return element
}

/**
 * Finds a key of the on-screen keyboard by its accessible name.
 *
 * @param name - The key's `aria-label`.
 * @returns The key's button.
 * @throws When no key has the name.
 */
function key(name: string): HTMLButtonElement {
  const button = container.querySelector(
    `[aria-label="Keys"] button[aria-label="${name}"]`,
  )
  // A key the keyboard does not have is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The keyboard has no key ${name}.`)
  }
  return button
}

/**
 * Lists the accessible names of the keys now on the keyboard.
 *
 * @returns The names, row by row.
 */
function keyNames(): string[] {
  return Array.from(
    container.querySelectorAll('[aria-label="Keys"] button'),
  ).map((button) => button.getAttribute('aria-label') ?? '')
}

/**
 * Puts the focus in a field, as a reader does with a click or the Tab key.
 *
 * @param id - The field's id.
 * @returns Nothing: the focus has been handled when it returns.
 */
async function focusField(id: string): Promise<void> {
  await act(async () => {
    field(id).focus()
  })
}

/**
 * Presses a key of the on-screen keyboard.
 *
 * @param name - The key's accessible name.
 * @returns Nothing: the press has been handled when it returns.
 */
async function pressKey(name: string): Promise<void> {
  await act(async () => {
    key(name).click()
  })
}

/**
 * Reads the status line, which says what the last key that is not a character did.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('carries a real inputmode and enterkeyhint on each field and shows them under the field', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const declared = ['note', 'email', 'website', 'phone', 'pin', 'search'].map(
    (id) =>
      `${id} ${field(id).getAttribute('inputmode') ?? ''} ${field(id).getAttribute('enterkeyhint') ?? ''}`,
  )
  const shownUnderEmail =
    container.querySelector('#email-attributes')?.textContent

  // Assert
  expect(declared).toEqual([
    'note text enter',
    'email email next',
    'website url go',
    'phone tel next',
    'pin numeric done',
    'search search search',
  ])
  expect(shownUnderEmail).toBe('inputmode="email" enterkeyhint="next"')
})

test('shows no keys while no field has the focus, and says the keyboard is hidden', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const names = keyNames()

  // Assert
  expect(names).toEqual([])
  expect(container.textContent).toContain(
    'Keyboard hidden. Focus a field to raise it.',
  )
})

test('starts raised with the number pad for the PIN field when it begins open', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const names = keyNames()

  // Assert
  expect(names.slice(0, 9)).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
  ])
  expect(names.at(-1)).toBe('Done')
})

test('raises the email keyboard with an at sign when the email field takes the focus', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await focusField('email')

  // Assert
  expect(keyNames()).toContain('at sign')
  expect(keyNames().at(-1)).toBe('Next')
  expect(statusLine()).toBe(
    'Status: Keyboard raised for Email: the email keyboard with an at sign and a full stop.',
  )
})

test('raises the web address keyboard with a slash, a dot com key and no space bar for the website field', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await focusField('website')

  // Assert
  expect(keyNames()).toContain('slash')
  expect(keyNames()).toContain('dot com')
  expect(keyNames()).not.toContain('Space')
})

test('types the letter on a key into the field and keeps the focus in the field, as a device keyboard does', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')

  // Act
  await pressKey('a')
  await pressKey('at sign')
  await pressKey('b')

  // Assert
  expect(field('email').value).toBe('a@b')
  expect(document.activeElement).toBe(field('email'))
  expect(container.textContent).toContain('Last key: b')
})

test('makes a capital of the first letter of a note and turns shift into caps lock on the second press', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('note')

  // Act
  await pressKey('H')
  const afterFirst = field('note').value
  await pressKey('i')
  await pressKey('Shift')
  await pressKey('Shift')

  // Assert
  expect(afterFirst).toBe('H')
  expect(field('note').value).toBe('Hi')
  expect(key('Caps lock').getAttribute('aria-pressed')).toBe('true')
})

test('switches to the numbers layer and back with the layer keys', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')

  // Act
  await pressKey('123 numbers')
  const onNumbers = keyNames().slice(0, 3)
  await pressKey('ABC letters')

  // Assert
  expect(onNumbers).toEqual(['1', '2', '3'])
  expect(keyNames().slice(0, 3)).toEqual(['q', 'w', 'e'])
})

test('deletes the last character with the delete key', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')
  await pressKey('a')
  await pressKey('b')

  // Act
  await pressKey('Delete')

  // Assert
  expect(field('email').value).toBe('a')
})

test('stops the PIN at six digits and ends with the done key putting the keyboard away with the focus kept in the field', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('pin')
  // One more digit than the PIN holds
  for (const digit of ['1', '2', '3', '4', '5', '6', '7']) {
    await pressKey(digit)
  }

  // Act
  await pressKey('Done')

  // Assert
  expect(field('pin').value).toBe('123456')
  expect(keyNames()).toEqual([])
  expect(document.activeElement).toBe(field('pin'))
})

test('moves to the website field when the return key of the email field says next, and raises the web address keyboard', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')

  // Act
  await pressKey('Next')

  // Assert
  expect(document.activeElement).toBe(field('website'))
  expect(keyNames()).toContain('dot com')
})

test('keeps the go key of the website field off until the field has text, then turns it on', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('website')

  // Act
  const emptyDisabled = key('Go').disabled
  await pressKey('a')
  const typedDisabled = key('Go').disabled

  // Assert
  expect(emptyDisabled).toBe(true)
  expect(typedDisabled).toBe(false)
})

test('adds a new line with the return key of the note', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('note')
  await pressKey('H')

  // Act
  await pressKey('Return')

  // Assert
  expect(field('note').value).toBe('H\n')
  expect(statusLine()).toBe('Status: Return: a new line in Note.')
})

test('puts the keyboard away with the Hide keyboard button and keeps the focus in the field without raising it again', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')
  const hide = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Hide keyboard',
  )

  // Act
  await act(async () => {
    hide?.click()
  })

  // Assert
  expect(keyNames()).toEqual([])
  expect(document.activeElement).toBe(field('email'))
})

test('holds one Tab stop on the keys, which is the first key until another has had the focus', async () => {
  // Arrange
  await drawSpecimen('closed')
  await focusField('email')

  // Act
  const stops = Array.from(
    container.querySelectorAll('[aria-label="Keys"] button'),
  ).filter((button) => button.getAttribute('tabindex') === '0')

  // Assert
  expect(stops.map((button) => button.getAttribute('aria-label'))).toEqual([
    'q',
  ])
})
