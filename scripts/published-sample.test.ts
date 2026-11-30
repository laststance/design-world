import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { asInSample } from './published-sample.ts'

test('publishes Drawer and leaves every other entry a draft, whatever their own files say', () => {
  // Arrange
  const files = [
    ['content/atlas/components/drawer.mdx', '---\ndraft: true\n---\n'],
    ['content/atlas/components/drawer.mdx', '---\ndraft: false\n---\n'],
    ['content/atlas/components/modal.mdx', '---\ndraft: true\n---\n'],
    ['content/atlas/patterns/search.mdx', '---\ndraft: false\n---\n'],
    ['content/atlas/components/z-index.mdx', '---\ndraft: false\n---\n'],
    ['content/atlas/components/tab.md', '---\ndraft: false\n---\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    '---\ndraft: false\n---\n',
    '---\ndraft: false\n---\n',
    '---\ndraft: true\n---\n',
    '---\ndraft: true\n---\n',
    '---\ndraft: true\n---\n',
    '---\ndraft: true\n---\n',
  ])
})

test('takes an entry and a variant however an author writes them: with a comment, in quotes, in another layout', () => {
  // Arrange
  const files = [
    [
      'content/atlas/components/drawer.mdx',
      '---\ntitle: "Drawer"\ndraft: true # pending review\n---\n',
    ],
    ['variants/drawer/drawer--overlay.json', '{"status":"draft","id":"a"}'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    '---\ntitle: "Drawer"\ndraft: false # pending review\n---\n',
    '{\n  "status": "checked",\n  "id": "a"\n}\n',
  ])
})

test('has the owner check the Overlay variant and no other, whatever their own files say', () => {
  // Arrange
  const files = [
    ['variants/drawer/drawer--overlay.json', '{\n  "status": "draft"\n}\n'],
    ['variants/drawer/drawer--push.json', '{\n  "status": "draft"\n}\n'],
    ['variants/modal/modal--confirm.json', '{\n  "status": "checked"\n}\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    '{\n  "status": "checked"\n}\n',
    '{\n  "status": "draft"\n}\n',
    '{\n  "status": "draft"\n}\n',
  ])
})

test('leaves every other file as it is, index pages among them', () => {
  // Arrange
  const files = [
    ['content/atlas/components/index.mdx', '---\ntitle: Components\n---\n'],
    ['content/index.mdx', '---\ntitle: Design World\n---\n'],
    ['README.md', 'draft: true\n'],
    ['variants/drawer/drawer--push.aria.yml', '- button "Close"\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    '---\ntitle: Components\n---\n',
    '---\ntitle: Design World\n---\n',
    'draft: true\n',
    '- button "Close"\n',
  ])
})

test('refuses an entry or a variant that does not say whether it is published: the sample would show the real state', () => {
  // Arrange
  const makes = [
    (): string =>
      asInSample(
        'content/atlas/components/drawer.mdx',
        '---\ntitle: Drawer\n---\n',
      ),
    (): string => asInSample('variants/drawer/drawer--push.json', '{}'),
    (): string => asInSample('variants/drawer/drawer--push.json', '[]'),
    (): string => asInSample('variants/drawer/drawer--push.json', 'null'),
  ]

  // Act
  const messages = makes.map((make) => {
    try {
      return make()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(messages).toEqual([
    'content/atlas/components/drawer.mdx has no "draft".',
    'variants/drawer/drawer--push.json has no "status".',
    'variants/drawer/drawer--push.json has no "status".',
    'variants/drawer/drawer--push.json has no "status".',
  ])
})

test('finds what it changes in the real files of the entry and the variant it publishes', () => {
  // Arrange
  const paths = [
    'content/atlas/components/drawer.mdx',
    'variants/drawer/drawer--overlay.json',
  ]

  // Act
  const texts = paths.map((path) =>
    asInSample(path, readFileSync(path, 'utf8')),
  )

  // Assert
  expect([
    texts[0]?.includes('\ndraft: false\n'),
    texts[1]?.includes('"status": "checked"'),
  ]).toEqual([true, true])
})
