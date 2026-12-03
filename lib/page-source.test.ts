import { expect, test } from 'vitest'

import {
  entryPlaceOf,
  frontmatterOf,
  withFrontmatterValue,
  withSourceSeen,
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

test('gives an entry whose owner opened only the sources given, each on its quoted day with the hash of its review, its comments and other keys as they were', () => {
  // Arrange
  const text = [
    '---',
    'title: Drawer # the entry',
    'read:',
    '  - title: Side sheets',
    "    lastSeen: '2026-11-24'",
    '    reviewHash: 4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b',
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
    {
      list: 'read',
      index: 1,
      day: '2026-05-31',
      reviewHash:
        '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    },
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
      '    reviewHash: 9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
      '  - a source written as words',
      'see: none yet',
      '---',
      '',
      '<EntryPage />',
      '',
    ].join('\n'),
  )
})

test('the owner’s yes to one link writes its quoted day and the hash of what was looked at into that use alone: every other use, comment and line of the page stays as written', () => {
  // Arrange
  const text = [
    '---',
    'title: Drawer # the entry',
    'read:',
    '  - source: m3-side-sheets-overview',
    '    lookFor: the two kinds of side sheet',
    "    lastSeen: '2026-11-24'",
    '    reviewHash: 4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b',
    'see:',
    '  - source: mdn-dialog-element # the platform',
    '    lookFor: show() against showModal()',
    '---',
    '',
    '<EntryPage />',
    '',
  ].join('\n')

  // Act
  const reviewed = withSourceSeen('drawer.mdx', text, {
    list: 'see',
    index: 0,
    day: '2026-12-03',
    reviewHash:
      '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  })

  // Assert
  expect(reviewed).toBe(
    [
      '---',
      'title: Drawer # the entry',
      'read:',
      '  - source: m3-side-sheets-overview',
      '    lookFor: the two kinds of side sheet',
      "    lastSeen: '2026-11-24'",
      '    reviewHash: 4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b',
      'see:',
      '  - source: mdn-dialog-element # the platform',
      '    lookFor: show() against showModal()',
      "    lastSeen: '2026-12-03'",
      '    reviewHash: 9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
      '---',
      '',
      '<EntryPage />',
      '',
    ].join('\n'),
  )
})

test('a second yes to the same link on the same day changes nothing: the page’s text is the same to the letter', () => {
  // Arrange
  const text = [
    '---',
    'title: Drawer',
    'read:',
    '  - source: m3-side-sheets-overview',
    '    lookFor: the two kinds of side sheet',
    '---',
    '',
  ].join('\n')
  const yes = {
    list: 'read',
    index: 0,
    day: '2026-12-03',
    reviewHash:
      '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  } as const
  const afterTheFirstYes = withSourceSeen('drawer.mdx', text, yes)

  // Act
  const afterTheSecondYes = withSourceSeen('drawer.mdx', afterTheFirstYes, yes)

  // Assert
  expect(afterTheSecondYes).toBe(
    [
      '---',
      'title: Drawer',
      'read:',
      '  - source: m3-side-sheets-overview',
      '    lookFor: the two kinds of side sheet',
      "    lastSeen: '2026-12-03'",
      '    reviewHash: 9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
      '---',
      '',
    ].join('\n'),
  )
  expect(afterTheSecondYes).toBe(afterTheFirstYes)
})

test('refuses to date a source the page does not list, naming the file, the place and the list', () => {
  // Arrange
  const text = [
    '---',
    'title: Drawer',
    'read:',
    '  - source: m3-side-sheets-overview',
    '    lookFor: the two kinds of side sheet',
    '---',
    '',
  ].join('\n')

  // Act
  const review = () =>
    withSourceSeen('drawer.mdx', text, {
      list: 'read',
      index: 1,
      day: '2026-12-03',
      reviewHash:
        '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    })

  // Assert
  expect(review).toThrow(
    'drawer.mdx has no source 2 under "read" for the owner to have opened.',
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
