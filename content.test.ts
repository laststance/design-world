import { expect, test } from 'vitest'

import { loadCatalog } from './lib/catalog.ts'

/** One sentence: it opens with a capital letter and holds one full stop, its last character. */
const ONE_SENTENCE = /^[A-Z][^.!?]*\.$/u

test('the content on disk builds one catalog of entries, variants and decisions, every entry indexed by exactly the keywords derived from its names and descriptions', () => {
  // Arrange
  const build = () => loadCatalog()

  // Act
  const catalog = build()

  // Assert
  // A wrong keyword list, a missing specimen file or a draft key fails the build with its code
  expect(build).not.toThrow()
  expect(catalog.entries.length).toBeGreaterThan(0)
  expect(catalog.variants.length).toBeGreaterThan(0)
  expect(catalog.decisions.length).toBeGreaterThan(0)
})

test('the first decision on disk compares the overlay drawer with the push drawer, each with a Prompt of its own, names five sources with what to look for in each, and has six checks of one sentence each', () => {
  // Arrange
  const catalog = loadCatalog()
  const decision = catalog.decisions.find(
    (candidate) => candidate.id === 'drawer-over-or-beside',
  )

  // Act
  const firstDecision = {
    file: decision?.file,
    variants: decision?.variants.map((compared) => ({
      id: compared.id,
      hasAPrompt: catalog.variants.some(
        (variant) => variant.id === compared.id && variant.prompt.length > 0,
      ),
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
      { id: 'drawer--overlay', hasAPrompt: true, saysWhenToChooseIt: true },
      { id: 'drawer--push', hasAPrompt: true, saysWhenToChooseIt: true },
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
