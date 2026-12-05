// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ClubSignup from './ClubSignup.tsx'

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
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ClubSignup />)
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
    (candidate) => candidate.textContent.trim().includes(name),
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the control of one field of the form.
 *
 * @param field - The field's name.
 * @returns The control.
 * @throws When the form has no such field.
 */
function controlOf(field: string): HTMLElement {
  const control = container.querySelector<HTMLElement>(
    `[data-field="${field}"]`,
  )
  // A field the form does not have is a mistake of the test
  if (control === null) {
    throw new Error(`The form has no field ${field}.`)
  }
  return control
}

/**
 * Types a text into a text field the way a browser does, so that React sees the change.
 *
 * @param field - The field's name.
 * @param text - What the field holds after the change.
 */
async function typeInto(field: string, text: string): Promise<void> {
  const input = controlOf(field)
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses the Join button the way a browser submits a form.
 */
async function pressJoin(): Promise<void> {
  await act(async () => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

/**
 * Lets the made-up server answer.
 */
async function letServerAnswer(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1500)
  })
}

/**
 * Lists the rows of the error summary.
 *
 * @returns The rows' words, in order; none when there is no summary.
 */
function summaryRows(): string[] {
  return Array.from(
    container.querySelectorAll('section[aria-labelledby="summary-title"] li'),
  ).map((row) => row.textContent)
}

/**
 * Reads the status line.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('a pristine form shows no summary and no error before the first press of Join', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const rows = summaryRows()

  // Assert
  expect(rows).toEqual([])
  expect(container.textContent).not.toContain('Error: Enter your full name.')
  expect(statusLine()).toBe('Nothing sent yet.')
})

test('pressing Join with empty fields lists three problems in the summary, shows an error beside each field and puts the focus on the first', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressJoin()

  // Assert
  expect(summaryRows()).toEqual([
    'Full name: Enter your full name.',
    'Email: Enter your email address.',
    'Club rules: Tick the box to accept the club rules.',
  ])
  expect(container.textContent).toContain('Error: Enter your full name.')
  expect(container.textContent).toContain('Error: Enter your email address.')
  expect(document.activeElement).toBe(controlOf('name'))
  expect(statusLine()).toBe('3 problems found. Fix them and send again.')
})

test('fixing a field takes its row out of the summary while the other rows stay', async () => {
  // Arrange
  await drawSpecimen()
  await pressJoin()

  // Act
  await typeInto('name', 'Mira Okafor')

  // Assert
  expect(summaryRows()).toEqual([
    'Email: Enter your email address.',
    'Club rules: Tick the box to accept the club rules.',
  ])
})

test('a row of the summary puts the focus on the field it names', async () => {
  // Arrange
  await drawSpecimen()
  await pressJoin()

  // Act
  await act(async () => {
    buttonNamed('Email: Enter your email address.').click()
  })

  // Assert
  expect(document.activeElement).toBe(controlOf('email'))
})

test('a valid signup turns the fields and the button off while it sends, then welcomes the reader with the focus on the welcome', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Fill a valid signup').click()
  })

  // Act
  await pressJoin()
  const buttonWhileSending = buttonNamed('Joining…')
  const nameDisabledWhileSending = (controlOf('name') as HTMLInputElement)
    .disabled
  const statusWhileSending = statusLine()
  await letServerAnswer()

  // Assert
  expect(buttonWhileSending.disabled).toBe(true)
  expect(nameDisabledWhileSending).toBe(true)
  expect(statusWhileSending).toBe('Sending your signup…')
  expect(container.textContent).toContain('Welcome aboard, Mira')
  expect(container.textContent).toContain('Your member number is HRC-1043.')
  expect(document.activeElement?.id).toBe('welcome-heading')
})

test('a taken crew code is refused by the server: the error lands beside the field and in the summary, and the focus goes to that field', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Fill a taken crew code').click()
  })

  // Act
  await pressJoin()
  await letServerAnswer()

  // Assert
  expect(summaryRows()).toEqual([
    'Crew code: That crew code is already taken. Ask your coach for another.',
  ])
  expect(container.textContent).toContain(
    'Error: That crew code is already taken. Ask your coach for another.',
  )
  expect(document.activeElement).toBe(controlOf('crewCode'))
  expect(statusLine()).toBe('The club refused the signup: 1 problem.')
})

test('editing the refused crew code takes the server error away', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Fill a taken crew code').click()
  })
  await pressJoin()
  await letServerAnswer()

  // Act
  await typeInto('crewCode', 'TERN')

  // Assert
  expect(summaryRows()).toEqual([])
})

test('Start again after a welcome brings back an empty form with the focus on the first field', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Fill a valid signup').click()
  })
  await pressJoin()
  await letServerAnswer()

  // Act
  await act(async () => {
    buttonNamed('Start again').click()
  })

  // Assert
  expect((controlOf('name') as HTMLInputElement).value).toBe('')
  expect(document.activeElement).toBe(controlOf('name'))
  expect(statusLine()).toBe('Form cleared.')
})
