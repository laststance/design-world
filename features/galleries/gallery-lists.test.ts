import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import { galleryListRows, pickListRows } from './gallery-lists.ts'

/** The Galleries page as its file reads: two galleries. */
const GALLERIES_FILE: ContentFile = {
  path: 'content/galleries/index.mdx',
  frontmatter: {
    title: 'Galleries and picks',
    description: 'Where to look when you need to see one made.',
    type: 'galleries',
    galleries: [
      {
        id: 'first-gallery',
        name: 'First Gallery',
        url: 'https://www.first.example/',
        kind: 'Screens of shipped products',
        goodFor: 'Whole screens, found by what is written on them.',
        openWhen: 'You need to compare how products order a flow.',
      },
      {
        id: 'second-gallery',
        name: 'Second Gallery',
        url: 'https://second.example/browse',
        kind: 'Components to copy',
        goodFor: 'Parts you preview and copy.',
        openWhen: 'You know the kind of part you need.',
      },
    ],
  },
}

/** A pick as its file reads. */
function pickFile(id: string, title: string): ContentFile {
  return {
    path: `content/galleries/picks/${id}.mdx`,
    frontmatter: {
      title,
      description: `${title} in one sentence.`,
      type: 'pick',
      mode: 'center',
      lookFor: [
        { title: 'One', text: 'The first thing.' },
        { title: 'Two', text: 'The second thing.' },
        { title: 'Three', text: 'The third thing.' },
      ],
      findIn: [
        {
          gallery: 'first-gallery',
          title: 'Screens',
          url: 'https://first.example/screens',
          lookFor: 'How each one starts.',
        },
        {
          gallery: 'second-gallery',
          title: 'Components',
          url: 'https://second.example/components',
          lookFor: 'How each one is built.',
        },
      ],
      parts: ['Something', 'Something else'],
    },
  }
}

test('lists each gallery as a row that leads out: its name as the link, what it holds and the site it is on, then what it is good for and when to open it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE],
    variantFiles: [],
  })

  // Act
  const rows = galleryListRows(catalog)

  // Assert
  expect(rows).toEqual([
    {
      title: 'First Gallery',
      address: 'https://www.first.example/',
      note: 'Screens of shipped products',
      meta: 'first.example',
      titleStyle: '',
      details: [
        {
          label: 'Good for',
          text: 'Whole screens, found by what is written on them.',
        },
        {
          label: 'Open it when',
          text: 'You need to compare how products order a flow.',
        },
      ],
    },
    {
      title: 'Second Gallery',
      address: 'https://second.example/browse',
      note: 'Components to copy',
      meta: 'second.example',
      titleStyle: '',
      details: [
        { label: 'Good for', text: 'Parts you preview and copy.' },
        { label: 'Open it when', text: 'You know the kind of part you need.' },
      ],
    },
  ])
})

test('lists each pick as a row that opens its page, by title, with the pick in one sentence under the title', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      GALLERIES_FILE,
      pickFile('settings-screens', 'Settings screens'),
      pickFile('data-tables', 'Data tables'),
    ],
    variantFiles: [],
  })

  // Act
  const rows = pickListRows(catalog)

  // Assert
  expect(rows).toEqual([
    {
      title: 'Data tables',
      address: '/galleries/picks/data-tables',
      note: 'Data tables in one sentence.',
      titleStyle: '',
      details: [],
    },
    {
      title: 'Settings screens',
      address: '/galleries/picks/settings-screens',
      note: 'Settings screens in one sentence.',
      titleStyle: '',
      details: [],
    },
  ])
})

test('lists nothing while the site has no gallery and no pick, so that the page shows its empty state', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const galleries = galleryListRows(catalog)
  const picks = pickListRows(catalog)

  // Assert
  expect(galleries).toEqual([])
  expect(picks).toEqual([])
})
