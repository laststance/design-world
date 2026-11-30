import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

import { findInBuild } from './built-files.ts'
import { entryStates, variantStates } from './content-state.ts'

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** What the content files say of each entry and variant: the build must hold what is published, and nothing else. */
const ENTRIES = entryStates()
const VARIANTS = variantStates()

/** Whether anything at all is published. */
const IS_ANYTHING_PUBLISHED = ENTRIES.some(({ isPublished }) => isPublished)

/** The texts that only a draft has: its page's address and definition, or its id, Prompt and reason. */
const DRAFT_TEXTS = [
  ...ENTRIES.filter(({ isPublished }) => !isPublished).flatMap(
    ({ address, definition }) => [address, definition],
  ),
  ...VARIANTS.filter(({ isShown }) => !isShown).flatMap(
    ({ id, prompt, keptBecause }) => [id, prompt, keptBecause],
  ),
]

/**
 * Asks the production build for addresses.
 *
 * @param request - The test's requests.
 * @param addresses - The addresses.
 * @returns Each address with its status, as one line.
 */
async function statusesOf(
  request: APIRequestContext,
  addresses: readonly string[],
): Promise<string[]> {
  return Promise.all(
    addresses.map(
      async (address) => `${address} ${(await request.get(address)).status()}`,
    ),
  )
}

/**
 * Writes what {@link statusesOf} must give: each address with the status its state asks for.
 *
 * @param addresses - The addresses.
 * @param isThere - Whether they are in the build.
 * @returns Each address with its status, as one line.
 */
function expectedStatuses(
  addresses: readonly string[],
  isThere: boolean,
): string[] {
  return addresses.map((address) => `${address} ${isThere ? 200 : 404}`)
}

// Every entry of the Atlas, whether it is a draft or published
for (const { address, isPublished } of ENTRIES) {
  test(`the production build has ${isPublished ? 'the' : 'no'} page, Markdown copy and JSON page of ${address}, which is ${isPublished ? 'published' : 'a draft'}`, async ({
    request,
  }) => {
    // Arrange
    const addresses = [
      address,
      `${address}.md`,
      `${address}.mdx`,
      `/api/docs/pages${address}.json`,
    ]

    // Act
    const statuses = await statusesOf(request, addresses)

    // Assert
    expect(statuses).toEqual(expectedStatuses(addresses, isPublished))
  })
}

test('the production build has the index of the Atlas, and of each area, exactly when it lists something', async ({
  request,
}) => {
  // Arrange
  const areas = [...new Set(ENTRIES.map(({ area }) => area))]
  const expected = [
    ...expectedStatuses(['/atlas', '/atlas.md'], IS_ANYTHING_PUBLISHED),
    ...areas.flatMap((area) =>
      expectedStatuses(
        [`/atlas/${area}`, `/atlas/${area}.md`],
        ENTRIES.some((entry) => entry.area === area && entry.isPublished),
      ),
    ),
  ]
  const addresses = expected.map((line) => line.split(' ')[0] ?? '')

  // Act
  const statuses = await statusesOf(request, addresses)

  // Assert
  expect(statuses).toEqual(expected)
})

// Everything the build offers to search engines and agents at once, where a draft would be easiest to miss
for (const address of [
  '/blume-search.json',
  '/llms.txt',
  '/llms-full.txt',
  '/api/docs/pages.json',
]) {
  test(`${address} of the production build names the home page and no draft`, async ({
    request,
  }) => {
    // Arrange
    const path = address

    // Act
    const text = await (await request.get(path)).text()

    // Assert
    expect(text).toContain('Design World')
    expect(DRAFT_TEXTS.filter((draftText) => text.includes(draftText))).toEqual(
      [],
    )
  })
}

test('the sidebar of the production build lists the home page and what is published, and nothing else', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  const draftTitles = ENTRIES.filter(({ isPublished }) => !isPublished).map(
    ({ title }) => title,
  )
  const publishedTitles = ENTRIES.filter(({ isPublished }) => isPublished).map(
    ({ title }) => title,
  )

  // Act
  await page.goto('/')
  const links = await page
    .locator('#blume-nav-drawer')
    .getByRole('link')
    .allTextContents()
  const titles = links.map((title) => title.trim())

  // Assert
  expect(titles[0]).toBe('Design World')
  expect(titles.filter((title) => draftTitles.includes(title))).toEqual([])
  expect(titles).toEqual(expect.arrayContaining(publishedTitles))
  // With nothing published there is nothing beside the home page, no empty section either
  expect(IS_ANYTHING_PUBLISHED || titles.length === 1).toBe(true)
})

test('the production home page says so honestly while nothing is published, and only then', async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)

  // Assert
  await expect(page.getByText('Nothing is published yet.')).toHaveCount(
    IS_ANYTHING_PUBLISHED ? 0 : 1,
  )
})

test('the top bar of the production build links the sections once something is published, and none before', async ({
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
  ).toHaveCount(IS_ANYTHING_PUBLISHED ? 1 : 0)
})

test('every link on the production home page opens a page, and none leads into an empty Atlas', async ({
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
  const statuses = await statusesOf(request, internalPaths)

  // Assert
  expect(internalPaths.length).toBeGreaterThan(0)
  expect(statuses).toEqual(expectedStatuses(internalPaths, true))
  expect(internalPaths.some((path) => path.startsWith('/atlas'))).toBe(
    IS_ANYTHING_PUBLISHED,
  )
})

// Every variant that has a file, whether the owner has checked it or not
for (const { id, isShown, hasNarrowStill } of VARIANTS) {
  test(`the production build has ${isShown ? 'the' : 'no'} specimen page, JSON file and still of ${id}, which it ${isShown ? 'shows' : 'does not show'}`, async ({
    request,
  }) => {
    // Arrange
    const addresses = [
      `/specimens/${id}`,
      `/api/variant/${id}.json`,
      `/stills/${id}.png`,
      ...(hasNarrowStill ? [`/stills/${id}.narrow.png`] : []),
    ]

    // Act
    const statuses = await statusesOf(request, addresses)

    // Assert
    expect(statuses).toEqual(expectedStatuses(addresses, isShown))
  })
}

test('no file of the production build carries the address, definition, id, Prompt or reason of a draft', () => {
  // Arrange
  const texts = DRAFT_TEXTS

  // Act
  const { fileCount, found } = findInBuild(PRODUCTION_OUTPUT, texts)

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('while it shows no variant, the production build bundles no specimen: neither its sample text nor the host that runs one', () => {
  // Arrange
  const isAnyVariantShown = VARIANTS.some(({ isShown }) => isShown)
  // The frame protocol's mark of a specimen's overlay, which the specimen host and every specimen carry, and two rows
  // of the fake application
  const specimenTexts = [
    'data-specimen-overlay',
    'Release notes',
    'Quarterly plan',
  ]

  // Act
  const { fileCount, found } = findInBuild(
    PRODUCTION_OUTPUT,
    isAnyVariantShown ? [] : specimenTexts,
  )

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('no file of the production build names a folder of the machine that built it', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

  // Act
  const { fileCount, found } = findInBuild(PRODUCTION_OUTPUT, [projectRoot])

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})
