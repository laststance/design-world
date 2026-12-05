// @vitest-environment happy-dom
import { act } from 'react'
import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import IconRing from './IconRing.tsx'
import LeadingChip from './LeadingChip.tsx'
import NotchIsland from './NotchIsland.tsx'
import OverflowFold from './OverflowFold.tsx'
import StopPill from './StopPill.tsx'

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

/** The five layouts, each with the name its test reports. */
const LAYOUTS: readonly (readonly [string, ComponentType])[] = [
  ['notch island', NotchIsland],
  ['stop pill', StopPill],
  ['icon ring', IconRing],
  ['overflow', OverflowFold],
  ['leading chip', LeadingChip],
]

/**
 * Draws a layout on the page.
 *
 * @param Layout - The layout's component.
 * @returns Nothing: the layout is in `container`.
 */
function draw(Layout: ComponentType): void {
  act(() => {
    root.render(<Layout />)
  })
}

/**
 * Finds a button by a part of its accessible name.
 *
 * @param part - Words the button's `aria-label` holds.
 * @returns The button.
 */
function buttonLabelled(part: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label')?.includes(part),
  )
  // A name that matches no button is a mistake in the test
  if (found === undefined) {
    throw new Error(`No button labelled ${part}`)
  }
  return found
}

/**
 * Presses a button.
 *
 * @param button - The button to press.
 * @returns Nothing.
 */
function press(button: HTMLButtonElement): void {
  act(() => {
    button.click()
  })
}

/**
 * Reads the status line that says the macro's phase in words.
 *
 * @returns The line's text.
 */
function stateLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

// Each layout gets the same test
for (const [name, Layout] of LAYOUTS) {
  test(`says "Stopped" after the stop of the ${name} layout is pressed, and "Idle" after the stop is cleared`, () => {
    // Arrange
    draw(Layout)

    // Act
    press(buttonLabelled('Stop the macro'))
    const afterStop = stateLine()
    // The button that clears the stop is named "Clear the stop" or, where it shows words, "Clear stop" and more
    press(buttonLabelled('Clear'))

    // Assert
    expect(afterStop).toBe('Macro state: Stopped')
    expect(stateLine()).toBe('Macro state: Idle')
  })
}

test('lists the open panels when a panel button of the stop pill layout is pressed twice', () => {
  // Arrange
  draw(StopPill)

  // Act
  press(buttonLabelled('Steps panel'))
  press(buttonLabelled('Log panel'))
  const open = container.textContent
  press(buttonLabelled('Steps panel'))

  // Assert
  expect(open).toContain('Open panels: Steps, Log')
  expect(container.textContent).toContain('Open panels: Log')
})

test('opens the island panel on a press and closes it on Escape, with the focus back on the capsule button', () => {
  // Arrange
  draw(NotchIsland)
  const trigger = buttonLabelled('Open the controls')
  const panel = container.querySelector('#island-panel')

  // Act
  const wasClosedAtFirst = panel?.hasAttribute('data-closed')
  press(trigger)
  const wasOpen = panel?.hasAttribute('data-closed') === false
  act(() => {
    trigger.focus()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(wasClosedAtFirst).toBe(true)
  expect(wasOpen).toBe(true)
  // The panel stays in the page, marked closed, so that it can fade out
  expect(container.querySelector('#island-panel')).toBe(panel)
  expect(panel?.hasAttribute('data-closed')).toBe(true)
  expect(document.activeElement).toBe(trigger)
})

test('fans the panel buttons out of the fold on a press, and says which panels are open on the fold itself', () => {
  // Arrange
  draw(OverflowFold)
  const fold = buttonLabelled('More controls')

  // Act
  press(fold)
  press(buttonLabelled('Log panel'))

  // Assert
  expect(
    container.querySelector('#fold-panels')?.hasAttribute('data-closed'),
  ).toBe(false)
  expect(buttonLabelled('More controls').getAttribute('aria-label')).toBe(
    'More controls. Open panels: log.',
  )
})

test('answers the question of a waiting macro with the Answer button of the bar, and the button leaves once it is answered', () => {
  // Arrange
  draw(LeadingChip)
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')

  // Act
  act(() => {
    waiting?.click()
  })
  const answer = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Answer',
  )
  act(() => {
    answer?.click()
  })

  // Assert
  expect(answer).toBeDefined()
  expect(stateLine()).toBe('Macro state: Playing')
  expect(
    Array.from(container.querySelectorAll('button')).some(
      (button) => button.textContent === 'Answer',
    ),
  ).toBe(false)
})

test('names the ring "Waiting for you" and lets it answer once the macro waits', () => {
  // Arrange
  draw(IconRing)
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')

  // Act
  act(() => {
    waiting?.click()
  })
  press(buttonLabelled('Waiting for you'))

  // Assert
  expect(stateLine()).toBe('Macro state: Playing')
})

test('keeps one ring box from playing to waiting, so that its ground can fade, and shows only the layers of the new phase', () => {
  // Arrange
  draw(IconRing)
  const ring = container.querySelector('[data-fade-stack]')
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')
  const shownLayers = (): string[] =>
    Array.from(
      container.querySelectorAll('[data-fade-stack] > [data-shown]'),
    ).map((layer) => layer.getAttribute('data-fade-layer') ?? '')

  // Act
  const beforeLayers = shownLayers()
  act(() => {
    waiting?.click()
  })

  // Assert
  expect(beforeLayers).toEqual(['arc', 'stop'])
  expect(container.querySelector('[data-fade-stack]')).toBe(ring)
  expect(shownLayers()).toEqual(['pause'])
})

test('keeps the stop pill one box through every phase, so that its ground and line fade into the next ones', () => {
  // Arrange
  draw(StopPill)
  const pill = container.querySelector('[data-fade-stack]')?.parentElement

  // Act
  press(buttonLabelled('Playing. Stop the macro'))
  const afterStop = container.querySelector('[data-fade-stack]')?.parentElement
  press(buttonLabelled('Clear stop'))

  // Assert
  expect(afterStop).toBe(pill)
  expect(container.querySelector('[data-fade-stack]')?.parentElement).toBe(pill)
  expect(
    container.querySelector('[data-fade-stack] > [data-shown]')?.textContent,
  ).toBe('Idle')
})

test('keeps the island panel open when the press of a mouse follows the hover that opened it, and closes it on the next press', () => {
  // Arrange
  draw(NotchIsland)
  const trigger = buttonLabelled('Open the controls')
  const panel = container.querySelector('#island-panel')

  // Act
  act(() => {
    trigger.dispatchEvent(
      new PointerEvent('pointerover', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )
  })
  const afterHover = panel?.hasAttribute('data-closed')
  press(trigger)
  const afterFirstPress = panel?.hasAttribute('data-closed')
  press(trigger)

  // Assert
  expect(afterHover).toBe(false)
  expect(afterFirstPress).toBe(false)
  expect(panel?.hasAttribute('data-closed')).toBe(true)
})
