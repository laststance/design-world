// @vitest-environment happy-dom
import { act, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

import { SpecimenBoundary } from './SpecimenBoundary.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

test('shows the specimen it guards', async () => {
  // Arrange
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(
      <SpecimenBoundary>
        <p>The running specimen</p>
      </SpecimenBoundary>,
    )
  })

  // Assert
  expect(container.textContent).toBe('The running specimen')
  act(() => {
    root.unmount()
  })
})

test('says so, in words assistive technology reads at once, when the code of a specimen does not arrive', async () => {
  // Arrange
  // React reports what a boundary caught on the console too
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const Missing = lazy(async () => {
    throw new TypeError('Failed to fetch dynamically imported module')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(
      <SpecimenBoundary>
        <Suspense fallback={null}>
          <Missing />
        </Suspense>
      </SpecimenBoundary>,
    )
  })

  // Assert
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    'This specimen could not load. Load the page again to try once more.',
  )
  act(() => {
    root.unmount()
  })
})
