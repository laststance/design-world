import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { findInBuild, whole } from './built-files.ts'
import { draftOnlyProse, entryStates, variantStates } from './content-state.ts'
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
    'variants/drawer--overlay.json',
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
    ['variants/drawer--overlay.json', true],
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
        `variants/${id}.json`,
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
  const isPublishedEntry = ({ address }: { readonly address: string }) =>
    address === '/atlas/components/drawer'
  const isCheckedVariant = ({ id }: { readonly id: string }) =>
    id === 'drawer--overlay'
  const draftEntries = entryStates().filter((entry) => !isPublishedEntry(entry))
  const draftVariants = variantStates().filter(
    (variant) => !isCheckedVariant(variant),
  )
  const needles = [
    ...draftEntries.map(({ address }) => whole(address)),
    ...draftVariants.flatMap(({ id }) => [whole(id), SPECIMEN_TEXTS[id] ?? '']),
    // A sentence the published entry or the checked variant shares with a draft is theirs to publish
    ...draftOnlyProse(
      { entries: draftEntries, variants: draftVariants },
      {
        entries: entryStates().filter(isPublishedEntry),
        variants: variantStates().filter(isCheckedVariant),
      },
    ),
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
  expect(text).toContain('- Modal: always blocks the page; a drawer need not')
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

test('a sentence a draft variant shares with the checked one is not taken for a leak: the checked one publishes it', () => {
  // Arrange
  const push = {
    id: 'drawer--push',
    prompt: 'Open the details beside the list.',
    keptBecause: 'It moves the list aside.',
    hasNarrowStill: true,
    isShown: false,
  }
  const overlay = {
    id: 'drawer--overlay',
    prompt: 'Open the details beside the list.',
    keptBecause: 'It covers the list.',
    hasNarrowStill: true,
    isShown: true,
  }

  // Act
  const prose = draftOnlyProse(
    { entries: [], variants: [push] },
    { entries: [], variants: [overlay] },
  )

  // Assert
  expect(prose).toEqual(['It moves the list aside.'])
})

test("a file of a partly published build that holds one sentence of a draft's Prompt is found, and a sentence the published entry shares with it is not", () => {
  // Arrange
  const drawer = {
    area: 'components',
    address: '/atlas/components/drawer',
    title: 'Drawer',
    definition: 'A drawer is a panel anchored to an edge of the screen.',
    prompt:
      'Open the details in a drawer anchored to the right edge. Return focus to the control that opened it.',
    sources: [],
    isPublished: true,
  }
  const modal = {
    area: 'components',
    address: '/atlas/components/modal',
    title: 'Modal',
    definition: 'A modal is a window that blocks the page behind it.',
    prompt:
      'Ask for the confirmation in a modal dialog centred on the screen. Return focus to the control that opened it.',
    sources: [],
    isPublished: false,
  }
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'llms.txt'),
    '# Design World\n\n- [Drawer](/atlas/components/drawer): Return focus to the control that opened it.\n\nAsk for the confirmation in a modal dialog centred on the screen.\n',
  )

  // Act
  const { found } = findInBuild(
    output,
    draftOnlyProse(
      { entries: [modal], variants: [] },
      { entries: [drawer], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'llms.txt: Ask for the confirmation in a modal dialog centred on the screen.',
  ])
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
