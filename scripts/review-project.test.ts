import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { check, resolveConfig } from 'prettier'
import { expect, onTestFinished, test } from 'vitest'

import {
  buildCatalog,
  readCatalogFiles,
  shownDecisions,
  shownVariants,
} from '../lib/catalog.ts'
import { withFrontmatterValue } from '../lib/page-source.ts'

import { waitingItems } from './review-items.ts'
import { runReview, runTakeDown } from './review-session.ts'
import type { ReviewPorts } from './review-session.ts'
import { withVariantReview } from './review-writes.ts'

/** The day the reviews below run on. */
const TODAY = new Date('2026-12-03T09:00:00Z')

/**
 * Copies the project's content, variants and specimens into a folder of the test's own, each file as it is.
 *
 * @returns The folder of the copy, which is removed when the test ends.
 */
function copyOfTheProject(): string {
  const copy = mkdtempSync(join(tmpdir(), 'design-world-review-'))
  onTestFinished(() => {
    rmSync(copy, { recursive: true })
  })
  const paths = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      'content',
      'variants',
      'specimens',
    ],
    { encoding: 'utf8' },
  )
    .split('\0')
    .filter((path) => path !== '')
  // Each file in its place in the copy
  for (const path of paths) {
    mkdirSync(dirname(join(copy, path)), { recursive: true })
    writeFileSync(join(copy, path), readFileSync(path))
  }
  return copy
}

/**
 * Gives the review session the files of a folder and an owner who answers yes to every question, with a running
 * variant that passes its accessibility check; it keeps which files were written.
 *
 * @param projectRoot - The folder.
 * @returns The ports, and the files written so far.
 */
function ownerWhoSaysYes(projectRoot: string): {
  readonly ports: ReviewPorts
  readonly written: Set<string>
} {
  const written = new Set<string>()
  return {
    written,
    ports: {
      say: (): void => undefined,
      ask: async () => Promise.resolve('y'),
      open: (): void => undefined,
      accessibilityViolations: async () => Promise.resolve([]),
      read: (file) =>
        existsSync(join(projectRoot, file))
          ? readFileSync(join(projectRoot, file), 'utf8')
          : null,
      write: (file, text): void => {
        written.add(file)
        writeFileSync(join(projectRoot, file), text)
      },
      day: '2026-12-03',
      origin: 'http://127.0.0.1:8825',
    },
  }
}

test('on the project’s own content the helper’s yes stands: once every item that waits got one, the catalog takes every link as seen and every variant as checked, nothing waits, and each file the helper wrote is as Prettier formats it', async () => {
  // Arrange
  const projectRoot = copyOfTheProject()
  const { ports, written } = ownerWhoSaysYes(projectRoot)
  const waiting = waitingItems(readCatalogFiles(projectRoot), TODAY)

  // Act
  const outcome = await runReview(waiting, ports)
  const catalog = buildCatalog({
    ...readCatalogFiles(projectRoot),
    showDrafts: false,
  })
  const filesPrettierWouldChange = (
    await Promise.all(
      [...written].map(async (file) => {
        const options = await resolveConfig(join(process.cwd(), file))
        const isFormatted = await check(
          readFileSync(join(projectRoot, file), 'utf8'),
          { ...options, filepath: file },
        )
        return isFormatted ? null : file
      }),
    )
  ).filter((file) => file !== null)

  // Assert
  expect(waiting.length).toBeGreaterThan(0)
  expect(outcome).toEqual({
    yes: waiting.length,
    no: 0,
    skipped: 0,
    refused: 0,
    stoppedEarly: false,
  })
  expect(waitingItems(readCatalogFiles(projectRoot), TODAY)).toEqual([])
  expect(catalog.variants.filter(({ status }) => status !== 'checked')).toEqual(
    [],
  )
  expect(filesPrettierWouldChange).toEqual([])
})

