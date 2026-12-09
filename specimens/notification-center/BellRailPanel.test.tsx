// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import BellRailPanel from './BellRailPanel.tsx'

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
 * Draws the specimen in a state and waits until it is on the page, popups included.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<BellRailPanel initialState={initialState} />)
  })
}

/**
 * Finds a button by its name or its words.
 *
 * @param name - The name or the words.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      candidate.textContent.trim() === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the first element that matches a selector in the document.
 *
 * @param selector - The selector.
 * @returns The element.
 * @throws When the page has none.
 */
function elementMatching(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector)
  // An element the page does not have is a mistake of the test
  if (element === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return element
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element.
 */
async function press(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.click()
  })
}

/**
 * Counts the rows of the notification list.
 *
 * @returns The number of rows.
 */
function rowCount(): number {
  return document.querySelectorAll('[role="dialog"] ul > li').length
}

test('the open state shows the panel with eight rows, and the bell says three are unread and that its panel is open', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const bell = buttonNamed('Notifications, 3 unread')

  // Assert
  expect(rowCount()).toBe(8)
  expect(bell.getAttribute('aria-expanded')).toBe('true')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    'Notifications',
  )
})

test('the panel is drawn inside the app window, not at the end of the page', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const panel = document.querySelector('[role="dialog"]')

  // Assert
  expect(container.contains(panel)).toBe(true)
})

test('Mark all as read clears the unread count from the bell name and says so on the page', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Mark all as read'))

  // Assert
  expect(buttonNamed('Notifications').getAttribute('aria-expanded')).toBe(
    'true',
  )
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Every notice is marked as read.',
  )
})

test('a removal control takes its row out of the list', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Remove: Export to CSV finished'))

  // Assert
  expect(rowCount()).toBe(7)
})

test('saving the settings with comments off shortens the list and leaves the panel open under the closed dialog', async () => {
  // Arrange
  await drawSpecimen('open')
  await press(buttonNamed('Notification settings'))
  const comments = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ).find((box) => box.closest('label')?.textContent === 'Comments')

  // Act
  await press(comments ?? elementMatching('input[type="checkbox"]'))
  await press(buttonNamed('Save'))

  // Assert
  expect(rowCount()).toBe(5)
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    'Notifications',
  )
})

test('with every notice removed the list says the reader is all caught up and can bring the samples back', async () => {
  // Arrange
  await drawSpecimen('open')
  // Every row is removed in turn, the first one left each time
  for (const row of Array.from({ length: 8 })) {
    void row
    await press(
      elementMatching('[role="dialog"] ul > li button[aria-label^="Remove"]'),
    )
  }
  const wasEmpty = document.querySelector('[role="dialog"]')?.textContent

  // Act
  await press(buttonNamed('Show the samples again'))

  // Assert
  expect(wasEmpty).toContain('You are all caught up.')
  expect(rowCount()).toBe(8)
})

test('Escape pressed on a header control closes the panel even though that control has a tooltip', async () => {
  // Arrange
  await drawSpecimen('open')
  const control = buttonNamed('Mark all as read')

  // Act
  await act(async () => {
    control.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

test('removing a row puts the focus on the row after it, so that it never falls to the page body and closes the panel', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Remove: Weekly summary is ready'))

  // Assert
  expect(document.activeElement?.id).toBe('notice-row-launch')
  expect(rowCount()).toBe(7)
})

test('removing the last row left puts the focus on the panel itself', async () => {
  // Arrange
  await drawSpecimen('open')
  // Every row is removed in turn, the first one left each time
  for (const row of Array.from({ length: 7 })) {
    void row
    await press(
      elementMatching('[role="dialog"] ul > li button[aria-label^="Remove"]'),
    )
  }

  // Act
  await press(buttonNamed('Remove: Mention in Reading list'))

  // Assert
  expect(document.activeElement).toBe(document.querySelector('[role="dialog"]'))
})

test('opening Notification settings layers the dialog and backdrop above the bell panel, and Cancel leaves the panel open', async () => {
  // Arrange
  await drawSpecimen('open')
  const panelPositioner = document
    .querySelector('[role="dialog"]')
    ?.closest('[class*="z-"]')

  // Act
  await press(buttonNamed('Notification settings'))
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'))
  const settingsDialog = dialogs.find((dialog) =>
    dialog.textContent.includes('Choose what rings the bell'),
  )
  const backdrop = document.querySelector('[role="presentation"].fixed.inset-0')
  await press(buttonNamed('Cancel'))

  // Assert
  expect(panelPositioner?.className).toContain('z-20')
  expect(backdrop?.className).toContain('z-40')
  expect(settingsDialog?.className).toContain('z-50')
  expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    'Notifications',
  )
})

test('Escape dispatched inside the panel while Notification settings is open closes the dialog without dismissing the panel', async () => {
  // Arrange
  await drawSpecimen('open')
  const trigger = buttonNamed('Notification settings')
  await press(trigger)

  // Act
  await act(async () => {
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'))
  expect(dialogs).toHaveLength(1)
  expect(dialogs[0]?.textContent).toContain('Notifications')
})
