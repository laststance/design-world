// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ProjectDetails from './ProjectDetails.tsx'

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
    root.render(<ProjectDetails />)
  })
}

/**
 * Finds the row of one value.
 *
 * @param noun - What the value is called in a sentence: `project name` or `note`.
 * @returns The row.
 * @throws When the page has no such row.
 */
function rowOf(noun: string): HTMLElement {
  const row = container.querySelector<HTMLElement>(`[data-row="${noun}"]`)
  // A row the page does not have is a mistake of the test
  if (row === null) {
    throw new Error(`The page has no row ${noun}.`)
  }
  return row
}

/**
 * Finds the read view button of a row.
 *
 * @param noun - The row's value.
 * @returns The button.
 * @throws When the row is not showing its read view.
 */
function readButtonOf(noun: string): HTMLButtonElement {
  const button = rowOf(noun).querySelector<HTMLButtonElement>(
    'button[aria-labelledby]',
  )
  // A row that is open has no read button
  if (button === null) {
    throw new Error(`The row ${noun} shows no read view.`)
  }
  return button
}

/**
 * Finds the input of a row that is open.
 *
 * @param noun - The row's value.
 * @returns The input.
 * @throws When the row is not open.
 */
function inputOf(noun: string): HTMLInputElement {
  const input = rowOf(noun).querySelector('input')
  // A row that is not open has no input
  if (input === null) {
    throw new Error(`The row ${noun} is not open.`)
  }
  return input
}

/**
 * Types a text into the input of a row the way a browser does, so that React sees the change.
 *
 * @param noun - The row's value.
 * @param text - What the input holds after the change.
 */
async function typeInto(noun: string, text: string): Promise<void> {
  const input = inputOf(noun)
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
 * Presses a key on the focused element of a row.
 *
 * @param target - The element that holds the focus.
 * @param key - The key's name.
 */
async function pressKey(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Lets the made-up server answer, and the Saved mark go.
 *
 * @param milliseconds - How long to let the clock run.
 */
async function letTimePass(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/**
 * Reads the status line of a row.
 *
 * @param noun - The row's value.
 * @returns The line's text.
 */
function statusOf(noun: string): string {
  return rowOf(noun).querySelector('[role="status"]')?.textContent ?? ''
}

test('a click on the value opens an input that holds the value, has the focus and shows Save and Cancel', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    readButtonOf('project name').click()
  })

  // Assert
  const input = inputOf('project name')
  expect(input.value).toBe('Harbour Cup regatta')
  expect(document.activeElement).toBe(input)
  expect(rowOf('project name').textContent).toContain('Save')
  expect(rowOf('project name').textContent).toContain('Cancel')
  expect(statusOf('project name')).toBe('Editing the project name.')
})

test('F2 on the value opens the input as a click does', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressKey(readButtonOf('project name'), 'F2')

  // Assert
  expect(inputOf('project name').value).toBe('Harbour Cup regatta')
})

test('Enter saves a changed value: the input shows Saving, then the row shows the new value with a Saved mark and the focus on it', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'Harbour Cup 2027')

  // Act
  await pressKey(inputOf('project name'), 'Enter')
  const readOnlyWhileSaving = inputOf('project name').readOnly
  const statusWhileSaving = statusOf('project name')
  await letTimePass(900)

  // Assert
  expect(readOnlyWhileSaving).toBe(true)
  expect(statusWhileSaving).toBe('Saving…')
  const button = readButtonOf('project name')
  expect(button.textContent).toContain('Harbour Cup 2027')
  expect(button.textContent).toContain('Saved')
  expect(document.activeElement).toBe(button)
  expect(statusOf('project name')).toBe('The project name is saved.')
})

test('while a value saves, the row says Saving once, in its status line, and Save turns a spinner where its check stood', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'Harbour Cup 2027')

  // Act
  await pressKey(inputOf('project name'), 'Enter')

  // Assert
  const rowText = rowOf('project name').textContent
  expect(rowText.split('Saving…')).toHaveLength(2)
  expect(statusOf('project name')).toBe('Saving…')
  const save = Array.from(
    rowOf('project name').querySelectorAll('button'),
  ).find((button) => button.textContent.trim() === 'Save')
  expect(save?.querySelector('svg')?.getAttribute('class')).toContain(
    'animate-spin',
  )
})

