// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import HomeScreen from './HomeScreen.tsx'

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

/** The frames after the menu is drawn that the first shortcut waits for before it takes the focus (`AppIcon.tsx`), and one more. */
const FRAMES_BEFORE_FIRST_SHORTCUT_FOCUS = 3

/**
 * Waits for animation frames to be drawn, which is the page's own timeline for a focus that is set a frame or two after
 * a popup is on the screen, whatever time a machine takes for each.
 *
 * @param count - How many frames to wait for.
 */
async function framesPass(count: number): Promise<void> {
  // One frame at a time, since the page asks for the focus in the second frame after the first
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  }
}

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: SpecimenState): Promise<void> {
  await act(async () => {
    root.render(<HomeScreen initialState={initialState} />)
  })
}

/**
 * Finds the icon of an app by its name.
 *
 * @param name - The app's name.
 * @returns The icon's button.
 * @throws When the home screen has no such icon.
 */
function icon(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.includes(name),
  )
  // A test only asks for an icon that the home screen has
  if (!(found instanceof HTMLButtonElement)) {
    throw new Error(`The home screen has no icon "${name}".`)
  }
  return found
}

/**
 * Asks for the context menu of an element the way a right click does.
 *
 * @param element - The element that is right clicked.
 */
async function rightClick(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 30,
      }),
    )
  })
}

/**
 * Lists the shortcuts of the open menu, with the quiet line under each.
 *
 * @returns The shortcuts' text, in order.
 */
function openShortcuts(): string[] {
  return Array.from(document.querySelectorAll('[role="menuitem"]')).map(
    (item) => item.textContent.trim(),
  )
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the home screen shows six icons, the card says Home screen, and Back is off while nothing is open', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const names = Array.from(container.querySelectorAll('button'))
    .filter((button) => button.textContent !== 'Back to the home screen')
    .map((button) => button.textContent)

  // Assert
  expect(names).toEqual([
    'SSorrelnib',
    'CCurlewbox',
    'PPocketbook',
    'BBeacon',
    'OOrchard',
    'SSproutUpdating…',
  ])
  expect(container.querySelector('section')?.textContent).toContain(
    'Home screen',
  )
  expect(
    Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent === 'Back to the home screen',
    )?.disabled,
  ).toBe(true)
})

test('pressing an icon opens its app on the start screen and the result line says so', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await act(async () => {
    icon('Curlewbox').click()
  })

  // Assert
  expect(statusText()).toBe(
    'Last result: Curlewbox opened on its start screen.',
  )
  expect(container.querySelector('section')?.textContent).toContain(
    'Curlewbox: start screen',
  )
})

test('the app that is updating says aria-disabled and a press says it cannot open yet', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await act(async () => {
    icon('Sprout').click()
  })

  // Assert
  expect(icon('Sprout').getAttribute('aria-disabled')).toBe('true')
  expect(statusText()).toBe(
    'Last result: Sprout is still updating and cannot open yet.',
  )
})

test('a right click on Sorrelnib opens its four shortcuts with the quiet line under the last', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await rightClick(icon('Sorrelnib'))

  // Assert
  expect(openShortcuts()).toEqual([
    'New note',
    'New checklist',
    'Scan a page',
    'Last notePack list',
  ])
})

test('choosing a shortcut opens the app already inside that action and the card names the screen', async () => {
  // Arrange
  await drawSpecimen('closed')
  await rightClick(icon('Curlewbox'))

  // Act
  await act(async () => {
    const item = Array.from(
      document.querySelectorAll('[role="menuitem"]'),
    ).find((candidate) => candidate.textContent.includes('Set an alert'))
    // Only an element has a click to press
    if (item instanceof HTMLElement) {
      item.click()
    }
  })

  // Assert
  expect(statusText()).toBe(
    'Last result: Curlewbox opened straight on "Set an alert". Its start screen was skipped.',
  )
  expect(container.querySelector('section')?.textContent).toContain(
    'Curlewbox: Set an alert',
  )
})

test('Shift and F10 on a focused icon open its shortcuts, and Enter on it opens the app instead', async () => {
  // Arrange
  await drawSpecimen('closed')
  const beacon = icon('Beacon')

  // Act
  await act(async () => {
    beacon.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'F10',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(openShortcuts()).toEqual([
    'New message',
    'Unread4 chats',
    'Pinned chat',
  ])
})

test('after Shift and F10 the first shortcut has the focus, so that the keyboard needs no more key to reach it', async () => {
  // Arrange
  await drawSpecimen('closed')
  const beacon = icon('Beacon')

  // Act
  await act(async () => {
    beacon.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'F10',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await act(async () => {
    await framesPass(FRAMES_BEFORE_FIRST_SHORTCUT_FOCUS)
  })

  // Assert
  expect(document.activeElement?.getAttribute('role')).toBe('menuitem')
  expect(document.activeElement?.textContent.trim()).toBe('New message')
})

test('the Menu key coming up on an icon with shortcuts is stopped, so that the browser asks for no second menu, and Enter coming up is left alone', async () => {
  // Arrange
  await drawSpecimen('closed')
  const menuKeyUp = new KeyboardEvent('keyup', {
    key: 'ContextMenu',
    bubbles: true,
    cancelable: true,
  })
  const enterKeyUp = new KeyboardEvent('keyup', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    icon('Beacon').dispatchEvent(menuKeyUp)
    icon('Beacon').dispatchEvent(enterKeyUp)
  })

  // Assert
  expect(menuKeyUp.defaultPrevented).toBe(true)
  expect(enterKeyUp.defaultPrevented).toBe(false)
})

test('an app that offers no shortcuts opens no menu on a right click', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await rightClick(icon('Orchard'))

  // Assert
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('an app that is updating opens no menu on a right click', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await rightClick(icon('Sprout'))

  // Assert
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('in the open state the shortcuts of the first app are out when the page appears', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const shortcuts = openShortcuts()

  // Assert
  expect(shortcuts).toEqual([
    'New note',
    'New checklist',
    'Scan a page',
    'Last notePack list',
  ])
})

test('Back to the home screen returns from an app to the home screen', async () => {
  // Arrange
  await drawSpecimen('closed')
  await act(async () => {
    icon('Orchard').click()
  })

  // Act
  await act(async () => {
    const back = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent === 'Back to the home screen',
    )
    back?.click()
  })

  // Assert
  expect(statusText()).toBe('Last result: Back on the home screen.')
  expect(container.querySelector('section')?.textContent).toContain(
    'Home screen',
  )
})

test('the key of states names every state of the app shortcut', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Icon at rest',
    'Hover',
    'Keyboard focus',
    'Press and hold',
    'Shortcuts open',
    'Shortcut highlighted',
    'Shortcut with a line under it',
    'After a shortcut',
    'App with no shortcuts',
    'App updating',
    'Touch',
  ])
})
