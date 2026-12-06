// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import NamePhraseConfirm from './NamePhraseConfirm.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<NamePhraseConfirm initialState={initialState} />)
  })
}

/**
 * Finds the open dialog.
 *
 * @returns The dialog, or `null` while none is open.
 */
function openDialog(): HTMLElement | null {
  return document.querySelector('[role="alertdialog"]')
}

/**
 * Types into a field of the dialog the way a person does: the value changes and an input event follows.
 *
 * @param id - The field's id.
 * @param text - What the field holds afterwards.
 * @throws When the dialog has no such field.
 */
async function typeInto(id: string, text: string): Promise<void> {
  const field = document.getElementById(id)
  // A field the dialog does not have is a mistake of the test
  if (!(field instanceof HTMLInputElement)) {
    throw new Error(`The dialog has no field ${id}.`)
  }
  await act(async () => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setValue?.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Finds a button of the open dialog by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When the dialog has no button with the words.
 */
function dialogButton(name: string): HTMLButtonElement {
  const button = Array.from(
    openDialog()?.querySelectorAll('button') ?? [],
  ).find((candidate) => candidate.textContent.trim() === name)
  // A name the dialog does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The dialog has no button named ${name}.`)
  }
  return button
}

/**
 * Types both exact answers.
 */
async function typeBoth(): Promise<void> {
  await typeInto('confirm-project-name', 'ledger-notes')
  await typeInto('confirm-phrase', 'delete my project')
}

test('opens with Delete marked off and a line that says what turns it on', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const button = dialogButton('Delete project')
  const line = document.getElementById('confirm-gate-line')?.textContent

  // Assert
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(line).toBe(
    'Delete stays off until the name and the phrase are both typed exactly.',
  )
})

test('turns Delete on once both fields are exact', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await typeBoth()

  // Assert
  expect(
    dialogButton('Delete project').getAttribute('aria-disabled'),
  ).toBeNull()
})

test('keeps what was typed and says Deleting while the work runs, then closes with a notice', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeBoth()

  // Act
  await act(async () => {
    dialogButton('Delete project').click()
  })
  const busyWhileWorking = dialogButton('Deleting').getAttribute('aria-busy')
  const nameField = document.getElementById('confirm-project-name')
  const keptName = nameField instanceof HTMLInputElement ? nameField.value : ''
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(busyWhileWorking).toBe('true')
  expect(keptName).toBe('ledger-notes')
  expect(openDialog()).toBeNull()
  expect(container.textContent).toContain('ledger-notes was deleted.')
})

test('stays open with everything typed and a message when the switch made the delete fail', async () => {
  // Arrange
  await drawSpecimen('closed')
  const switchBox = container.querySelector('input[type="checkbox"]')
  await act(async () => {
    // The switch is a check box on the page, pressed once
    if (switchBox instanceof HTMLElement) {
      switchBox.click()
    }
  })
  await act(async () => {
    container
      .querySelector<HTMLButtonElement>('#delete-project-trigger')
      ?.click()
  })
  await typeBoth()

  // Act
  await act(async () => {
    dialogButton('Delete project').click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1300)
  })

  // Assert
  const alert = openDialog()?.querySelector('[role="alert"]')?.textContent
  expect(alert).toBe(
    'Could not delete ledger-notes. Nothing was removed, and what you typed is still here. Press Delete to try again.',
  )
  const keptPhrase = document.getElementById('confirm-phrase')
  expect(keptPhrase instanceof HTMLInputElement && keptPhrase.value).toBe(
    'delete my project',
  )
})

test('does nothing when Delete is pressed with the gate not met', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeInto('confirm-project-name', 'ledger-notes')

  // Act
  await act(async () => {
    dialogButton('Delete project').click()
  })

  // Assert
  expect(dialogButton('Delete project').getAttribute('aria-busy')).toBe('false')
})
