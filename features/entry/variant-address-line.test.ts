// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import {
  HISTORY_MOVE_EVENT,
  VARIANT_ATTRIBUTE,
  VARIANT_PARAMETER,
} from './stage/variant-address.ts'
import {
  markVariantFromAddress,
  STAGE_HERE_LINE,
  VARIANT_ADDRESS_LINE,
} from './variant-address-line.ts'

afterEach(() => {
  document.body.replaceChildren()
})

/** The part of an entry page's HTML the line reads, as the server writes it: the first variant's tab is selected. */
const SERVER_HTML = `
  <div role="tablist">
    <button role="tab" id="drawer-stage-tab-drawer--overlay" data-variant-tab="drawer--overlay" aria-selected="true" tabindex="0">Overlay</button>
    <button role="tab" id="drawer-stage-tab-drawer--push" data-variant-tab="drawer--push" aria-selected="false" tabindex="-1">Push</button>
  </div>
  <div class="stage-view" role="tabpanel" aria-labelledby="drawer-stage-tab-drawer--overlay"></div>`

/** Reads what the tab list and the view say: each tab's words, selection and place in the tab order, then the view's name. */
function selectionOnPage(): (string | null)[] {
  return [
    ...[...document.querySelectorAll('[data-variant-tab]')].map(
      (tab) =>
        `${tab.textContent} ${tab.getAttribute('aria-selected')} ${tab.getAttribute('tabindex')}`,
    ),
    document.querySelector('.stage-view')?.getAttribute('aria-labelledby') ??
      null,
  ]
}

test('marks <html> with the variant the address asks for', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )

  // Act
  markVariantFromAddress(document, window)

  // Assert
  expect(document.documentElement.getAttribute('data-entry-variant')).toBe(
    'drawer--push',
  )
})

test('marks <html> with "null" when the address names no variant, which no variant matches', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')

  // Act
  markVariantFromAddress(document, window)

  // Assert
  expect(document.documentElement.getAttribute('data-entry-variant')).toBe(
    'null',
  )
})

test("marks <html> again after the router's client-side navigation, which replaces its attributes", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  markVariantFromAddress(document, window)
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--inline',
  )
  document.documentElement.removeAttribute('data-entry-variant')

  // Act
  document.dispatchEvent(new Event('astro:after-swap'))

  // Assert
  expect(document.documentElement.getAttribute('data-entry-variant')).toBe(
    'drawer--inline',
  )
})

test('uses the same attribute and parameter as the stage, which keeps the mark in step when it switches', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    `/atlas/components/drawer?${VARIANT_PARAMETER}=drawer--push`,
  )

  // Act
  markVariantFromAddress(document, window)

  // Assert
  expect(document.documentElement.getAttribute(VARIANT_ATTRIBUTE)).toBe(
    'drawer--push',
  )
})

test('keeps each statement on a line of its own, without a branch or a comment, applied to the document and the window', () => {
  // Arrange
  const branch = /\bif\b|\?|&&|\|\||\bswitch\b/u

  // Act
  const line = VARIANT_ADDRESS_LINE

  // Assert
  expect([
    line.includes('\n'),
    line.includes('//'),
    branch.test(line),
    line.endsWith(')(document, window)'),
  ]).toEqual([true, false, false, true])
})

test('hands a move through history to the stage before a listener that was added later hears of it', () => {
  // Arrange
  markVariantFromAddress(document, window)
  const heard: string[] = []
  const stage = (event: Event): void => {
    heard.push(
      event instanceof CustomEvent && event.detail instanceof PopStateEvent
        ? 'stage, with the move'
        : 'stage, without it',
    )
  }
  const router = (): void => {
    heard.push('router')
  }
  document.addEventListener(HISTORY_MOVE_EVENT, stage, { once: true })
  window.addEventListener('popstate', router, { once: true })

  // Act
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(heard).toEqual(['stage, with the move', 'router'])
})

test('selects the tab of the variant the address asks for as soon as the page is parsed, before the stage runs, and names the view after it', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  markVariantFromAddress(document, window)
  document.body.innerHTML = SERVER_HTML

  // Act
  document.dispatchEvent(new Event('DOMContentLoaded'))

  // Assert
  expect(selectionOnPage()).toEqual([
    'Overlay false -1',
    'Push true 0',
    'drawer-stage-tab-drawer--push',
  ])
})

test('leaves the first tab selected where the address names no variant of the entry', () => {
  // Arrange
  markVariantFromAddress(document, window)
  const selections: unknown[] = []

  // Act
  // No variant, and one the entry does not have
  for (const search of ['', '?variant=drawer--gone', '?variant="]']) {
    document.body.innerHTML = SERVER_HTML
    window.history.replaceState(null, '', `/atlas/components/drawer${search}`)
    document.dispatchEvent(new Event('astro:after-swap'))
    selections.push(selectionOnPage())
  }

  // Assert
  expect(selections).toEqual([
    ['Overlay true 0', 'Push false -1', 'drawer-stage-tab-drawer--overlay'],
    ['Overlay true 0', 'Push false -1', 'drawer-stage-tab-drawer--overlay'],
    ['Overlay true 0', 'Push false -1', 'drawer-stage-tab-drawer--overlay'],
  ])
})

test('selects the tab of the variant the address asks for as soon as the stage is in the page, long before the page ends', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  markVariantFromAddress(document, window)
  document.body.innerHTML = SERVER_HTML
  const selectionBefore = selectionOnPage()

  // Act
  document.dispatchEvent(new Event('design-world:stage-here'))

  // Assert
  expect([
    selectionBefore[1],
    selectionOnPage(),
    // The line that says so, right after the stage
    STAGE_HERE_LINE,
  ]).toEqual([
    'Push false -1',
    ['Overlay false -1', 'Push true 0', 'drawer-stage-tab-drawer--push'],
    "document.dispatchEvent(new Event('design-world:stage-here'))",
  ])
})
