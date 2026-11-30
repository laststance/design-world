import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { asInSample } from './published-sample.ts'

test('publishes Drawer and leaves every other entry a draft, whatever their own files say', () => {
  // Arrange
  const files = [
    ['content/atlas/components/drawer.mdx', 'draft: true\n'],
    ['content/atlas/components/drawer.mdx', 'draft: false\n'],
    ['content/atlas/components/modal.mdx', 'draft: true\n'],
    ['content/atlas/patterns/search.mdx', 'draft: false\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    'draft: false\n',
    'draft: false\n',
    'draft: true\n',
    'draft: true\n',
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
    ['content/atlas/components/index.mdx', 'title: Components\n'],
    ['content/index.mdx', 'title: Design World\n'],
    ['README.md', 'draft: true\n'],
    ['variants/drawer/drawer--push.aria.yml', '- button "Close"\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    'title: Components\n',
    'title: Design World\n',
    'draft: true\n',
    '- button "Close"\n',
  ])
})

test('refuses an entry or a variant that does not say whether it is published: the sample would show the real state', () => {
  // Arrange
  const entry = (): string =>
    asInSample('content/atlas/components/drawer.mdx', 'title: Drawer\n')
  const variant = (): string =>
    asInSample('variants/drawer/drawer--push.json', '{}')

  // Act
  const messages = [entry, variant].map((make) => {
    try {
      return make()
    } catch (error) {
      return error instanceof Error ? error.message.split(' has ')[0] : null
    }
  })

  // Assert
  expect(messages).toEqual([
    'content/atlas/components/drawer.mdx',
    'variants/drawer/drawer--push.json',
  ])
})

test('finds its lines in the real files of the entry and the variant it publishes', () => {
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
