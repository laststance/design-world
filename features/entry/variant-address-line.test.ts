// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import {
  HISTORY_MOVE_EVENT,
  VARIANT_ATTRIBUTE,
  VARIANT_PARAMETER,
} from './stage/variant-address.ts'
import {
  markVariantFromAddress,
  VARIANT_ADDRESS_LINE,
} from './variant-address-line.ts'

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

test('is one line without a branch, applied to the document and the window', () => {
  // Arrange
  const branch = /\bif\b|\?|&&|\|\||\bswitch\b/u

  // Act
  const line = VARIANT_ADDRESS_LINE

  // Assert
  expect([
    line.includes('\n'),
    branch.test(line),
    line.endsWith(')(document, window)'),
  ]).toEqual([false, false, true])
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
