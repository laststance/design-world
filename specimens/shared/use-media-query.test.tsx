// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useMediaQuery } from './use-media-query.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the hook registered on the query, so that a test can change the window. */
let listeners: Array<() => void>
/** Whether the test's window matches the query. */
let isMatching: boolean

/**
 * A component that says whether the query matches.
 *
 * @returns A span with the answer.
 */
function Probe(): React.ReactElement {
  return (
    <span>{useMediaQuery('(max-width: 47.99rem)') ? 'narrow' : 'wide'}</span>
  )
}

beforeEach(() => {
  listeners = []
  isMatching = false
  // happy-dom has no real window width to ask: the test answers for it
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return isMatching
        },
        media: query,
        addEventListener: (_type: string, listener: () => void) => {
          listeners.push(listener)
        },
        removeEventListener: (_type: string, listener: () => void) => {
          listeners = listeners.filter((own) => own !== listener)
        },
      }) as unknown as MediaQueryList,
  )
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

test('says wide while the query does not match and narrow once the window starts to match it', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const before = container.textContent

  // Act
  await act(async () => {
    isMatching = true
    listeners.forEach((listener) => {
      listener()
    })
  })

  // Assert
  expect(before).toBe('wide')
  expect(container.textContent).toBe('narrow')
})

test('lets go of its listener when the component goes away', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const registered = listeners.length

  // Act
  await act(async () => {
    root.render(<span>gone</span>)
  })

  // Assert
  expect(registered).toBe(1)
  expect(listeners).toHaveLength(0)
})
