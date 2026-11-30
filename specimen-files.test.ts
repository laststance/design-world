import { expect, test } from 'vitest'

import {
  variantsWithoutAccessibilityTree,
  variantsWithoutStill,
} from './features/variant-files/variant-record.ts'
import { loadCatalog } from './lib/catalog.ts'

/** The review build's catalog: every variant on disk, drafts included. */
const reviewCatalog = loadCatalog({
  environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
})

test('has a still beside the file of every variant the review build shows (run pnpm specimens:record)', () => {
  // Arrange
  const catalog = reviewCatalog

  // Act
  const withoutStill = variantsWithoutStill(catalog)

  // Assert
  expect(withoutStill).toEqual([])
})

test('has a committed accessibility tree beside the file of every variant the review build shows', () => {
  // Arrange
  const catalog = reviewCatalog

  // Act
  const withoutTree = variantsWithoutAccessibilityTree(catalog)

  // Assert
  expect(withoutTree).toEqual([])
})
