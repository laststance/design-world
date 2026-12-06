// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { isFocusLost, useBarExit } from './use-bar-exit.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  root = createRoot(document.body.appendChild(document.createElement('div')))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/**
 * Makes the page answer whether its reader asked for reduced motion.
 *
 * @param isReduced - What the setting says.
 */
function setReducedMotion(isReduced: boolean): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: isReduced,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

/**
 * A bar whose words are the value it is drawn from: `ticked` while it is wanted, `unticked` once it is not.
 *
 * @param props - Whether the bar is wanted.
 * @param props.isOpen - Whether the bar is wanted.
 * @returns The bar, or the word `gone`.
 */
function Probe({ isOpen }: { readonly isOpen: boolean }) {
  const { shown, isLeaving } = useBarExit(
    isOpen ? 'ticked' : 'unticked',
    isOpen,
  )
  // No bar on the page
  if (shown === null) {
    return <p>gone</p>
  }
  return <p data-leaving={isLeaving ? '' : undefined}>{shown}</p>
}

/**
 * Draws the probe.
 *
 * @param isOpen - Whether the bar is wanted.
 */
function show(isOpen: boolean): void {
  act(() => {
    root.render(<Probe isOpen={isOpen} />)
  })
}

test('keeps the bar on the page with the words it was drawn from, marked as leaving, for 150 ms after it is no longer wanted', () => {
  // Arrange
  setReducedMotion(false)
  show(true)

  // Act
  show(false)
  const justAfter = document.body.querySelector('p')

  // Assert
  expect(justAfter?.textContent).toBe('ticked')
  expect(justAfter?.hasAttribute('data-leaving')).toBe(true)
})

test('takes the bar off the page once its 150 ms exit has run', () => {
  // Arrange
  setReducedMotion(false)
  show(true)
  show(false)

  // Act
  act(() => {
    vi.advanceTimersByTime(150)
  })

  // Assert
  expect(document.body.querySelector('p')?.textContent).toBe('gone')
})

test('takes the bar off the page at once for a reader who asked for reduced motion', () => {
  // Arrange
  setReducedMotion(true)
  show(true)

  // Act
  show(false)

  // Assert
  expect(document.body.querySelector('p')?.textContent).toBe('gone')
})

test('brings the same bar back, no longer leaving, when it is wanted again while it leaves', () => {
  // Arrange
  setReducedMotion(false)
  show(true)
  show(false)
  const leavingBar = document.body.querySelector('p')

  // Act
  show(true)
  act(() => {
    vi.advanceTimersByTime(300)
  })

  // Assert
  expect(document.body.querySelector('p')).toBe(leavingBar)
  expect(leavingBar?.textContent).toBe('ticked')
  expect(leavingBar?.hasAttribute('data-leaving')).toBe(false)
})

test('counts the focus as lost on the page itself and inside a bar that is leaving, and not on a control of the page', () => {
  // Arrange
  const bar = document.body.appendChild(document.createElement('div'))
  bar.setAttribute('data-leaving', '')
  const insideBar = bar.appendChild(document.createElement('button'))
  const outsideBar = document.body.appendChild(document.createElement('button'))

  // Act
  outsideBar.focus()
  const onControl = isFocusLost()
  insideBar.focus()
  const inLeavingBar = isFocusLost()
  insideBar.blur()
  const onPage = isFocusLost()

  // Assert
  expect(onControl).toBe(false)
  expect(inLeavingBar).toBe(true)
  expect(onPage).toBe(true)
})
