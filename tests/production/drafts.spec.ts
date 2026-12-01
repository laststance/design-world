import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

import { classesSelectedIn, findInBuild, whole } from './built-files.ts'
import { draftOnlyProse, entryStates, variantStates } from './content-state.ts'
import { SPECIMEN_CLASSES, SPECIMEN_TEXTS } from './specimen-texts.ts'

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** What the content files say of each entry and variant: the build must hold what is published, and nothing else. */
const ENTRIES = entryStates()
const VARIANTS = variantStates()

/** Whether anything at all is published. */
const IS_ANYTHING_PUBLISHED = ENTRIES.some(({ isPublished }) => isPublished)

/** The prose that only a draft has: an entry's definition and own Prompt, a variant's Prompt and the reason it was kept. */
const DRAFT_PROSE = draftOnlyProse(
  {
    entries: ENTRIES.filter(({ isPublished }) => !isPublished),
    variants: VARIANTS.filter(({ isShown }) => !isShown),
  },
  {
    entries: ENTRIES.filter(({ isPublished }) => isPublished),
    variants: VARIANTS.filter(({ isShown }) => isShown),
  },
)

/** What names a draft: its page's address, or its id. */
const DRAFT_NAMES = [
  ...ENTRIES.filter(({ isPublished }) => !isPublished).map(
    ({ address }) => address,
  ),
  ...VARIANTS.filter(({ isShown }) => !isShown).map(({ id }) => id),
].map((name) => whole(name))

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
    expect([
      DRAFT_PROSE.filter((prose) => text.includes(prose)),
      DRAFT_NAMES.filter((name) => name.test(text)),
    ]).toEqual([[], []])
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

