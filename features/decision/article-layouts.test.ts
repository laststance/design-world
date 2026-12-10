import { expect, test } from 'vitest'

import { loadCatalog, shownDecisions } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import {
  PAGE_DECISIONS,
  decisionLayoutPageAt,
  laterLayoutsOf,
} from './article-layouts.ts'

/** The catalog of the project's own content, read once for the file: each read goes through every file. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the project's catalog the first time a test asks, and hands the same one to every test after.
 *
 * @returns The catalog.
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

test('every page decision of the table is a published decision, its layouts name the variants it compares in its order, and its first layout is the page every decision has at its own address', () => {
  // Arrange
  const catalog = catalogOnce()
  const decisions = shownDecisions(catalog)

  // Act
  const problems = Object.entries(PAGE_DECISIONS).flatMap(([id, layouts]) => {
    const layoutVariants = layouts.map(({ variantId }) => variantId).join(' ')
    const comparedVariants = (
      decisions.find((decision) => decision.id === id)?.variants ?? []
    )
      .map((compared) => compared.id)
      .join(' ')
    const variantsNotInTheCatalog = layouts.filter(
      ({ variantId }) =>
        !catalog.variants.some((variant) => variant.id === variantId),
    )
    return [
      {
        problem: `${id} compares "${comparedVariants}" and lays out "${layoutVariants}"`,
        isFound: comparedVariants !== layoutVariants,
      },
      ...variantsNotInTheCatalog.map(({ variantId }) => ({
        problem: `${id} lays out ${variantId}, which is no variant`,
        isFound: true,
      })),
      {
        problem: `${id} opens on ${layouts[0].layout}`,
        isFound: layouts[0].layout !== 'contents-beside',
      },
    ]
      .filter(({ isFound }) => isFound)
      .map(({ problem }) => problem)
  })

  // Assert
  // A table with no page decision would hold nothing to check
  expect(Object.keys(PAGE_DECISIONS)).toEqual([
    'contents-beside-or-sections-folded',
  ])
  expect(problems).toEqual([])
})

test('a page decision at its own address sets its article with the contents beside it, and its switch leads to each layout, the one on screen marked as the current page', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const page = decisionLayoutPageAt(
    catalog,
    '/decisions/contents-beside-or-sections-folded',
  )

  // Assert
  expect(page?.decision.id).toBe('contents-beside-or-sections-folded')
  expect(page?.layout).toBe('contents-beside')
  expect(page?.address).toBe('/decisions/contents-beside-or-sections-folded')
  expect(page?.layoutLinks).toEqual([
    {
      variantId: 'scrollspy--states',
      label: 'Scrollspy',
      address: '/decisions/contents-beside-or-sections-folded#article-layout',
      ariaCurrent: 'page',
    },
    {
      variantId: 'accordion--help-list',
      label: 'Accordion',
      address:
        '/decisions/contents-beside-or-sections-folded/accordion--help-list#article-layout',
      ariaCurrent: undefined,
    },
  ])
})

test('a page decision at its second layout’s address, with or without a trailing slash, sets its article with the sections folded and marks that layout’s link as the current page', () => {
  // Arrange
  const catalog = catalogOnce()
  const addresses = [
    '/decisions/contents-beside-or-sections-folded/accordion--help-list',
    '/decisions/contents-beside-or-sections-folded/accordion--help-list/',
  ]

  // Act
  const pages = addresses.map((address) =>
    decisionLayoutPageAt(catalog, address),
  )

  // Assert
  expect(
    pages.map((page) => [
      page?.decision.id,
      page?.layout,
      page?.address,
      page?.layoutLinks.map((link) => link.ariaCurrent),
    ]),
  ).toEqual([
    [
      'contents-beside-or-sections-folded',
      'sections-folded',
      '/decisions/contents-beside-or-sections-folded/accordion--help-list',
      [undefined, 'page'],
    ],
    [
      'contents-beside-or-sections-folded',
      'sections-folded',
      '/decisions/contents-beside-or-sections-folded/accordion--help-list',
      [undefined, 'page'],
    ],
  ])
})

test('a decision with one layout keeps the contents beside its article and shows no switch', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const page = decisionLayoutPageAt(catalog, '/decisions/drawer-over-or-beside')

  // Assert
  expect(page?.layout).toBe('contents-beside')
  expect(page?.address).toBe('/decisions/drawer-over-or-beside')
  expect(page?.layoutLinks).toEqual([])
})

test('no decision page stands at the first layout’s variant after the decision’s address, at a variant of no layout, or under a decision with one layout', () => {
  // Arrange
  const catalog = catalogOnce()
  const addresses = [
    '/decisions/contents-beside-or-sections-folded/scrollspy--states',
    '/decisions/contents-beside-or-sections-folded/drawer--push',
    '/decisions/drawer-over-or-beside/drawer--push',
  ]

  // Act
  const pages = addresses.map((address) =>
    decisionLayoutPageAt(catalog, address),
  )

  // Assert
  expect(pages).toEqual([undefined, undefined, undefined])
})

test('the layout route builds one page for the folded layout of the page decision, and none for a decision with one layout', () => {
  // Arrange
  const decisions = [
    {
      id: 'contents-beside-or-sections-folded',
      address: '/decisions/contents-beside-or-sections-folded',
    },
    {
      id: 'drawer-over-or-beside',
      address: '/decisions/drawer-over-or-beside',
    },
  ] as const

  // Act
  const later = decisions.map((decision) => laterLayoutsOf(decision))

  // Assert
  expect(later).toEqual([
    [
      {
        variantId: 'accordion--help-list',
        address:
          '/decisions/contents-beside-or-sections-folded/accordion--help-list',
      },
    ],
    [],
  ])
})
