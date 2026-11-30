import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { findInBuild } from './built-files.ts'

/** The folder of the sample build: Drawer published with its Overlay variant checked, everything else a draft. */
const SAMPLE_OUTPUT = fileURLToPath(
  new URL('../../.published-sample/dist/', import.meta.url),
)

/**
 * Tells which files of the sample build are there.
 *
 * @param paths - The files' paths in the build.
 * @returns Each path with whether it is there.
 */
function present(paths: readonly string[]): (readonly [string, boolean])[] {
  return paths.map(
    (path) => [path, existsSync(`${SAMPLE_OUTPUT}${path}`)] as const,
  )
}

test('a published entry has its page, its copies, its indexes and its checked variant', () => {
  // Arrange
  const paths = [
    'index.html',
    'atlas/index.html',
    'atlas/components/index.html',
    'atlas/components/drawer/index.html',
    'atlas/components/drawer.md',
    'atlas/components/drawer.mdx',
    'api/docs/pages/atlas/components/drawer.json',
    'api/variant/drawer--overlay.json',
    'specimens/drawer--overlay/index.html',
    'stills/drawer--overlay.png',
    'stills/drawer--overlay.narrow.png',
  ]

  // Act
  const found = present(paths)

  // Assert
  expect(found).toEqual([
    ['index.html', true],
    ['atlas/index.html', true],
    ['atlas/components/index.html', true],
    ['atlas/components/drawer/index.html', true],
    ['atlas/components/drawer.md', true],
    ['atlas/components/drawer.mdx', true],
    ['api/docs/pages/atlas/components/drawer.json', true],
    ['api/variant/drawer--overlay.json', true],
    ['specimens/drawer--overlay/index.html', true],
    ['stills/drawer--overlay.png', true],
    ['stills/drawer--overlay.narrow.png', true],
  ])
})

test('a draft beside a published entry, and a draft variant beside a checked one, have no file', () => {
  // Arrange
  const paths = [
    'atlas/components/modal/index.html',
    'atlas/components/modal.md',
    'atlas/components/modal.mdx',
    'api/docs/pages/atlas/components/modal.json',
    'api/variant/drawer--push.json',
    'api/variant/drawer--inline.json',
    'api/variant/modal--confirm.json',
    'specimens/drawer--push/index.html',
    'specimens/drawer--inline/index.html',
    'specimens/modal--confirm/index.html',
    'stills/drawer--push.png',
    'stills/drawer--inline.png',
    'stills/modal--confirm.png',
  ]

  // Act
  const found = present(paths)

  // Assert
  expect(found.filter(([, isThere]) => isThere)).toEqual([])
})

test('no file of a partly published build names a draft variant or carries its Prompt, and none links to a draft entry', () => {
  // Arrange
  const draftTexts = [
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
    '/atlas/components/modal',
    'A modal is a dialog that takes over the screen',
    'pushes the list narrower instead of covering it',
    'part of the page’s layout',
    "part of the page's layout",
    'Delete Release notes?',
  ]

  // Act
  const { fileCount, found } = findInBuild(SAMPLE_OUTPUT, draftTexts)

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('the published entry still names the draft it is confused with, as words without a link', () => {
  // Arrange
  const page = 'atlas/components/drawer.md'

  // Act
  const text = readFileSync(`${SAMPLE_OUTPUT}${page}`, 'utf8')

  // Assert
  expect(text).toContain(
    '- Modal: blocks the page behind it until it is closed',
  )
})

test('a build does not look into reference/: the math of a page there brings nothing into it', () => {
  // Arrange
  // The fonts of the styles that draw math, which a build ships as soon as it has found some
  const mathTexts = ['KaTeX']

  // Act
  const { fileCount, found } = findInBuild(SAMPLE_OUTPUT, mathTexts)

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('no file of a partly published build names a folder of the machine that built it', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

  // Act
  const { fileCount, found } = findInBuild(SAMPLE_OUTPUT, [projectRoot])

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})
