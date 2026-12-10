import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'

// A card: protects = every entry page has its "Not the same as" under the first screen (DESIGN.md, "The entry page");
// fails_when = an entry is written with `notTheSameAs: []`, as 51 were before #489; no_claim = whether the near
// entries are the right ones, which only a reader with both pages open can judge.
test('every entry of the Atlas names at least one near entry under "Not the same as", so that a reader who mistook the thing finds the one they meant', () => {
  // Arrange
  const { entries } = loadCatalog()

  // Act
  const entriesWithNoNearEntry = entries
    .filter((entry) => entry.notTheSameAs.length === 0)
    .map((entry) => entry.file)

  // Assert
  // A catalog that read no entry would pass on nothing
  expect(entries.length).toBeGreaterThan(400)
  expect(entriesWithNoNearEntry).toEqual([])
})
