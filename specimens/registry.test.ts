import { expect, test } from 'vitest'

import { loadCatalog, shownVariants } from '../lib/catalog.ts'

import { SPECIMEN_IDS } from './registry.ts'

test('has a specimen for exactly the variants on disk, so that every specimen page runs one', () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })
  const variantIds = shownVariants(reviewCatalog).map(
    ({ variant }) => variant.id,
  )

  // Act
  const registered = [...SPECIMEN_IDS].toSorted()

  // Assert
  expect(registered).toEqual(variantIds.toSorted())
})
