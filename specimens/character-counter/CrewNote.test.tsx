// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { NEAR_SAMPLE } from './counter-model.ts'
import CrewNote from './CrewNote.tsx'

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
    root.render(<CrewNote />)
  })
}

/**
 * Finds the note's textarea.
 *
 * @returns The textarea.
 * @throws When the specimen has none.
 */
function noteBox(): HTMLTextAreaElement {
  const box = container.querySelector('textarea')
  // The specimen always has its textarea
  if (box === null) {
    throw new Error('The specimen has no textarea.')
  }
  return box
}

/**
 * Types a text into the note the way a browser does, so that React sees the change.
 *
 * @param text - What the box holds after the change.
 */
async function typeIntoNote(text: string): Promise<void> {
  const box = noteBox()
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(box, text)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })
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

/**
 * Reads the counter's words.
 *
 * @returns The counter's text.
 */
function counterText(): string {
  return container.querySelector('[data-counter]')?.textContent ?? ''
}

test('an empty note shows 0 of 120, says nothing aloud and keeps Send note off', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const send = buttonNamed('Send note')

  // Assert
  expect(counterText()).toBe('0 / 120')
  expect(spoken()).toBe('')
  expect(send.disabled).toBe(true)
})

test('typing under the limit updates the count and says nothing aloud', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeIntoNote('The key is under the green pot.')

  // Assert
  expect(counterText()).toBe('31 / 120')
  expect(spoken()).toBe('')
  expect(buttonNamed('Send note').disabled).toBe(false)
})

test('a note near the limit says how many characters are left once, and a further key stays silent', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoNote(NEAR_SAMPLE)
  const spokenOnArrival = spoken()

  // Act
  await typeIntoNote(`${NEAR_SAMPLE}!`)

  // Assert
  expect(spokenOnArrival).toBe('10 characters left.')
  expect(counterText()).toBe('111 / 120 · 9 left')
  expect(spoken()).toBe('10 characters left.')
})

test('a long paste goes in whole, marks the box invalid, shows an error line and says how many characters came in', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoNote(NEAR_SAMPLE)

  // Act
  await act(async () => {
    buttonNamed('Paste a long text').click()
  })

  // Assert
  expect(noteBox().value.length).toBe(224)
  expect(noteBox().getAttribute('aria-invalid')).toBe('true')
  expect(counterText()).toBe('224 / 120 · 104 over')
  expect(container.textContent).toContain(
    'Error: the note is 104 characters too long to send.',
  )
  expect(container.querySelector('[data-paste-note]')?.textContent).toBe(
    'Pasted 114 characters. Nothing was cut.',
  )
  expect(spoken()).toBe(
    '104 characters over the limit. Shorten the note to send it.',
  )
  expect(buttonNamed('Send note').disabled).toBe(true)
})

test('a note one character over the limit says "1 character too long", never "1 characters"', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeIntoNote('a'.repeat(121))

  // Assert
  expect(container.textContent).toContain(
    'Error: the note is 1 character too long to send.',
  )
  expect(container.textContent).not.toContain('1 characters')
})

test('a note two characters over the limit says "2 characters too long"', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeIntoNote('a'.repeat(122))

  // Assert
  expect(container.textContent).toContain(
    'Error: the note is 2 characters too long to send.',
  )
})

test('a paste of one character says "Pasted 1 character", never "1 characters"', async () => {
  // Arrange
  await drawSpecimen()
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: { getData: () => 'x' },
  })

  // Act
  await act(async () => {
    noteBox().dispatchEvent(pasteEvent)
  })
  await typeIntoNote('x')

  // Assert
  expect(container.querySelector('[data-paste-note]')?.textContent).toBe(
    'Pasted 1 character. Nothing was cut.',
  )
})

test('cutting a note back under the limit takes the error away and says it is back within the limit', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoNote(`${NEAR_SAMPLE}${NEAR_SAMPLE}`)

  // Act
  await typeIntoNote(NEAR_SAMPLE)

  // Assert
  expect(noteBox().getAttribute('aria-invalid')).toBeNull()
  expect(container.textContent).not.toContain('characters too long to send')
  expect(spoken()).toBe('Back within the limit. 10 characters left.')
})

test('sending a note disables the box until another note is started', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoNote('The key is under the green pot.')

  // Act
  await act(async () => {
    buttonNamed('Send note').click()
  })
  const disabledAfterSend = noteBox().disabled
  await act(async () => {
    buttonNamed('Write another').click()
  })

  // Assert
  expect(disabledAfterSend).toBe(true)
  expect(noteBox().disabled).toBe(false)
  expect(noteBox().value).toBe('')
  expect(counterText()).toBe('0 / 120')
})

test('a paste event counts the pasted characters and leaves the note whole', async () => {
  // Arrange
  await drawSpecimen()
  const box = noteBox()
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(pasteEvent, 'clipboardData', {
    value: { getData: () => 'twelve chars' },
  })

  // Act
  await act(async () => {
    box.dispatchEvent(pasteEvent)
  })
  await typeIntoNote('twelve chars')

  // Assert
  expect(container.querySelector('[data-paste-note]')?.textContent).toBe(
    'Pasted 12 characters. Nothing was cut.',
  )
  expect(box.value).toBe('twelve chars')
})

test('Clear empties the note and the Fill a note button writes the near-limit sample', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Fill a note').click()
  })
  const afterFill = counterText()
  await act(async () => {
    buttonNamed('Clear').click()
  })

  // Assert
  expect(afterFill).toBe('110 / 120 · 10 left')
  expect(counterText()).toBe('0 / 120')
  expect(spoken()).toBe('')
})