test('the Saved mark goes after a few seconds and the value stays', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'Harbour Cup 2027')
  await pressKey(inputOf('project name'), 'Enter')
  await letTimePass(900)

  // Act
  await letTimePass(2500)

  // Assert
  expect(readButtonOf('project name').textContent).not.toContain('Saved')
  expect(readButtonOf('project name').textContent).toContain('Harbour Cup 2027')
})

test('Escape throws the draft away, brings back the old value and returns the focus to it', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'Something else')

  // Act
  await pressKey(inputOf('project name'), 'Escape')

  // Assert
  const button = readButtonOf('project name')
  expect(button.textContent).toContain('Harbour Cup regatta')
  expect(document.activeElement).toBe(button)
  expect(statusOf('project name')).toBe('Edit cancelled. Nothing changed.')
})

test('an empty project name stays open with an error line, marks the input invalid and saves nothing', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', '')

  // Act
  await pressKey(inputOf('project name'), 'Enter')

  // Assert
  expect(inputOf('project name').getAttribute('aria-invalid')).toBe('true')
  expect(rowOf('project name').textContent).toContain(
    'Error: Enter a project name. It cannot be empty.',
  )
  expect(document.activeElement).toBe(inputOf('project name'))
})

test('an error stands in the hint place as a polite live line that describes the input, and the status line still says the edit goes on', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', '')

  // Act
  await pressKey(inputOf('project name'), 'Enter')

  // Assert
  const describedBy = inputOf('project name').getAttribute('aria-describedby')
  const errorLine = container.querySelector(`[id="${describedBy ?? ''}"]`)
  expect(errorLine?.textContent).toBe(
    'Error: Enter a project name. It cannot be empty.',
  )
  expect(errorLine?.closest('[aria-live]')?.getAttribute('aria-live')).toBe(
    'polite',
  )
  expect(statusOf('project name')).toBe('Editing the project name.')
  expect(
    rowOf('project name').textContent.split('Enter a project name'),
  ).toHaveLength(2)
})

test('leaving the input saves the change and leaves the focus where the reader put it', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'Harbour Cup 2027')

  // Act
  await act(async () => {
    inputOf('project name').blur()
  })
  const statusAfterBlur = statusOf('project name')
  await letTimePass(900)

  // Assert
  expect(statusAfterBlur).toBe('Saving…')
  expect(readButtonOf('project name').textContent).toContain('Harbour Cup 2027')
  expect(document.activeElement).not.toBe(readButtonOf('project name'))
})

test('the Save and Cancel buttons keep and throw away the change', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('note').click()
  })
  await typeInto('note', 'Bring the spare oars')

  // Act
  const save = Array.from(rowOf('note').querySelectorAll('button')).find(
    (button) => button.textContent.trim() === 'Save',
  )
  await act(async () => {
    save?.click()
  })
  await letTimePass(900)
  await act(async () => {
    readButtonOf('note').click()
  })
  await typeInto('note', 'Never mind')
  const cancel = Array.from(rowOf('note').querySelectorAll('button')).find(
    (button) => button.textContent.trim() === 'Cancel',
  )
  await act(async () => {
    cancel?.click()
  })

  // Assert
  expect(readButtonOf('note').textContent).toContain('Bring the spare oars')
})

test('an empty optional value shows its call to action and may be saved empty', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const emptyNoteText = readButtonOf('note').textContent

  // Assert
  expect(emptyNoteText).toContain('Add a note')
  expect(readButtonOf('note').hasAttribute('data-empty')).toBe(true)
})

test('a value past its length is refused with a sentence and stays open', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })
  await typeInto('project name', 'a'.repeat(41))

  // Act
  await pressKey(inputOf('project name'), 'Enter')

  // Assert
  expect(rowOf('project name').textContent).toContain(
    'Error: Keep the project name to 40 characters or fewer.',
  )
})

test('an edit that changes nothing saves nothing and says so', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    readButtonOf('project name').click()
  })

  // Act
  await pressKey(inputOf('project name'), 'Enter')

  // Assert
  expect(statusOf('project name')).toBe('No change to the project name.')
  expect(readButtonOf('project name').textContent).not.toContain('Saved')
})
