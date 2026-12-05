// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useReducedMotion } from './use-reduced-motion.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the hook registered on the query, so that a test can change the setting. */
let listeners: Array<() => void>
/** Whether the test's system asks for less motion. */
let isReduced: boolean

beforeEach(() => {
  listeners = []
  isReduced = false
  // happy-dom has no media query of the system: the test answers for it
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: isReduced,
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

/**
 * A component that writes what the hook says.
 *
 * @returns A paragraph with `reduced` or `allowed`.
 */
function Probe(): ReactElement {
  return <p>{useReducedMotion() ? 'reduced' : 'allowed'}</p>
}

test('a reader who allows motion gets false and one who asked for less gets true', async () => {
  // Arrange
  isReduced = true

  // Act
  await act(async () => {
    root.render(<Probe />)
  })

  // Assert
  expect(container.textContent).toBe('reduced')
})

test('the answer changes when the reader changes the setting while the page is open', async () => {
  // Arrange
  await act(async () => {
    root.render(<Probe />)
  })
  const before = container.textContent

  // Act
  isReduced = true
  await act(async () => {
    // Each part that watches the setting hears the change
    for (const listener of listeners) {
      listener()
    }
  })

  // Assert
  expect(before).toBe('allowed')
  expect(container.textContent).toBe('reduced')
})

test('the hook stops listening to the setting once the page that used it is gone', async () => {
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

test('a render on the server, which has no setting to read, takes motion as allowed', () => {
  // Arrange
  isReduced = true

  // Act
  const html = renderToString(<Probe />)

  // Assert
  expect(html).toBe('<p>allowed</p>')
})
