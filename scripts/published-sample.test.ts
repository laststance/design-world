import { execFileSync, spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { asInSample, sampleFileOf } from './published-sample.ts'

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

test('copies a partial in an area as it is, whatever it holds, instead of failing the sample on it: no build reads it as a page', () => {
  // Arrange
  const files = [
    [
      'content/atlas/components/_notes.mdx',
      'Notes on drawers, no frontmatter.\n',
    ],
    ['content/atlas/_drafts/drawer.mdx', '---\ndraft: false\n---\n'],
  ] as const

  // Act
  const texts = files.map(([path, text]) => asInSample(path, text))

  // Assert
  expect(texts).toEqual([
    'Notes on drawers, no frontmatter.\n',
    '---\ndraft: false\n---\n',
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

test("leaves out of the sample an older recorder's leftover file and a recording run's own folder, which git ignores", () => {
  // Arrange
  // The sample copies the files git does not ignore: what a recording leaves behind must be ignored
  const leftovers = [
    'variants/drawer/drawer--overlay.png.recording',
    'variants/drawer/.recording-a1b2c3/drawer--overlay.png',
  ]

  // Act
  const checked = spawnSync(
    'git',
    ['check-ignore', '--no-index', '--verbose', '--non-matching', ...leftovers],
    { encoding: 'utf8' },
  )

  // Assert
  // Each path with the pattern that ignores it, without the file and line git names before the pattern
  expect(
    checked.stdout
      .trim()
      .split('\n')
      .map((line) => line.replace(/^[^:]*:\d*:/u, '')),
  ).toEqual([
    '*.recording\tvariants/drawer/drawer--overlay.png.recording',
    '.recording-*/\tvariants/drawer/.recording-a1b2c3/drawer--overlay.png',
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

test('refuses a file of the project that is a link, naming it, instead of copying the file it points to into the sample', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(join(projectRoot, 'private.png'), 'private picture')
  symlinkSync(
    join(projectRoot, 'private.png'),
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
  )
  symlinkSync(
    join(projectRoot, 'private.png'),
    join(projectRoot, 'variants/drawer/drawer--overlay.json'),
  )

  // Act
  const copies = [
    'variants/drawer/drawer--overlay.png',
    'variants/drawer/drawer--overlay.json',
  ].map((path) => {
    try {
      return sampleFileOf(projectRoot, path)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(copies).toEqual([
    'variants/drawer/drawer--overlay.png is a link: put the file itself there.',
    'variants/drawer/drawer--overlay.json is a link: put the file itself there.',
  ])
})

test('refuses a folder in place of a file of the project, naming it, instead of failing on a read of it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer/drawer--overlay.png'), {
    recursive: true,
  })

  // Act
  const copy = (() => {
    try {
      return sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png')
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  expect(copy).toBe(
    'variants/drawer/drawer--overlay.png is a folder, not a file: put the file itself there.',
  )
})

test('refuses a named pipe in place of a file of the project, naming it, instead of waiting for something to write to it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  execFileSync('mkfifo', [
    join(projectRoot, 'variants/drawer/drawer--overlay.json'),
  ])

  // Act
  const copy = (() => {
    try {
      return sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.json')
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  expect(copy).toBe(
    'variants/drawer/drawer--overlay.json is a named pipe, not a file: put the file itself there.',
  )
})

test("copies a still's bytes as they are and a variant's file as the sample has it", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.json'),
    '{"status":"draft"}',
  )

  // Act
  const still = sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png')
  const variant = sampleFileOf(
    projectRoot,
    'variants/drawer/drawer--overlay.json',
  )

  // Assert
  expect([still, variant]).toEqual([
    Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    '{\n  "status": "checked"\n}\n',
  ])
})
