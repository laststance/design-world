// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ProjectSettings from './ProjectSettings.tsx'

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
  vi.useRealTimers()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<ProjectSettings initialState={initialState} />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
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
 * Finds a button of the page by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button of the page shows the words.
 */
function openerNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('ul button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the page does not have is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Finds a button of the open dialog by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When the dialog has no button with the words.
 */
function dialogButtonNamed(name: string): HTMLButtonElement {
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
 * Types into the name field the way a person does: the value changes and an input event follows.
 *
 * @param text - What the field holds afterwards.
 */
async function typeName(text: string): Promise<void> {
  const field = openDialog()?.querySelector('input[type="text"]')
  // The field is part of the delete confirmation
  if (!(field instanceof HTMLInputElement)) {
    throw new Error('The dialog has no name field.')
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
 * Reads the status line of the page, which says the last result.
 *
 * @returns Its text.
 */
function lastResult(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the closed state shows the three project actions and no dialog', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const openers = Array.from(container.querySelectorAll('ul button')).map(
    (button) => button.textContent.trim(),
  )

  // Assert
  expect(openers).toEqual([
    'Transfer ownership',
    'Remove all members',
    'Delete project',
  ])
  expect(openDialog()).toBeNull()
})

test('the open state asks to delete the project with a name field, and the confirm is off', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const dialog = openDialog()
  const labelText = dialog?.querySelector('label')?.textContent
  const confirm = dialogButtonNamed('Delete project')

  // Assert
  expect(dialog?.textContent).toContain('Delete Ploverpip Notes?')
  expect(labelText).toBe('Type ploverpip-notes to confirm')
  expect(confirm.getAttribute('aria-disabled')).toBe('true')
  expect(confirm.getAttribute('aria-describedby')).not.toBeNull()
})

test('a press on the confirm before the name is typed starts no work and keeps the dialog as it was', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeName('ploverpip')

  // Act
  await press(dialogButtonNamed('Delete project'))

  // Assert
  expect(openDialog()).not.toBeNull()
  expect(openDialog()?.querySelector('[aria-busy="true"]')).toBeNull()
  expect(dialogButtonNamed('Delete project').textContent).toBe('Delete project')
})

test('typing the whole name turns the confirm on, marks the field and says so in a live region', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await typeName('ploverpip-notes')
  const confirm = dialogButtonNamed('Delete project')
  const field = openDialog()?.querySelector('input[type="text"]')

  // Assert
  expect(confirm.hasAttribute('aria-disabled')).toBe(false)
  expect(field?.hasAttribute('data-matched')).toBe(true)
  expect(openDialog()?.textContent).toContain(
    'The name matches. Delete project is on.',
  )
})

test('pressing the confirm after the name matches shows Deleting, and when the work ends the dialog closes and a line says the project was deleted', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen('open')
  await typeName('ploverpip-notes')

  // Act
  await press(dialogButtonNamed('Delete project'))
  const whileWorking = [
    dialogButtonNamed('Keep project').getAttribute('aria-disabled'),
    dialogButtonNamed('Deleting…').getAttribute('aria-disabled'),
  ]
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(whileWorking).toEqual(['true', 'true'])
  expect(openDialog()).toBeNull()
  expect(lastResult()).toContain('Ploverpip Notes was deleted.')
})

test('Transfer ownership asks plainly with its confirm on at once, and confirming says the ownership moved', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen('closed')

  // Act
  await press(openerNamed('Transfer ownership'))
  const confirm = dialogButtonNamed('Transfer ownership')
  const startedOn = confirm.hasAttribute('aria-disabled')
  await press(confirm)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(startedOn).toBe(false)
  expect(openDialog()).toBeNull()
  expect(lastResult()).toContain(
    'Ownership of Ploverpip Notes moved to Alex Sample.',
  )
})

test('Remove all members keeps its confirm off until the box is ticked, and ticking turns it on', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(openerNamed('Remove all members'))
  const box = openDialog()?.querySelector('input[type="checkbox"]')
  const offBefore =
    dialogButtonNamed('Remove 6 members').getAttribute('aria-disabled')

  // Act
  await press(box ?? container)

  // Assert
  expect(offBefore).toBe('true')
  expect(
    dialogButtonNamed('Remove 6 members').hasAttribute('aria-disabled'),
  ).toBe(false)
  expect(openDialog()?.textContent).toContain(
    'The box is ticked. Remove 6 members is on.',
  )
})

test('Keep project closes the delete confirmation and the status line says nothing changed', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(dialogButtonNamed('Keep project'))

  // Assert
  expect(openDialog()).toBeNull()
  expect(lastResult()).toContain('Nothing changed: Ploverpip Notes was kept.')
})
