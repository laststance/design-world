import { expect, test } from 'vitest'

import {
  loadCatalog,
  shownEntries,
  shownVariantsOf,
} from '../../../lib/catalog.ts'
import type { Catalog } from '../../../lib/catalog.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().decisions.length // => 3
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** One sentence: it opens with a capital letter and holds one full stop, its last character. */
const ONE_SENTENCE = /^[A-Z][^.!?]*\.$/u

test('the content on disk builds one catalog of entries, variants and decisions, every entry indexed by exactly the keywords derived from its names and descriptions', () => {
  // Arrange: nothing but the content on disk

  // Act
  // A wrong keyword list, a missing specimen file or a draft key fails the build with its code, which fails this line
  const catalog = catalogOnce()

  // Assert
  expect(catalog.entries.length).toBeGreaterThan(0)
  expect(catalog.variants.length).toBeGreaterThan(0)
  expect(catalog.decisions.length).toBeGreaterThan(0)
})

/** Splits an English text into sentences, so that "e.g." and a decimal point end none. */
const SENTENCE_SEGMENTER = new Intl.Segmenter('en', {
  granularity: 'sentence',
})

/**
 * Counts the sentences in a text as English rules divide them.
 *
 * @param text - The text to count.
 * @returns How many non-empty sentences {@link SENTENCE_SEGMENTER} finds.
 */
function sentenceCountOf(text: string): number {
  return [...SENTENCE_SEGMENTER.segment(text)].filter(
    ({ segment }) => segment.trim() !== '',
  ).length
}

test('the catalog holds at least 400 live entries, and every live entry has a one-sentence definition, at least two read sources and at least one variant', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const entries = shownEntries(catalog)
  const entriesWithFewerThanTwoSources = entries
    .filter((entry) => entry.read.length < 2)
    .map((entry) => entry.id)
  const entriesWithoutAVariant = entries
    .filter((entry) => shownVariantsOf(catalog, entry).length < 1)
    .map((entry) => entry.id)
  const entriesWhoseDefinitionIsNotOneSentence = entries
    .filter((entry) => sentenceCountOf(entry.definition) !== 1)
    .map((entry) => `${entry.id} (${sentenceCountOf(entry.definition)})`)

  // Assert
  expect(entries.length).toBeGreaterThanOrEqual(400)
  expect(entriesWithFewerThanTwoSources).toEqual([])
  expect(entriesWithoutAVariant).toEqual([])
  expect(entriesWhoseDefinitionIsNotOneSentence).toEqual([])
})

test('every live entry holds at least ten English and ten Japanese phrases, so that no new entry arrives thin in the search', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const entries = shownEntries(catalog)
  const thinEnglish = entries
    .filter((entry) => entry.describedAs.length < 10)
    .map((entry) => `${entry.id} (${entry.describedAs.length})`)
  const thinJapanese = entries
    .filter((entry) => entry.describedAsJa.length < 10)
    .map((entry) => `${entry.id} (${entry.describedAsJa.length})`)

  // Assert
  expect(thinEnglish).toEqual([])
  expect(thinJapanese).toEqual([])
})

test('the first decision on disk compares the overlay drawer with the push drawer, each with the condition that favours it, names five sources with what to look for in each, and has six checks of one sentence each', () => {
  // Arrange
  const catalog = catalogOnce()
  const decision = catalog.decisions.find(
    (candidate) => candidate.id === 'drawer-over-or-beside',
  )

  // Act
  const firstDecision = {
    file: decision?.file,
    variants: decision?.variants.map((compared) => ({
      id: compared.id,
      saysWhenToChooseIt: compared.chooseWhen.length > 0,
    })),
    sources: decision?.read.map((source) => ({
      url: source.url,
      saysWhatToLookFor: source.lookFor.length > 0,
    })),
    checks: decision?.checks.length,
    checksOfOneSentence: decision?.checks.filter((check) =>
      ONE_SENTENCE.test(check),
    ).length,
  }

  // Assert
  expect(firstDecision).toEqual({
    file: 'content/decisions/drawer-over-or-beside.mdx',
    variants: [
      { id: 'drawer--overlay', saysWhenToChooseIt: true },
      { id: 'drawer--push', saysWhenToChooseIt: true },
    ],
    sources: [
      {
        url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
        saysWhatToLookFor: true,
      },
      {
        url: 'https://m3.material.io/components/side-sheets/guidelines',
        saysWhatToLookFor: true,
      },
      {
        url: 'https://www.nngroup.com/articles/modal-nonmodal-dialog/',
        saysWhatToLookFor: true,
      },
      {
        url: 'https://atlassian.design/components/drawer/usage',
        saysWhatToLookFor: true,
      },
      {
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
        saysWhatToLookFor: true,
      },
    ],
    checks: 6,
    checksOfOneSentence: 6,
  })
})
