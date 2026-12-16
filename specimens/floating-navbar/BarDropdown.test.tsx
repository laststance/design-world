// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'

import { LEAVE_GRACE_MS } from './bar-menu-model.ts'
import { BarDropdown } from './BarDropdown.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Draws the dropdown inside a main area, as the specimen's screen holds it, in the given state.
 *
 * @param initialState - The state the specimen starts in.
 */
async function draw(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(
      <main tabIndex={-1}>
        <button type="button">Elsewhere</button>
        <BarDropdown initialState={initialState} />
      </main>,
    )
  })
}

/**
 * Finds the Product button.
 *
 * @returns The trigger of the dropdown.
 * @throws When the page has none.
 */
function trigger(): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Product',
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error('The page has no Product button.')
  }
  return found
}

/**
 * Tells whether the panel is out of reach: closed, it is inert, so that no Tab stop and no press lands in it.
 *
 * @returns Whether the panel's frame is marked inert.
 */
function isPanelInert(): boolean {
  return (
    container.querySelector('[data-specimen-overlay]')?.hasAttribute('inert') ??
    true
  )
}

/**
 * Scrolls the main area that holds the dropdown, and lets the page hear it.
 *
 * @param top - How far to scroll it, in px.
 * @throws When the page has no main area.
 */
async function scrollMainTo(top: number): Promise<void> {
  const area = container.querySelector('main')
  // A page without its main area is a mistake of the test
  if (area === null) {
    throw new Error('The page has no main area.')
  }
  await act(async () => {
    area.scrollTop = top
    area.dispatchEvent(new Event('scroll'))
  })
}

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

test('starts closed in the closed state: the button says it is not expanded and the panel is out of reach', async () => {
  // Arrange
  await draw('closed')

  // Act
  const expanded = trigger().getAttribute('aria-expanded')

  // Assert
  expect(expanded).toBe('false')
  expect(isPanelInert()).toBe(true)
})

test('starts open in the open state, with the four destinations in reach', async () => {
  // Arrange
  await draw('open')

  // Act
  const expanded = trigger().getAttribute('aria-expanded')
  const links = container.querySelectorAll('a')

  // Assert
  expect(expanded).toBe('true')
  expect(isPanelInert()).toBe(false)
  expect(
    Array.from(links).map((link) => link.querySelector('span')?.textContent),
  ).toEqual(['Build', 'Watch', 'Cache', 'Report'])
})

test('opens on a press of the button and closes on a second press', async () => {
  // Arrange
  await draw('closed')

  // Act
  await act(async () => {
    trigger().click()
  })
  const afterFirst = trigger().getAttribute('aria-expanded')
  await act(async () => {
    trigger().click()
  })

  // Assert
  expect(afterFirst).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes on Escape and puts the focus back on the button', async () => {
  // Arrange
  await draw('open')
  const firstLink = container.querySelector('a')
  firstLink?.focus()

  // Act
  await act(async () => {
    firstLink?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger())
})

test('closes on a press anywhere else on the page', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('stays open on a press inside the panel', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    container
      .querySelector('ul')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})

test('closes when the page scrolls far from where it stood, and stays when it moves a few px', async () => {
  // Arrange
  await draw('open')

  // Act
  await scrollMainTo(4)
  const afterFewPx = trigger().getAttribute('aria-expanded')
  await scrollMainTo(300)

  // Assert
  expect(afterFewPx).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes when a destination is chosen and puts the focus back on the button, never on the page body', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    container.querySelector('a')?.click()
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger())
})

test('closes when the focus goes to a control outside the dropdown', async () => {
  // Arrange
  await draw('open')
  const link = container.querySelector('a')
  link?.focus()
  const elsewhere = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Elsewhere',
  )

  // Act
  await act(async () => {
    elsewhere?.focus()
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test("stays open when a press on a destination moves the focus to the screen's main area, as Safari does, so that the pick closes it and gives the focus back to the button", async () => {
  // Arrange
  await draw('open')
  const link = container.querySelector('a')
  const main = container.querySelector('main')
  trigger().focus()

  // Act
  await act(async () => {
    link?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    main?.focus()
  })
  const isOpenAfterPress = trigger().getAttribute('aria-expanded')
  await act(async () => {
    link?.click()
  })

  // Assert
  expect(isOpenAfterPress).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger())
})

/**
 * Moves a mouse onto the trigger: the pointer enters the dropdown's frame from outside the window.
 */
async function hoverTrigger(): Promise<void> {
  await act(async () => {
    trigger().dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
    )
  })
}

/**
 * Presses the mouse button down on the trigger, without letting it up.
 */
async function pressTriggerDown(): Promise<void> {
  await act(async () => {
    trigger().dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
    )
  })
}

