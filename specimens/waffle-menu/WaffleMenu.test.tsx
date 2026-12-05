// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import WaffleMenu from './WaffleMenu.tsx'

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
 * Draws the page and waits until it is on the screen.
 *
 * @param initialState - The state the specimen starts in.
 * @returns Nothing: the page is in `container`.
 */
async function drawPage(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<WaffleMenu initialState={initialState} />)
  })
}

/**
 * Lets the timers and the focus work of the popover run.
 *
 * @param milliseconds - How long to wait.
 * @returns Nothing.
 */
async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

/**
 * Finds the Apps button.
 *
 * @returns The button.
 * @throws When the page has none.
 */
function appsButton(): HTMLElement {
  const button = document.querySelector<HTMLElement>('[aria-label="Apps"]')
  // A page without the button is a mistake the test must show
  if (button === null) {
    throw new Error('The page has no Apps button.')
  }
  return button
}

/**
 * Finds a tile of the panel by its app's id.
 *
 * @param appId - The app's id.
 * @returns The tile's button.
 * @throws When the panel has no such tile.
 */
function tile(appId: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`[data-tile="${appId}"]`)
  // A tile the panel lacks is a mistake the test must show
  if (found === null) {
    throw new Error(`The panel has no tile of ${appId}.`)
  }
  return found
}

/**
 * Presses a key on an element, and tells whether the page kept its own use of the key.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @param modifiers - Modifier keys held down.
 * @returns Whether the grid took the key: it prevented the default.
 */
function pressKey(
  element: HTMLElement,
  key: string,
  modifiers: KeyboardEventInit = {},
): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Opens the panel by pressing the Apps button, and waits for the popover to settle.
 *
 * @returns Nothing: the panel is open.
 */
async function openPanel(): Promise<void> {
  await act(async () => {
    appsButton().click()
  })
  await wait(50)
}

/**
 * Reads the name of the page's state from the status panel.
 *
 * @returns The state's name.
 */
function phaseName(): string {
  return container.querySelector('[data-waffle-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Picks a choice of the network switch.
 *
 * @param label - The words of the choice.
 * @returns Nothing: the choice is on.
 * @throws When the switch has no such choice.
 */
async function pickNetwork(label: string): Promise<void> {
  const choice = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((radio) => radio.textContent === label)
  // A choice the switch lacks is a mistake the test must show
  if (choice === undefined) {
    throw new Error(`The switch has no choice ${label}.`)
  }
  await act(async () => {
    choice.click()
  })
}

test('the page starts with the Apps button closed, no panel on the page, and the state named Closed', async () => {
  // Arrange
  // Act
  await drawPage('closed')

  // Assert
  expect(appsButton().getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(phaseName()).toBe('Closed')
  expect(statusText()).toBe('Press the Apps button to open the panel.')
})

test('pressing the Apps button opens a panel of nine tiles, says the button is expanded, and names the state Open', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await openPanel()

  // Assert
  const names = Array.from(
    document.querySelectorAll('[data-tile]'),
    (found) => found.textContent,
  )
  expect(names).toEqual([
    'NotesCurrent',
    'Calendar',
    'Files',
    'Chat',
    'Tables',
    'Forms',
    'Tasks',
    'Photos',
    'VaultLocked',
  ])
  expect(appsButton().getAttribute('aria-expanded')).toBe('true')
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(phaseName()).toBe('Open')
  expect(statusText()).toBe('Apps panel open.')
})

test('a page that starts open shows the panel at once and says so', async () => {
  // Arrange
  // Act
  await drawPage('open')
  await wait(50)

  // Assert
  expect(document.querySelectorAll('[data-tile]')).toHaveLength(9)
  expect(phaseName()).toBe('Open')
  expect(statusText()).toBe('Apps panel open.')
})

test('the current app is marked aria-current, and the locked app is aria-disabled but still a button the keyboard reaches', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await openPanel()

  // Assert
  expect(tile('notes').getAttribute('aria-current')).toBe('true')
  expect(tile('calendar').getAttribute('aria-current')).toBeNull()
  expect(tile('vault').getAttribute('aria-disabled')).toBe('true')
  expect(tile('vault').tagName).toBe('BUTTON')
  expect(tile('vault').hasAttribute('disabled')).toBe(false)
})

test('the first tile takes the focus when the panel opens, and it is the only Tab stop of the grid', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await openPanel()

  // Assert
  expect(document.activeElement).toBe(tile('notes'))
  const tabStops = Array.from(
    document.querySelectorAll<HTMLElement>('[data-tile]'),
  )
    .filter((found) => found.tabIndex === 0)
    .map((found) => found.dataset.tile)
  expect(tabStops).toEqual(['notes'])
})

