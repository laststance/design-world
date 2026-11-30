// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  addressWithVariant,
  selectedVariantId,
  selectVariant,
  subscribeToVariantAddress,
  VARIANT_ATTRIBUTE,
} from './variant-address.ts'

/** The Drawer's variants, the default first. */
const DRAWER_VARIANTS = ['drawer--overlay', 'drawer--push', 'drawer--inline']

test('shows the variant an entry address names', () => {
  // Arrange
  const search = '?variant=drawer--push'

  // Act
  const variantId = selectedVariantId(search, DRAWER_VARIANTS)

  // Assert
  expect(variantId).toBe('drawer--push')
})

test('falls back to the first variant without an error for no id, an unknown id or an unpublished one', () => {
  // Arrange
  const searches = ['', '?variant=drawer--gone', '?variant=modal--confirm']

  // Act
  const variantIds = searches.map((search) =>
    selectedVariantId(search, DRAWER_VARIANTS),
  )

  // Assert
  expect(variantIds).toEqual([
    'drawer--overlay',
    'drawer--overlay',
    'drawer--overlay',
  ])
})

test('shows no variant on an entry whose build shows none', () => {
  // Arrange
  const search = '?variant=drawer--push'

  // Act
  const variantId = selectedVariantId(search, [])

  // Assert
  expect(variantId).toBeUndefined()
})

test('writes the address of the page on another variant, keeping its other parameters and its fragment', () => {
  // Arrange
  const href =
    'https://design-world.example/atlas/components/drawer?variant=drawer--overlay&utm=x#read'

  // Act
  const address = addressWithVariant(href, 'drawer--push')

  // Assert
  expect(address).toBe(
    'https://design-world.example/atlas/components/drawer?variant=drawer--push&utm=x#read',
  )
})

test('switches the variant in place: the address, the mark on <html>, and no new history entry', () => {
  // Arrange
  window.history.replaceState({ index: 3 }, '', '/atlas/components/drawer')
  const historyLength = window.history.length

  // Act
  selectVariant(window, 'drawer--push')

  // Assert
  expect([
    window.location.search,
    document.documentElement.getAttribute(VARIANT_ATTRIBUTE),
    window.history.length,
    window.history.state,
  ]).toEqual([
    '?variant=drawer--push',
    'drawer--push',
    historyLength,
    { index: 3 },
  ])
})

test("tells the stage's store when the stage switches the variant and when history moves", () => {
  // Arrange
  let changes = 0
  onTestFinished(
    subscribeToVariantAddress(window, () => {
      changes += 1
    }),
  )

  // Act
  selectVariant(window, 'drawer--inline')
  window.dispatchEvent(new PopStateEvent('popstate'))

  // Assert
  expect(changes).toBe(2)
})

test('stops telling the store once it unsubscribes', () => {
  // Arrange
  let changes = 0
  const unsubscribe = subscribeToVariantAddress(window, () => {
    changes += 1
  })
  unsubscribe()

  // Act
  selectVariant(window, 'drawer--overlay')

  // Assert
  expect(changes).toBe(0)
})
