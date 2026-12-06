// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useNarrowWindow } from './use-narrow-window.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the hook registered on the query, so that a test can change the window's width. */
let listeners: Array<() => void>
/** Whether the test's window is narrower than 768px. */
let isNarrow: boolean
/** The query the hook asked the window about. */
let askedQuery: string

beforeEach(() => {
  listeners = []
  isNarrow = false
  askedQuery = ''
  // happy-dom has no real window width to answer a query: the test answers for it
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    askedQuery = query
    return {
      matches: isNarrow,
      media: query,
      addEventListener: (_type: string, listener: () => void) => {
        listeners.push(listener)
      },
      removeEventListener: (_type: string, listener: () => void) => {
        listeners = listeners.filter((own) => own !== listener)
      },
    } as unknown as MediaQueryList
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * A component that writes what the hook says.
 *
 * @returns A paragraph with `narrow` or `wide`.
 */
function Probe(): ReactElement {
  return <p>{useNarrowWindow('(width < 48rem)') ? 'narrow' : 'wide'}</p>
}

test('a window under 768px is narrow and one at or over it is wide', async () => {
  // Arrange
  isNarrow = true

  // Act
  await act(async () => {
    root.render(<Probe />)
  })

  // Assert
  expect(container.textContent).toBe('narrow')
  expect(askedQuery).toBe('(width < 48rem)')
})

test('the answer changes when the window crosses 768px while the page is open', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const before = container.textContent

  // Act
  isNarrow = true
  await act(async () => {
    // Each part that watches the width hears the change
    for (const listener of listeners) {
      listener()
    }
  })

  // Assert
  expect(before).toBe('wide')
  expect(container.textContent).toBe('narrow')
})

test('the hook stops listening to the width once the page that used it is gone', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const whileMounted = listeners.length

  // Act
  await act(async () => {
    root.render(null)
  })

  // Assert
  expect(whileMounted).toBe(1)
  expect(listeners).toHaveLength(0)
})

test('a render on the server, which has no window to measure, takes the window as wide', () => {
  // Arrange
  isNarrow = true

  // Act
  const html = renderToString(<Probe />)

  // Assert
  expect(html).toBe('<p>wide</p>')
})