/**
 * Moves the mouse off the trigger and the panel, and lets the grace period of the dropdown pass.
 */
async function leaveTriggerAndWait(): Promise<void> {
  await act(async () => {
    trigger().dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        pointerType: 'mouse',
        relatedTarget: document.body,
      }),
    )
    await vi.advanceTimersByTimeAsync(LEAVE_GRACE_MS + 60)
  })
}

test('keeps a panel that the hover opened open when the button goes down on the trigger and comes up elsewhere', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw('closed')
  await hoverTrigger()

  // Act
  await pressTriggerDown()
  await leaveTriggerAndWait()

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})

test('closes a panel that only the hover opened when the pointer leaves it with no press', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw('closed')
  await hoverTrigger()

  // Act
  await leaveTriggerAndWait()

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('leaves the panel open at the click that ends a press which pinned it, and closes it at the next click', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw('closed')
  await hoverTrigger()
  await pressTriggerDown()

  // Act
  await act(async () => {
    trigger().click()
  })
  const afterTheClickOfThePress = trigger().getAttribute('aria-expanded')
  await act(async () => {
    trigger().click()
  })

  // Assert
  expect(afterTheClickOfThePress).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes a pinned panel at the first key press of the keyboard after a press that was let go elsewhere', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw('closed')
  await hoverTrigger()
  await pressTriggerDown()
  await leaveTriggerAndWait()

  // Act
  await act(async () => {
    trigger().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    )
    trigger().click()
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('ArrowDown in the open panel moves the focus from Product to the first destination and keeps the page still, and ArrowUp takes it back', async () => {
  // Arrange
  await draw('open')
  trigger().focus()
  const down = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    trigger().dispatchEvent(down)
  })
  const afterDown = document.activeElement?.textContent
  await act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowUp',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(afterDown).toBe(
    'BuildCompile a project in the background and keep the output tidy.',
  )
  expect(down.defaultPrevented).toBe(true)
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(trigger())
})

test('ArrowDown on the closed Product is left to the page', async () => {
  // Arrange
  await draw('closed')
  trigger().focus()
  const down = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    trigger().dispatchEvent(down)
  })

  // Assert
  expect(down.defaultPrevented).toBe(false)
  expect(document.activeElement).toBe(trigger())
})

/** The ways a reader may open a dropdown, as the variant's words would name them. */
const WAYS_IN = ['a hover', 'a press', 'a tap', 'Enter', 'Space', 'focus']

/**
 * Reads the reason the inset blurred bar is kept, the words its variant shows a reader under Kept because.
 *
 * @returns The variant's `keptBecause`.
 * @throws When the variant's file has none.
 */
function insetBarReason(): string {
  // A path and not a URL: happy-dom's own URL stands in for Node's here, and Node reads no file by it
  const file = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../variants/floating-navbar/floating-navbar--inset-blurred-bar.json',
  )
  return z
    .object({ keptBecause: z.string() })
    .parse(JSON.parse(readFileSync(file, 'utf8'))).keptBecause
}

/**
 * Taps the trigger with a finger: the finger comes down and goes up, and the browser clicks.
 */
async function tapTrigger(): Promise<void> {
  await act(async () => {
    const button = trigger()
    button.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }),
    )
    button.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
    button.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
    )
    button.click()
  })
}

test("the inset bar's words name the ways its dropdown opens, a hover, a press, a tap, Enter or Space, and not the focus, which opens nothing (#1086)", () => {
  // Arrange
  const reason = insetBarReason()

  // Act
  const named = WAYS_IN.filter((way) => reason.includes(way))

  // Assert
  expect(named).toEqual(['a hover', 'a press', 'a tap', 'Enter', 'Space'])
})

test('a mouse that hovers the button opens the dropdown, as the words say (#1086)', async () => {
  // Arrange
  await draw('closed')

  // Act
  await hoverTrigger()

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})

test('a tap on the button opens the dropdown, as the words say (#1086)', async () => {
  // Arrange
  await draw('closed')

  // Act
  await tapTrigger()

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})

test('a focus that lands on the button opens nothing, which the words no longer name (#1086)', async () => {
  // Arrange
  await draw('closed')

  // Act
  await act(async () => {
    trigger().focus()
  })

  // Assert
  expect(document.activeElement).toBe(trigger())
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})