test('a take-down always builds: with everything published, taking down a variant a published decision compares leaves a production catalog that shows neither, where the variant made a draft alone fails the build', async () => {
  // Arrange
  const projectRoot = copyOfTheProject()
  const { ports } = ownerWhoSaysYes(projectRoot)
  await runReview(waitingItems(readCatalogFiles(projectRoot), TODAY), ports)
  // The owner publishes every entry and every decision
  for (const { path } of readCatalogFiles(projectRoot).contentFiles) {
    const text = readFileSync(join(projectRoot, path), 'utf8')
    // An index page says nothing of drafts and stays as it is
    if (/^draft: true$/mu.test(text)) {
      writeFileSync(
        join(projectRoot, path),
        withFrontmatterValue(path, text, 'draft', false),
      )
    }
  }
  const published = buildCatalog({
    ...readCatalogFiles(projectRoot),
    showDrafts: false,
  })
  const [decision] = shownDecisions(published)
  const comparedId = decision?.variants[0]?.id ?? 'no decision is published'
  const compared = published.variants.find(({ id }) => id === comparedId)
  const variantFile = compared?.file ?? 'no variant is compared'
  const checkedText = readFileSync(join(projectRoot, variantFile), 'utf8')

  // Act
  writeFileSync(
    join(projectRoot, variantFile),
    withVariantReview(variantFile, checkedText, null),
  )
  const buildWithTheVariantAloneADraft = (): unknown =>
    buildCatalog({ ...readCatalogFiles(projectRoot), showDrafts: false })
  const failure = (() => {
    try {
      buildWithTheVariantAloneADraft()
      return 'the build passed'
    } catch (error) {
      return String(error).includes('(DW1604)') ? 'DW1604' : String(error)
    }
  })()
  writeFileSync(join(projectRoot, variantFile), checkedText)
  const takenDown = await runTakeDown(
    readCatalogFiles(projectRoot),
    comparedId,
    ports,
  )
  const afterTheTakeDown = buildCatalog({
    ...readCatalogFiles(projectRoot),
    showDrafts: false,
  })

  // Assert
  expect(shownDecisions(published).map(({ id }) => id)).toContain(
    'drawer-over-or-beside',
  )
  expect(failure).toBe('DW1604')
  expect(takenDown).toContain(variantFile)
  expect(
    shownVariants(afterTheTakeDown).map(({ variant }) => variant.id),
  ).not.toContain(comparedId)
  expect(
    shownDecisions(afterTheTakeDown).filter(({ variants }) =>
      variants.some(({ id }) => id === comparedId),
    ),
  ).toEqual([])
})

test('an edit to the shell the specimens share leaves every reviewed variant checked, and an edit to a variant’s own file makes that variant, and no other, a draft that waits again', async () => {
  // Arrange
  const projectRoot = copyOfTheProject()
  const { ports } = ownerWhoSaysYes(projectRoot)
  await runReview(waitingItems(readCatalogFiles(projectRoot), TODAY), ports)
  const waitingNow = (): string[] =>
    waitingItems(readCatalogFiles(projectRoot), TODAY).map(
      (item) => `${item.file}: ${item.waits}`,
    )
  const addALine = (file: string): void => {
    writeFileSync(
      join(projectRoot, file),
      `${readFileSync(join(projectRoot, file), 'utf8')}// a line more\n`,
    )
  }

  // Act
  addALine('specimens/shared/AppScreen.tsx')
  addALine('specimens/drawer/PanelParts.tsx')
  const afterTheShellsChanged = waitingNow()
  // Inline is compared by no decision: a published decision whose variant falls back to a draft stops the build
  addALine('specimens/drawer/Inline.tsx')
  const afterInlineChanged = waitingNow()
  const draftsForProduction = buildCatalog({
    ...readCatalogFiles(projectRoot),
    showDrafts: false,
  })
    .variants.filter(({ status }) => status !== 'checked')
    .map(({ id }) => id)

  // Assert
  expect(afterTheShellsChanged).toEqual([])
  expect(afterInlineChanged).toEqual([
    'variants/drawer/drawer--inline.json: changed',
  ])
  expect(draftsForProduction).toEqual(['drawer--inline'])
})
