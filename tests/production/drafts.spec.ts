import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/** A mention of either draft entry, by name or by address. */
const DRAFT_ENTRY = /drawer|modal/iu

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

test('the production build has no page, Markdown copy or JSON page for either draft entry', async ({
  request,
}) => {
  // Arrange
  const paths = [
    '/atlas/components/drawer',
    '/atlas/components/drawer.md',
    '/atlas/components/drawer.mdx',
    '/api/docs/pages/atlas/components/drawer.json',
    '/atlas/components/modal',
    '/atlas/components/modal.md',
    '/atlas/components/modal.mdx',
    '/api/docs/pages/atlas/components/modal.json',
  ]

  // Act
  const statuses = await Promise.all(
    paths.map(async (path) => (await request.get(path)).status()),
  )

  // Assert
  expect(statuses).toEqual([404, 404, 404, 404, 404, 404, 404, 404])
})

test('the production build leaves out the Atlas and Components indexes, which would list nothing', async ({
  request,
}) => {
  // Arrange
  const paths = [
    '/atlas',
    '/atlas.md',
    '/atlas/components',
    '/atlas/components.md',
  ]

  // Act
  const statuses = await Promise.all(
    paths.map(async (path) => (await request.get(path)).status()),
  )

  // Assert
  expect(statuses).toEqual([404, 404, 404, 404])
})

test('the search index of the production build holds neither draft entry', async ({
  request,
}) => {
  // Arrange
  const indexPath = '/blume-search.json'

  // Act
  const searchIndex = await (await request.get(indexPath)).text()

  // Assert
  expect(searchIndex).not.toMatch(DRAFT_ENTRY)
})

test('llms.txt and llms-full.txt of the production build name neither draft entry', async ({
  request,
}) => {
  // Arrange
  const paths = ['/llms.txt', '/llms-full.txt']

  // Act
  const texts = await Promise.all(
    paths.map(async (path) => (await request.get(path)).text()),
  )

  // Assert
  expect(texts.map((text) => DRAFT_ENTRY.test(text))).toEqual([false, false])
})

test('the sidebar of the production build lists no draft entry and no empty section', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/')
  const sidebarLinks = page.locator('#blume-nav-drawer').getByRole('link')

  // Assert
  await expect(sidebarLinks).toHaveText(['Design World'])
})

test('the production home page shows honestly that nothing is published yet', async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)

  // Assert
  await expect(page.getByText('Nothing is published yet.')).toBeVisible()
})

test('the top bar of the production build links no section while nothing is published', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/')

  // Assert
  await expect(
    page
      .locator('[data-blume-header]')
      .getByRole('navigation', { name: 'Sections' }),
  ).toHaveCount(0)
})

test('every link on the production home page opens a page, and none leads into the empty Atlas', async ({
  page,
  request,
}) => {
  // Arrange
  await page.goto('/')
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    )
  const internalPaths = [
    ...new Set(hrefs.map((href) => href.split('#')[0] ?? '')),
  ]

  // Act
  const deadOrEmptyLinks: string[] = []
  // Follow every internal link once
  for (const path of internalPaths) {
    const status = (await request.get(path)).status()
    // A link is wrong when it opens nothing, or opens the Atlas, which has nothing published
    if (status !== 200 || path.startsWith('/atlas')) {
      deadOrEmptyLinks.push(`${path} (${status})`)
    }
  }

  // Assert
  expect(internalPaths.length).toBeGreaterThan(0)
  expect(deadOrEmptyLinks).toEqual([])
})

test('the production build has no specimen page, no JSON file and no still of a draft variant', async ({
  request,
}) => {
  // Arrange
  const paths = [
    '/specimens/drawer--overlay',
    '/specimens/modal--confirm',
    '/api/variant/drawer--overlay.json',
    '/api/variant/modal--confirm.json',
    '/stills/drawer--overlay.png',
    '/stills/drawer--overlay.narrow.png',
    '/stills/modal--confirm.png',
  ]

  // Act
  const statuses = await Promise.all(
    paths.map(async (path) => (await request.get(path)).status()),
  )

  // Assert
  expect(statuses).toEqual([404, 404, 404, 404, 404, 404, 404])
})

test('no file of the production build carries code or sample text of a draft specimen', () => {
  // Arrange
  // The bundler names its chunks by hash, so the build's files are read from disk rather than asked for by address
  const draftTexts = [
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
    'Release notes',
    'Quarterly plan',
  ]
  const files = readdirSync(PRODUCTION_OUTPUT, {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))

  // Act
  const draftTextsFound = files.flatMap((file) => {
    const bytes = readFileSync(file)
    return draftTexts
      .filter((text) => bytes.includes(text))
      .map((text) => `${relative(PRODUCTION_OUTPUT, file)}: ${text}`)
  })

  // Assert
  expect(files.length).toBeGreaterThan(0)
  expect(draftTextsFound).toEqual([])
})

test('while it shows no variant, the production build bundles no specimen route, not even the host that runs one', () => {
  // Arrange
  // The frame protocol's mark of a specimen's overlay: the specimen host and every specimen carry it
  const specimenMark = 'data-specimen-overlay'
  const files = readdirSync(PRODUCTION_OUTPUT, {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))

  // Act
  const filesWithSpecimenCode = files
    .filter((file) => readFileSync(file).includes(specimenMark))
    .map((file) => relative(PRODUCTION_OUTPUT, file))

  // Assert
  expect(files.length).toBeGreaterThan(0)
  expect(filesWithSpecimenCode).toEqual([])
})
