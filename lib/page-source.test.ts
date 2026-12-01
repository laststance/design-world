import { expect, test } from 'vitest'

import {
  entryPlaceOf,
  frontmatterOf,
  withFrontmatterValue,
  withSourcesSeen,
} from './page-source.ts'

test('reads a frontmatter however its values are written: with comments, quotes and folded lines', () => {
  // Arrange
  const text = [
    '---',
    'title: "Drawer"',
    'draft: false # the owner has looked at it',
    'description: >-',
    '  A drawer is a panel',
    '  anchored to an edge.',
    '---',
    '',
    '<EntryPage />',
    '',
  ].join('\n')

  // Act
  const frontmatter = frontmatterOf('content/atlas/components/drawer.mdx', text)

  // Assert
  expect(frontmatter).toEqual({
    title: 'Drawer',
    draft: false,
    description: 'A drawer is a panel anchored to an edge.',
  })
})

test('gives a page with another value for one key, its comments, its other keys and its body as they were', () => {
  // Arrange
  const text =
    '---\ntitle: "Drawer"\ndraft: true # for now\nread: []\n---\n\n<EntryPage />\n'

  // Act
  const published = withFrontmatterValue('drawer.mdx', text, 'draft', false)

  // Assert
  expect(published).toBe(
    '---\ntitle: "Drawer"\ndraft: false # for now\nread: []\n---\n\n<EntryPage />\n',
  )
})

test('takes a file with Windows line ends, and one that ends with its frontmatter', () => {
  // Arrange
  const texts = [
    '---\r\ntitle: Drawer\r\n---\r\n\r\ntext\r\n',
    '---\ntitle: Drawer\n---',
  ]

  // Act
  const titles = texts.map((text) => frontmatterOf('drawer.mdx', text).title)

  // Assert
  expect(titles).toEqual(['Drawer', 'Drawer'])
})

test('refuses a page without frontmatter, one whose frontmatter is no list of keys, and a key the page does not have', () => {
  // Arrange
  const calls = [
    (): unknown => frontmatterOf('a.mdx', 'title: Drawer\n'),
    (): unknown => frontmatterOf('b.mdx', '---\njust words\n---\n'),
    (): unknown =>
      withFrontmatterValue(
        'c.mdx',
        '---\ntitle: Drawer\n---\n',
        'draft',
        false,
      ),
  ]

  // Act
  const messages = calls.map((call) => {
    try {
      return call()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(messages).toEqual([
    'a.mdx has no frontmatter.',
    'The frontmatter of b.mdx is no list of keys.',
    'c.mdx has no "draft".',
  ])
})

test('gives an entry whose owner opened only the sources given, each on its quoted day, its comments and other keys as they were', () => {
  // Arrange
  const text = [
    '---',
    'title: Drawer # the entry',
    'read:',
    '  - title: Side sheets',
    "    lastSeen: '2026-11-24'",
    '  - title: The Dialog element',
    '  - a source written as words',
    'see: none yet',
    '---',
    '',
    '<EntryPage />',
    '',
  ].join('\n')

  // Act
  const opened = withSourcesSeen('drawer.mdx', text, [
    { list: 'read', index: 1, day: '2026-05-31' },
  ])

  // Assert
  expect(opened).toBe(
    [
      '---',
      'title: Drawer # the entry',
      'read:',
      '  - title: Side sheets',
      '  - title: The Dialog element',
      "    lastSeen: '2026-05-31'",
      '  - a source written as words',
      'see: none yet',
      '---',
      '',
      '<EntryPage />',
      '',
    ].join('\n'),
  )
})

test('takes no partial or hidden file in an area for an entry: Blume and the catalog leave it out of the site', () => {
  // Arrange
  const paths = [
    'content/atlas/components/_notes.mdx',
    'content/atlas/components/.drawer.mdx',
    'content/atlas/_drafts/drawer.mdx',
    'content/atlas/.hidden/drawer.md',
  ]

  // Act
  const places = paths.map((path) => entryPlaceOf(path))

  // Assert
  expect(places).toEqual([null, null, null, null])
})

test('knows an entry by its file, also one named like an index and one in plain Markdown, and no index page', () => {
  // Arrange
  const paths = [
    'content/atlas/components/drawer.mdx',
    'content/atlas/components/z-index.mdx',
    'content/atlas/components/tabindex.md',
    'content/atlas/components/index.mdx',
    'content/atlas/components/index.md',
    'content/atlas/index.mdx',
    'content/index.mdx',
    'variants/drawer/drawer--push.json',
  ]

  // Act
  const addresses = paths.map((path) => entryPlaceOf(path)?.address ?? null)

  // Assert
  expect(addresses).toEqual([
    '/atlas/components/drawer',
    '/atlas/components/z-index',
    '/atlas/components/tabindex',
    null,
    null,
    null,
    null,
    null,
  ])
})
