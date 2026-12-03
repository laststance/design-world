import { expect, test } from 'vitest'

import { loadCatalog, readCatalogFiles } from './lib/catalog.ts'
import { TERM_PAGE } from './lib/schemas.ts'
import { deriveSearchKeywords } from './lib/search-keywords.ts'

/** One sentence: it opens with a capital letter and holds one full stop, its last character. */
const ONE_SENTENCE = /^[A-Z][^.!?]*\.$/u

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

test('the first decision on disk compares the overlay drawer with the push drawer, each with a Prompt of its own, names five sources with what to look for in each, and has six checks of one sentence each', () => {
  // Arrange
  const catalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })
  const decision = catalog.decisions.find(
    (candidate) => candidate.id === 'drawer-over-or-beside',
  )

  // Act
  const firstDecision = {
    file: decision?.file,
    isDraft: decision?.draft,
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
    isDraft: false,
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
