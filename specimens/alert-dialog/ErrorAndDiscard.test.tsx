// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ErrorAndDiscard from './ErrorAndDiscard.tsx'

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
    root.render(<ErrorAndDiscard initialState={initialState} />)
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
 * Finds a button by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button shows the words.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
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
 * Reads the status line of the page, which says the last answer.
 *
 * @returns Its text.
 */
function lastAnswer(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the closed state shows three openers and no dialog', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const openers = Array.from(container.querySelectorAll('ul button')).map(
    (button) => button.textContent.trim(),
  )

  // Assert
  expect(openers).toEqual(['Sync notes', 'Close draft', 'Import a file'])
  expect(openDialog()).toBeNull()
})

test('the open state shows the discard question as an alert dialog named by its title and described by its words', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const dialog = openDialog()
  const titleId = dialog?.getAttribute('aria-labelledby') ?? ''
  const descriptionId = dialog?.getAttribute('aria-describedby') ?? ''

  // Assert
  expect(dialog).not.toBeNull()
  expect(document.getElementById(titleId)?.textContent).toBe(
    'Discard this draft?',
  )
  expect(document.getElementById(descriptionId)?.textContent).toBe(
    'Trip ideas has 214 unsaved words. If you discard it, they cannot be brought back.',
  )
})

test('pressing Sync notes raises the error with one button, and Got it closes it and says it was acknowledged', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(buttonNamed('Sync notes'))
  const buttons = Array.from(
    openDialog()?.querySelectorAll('button') ?? [],
  ).map((button) => button.textContent.trim())
  await press(buttonNamed('Got it'))

  // Assert
  expect(buttons).toEqual(['Got it'])
  expect(openDialog()).toBeNull()
  expect(lastAnswer()).toContain('Sync stopped: acknowledged with Got it.')
})

test('Keep editing closes the discard question and the status line says the draft was kept', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Keep editing'))

  // Assert
  expect(openDialog()).toBeNull()
  expect(lastAnswer()).toContain('Draft kept: Keep editing was chosen.')
})

test('a press on the dimmed page leaves the dialog open, rings it and says so inside it', async () => {
  // Arrange
  await drawSpecimen('open')
  const backdrop = document.querySelector('[data-open][class*="bg-black"]')

  // Act
  await act(async () => {
    backdrop?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(openDialog()).not.toBeNull()
  expect(openDialog()?.hasAttribute('data-nudged')).toBe(true)
  expect(openDialog()?.querySelector('[role="status"]')?.textContent).toBe(
    'A press outside does not close this dialog. Choose one of the answers.',
  )
})

test('Discard draft dims both buttons while it works, and when the work ends the dialog closes and the status line says the draft was discarded', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Discard draft'))
  const whileWorking = [
    buttonNamed('Keep editing').getAttribute('aria-disabled'),
    buttonNamed('Discarding…').getAttribute('aria-disabled'),
  ]
  await press(buttonNamed('Keep editing'))
  const stillOpenAfterSafePress = openDialog() !== null
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200)
  })
  // The dialog leaves the page once its closing has been seen through, which takes a few more frames
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(whileWorking).toEqual(['true', 'true'])
  expect(stillOpenAfterSafePress).toBe(true)
  expect(openDialog()).toBeNull()
  expect(lastAnswer()).toContain('Draft discarded: 214 words were removed.')
})
