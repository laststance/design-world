import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { searchRoutes } from './blume-search.ts'
import { loadCatalog } from './catalog.ts'
import { parseDevQuestions } from './search-dev-set.ts'
import { deriveSearchKeywords } from './search-keywords.ts'

/**
 * The catalog's entries as a search index holds them: the title, the definition, the Used for text and the keywords
 * that the build writes. Their sentences are all the text this test needs, and the real index is measured by
 * `pnpm search:dev`.
 */
function documentsOfCatalog() {
  const catalog = loadCatalog()
  return {
    entries: catalog.entries,
    documents: catalog.entries.map((entry) => ({
      route: entry.address,
      title: entry.title,
      description: entry.definition,
      content: `${entry.definition} ${entry.usedFor}`,
      keywords: deriveSearchKeywords(
        entry.otherNames,
        entry.describedAs,
        entry.describedAsJa,
        entry.namesJa.map(({ name }) => name),
      ),
    })),
  }
}

test('puts the entry first for each Japanese name of a plain part that a reviewer typed alone, with the entries of the catalog as its competitors', async () => {
  // Arrange
  const { entries, documents } = documentsOfCatalog()
  const questions = parseDevQuestions(
    JSON.parse(
      readFileSync(
        new URL('./search-names-questions.json', import.meta.url),
        'utf8',
      ),
    ),
  )
  const addressOf = (id: string) =>
    entries.find((entry) => entry.id === id)?.address

  // Act
  const answers = await searchRoutes(
    documents,
    questions.map(({ question }) => question),
  )

  // Assert
  const notFirst = questions.flatMap(({ question, entry }, index) =>
    answers[index]?.[0] === addressOf(entry)
      ? []
      : [`${question}: ${answers[index]?.slice(0, 3).join(', ')}`],
  )
  expect(notFirst).toEqual([])
})

test('holds the Japanese names of at least 150 entries, so that the names do not fall away as entries come and go', () => {
  // Arrange
  const { entries } = documentsOfCatalog()

  // Act
  const named = entries.filter((entry) => entry.namesJa.length > 0)

  // Assert
  expect(named.length).toBeGreaterThanOrEqual(150)
})
