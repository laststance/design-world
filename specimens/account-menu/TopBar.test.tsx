// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TopBar from './TopBar.tsx'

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
    root.render(<TopBar />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element | null | undefined): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
  })
}

/**
 * Finds the avatar button, which is named after the person.
 *
 * @returns The button, or `null` when the person is signed out.
 */
function avatar(): HTMLButtonElement | null {
  return (
    Array.from(container.querySelectorAll('button')).find((candidate) =>
      candidate.textContent.includes('account menu'),
    ) ?? null
  )
}

/**
 * Finds an item of the open menu by the words it shows.
 *
 * @param name - The item's label.
 * @returns The item, or `undefined` when the menu is closed.
 */
function itemNamed(name: string): Element | undefined {
  return Array.from(document.querySelectorAll('[role="menuitem"]')).find(
    (item) => item.textContent.trim() === name,
  )
}

test('the avatar is a button named after the person that says it opens a menu, and the menu starts closed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const button = avatar()

  // Assert
  expect(button?.textContent).toContain('Riley Example, account menu')
  expect(button?.getAttribute('aria-haspopup')).toBe('menu')
  expect(button?.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('hovering the avatar opens nothing, because the menu opens on a click', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    avatar()?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    avatar()?.dispatchEvent(new MouseEvent('mouseenter'))
  })

  // Assert
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('pressing the avatar opens a panel with the name and address as plain text, then three places and Sign out last', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(avatar())

  // Assert
  expect(
    document.querySelector('[role="group"]')?.getAttribute('aria-labelledby'),
  ).not.toBeNull()
  expect(document.querySelector('[role="group"]')?.textContent).toContain(
    'Riley Example',
  )
  expect(document.querySelector('[role="group"]')?.textContent).toContain(
    'riley@example.com',
  )
  expect(
    Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
      item.textContent.trim(),
    ),
  ).toEqual(['Profile', 'Settings', 'Help centre', 'Sign out'])
})

test('choosing Settings says it would open and keeps the avatar', async () => {
  // Arrange
  await drawSpecimen()
  await press(avatar())

  // Act
  await press(itemNamed('Settings'))

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: Settings would open here.',
  )
  expect(avatar()).not.toBeNull()
})

test('Sign out replaces the avatar with a Sign in button, and Sign in brings the avatar back', async () => {
  // Arrange
  await drawSpecimen()
  await press(avatar())

  // Act
  await press(itemNamed('Sign out'))
  const signInButton = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === 'Sign in',
  )
  const avatarWhileSignedOut = avatar()
  await press(signInButton)

  // Assert
  expect(signInButton).toBeDefined()
  expect(avatarWhileSignedOut).toBeNull()
  expect(avatar()).not.toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: Signed in as Riley Example. The avatar is back.',
  )
})

test('the key of states names every state of the account menu, including the header and the signed out state', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Open',
    'Header',
    'Item highlighted',
    'Signed out',
    'Touch',
  ])
})
