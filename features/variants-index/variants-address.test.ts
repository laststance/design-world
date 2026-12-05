// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import {
  currentSearch,
  subscribeToFilters,
  writeFilters,
} from './variants-address.ts'

/** Opens an address in the test's window, and the entry of the history that Astro's router would have left there. */
function openAddress(address: string): void {
  window.history.replaceState({ index: 3 }, '', address)
  document.documentElement.removeAttribute('data-page-path')
}

test('reads the query of the address, which keeps the filters', () => {
  // Arrange
  openAddress('/variants?origin=trial&area=layout')

  // Act
  const search = currentSearch(window)

  // Assert
  expect(search).toBe('?origin=trial&area=layout')
})

test('writes the chosen filters into the address without a new history entry, and keeps the state Astro’s router put there', () => {
  // Arrange
  openAddress('/variants')
  const entriesBefore = window.history.length

  // Act
  writeFilters(
    window,
    { origin: 'trial', platform: null, area: 'layout' },
    '/variants',
  )

  // Assert
  expect([
    window.location.pathname + window.location.search,
    window.history.length,
    window.history.state,
  ]).toEqual([
    '/variants?origin=trial&area=layout',
    entriesBefore,
    { index: 3 },
  ])
})

test('writes a plain address when nothing is chosen any more, and keeps the fragment', () => {
  // Arrange
  openAddress('/variants?origin=trial#top')

  // Act
  writeFilters(
    window,
    { origin: null, platform: null, area: null },
    '/variants',
  )

  // Assert
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/variants#top')
})

test('writes nothing once another page is on screen, where the press that chose a filter came too late', () => {
  // Arrange
  openAddress('/variants')
  document.documentElement.setAttribute('data-page-path', '/atlas/components')

  // Act
  writeFilters(
    window,
    { origin: 'trial', platform: null, area: null },
    '/variants',
  )

  // Assert
  expect(window.location.pathname + window.location.search).toBe('/variants')
})

test('writes nothing while the address is already the page Back or Forward goes to, which is not the index', () => {
  // Arrange
  openAddress('/atlas/components/drawer')
  document.documentElement.setAttribute('data-page-path', '/variants')

  // Act
  writeFilters(
    window,
    { origin: 'trial', platform: null, area: null },
    '/variants',
  )

  // Assert
  expect(window.location.pathname + window.location.search).toBe(
    '/atlas/components/drawer',
  )
})

test('tells a subscriber when the filters are written and when the reader goes Back, and stops once unsubscribed', () => {
  // Arrange
  openAddress('/variants')
  const onChange = vi.fn()
  const unsubscribe = subscribeToFilters(window, onChange)
  onTestFinished(unsubscribe)

  // Act
  writeFilters(
    window,
    { origin: 'trial', platform: null, area: null },
    '/variants',
  )
  window.dispatchEvent(new PopStateEvent('popstate'))
  const callsWhileSubscribed = onChange.mock.calls.length
  unsubscribe()
  writeFilters(
    window,
    { origin: null, platform: null, area: null },
    '/variants',
  )

  // Assert
  expect([callsWhileSubscribed, onChange.mock.calls.length]).toEqual([2, 2])
})
