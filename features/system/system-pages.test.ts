import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import { systemPagePaths } from './system-pages.ts'

/** Primer as its file reads: GitHub's system, with two official pages. */
const PRIMER_FILE: ContentFile = {
  path: 'content/systems/primer.mdx',
  frontmatter: {
    title: 'Primer',
    description: "GitHub's design system.",
    type: 'system',
    maker: 'GitHub',
    whatItIs: 'The design system behind the pages of GitHub.',
    servesWhom: 'People who build the pages of GitHub.',
    principles: [
      { name: 'A cohesive experience', says: 'Familiar pages keep focus.' },
      { name: 'Inclusive design', says: 'Accessibility from the start.' },
      { name: 'Design for efficiency', says: 'Flow and focus.' },
    ],
    tokens: [
      { name: 'base-*', says: 'Raw values.' },
      { name: 'Functional tokens', says: 'Global patterns.' },
      { name: 'Component tokens', says: 'Component CSS only.' },
    ],
    read: [
      {
        title: 'Primer',
        url: 'https://primer.style/',
        publisher: 'GitHub',
        kind: 'Website',
        lookFor: 'the split into Product UI and Brand UI',
      },
      {
        title: 'Getting started',
        url: 'https://primer.style/product/getting-started/',
        publisher: 'Primer',
        kind: 'Guidelines',
        lookFor: 'the three ideas',
      },
    ],
  },
}

test('the system route has one page for each system, with its title, its sentence, its address and the content entry its body is rendered from', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [PRIMER_FILE],
    variantFiles: [],
  })
  const routes = [
    { path: '/', entryId: 'index.mdx' },
    { path: '/systems/primer', entryId: 'systems/primer.mdx' },
  ]

  // Act
  const paths = systemPagePaths(catalog, routes)

  // Assert
  expect(paths).toEqual([
    {
      params: { slug: 'primer' },
      props: {
        page: {
          title: 'Primer',
          description: "GitHub's design system.",
          address: '/systems/primer',
          entryId: 'systems/primer.mdx',
        },
      },
    },
  ])
})

test('the route stops the build when Blume has no page at a system’s address, naming the file and the address: the two would disagree on what the build shows', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [PRIMER_FILE],
    variantFiles: [],
  })
  const routesWithoutTheSystem = [{ path: '/', entryId: 'index.mdx' }]

  // Act
  const list = () => systemPagePaths(catalog, routesWithoutTheSystem)

  // Assert
  expect(list).toThrow(
    'The catalog has the system content/systems/primer.mdx, but Blume has no page at /systems/primer: the catalog and Blume disagree on what the site holds.',
  )
})

test('the route has no page while no system is written', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const paths = systemPagePaths(catalog, [{ path: '/', entryId: 'index.mdx' }])

  // Assert
  expect(paths).toEqual([])
})
