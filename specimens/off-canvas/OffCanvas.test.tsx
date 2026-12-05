// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import { SLIDE_MS } from './off-canvas-model.ts'
import { OffCanvas } from './OffCanvas.tsx'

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
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param layout - The layout to draw.
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @param initialState - The state the specimen starts in: the phone variant's own is `closed`.
 * @returns Nothing: the specimen is in `container`.
 */
function drawSpecimen(
  layout: 'phone' | 'desktop',
  isMotionReduced = false,
  initialState: SpecimenState = 'closed',
): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  act(() => {
    root.render(<OffCanvas initialState={initialState} layout={layout} />)
  })
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's words.
 * @returns The button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.includes(name),
  )
  // A name that no button has is a mistake in the test, not a state of the page
  if (button === undefined) {
    throw new Error(`No button named ${name}`)
  }
  return button
}

/**
 * Finds the panel of the narrow layout.
 *
 * @returns The dialog element.
 */
function panelElement(): HTMLElement {
  const panel = container.querySelector<HTMLElement>('[role="dialog"]')
  // A page without a panel is a mistake in the test, not a state of the page
  if (panel === null) {
    throw new Error('No panel')
  }
  return panel
}

/**
 * Reads the state name the page shows.
 *
 * @returns The words of the status line's state.
 */
function stateName(): string {
  return container.querySelector('[data-off-canvas-state]')?.textContent ?? ''
}

test('the menu panel starts closed and out of reach of the keyboard and the screen reader', () => {
  // Arrange
  drawSpecimen('phone')

  // Act
  const panel = panelElement()

  // Assert
  expect(panel.getAttribute('data-phase')).toBe('closed')
  expect(panel.hasAttribute('inert')).toBe(true)
  expect(buttonNamed('Menu').getAttribute('aria-expanded')).toBe('false')
  expect(stateName()).toBe('Closed')
})

test('a specimen asked for the open state starts with the panel open, and Close from there gives focus to Menu', () => {
  // Arrange
  drawSpecimen('phone', false, 'open')

  // Act
  const panel = panelElement()
  const focusAtStart = document.activeElement
  act(() => {
    buttonNamed('Close').click()
  })

  // Assert
  expect(panel.getAttribute('data-phase')).toBe('closing')
  expect(focusAtStart).toBe(document.body)
  expect(document.activeElement).toBe(buttonNamed('Menu'))
  expect(stateName()).toBe('Closing')
})

test('pressing Menu slides the panel in, moves focus to Close and puts the page behind it out of reach', () => {
  // Arrange
  drawSpecimen('phone')

  // Act
  act(() => {
    buttonNamed('Menu').click()
  })

  // Assert
  const panel = panelElement()
  expect(panel.getAttribute('data-phase')).toBe('opening')
  expect(panel.hasAttribute('inert')).toBe(false)
  expect(document.activeElement).toBe(buttonNamed('Close'))
  expect(buttonNamed('Menu').closest('[inert]')).not.toBeNull()
  expect(stateName()).toBe('Opening')
})

test('the panel is open once its slide has finished', () => {
  // Arrange
  drawSpecimen('phone')
  act(() => {
    buttonNamed('Menu').click()
  })

  // Act
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Assert
  expect(panelElement().getAttribute('data-phase')).toBe('open')
  expect(stateName()).toBe('Open')
})

test('Escape closes the panel and gives focus back to the Menu button', () => {
  // Arrange
  drawSpecimen('phone')
  act(() => {
    buttonNamed('Menu').click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Act
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Assert
  expect(panelElement().getAttribute('data-phase')).toBe('closed')
  expect(document.activeElement).toBe(buttonNamed('Menu'))
  expect(stateName()).toBe('Focus returned')
})

test('pressing the scrim closes the panel', () => {
  // Arrange
  drawSpecimen('phone')
  act(() => {
    buttonNamed('Menu').click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })
  const scrim = container.querySelector<HTMLButtonElement>(
    'button[aria-hidden="true"]',
  )

  // Act
  act(() => {
    scrim?.click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Assert
  expect(panelElement().getAttribute('data-phase')).toBe('closed')
})

test('choosing a destination changes the page and closes the panel', () => {
  // Arrange
  drawSpecimen('phone')
  act(() => {
    buttonNamed('Menu').click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Act
  act(() => {
    buttonNamed('Harvest').click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })

  // Assert
  expect(container.textContent).toContain('Tuesday: 2 kg of beans')
  expect(panelElement().getAttribute('data-phase')).toBe('closed')
})

test('Tab at the last control of the open panel wraps to its first control', () => {
  // Arrange
  drawSpecimen('phone')
  act(() => {
    buttonNamed('Menu').click()
  })
  act(() => {
    vi.advanceTimersByTime(SLIDE_MS)
  })
  const lastControl = buttonNamed('Notes')
  lastControl.focus()

  // Act
  act(() => {
    lastControl.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(document.activeElement).toBe(buttonNamed('Close'))
})

test('with less motion asked for the panel opens at once, with no slide to wait for', () => {
  // Arrange
  drawSpecimen('phone', true)

  // Act
  act(() => {
    buttonNamed('Menu').click()
  })

  // Assert
  expect(panelElement().getAttribute('data-phase')).toBe('open')
})

test('the wide layout shows the menu as a sidebar with no Menu button and no panel to open', () => {
  // Arrange
  drawSpecimen('desktop')

  // Act
  const hasMenuButton = Array.from(container.querySelectorAll('button')).some(
    (candidate) => candidate.textContent === '☰Menu',
  )

  // Assert
  expect(hasMenuButton).toBe(false)
  expect(container.querySelector('[role="dialog"]')).toBeNull()
  expect(buttonNamed('Harvest')).toBeInstanceOf(HTMLButtonElement)
  expect(stateName()).toBe('Desktop inline')
})
