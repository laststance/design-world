import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import { systemsIndexView } from './systems-index.ts'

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

/** Bootstrap as its file reads: a toolkit, with one official page more than Primer has. */
const BOOTSTRAP_FILE: ContentFile = {
  path: 'content/systems/bootstrap.mdx',
  frontmatter: {
    title: 'Bootstrap',
    description: 'A frontend toolkit begun at Twitter.',
    type: 'system',
    maker: 'The Bootstrap team',
    whatItIs: 'A frontend toolkit with ready-made components.',
    servesWhom: 'Developers from prototype to production.',
    principles: [
      { name: 'Mobile first', says: 'Smallest screen first.' },
      {
        name: 'Base and modifier classes',
        says: 'Shared styling in one class.',
      },
      { name: 'Normalised globals', says: 'Styles agree across browsers.' },
    ],
    tokens: [
      { name: '--bs-*', says: 'Prefixed custom properties.' },
      { name: '$theme-colors', says: 'A Sass map.' },
      { name: 'data-bs-theme', says: 'Sets a colour mode.' },
    ],
    read: [
      {
        title: 'Get started',
        url: 'https://getbootstrap.com/docs/5.3/getting-started/introduction/',
        publisher: 'Bootstrap',
        kind: 'Documentation',
        lookFor: 'the quick start',
      },
      {
        title: 'CSS variables',
        url: 'https://getbootstrap.com/docs/5.3/customize/css-variables/',
        publisher: 'Bootstrap',
        kind: 'Documentation',
        lookFor: 'the prefix',
      },
      {
        title: 'Breakpoints',
        url: 'https://getbootstrap.com/docs/5.3/layout/breakpoints/',
        publisher: 'Bootstrap',
        kind: 'Documentation',
        lookFor: 'the six default breakpoints',
      },
    ],
  },
}

test('the systems’ index has a card for each system, by title, with its maker, its sentence and how many official pages it names', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [PRIMER_FILE, BOOTSTRAP_FILE],
    variantFiles: [],
  })

  // Act
  const view = systemsIndexView(catalog)

  // Assert
  expect(view).toEqual({
    count: '2 systems',
    cards: [
      {
        id: 'bootstrap',
        title: 'Bootstrap',
        address: '/systems/bootstrap',
        maker: 'The Bootstrap team',
        description: 'A frontend toolkit begun at Twitter.',
        sourceCount: '3 sources',
      },
      {
        id: 'primer',
        title: 'Primer',
        address: '/systems/primer',
        maker: 'GitHub',
        description: "GitHub's design system.",
        sourceCount: '2 sources',
      },
    ],
  })
})

test('the systems’ index says "1 system" for one and has no card while none is written', () => {
  // Arrange
  const one = buildCatalog({ contentFiles: [PRIMER_FILE], variantFiles: [] })
  const none = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const counts = [systemsIndexView(one).count, systemsIndexView(none).count]
  const cardsOfNone = systemsIndexView(none).cards

  // Assert
  expect(counts).toEqual(['1 system', '0 systems'])
  expect(cardsOfNone).toEqual([])
})
