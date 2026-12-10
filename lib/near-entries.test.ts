import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'

// A card: protects = every entry page has its "Not the same as" under the first screen, one to three rows long
// (DESIGN.md, "The entry page"); fails_when = an entry is written with `notTheSameAs: []`, as 51 were before #489, or
// with more than three near entries, as 17 were before #638; no_claim = whether the near entries are the right ones,
// which only a reader with both pages open can judge.
test('every entry of the Atlas names one to three near entries under "Not the same as", so that a reader who mistook the thing finds the one they meant in a short list', () => {
  // Arrange
  const { entries } = loadCatalog()

  // Act
  const entriesOutsideTheBound = entries
    .filter(
      (entry) => entry.notTheSameAs.length < 1 || entry.notTheSameAs.length > 3,
    )
    .map((entry) => `${entry.file}: ${String(entry.notTheSameAs.length)}`)

  // Assert
  // A catalog that read no entry would pass on nothing
  expect(entries.length).toBeGreaterThan(400)
  expect(entriesOutsideTheBound).toEqual([])
})
