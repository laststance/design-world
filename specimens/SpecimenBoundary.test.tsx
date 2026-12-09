// @vitest-environment happy-dom
import { act, lazy, Suspense, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test, vi } from 'vitest'

import {
  isStaleModuleError,
  SpecimenBoundary,
  tryReloadOnceForStaleModule,
} from './SpecimenBoundary.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
  window.sessionStorage.clear()
})

test('shows the specimen it guards', async () => {
  // Arrange
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
  })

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
})

test('says so, in words assistive technology reads at once, with a Reload page button when the code of a specimen does not arrive', async () => {
  // Arrange
  // React reports what a boundary caught on the console too
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  // Pre-seed cooldown so the boundary renders its fallback alert instead of navigating happy-dom
  window.sessionStorage.setItem(
    `design-world:stale-module-reload:${window.location.pathname}`,
    String(Date.now()),
  )
  const Missing = lazy(async () => {
    throw new TypeError('Failed to fetch dynamically imported module')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
  })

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
  const alert = container.querySelector('[role="alert"]')
  const button = container.querySelector('button')

  // Assert
  expect(alert?.textContent).toContain(
    'This specimen could not load. Reload the page to fetch the latest version.',
  )
  expect(button?.textContent).toBe('Reload page')
})

test('recognises dynamic module load errors across Chromium, Firefox and WebKit, and ignores ordinary runtime errors', () => {
  // Arrange
  const staleErrors = [
    new TypeError(
      'Failed to fetch dynamically imported module: https://design-world-two.vercel.app/_astro/SpecimenHost.abc.js',
    ),
    new TypeError(
      'error loading dynamically imported module: https://design-world-two.vercel.app/_astro/SpecimenHost.abc.js',
    ),
    new TypeError('Importing a module script failed.'),
    new Error(
      'Loading module from "https://design-world-two.vercel.app/_astro/SpecimenHost.abc.js" was blocked because of a disallowed MIME type ("text/html").',
    ),
  ]
  const ordinaryError = new TypeError('Cannot read properties of undefined')

  // Act
  const staleMatches = staleErrors.map((error) => isStaleModuleError(error))
  const ordinaryMatch = isStaleModuleError(ordinaryError)

  // Assert
  expect(staleMatches).toEqual([true, true, true, true])
  expect(ordinaryMatch).toBe(false)
})

test('reloads once on a stale module error and refuses a second reload within the cooldown window', () => {
  // Arrange
  const reload = vi.fn()
  const store = new Map<string, string>()
  const fakeView = {
    location: {
      pathname: '/specimens/blog-post--states',
      reload,
    },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string): void => {
        store.set(key, value)
      },
    },
  }

  // Act
  const first = tryReloadOnceForStaleModule(fakeView, 1_000)
  const repeat = tryReloadOnceForStaleModule(fakeView, 10_000)
  const afterCooldown = tryReloadOnceForStaleModule(fakeView, 40_000)

  // Assert
  expect([first, repeat, afterCooldown]).toEqual([true, false, true])
  expect(reload).toHaveBeenCalledTimes(2)
})

test('skips automatic reload without throwing when sessionStorage is unavailable', () => {
  // Arrange
  const reload = vi.fn()
  const blockedView = {
    location: {
      pathname: '/specimens/blog-post--states',
      reload,
    },
    sessionStorage: {
      getItem: () => {
        throw new DOMException('Storage disabled', 'SecurityError')
      },
      setItem: () => {
        throw new DOMException('Storage disabled', 'SecurityError')
      },
    },
  }

  // Act
  const triggered = tryReloadOnceForStaleModule(blockedView, 1_000)

  // Assert
  expect(triggered).toBe(false)
  expect(reload).not.toHaveBeenCalled()
})

test('renders an alert with a Reload page button when a child specimen throws', async () => {
  // Arrange
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
  })
  const BrokenSpecimen = (): ReactElement => {
    throw new Error('specimen exploded')
  }

  // Act
  await act(async () => {
    root.render(
      <SpecimenBoundary>
        <BrokenSpecimen />
      </SpecimenBoundary>,
    )
  })
  const alert = container.querySelector('[role="alert"]')
  const button = container.querySelector('button')

  // Assert
  expect(alert?.textContent).toContain('This specimen could not load.')
  expect(button?.textContent).toBe('Reload page')
})

test('does not reload the page when a lazy chunk rejects while the reader is navigating away', async () => {
  // Arrange
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const reload = vi.fn()
  const originalLocation = window.location
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { pathname: '/exhibitions/easing-twelve-curves', reload },
  })
  const Aborted = lazy(async () => {
    throw new TypeError('Importing a module script failed.')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    window.dispatchEvent(new Event('pageshow'))
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
    vi.useRealTimers()
    act(() => {
      root.unmount()
    })
  })

  // Act
  await act(async () => {
    root.render(
      <SpecimenBoundary>
        <Suspense fallback={null}>
          <Aborted />
        </Suspense>
      </SpecimenBoundary>,
    )
  })
  window.dispatchEvent(new Event('pagehide'))
  vi.advanceTimersByTime(500)

  // Assert
  expect(reload).not.toHaveBeenCalled()
})
