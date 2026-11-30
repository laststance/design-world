import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { findInBuild, whole } from './built-files.ts'
import { entryStates, variantStates } from './content-state.ts'
import { SPECIMEN_TEXTS } from './specimen-texts.ts'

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
    ...entryStates()
      .filter(({ address }) => address !== '/atlas/components/drawer')
      .flatMap(({ address }) => [
        `${address.slice(1)}/index.html`,
        `${address.slice(1)}.md`,
        `${address.slice(1)}.mdx`,
        `api/docs/pages${address}.json`,
      ]),
    ...variantStates()
      .filter(({ id }) => id !== 'drawer--overlay')
      .flatMap(({ id }) => [
        `api/variant/${id}.json`,
        `specimens/${id}/index.html`,
        `stills/${id}.png`,
        `stills/${id}.narrow.png`,
      ]),
  ]

  // Act
  const found = present(paths)

  // Assert
  expect(found.length).toBeGreaterThan(0)
  expect(found.filter(([, isThere]) => isThere)).toEqual([])
})

test('no file of a partly published build names a draft variant, carries its Prompt or its code, and none links to a draft entry', () => {
  // Arrange
  const drafts = variantStates().filter(({ id }) => id !== 'drawer--overlay')
  const needles = [
    ...entryStates()
      .filter(({ address }) => address !== '/atlas/components/drawer')
      .flatMap(({ address, definition }) => [whole(address), definition]),
    ...drafts.flatMap(({ id, prompt, keptBecause }) => [
      whole(id),
      prompt,
      keptBecause,
      SPECIMEN_TEXTS[id] ?? '',
    ]),
  ]

  // Act
  const { fileCount, found } = findInBuild(SAMPLE_OUTPUT, needles)
  const ofTheChecked = findInBuild(SAMPLE_OUTPUT, [
    SPECIMEN_TEXTS['drawer--overlay'] ?? '',
  ])

  // Assert
  expect(needles.length).toBeGreaterThan(0)
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
  // What is looked for can be found: the code of the variant this build shows is in it
  expect(ofTheChecked.found.length).toBeGreaterThan(0)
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
