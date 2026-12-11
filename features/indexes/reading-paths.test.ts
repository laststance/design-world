import { expect, test } from 'vitest'

import { buildCatalog, entryById, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { READING_PATHS, readingPaths } from './reading-paths.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** An entry of the Components area as its file reads. */
function entryFile(id: string, title: string): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area: 'components',
      otherNames: [],
      describedAs,
      describedAsJa,
      notTheSameAs: [],
      usedFor:
        'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      checks: ['One.', 'Two.', 'Three.'],
      read: [],
      see: [],
      search: {
        keywords: deriveSearchKeywords([], describedAs, describedAsJa),
      },
    },
  }
}

/** The index pages the Components area needs. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

test('every entry a reading path names is an entry of the Atlas, so that no row of a path is dropped by a typo', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const missing = READING_PATHS.flatMap((path) =>
    path.entryIds
      .filter((id) => entryById(catalog, id) === undefined)
      .map((id) => `${path.job}: ${id}`),
  )

  // Assert
  expect(missing).toEqual([])
})

test('the Atlas of the real catalog draws the four reading paths, each a job with its entries in order', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const paths = readingPaths(catalog).map((path) => [
    path.job,
    path.steps.map((step) => step.title),
  ])

  // Assert
  expect(paths).toEqual([
    [
      'Build a form',
      [
        'Form',
        'Form field',
        'Text input',
        'Required field indicator',
        'Inline validation',
        'Error message',
      ],
    ],
    [
      'Show that something is loading',
      [
        'Progress indicator',
        'Spinner',
        'Skeleton',
        'Progress bar',
        'Empty state',
      ],
    ],
    [
      'Lay out a page',
      [
        'Breakpoints',
        'Container',
        '12-column grid',
        'Spacing scale',
        'Visual hierarchy',
        'Responsive layout',
      ],
    ],
    [
      'Make it work with a keyboard',
      [
        'Keyboard accessibility',
        'Focus order',
        'Focus visible',
        'Focus ring',
        'Skip link',
        'Landmark regions',
      ],
    ],
  ])
})

test('a path leaves out an entry that is not published and numbers the rest without a gap', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('form', 'Form'),
      entryFile('text-input', 'Text input'),
      entryFile('error-message', 'Error message'),
    ],
    variantFiles: [],
  })
  const plans = [
    {
      id: 'build-a-form',
      job: 'Build a form',
      entryIds: ['form', 'form-field', 'text-input', 'error-message'],
    },
  ]

  // Act
  const paths = readingPaths(catalog, plans)

  // Assert
  expect(paths).toEqual([
    {
      headingId: 'reading-path-build-a-form',
      job: 'Build a form',
      count: '3 entries',
      steps: [
        { number: 1, title: 'Form', address: '/atlas/components/form' },
        {
          number: 2,
          title: 'Text input',
          address: '/atlas/components/text-input',
        },
        {
          number: 3,
          title: 'Error message',
          address: '/atlas/components/error-message',
        },
      ],
    },
  ])
})

test('a path left with fewer than three published entries is not drawn', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('form', 'Form'),
      entryFile('text-input', 'Text input'),
    ],
    variantFiles: [],
  })
  const plans = [
    {
      id: 'build-a-form',
      job: 'Build a form',
      entryIds: ['form', 'form-field', 'text-input'],
    },
  ]

  // Act
  const paths = readingPaths(catalog, plans)

  // Assert
  expect(paths).toEqual([])
})
