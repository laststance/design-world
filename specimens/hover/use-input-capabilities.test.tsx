// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useInputCapabilities } from './use-input-capabilities.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the hook registered on the queries, so that a test can change the device's answers. */
let listeners: Array<() => void>
/** The queries the test's device answers yes to. */
let yesQueries: Set<string>

beforeEach(() => {
  listeners = []
  yesQueries = new Set()
  // happy-dom has no media queries of the device: the test answers for it
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return yesQueries.has(query)
    },
    media: query,
    addEventListener: (_type: string, listener: () => void): void => {
      listeners.push(listener)
    },
    removeEventListener: (_type: string, listener: () => void): void => {
      listeners = listeners.filter((own) => own !== listener)
    },
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * A component that writes what the hook says.
 *
 * @returns A paragraph with the hover and pointer answers.
 */
function Probe(): ReactElement {
  const capabilities = useInputCapabilities()
  return (
    <p>
      {capabilities.hover} {capabilities.pointer}
    </p>
  )
}

test('the hook reports a device that hovers with a precise pointer', async () => {
  // Arrange
  yesQueries = new Set(['(hover: hover)', '(pointer: fine)'])

  // Act
  await act(async () => {
    root.render(<Probe />)
  })

  // Assert
  expect(container.textContent).toBe('hover fine')
})

test('the hook reports a device that cannot hover and has a blunt pointer', async () => {
  // Arrange
  yesQueries = new Set(['(pointer: coarse)'])

  // Act
  await act(async () => {
    root.render(<Probe />)
  })

  // Assert
  expect(container.textContent).toBe('none coarse')
})

test('the report changes when a mouse is plugged in while the page is open', async () => {
  // Arrange
  yesQueries = new Set(['(pointer: coarse)'])
  await act(async () => {
    root.render(<Probe />)
  })

  // Act
  yesQueries = new Set(['(hover: hover)', '(pointer: fine)'])
  await act(async () => {
    // Every listener is told that an answer changed
    for (const listener of listeners) {
      listener()
    }
  })

  // Assert
  expect(container.textContent).toBe('hover fine')
})

test('the hook stops listening when the page goes away', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const listening = listeners.length

  // Act
  act(() => {
    root.unmount()
  })

  // Assert
  expect(listening).toBe(6)
  expect(listeners).toHaveLength(0)
})