test('the production home page and its Markdown copy send the reader on to an area only once one is published, and never into an empty list', async ({
  page,
  request,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)
  const markdown = await (await request.get('/index.md')).text()

  // Assert
  await expect(
    page.getByText('Choose an area to find a pattern.', { exact: true }),
  ).toHaveCount(IS_ANYTHING_PUBLISHED ? 1 : 0)
  await expect(page.getByText('Open a pattern below')).toHaveCount(0)
  expect([
    markdown.includes('Choose an area to find a pattern.'),
    markdown.includes('Open a pattern below'),
    markdown.includes('## Pattern library\n\nNothing is published yet.'),
  ]).toEqual([IS_ANYTHING_PUBLISHED, false, !IS_ANYTHING_PUBLISHED])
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
      `/variants/${id}.json`,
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
  const needles = [...DRAFT_PROSE, ...DRAFT_NAMES]

  // Act
  const { fileCount, found } = findInBuild(PRODUCTION_OUTPUT, needles)

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('the production build bundles the specimens of the variants it shows, and no code and no style rule of any other', () => {
  // Arrange
  const hidden = VARIANTS.filter(({ isShown }) => !isShown).map(
    ({ id }) => SPECIMEN_TEXTS[id] ?? '',
  )
  const shown = VARIANTS.filter(({ isShown }) => isShown).map(
    ({ id }) => SPECIMEN_TEXTS[id] ?? '',
  )

  // Act
  const ofHidden = findInBuild(PRODUCTION_OUTPUT, hidden)
  const missing = shown.filter(
    (text) => findInBuild(PRODUCTION_OUTPUT, [text]).found.length === 0,
  )

  // Assert
  expect(ofHidden.found).toEqual([])
  expect(missing).toEqual([])
})

test("the style sheets of the production build hold the rules of the specimens of the variants it shows, and no rule that only another variant's specimen asks for", () => {
  // Arrange
  const shown = VARIANTS.filter(({ isShown }) => isShown).map(({ id }) => id)

  // Act
  const selected = classesSelectedIn(PRODUCTION_OUTPUT)
  const styled = VARIANTS.filter(({ id }) =>
    selected.has(SPECIMEN_CLASSES[id] ?? ''),
  ).map(({ id }) => id)

  // Assert
  expect(selected.size).toBeGreaterThan(0)
  expect(styled).toEqual(shown)
})

test('the production tests know every entry and every variant, and a text and a class of each specimen that are in its code', () => {
  // Arrange
  const specimenCode = readdirSync(
    new URL('../../specimens/', import.meta.url),
    { recursive: true, withFileTypes: true },
  )
    .filter(
      (entry) =>
        entry.isFile() &&
        /\.tsx?$/u.test(entry.name) &&
        !/\.test\.tsx?$/u.test(entry.name),
    )
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'))

  // Act
  const filesWithMarks = VARIANTS.map(({ id }) =>
    [SPECIMEN_TEXTS[id] ?? '', SPECIMEN_CLASSES[id] ?? ''].map((mark) =>
      mark === ''
        ? `${id} has no mark`
        : specimenCode.filter((code) => code.includes(mark)).length,
    ),
  )

  // Assert
  expect(ENTRIES.length).toBeGreaterThan(0)
  expect(VARIANTS.length).toBeGreaterThan(0)
  // Each text and each class is in one file of the specimens and in no other
  expect(filesWithMarks).toEqual(VARIANTS.map(() => [1, 1]))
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

test("a draft's address or id is looked for where it stands alone: another's that begins or ends like it is not the draft's", () => {
  // Arrange
  const texts = [
    'href="/atlas/components/menu"',
    'href="/atlas/components/menu-button"',
    '"/atlas/components/menu.md"',
    'data-variant-tab="drawer--push"',
    'data-variant-tab="nav-drawer--push"',
    'data-variant-tab="drawer--push-over"',
  ]

  // Act
  const found = texts.map((text) => [
    whole('/atlas/components/menu').test(text),
    whole('drawer--push').test(text),
  ])

  // Assert
  expect(found).toEqual([
    [true, false],
    [false, false],
    [true, false],
    [false, true],
    [false, false],
    [false, false],
  ])
})

test("a draft's address is found after a host's name and after a folder too, as an absolute link or a JSON page's path names it", () => {
  // Arrange
  const texts = [
    'href="https://design-world.example/atlas/components/menu"',
    '"/api/docs/pages/atlas/components/menu.json"',
    'href="https://design-world.example/atlas/components/menu-button"',
  ]

  // Act
  const found = texts.map((text) => whole('/atlas/components/menu').test(text))

  // Assert
  expect(found).toEqual([true, true, false])
})

test("the prose only a draft has takes in a draft entry's own Prompt beside its definition", () => {
  // Arrange
  const modal = {
    area: 'components',
    address: '/atlas/components/modal',
    title: 'Modal',
    definition: 'A modal is a window that blocks the page behind it.',
    prompt: 'Open the form in a modal and keep focus inside it.',
    sources: [],
    isPublished: false,
    readerTexts: [
      'Modal',
      'A modal is a window that blocks the page behind it.',
      'Open the form in a modal and keep focus inside it.',
    ],
  }

  // Act
  const prose = draftOnlyProse(
    { entries: [modal], variants: [] },
    { entries: [], variants: [] },
  )

  // Assert
  expect(prose).toEqual([
    'A modal is a window that blocks the page behind it.',
    'Open the form in a modal and keep focus inside it.',
  ])
})

test("a file of a build that holds one sentence of a draft's Prompt, and nothing else of the draft, is found", () => {
  // Arrange
  const modal = {
    area: 'components',
    address: '/atlas/components/modal',
    title: 'Modal',
    definition: 'A modal is a window that blocks the page behind it.',
    prompt:
      'Ask for the confirmation in a modal dialog centred on the screen. Return focus to the control that opened it.',
    sources: [],
    isPublished: false,
    readerTexts: [
      'Modal',
      'A modal is a window that blocks the page behind it.',
      'Ask for the confirmation in a modal dialog centred on the screen. Return focus to the control that opened it.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'llms.txt'),
    '# Design World\n\nAsk for the confirmation in a modal dialog centred on the screen.\n',
  )

  // Act
  const { found } = findInBuild(
    output,
    draftOnlyProse(
      { entries: [modal], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'llms.txt: Ask for the confirmation in a modal dialog centred on the screen.',
  ])
})

test("a page of a build that sets a word of a draft's sentence in an inline element, or breaks the sentence's line, is found, as a reader reads the page's text", () => {
  // Arrange
  const drawer = {
    area: 'components',
    address: '/atlas/components/drawer',
    title: 'Drawer',
    definition: 'A drawer is a panel anchored to an edge of the screen.',
    prompt:
      'Open the details in a drawer anchored to the right edge. Return focus to the control that opened it.',
    sources: [],
    isPublished: false,
    readerTexts: [
      'Drawer',
      'A drawer is a panel anchored to an edge of the screen.',
      'Open the details in a drawer anchored to the right edge. Return focus to the control that opened it.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas'), { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p>Open the details in a <em>drawer</em> anchored to the right edge.</p>\n',
  )
  writeFileSync(
    join(output, 'atlas/index.html'),
    '<!doctype html><p>Open the details in a\n  <a href="/atlas">drawer</a> anchored to the right edge.</p>\n',
  )

  // Act
  const { found } = findInBuild(
    output,
    draftOnlyProse(
      { entries: [drawer], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found.toSorted()).toEqual([
    'atlas/index.html: Open the details in a drawer anchored to the right edge.',
    'index.html: Open the details in a drawer anchored to the right edge.',
  ])
})