test('the arrow keys move the focus over the grid, one tile or one row at a time, and the Tab stop goes with it', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  const tookRight = pressKey(tile('notes'), 'ArrowRight')
  const afterRight = document.activeElement
  pressKey(tile('calendar'), 'ArrowDown')
  const afterDown = document.activeElement
  pressKey(tile('tables'), 'ArrowLeft')
  const afterLeft = document.activeElement
  pressKey(tile('chat'), 'ArrowUp')
  const afterUp = document.activeElement

  // Assert
  expect(tookRight).toBe(true)
  expect(afterRight).toBe(tile('calendar'))
  expect(afterDown).toBe(tile('tables'))
  expect(afterLeft).toBe(tile('chat'))
  expect(afterUp).toBe(tile('notes'))
  expect(tile('notes').tabIndex).toBe(0)
  expect(tile('calendar').tabIndex).toBe(-1)
})

test('Home and End jump to the first and the last tile', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  pressKey(tile('notes'), 'End')
  const afterEnd = document.activeElement
  pressKey(tile('vault'), 'Home')
  const afterHome = document.activeElement

  // Assert
  expect(afterEnd).toBe(tile('vault'))
  expect(afterHome).toBe(tile('notes'))
})

test('a key the grid does not take, and an arrow key held with a modifier, are left to the browser', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  const tookLetter = pressKey(tile('notes'), 'a')
  const tookAltArrow = pressKey(tile('notes'), 'ArrowRight', { altKey: true })
  const tookControlArrow = pressKey(tile('notes'), 'ArrowRight', {
    ctrlKey: true,
  })
  const tookMetaArrow = pressKey(tile('notes'), 'ArrowRight', { metaKey: true })

  // Assert
  expect(tookLetter).toBe(false)
  expect(tookAltArrow).toBe(false)
  expect(tookControlArrow).toBe(false)
  expect(tookMetaArrow).toBe(false)
  expect(document.activeElement).toBe(tile('notes'))
})

test('a key pressed in the panel outside every tile is left to the page', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()
  const grid = tile('notes').closest('ul')

  // Act
  const tookKey = pressKey(grid ?? document.body, 'ArrowRight')

  // Assert
  expect(tookKey).toBe(false)
})

test('pressing a tile opens that app: the title changes, the panel closes and the live region says so', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  await act(async () => {
    tile('calendar').click()
  })
  await wait(50)

  // Assert
  expect(container.querySelector('h1')?.textContent).toBe('Calendar')
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(statusText()).toBe('Opened Calendar.')
  expect(phaseName()).toBe('Closed')
})

test('pressing the tile of the locked app says it is locked and keeps the panel open on the same app', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  await act(async () => {
    tile('vault').click()
  })

  // Assert
  expect(statusText()).toBe('Vault is locked. Ask an administrator for access.')
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(container.querySelector('h1')?.textContent).toBe('Notes')
})

test('Escape closes the panel, says so, and puts the focus back on the Apps button', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  pressKey(tile('notes'), 'Escape')
  await wait(50)

  // Assert
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(statusText()).toBe('Apps panel closed.')
  expect(document.activeElement).toBe(appsButton())
})

test('pressing the Apps button again closes the panel', async () => {
  // Arrange
  await drawPage('closed')
  await openPanel()

  // Act
  await act(async () => {
    appsButton().click()
  })
  await wait(50)

  // Assert
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(appsButton().getAttribute('aria-expanded')).toBe('false')
})

test('on a slow network the panel shows placeholders and says it is loading, and the tiles arrive 1.2 seconds later with the focus on the first', async () => {
  // Arrange
  await drawPage('closed')
  await pickNetwork('Slow network')
  vi.useFakeTimers()

  // Act
  await act(async () => {
    appsButton().click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  const whileWaiting = {
    tiles: document.querySelectorAll('[data-tile]').length,
    busy: document.querySelector('[aria-busy="true"]') !== null,
    phase: phaseName(),
    status: statusText(),
  }
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })

  // Assert
  expect(whileWaiting).toEqual({
    tiles: 0,
    busy: true,
    phase: 'Loading',
    status: 'Apps panel open. Loading apps.',
  })
  expect(document.querySelectorAll('[data-tile]')).toHaveLength(9)
  expect(phaseName()).toBe('Open')
  expect(statusText()).toBe('Apps loaded.')
  expect(document.activeElement).toBe(tile('notes'))
})

test('closing the panel while the apps are still on their way leaves nothing to arrive later', async () => {
  // Arrange
  await drawPage('closed')
  await pickNetwork('Slow network')
  vi.useFakeTimers()
  await act(async () => {
    appsButton().click()
  })

  // Act
  await act(async () => {
    appsButton().click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000)
  })

  // Assert
  expect(statusText()).toBe('Apps panel closed.')
  expect(phaseName()).toBe('Closed')
})

test('with no apps the panel says No apps yet and holds no tile', async () => {
  // Arrange
  await drawPage('closed')
  await pickNetwork('No apps')

  // Act
  await openPanel()

  // Assert
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    'No apps yet',
  )
  expect(document.querySelectorAll('[data-tile]')).toHaveLength(0)
  expect(phaseName()).toBe('Empty')
  expect(statusText()).toBe('Apps panel open. No apps yet.')
})

test('switching the network says what the network now does', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await pickNetwork('Slow network')

  // Assert
  expect(statusText()).toBe('The network now answers: slow network.')
})
