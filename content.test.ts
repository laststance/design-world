import { expect, test } from 'vitest'

import { loadCatalog, readCatalogFiles } from './lib/catalog.ts'
import { TERM_PAGE } from './lib/schemas.ts'
import { deriveSearchKeywords } from './lib/search-keywords.ts'

test('every entry on disk is indexed by exactly the keywords derived from its other names and descriptions', () => {
  // Arrange
  const { contentFiles } = readCatalogFiles(process.cwd())
  const entryFiles = contentFiles.filter(
    (file) => file.frontmatter.type === 'term',
  )

  // Act
  const mismatches = entryFiles.flatMap((file) => {
    const page = TERM_PAGE.parse(file.frontmatter)
    const derivedKeywords = deriveSearchKeywords(
      page.otherNames,
      page.describedAs,
    )
    return JSON.stringify(page.search.keywords) ===
      JSON.stringify(derivedKeywords)
      ? []
      : [{ file: file.path, derivedKeywords }]
  })

  // Assert
  expect(mismatches).toEqual([])
})

test('the content on disk builds a catalog for the production build and for the review build', () => {
  // Arrange
  const environments = [{}, { DESIGN_WORLD_SHOW_DRAFTS: '1' }]

  // Act
  const showDrafts = environments.map(
    (environment) => loadCatalog({ environment }).showDrafts,
  )

  // Assert
  expect(showDrafts).toEqual([false, true])
})
