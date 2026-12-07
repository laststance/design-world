// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import UndoLinks from './UndoLinks.tsx'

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
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<UndoLinks initialState={initialState} />)
  })
}

/**
 * Presses a button the way a mouse does: one click.
 *
 * @param name - The words the button shows or its name.
 * @throws When the page has no such button.
 */
async function press(name: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Lists the names in the workspaces list, not the trash.
 *
 * @returns The names, in order.
 */
function listedNames(): string[] {
  // The list stands after the row that holds the page's heading; a place that stands empty holds no name
  const list = container.querySelector('h1')?.parentElement?.nextElementSibling
  return Array.from(
    list?.querySelectorAll('li:not([aria-hidden]) > span:first-child') ?? [],
  ).map((name) => name.textContent)
}

/**
 * Reads the toast that is on screen: a toast that is going out is hidden from assistive technology and is no part of it.
 *
 * @returns Its text.
 */
function toastText(): string {
  return (
    container.querySelector('[role="status"] [data-kind]:not([aria-hidden])')
      ?.textContent ?? ''
  )
}

test('moving a workspace to the trash shows a toast that names it and offers Go to trash and Restore', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press('Move to trash: Orchard')

  // Assert
  expect(listedNames()).toEqual(['Lantern', 'Quarry', 'Meadow'])
  expect(toastText()).toContain('Orchard moved to the trash')
  expect(toastText()).toContain('Go to trash')
  expect(toastText()).toContain('Restore')
})

test('the focus goes to the row after the one that left, so that it never falls to the page body', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press('Move to trash: Orchard')

  // Assert
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Move to trash: Lantern',
  )
})

test('Restore puts the workspace back in its own place, changes the toast to a confirmation and moves the focus to the row', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press('Move to trash: Lantern')

  // Act
  await press('Restore')

  // Assert
  expect(listedNames()).toEqual(['Orchard', 'Lantern', 'Quarry', 'Meadow'])
  expect(toastText()).toContain('Lantern is back in the list')
  expect(toastText()).not.toContain('Restore')
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Move to trash: Lantern',
  )
})

test('Go to trash puts the focus on the trash heading and leaves the toast on screen', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press('Go to trash')

  // Assert
  expect(document.activeElement?.textContent).toBe('Trash (1)')
  expect(toastText()).toContain('Quarry moved to the trash')
})

test('the toast leaves by itself after ten seconds once messages are not held, and the trash keeps a Put back button', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press('Move to trash: Meadow')

  // Act
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_100)
  })

  // Assert
  expect(toastText()).toBe('')
  expect(container.textContent).toContain('Put back')
})

test('an empty trash says so beside its heading, where it adds no row, and the words go when a workspace is in it', async () => {
  // Arrange
  await drawSpecimen('closed')
  const trashRow = (): Element | null | undefined =>
    container.querySelector('#trash-heading')?.parentElement

  // Act
  const rowWhenEmpty = trashRow()?.textContent
  await press('Move to trash: Orchard')
  const rowWhenFilled = trashRow()?.textContent

  // Assert
  expect(rowWhenEmpty).toBe('Trash (0)The trash is empty.')
  expect(rowWhenFilled).toBe('Trash (1)')
})

test('a page whose four workspaces are all in the trash says so beside its own heading', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press('Move to trash: Orchard')
  await press('Move to trash: Lantern')
  await press('Move to trash: Quarry')
  await press('Move to trash: Meadow')

  // Assert
  expect(container.querySelector('h1')?.parentElement?.textContent).toBe(
    'WorkspacesAll are in the trash.',
  )
  expect(listedNames()).toEqual([])
})

test('a workspace in the trash leaves its place standing, so that the Move to trash of the next row stays where it was', async () => {
  // Arrange
  await drawSpecimen('closed')
  // The place a workspace's button stands at in the list, counted from the first
  const placeOf = (name: string): number => {
    const button = container.querySelector(
      `[aria-label="Move to trash: ${name}"]`,
    )
    return Array.from(button?.closest('ul')?.children ?? []).findIndex((item) =>
      item.contains(button),
    )
  }
  const before = placeOf('Lantern')

  // Act
  await press('Move to trash: Orchard')

  // Assert
  expect(before).toBe(1)
  expect(placeOf('Lantern')).toBe(1)
  expect(
    container
      .querySelector('li[data-place="orchard"]')
      ?.getAttribute('aria-hidden'),
  ).toBe('true')
})

test('a workspace that is put back takes its own place again', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press('Move to trash: Lantern')

  // Act
  await press('Put back: Lantern')

  // Assert
  expect(container.querySelector('li[data-place]')).toBeNull()
  expect(listedNames()).toEqual(['Orchard', 'Lantern', 'Quarry', 'Meadow'])
})
