import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

import {
  classRulesIn,
  findInBuild,
  findInScripts,
  whole,
} from './built-files.ts'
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
 * Reads a file of the production build at its own address, once the build's server has answered that it has it there:
 * for a file the build does not write it answers with the site's 404 page, and a redirect leads to another page, both
 * of which name the site too and no draft, so a missing or moved file would otherwise pass for one that names no
 * draft. A JSON file must be JSON, which no page of HTML at its address is.
 *
 * The test of the search file and the agents' files reads each of them with it.
 *
 * @param request - The test's requests.
 * @param address - The file's address.
 * @param isJson - Whether the file is JSON.
 * @returns The file's text.
 * @throws When the server answers the address with another status than 200 (a redirect too), or a JSON file is none.
 *
 * @example
 * ```ts
 * await builtFileText(request, '/llms.txt', false) // => '# Design World\n\n…'
 * await builtFileText(request, '/llms-nowhere.txt', false) // throws: '/llms-nowhere.txt is not in the build'
 * await builtFileText(request, '/404', true) // throws: '/404 is no JSON'
 * ```
 */
async function builtFileText(
  request: APIRequestContext,
  address: string,
  isJson: boolean,
): Promise<string> {
  const response = await request.get(address, { maxRedirects: 0 })
  // The site's 404 page, or a page a redirect leads to, names the site and no draft: it must never pass for the file
  expect(response.status(), `${address} is not in the build`).toBe(200)
  const text = await response.text()
  // A JSON file the build writes is JSON, and a page of HTML in its place is no such file
  expect(
    () => isJson && JSON.parse(text),
    `${address} is no JSON`,
  ).not.toThrow()
  return text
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
for (const [address, isJson] of [
  ['/blume-search.json', true],
  ['/llms.txt', false],
  ['/llms-full.txt', false],
  ['/api/docs/pages.json', true],
] as const) {
  test(`${address} of the production build names the home page and no draft`, async ({
    request,
  }) => {
    // Arrange
    const path = address

    // Act
    const text = await builtFileText(request, path, isJson)

    // Assert
    expect(text).toContain('Design World')
    expect([
      DRAFT_PROSE.filter((prose) => text.includes(prose)),
      DRAFT_NAMES.filter((name) => name.test(text)),
    ]).toEqual([[], []])
  })
}

test("the production build's server answers a file the build does not write with 404 and a page that names the site, which the test of the search file and the agents' files refuses to read", async ({
  request,
}) => {
  // Arrange
  const address = '/llms-nowhere.txt'

  // Act
  const response = await request.get(address)
  const answer = await response.text()
  const reading = await builtFileText(request, address, false).then(
    () => 'read',
    (error: unknown) => String(error),
  )

  // Assert
  expect([response.status(), answer.includes('Design World')]).toEqual([
    404,
    true,
  ])
  expect(reading).toContain('/llms-nowhere.txt is not in the build')
})

test("the test of the search file and the agents' files reads a file only at its own address and as what it is: one the build's server redirects, or a page of HTML where JSON belongs, is refused", async ({
  request,
}) => {
  // Arrange
  // The build's server sends /llms.txt/ on to /llms.txt, and answers /404 with 200 and the site's 404 page
  const redirected = '/llms.txt/'
  const pageOfHtml = '/404'

  // Act
  const redirect = await request.get(redirected, { maxRedirects: 0 })
  const readings = await Promise.all(
    [
      builtFileText(request, redirected, false),
      builtFileText(request, pageOfHtml, true),
    ].map(async (reading) =>
      reading.then(
        () => 'read',
        (error: unknown) => String(error),
      ),
    ),
  )

  // Assert
  expect(redirect.status()).toBe(301)
  expect(readings).toEqual([
    expect.stringContaining('/llms.txt/ is not in the build'),
    expect.stringContaining('/404 is no JSON'),
  ])
})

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

test('no file of the production build carries the address, definition, id, Prompt or reason of a draft', async ({
  page,
}) => {
  // Arrange
  const needles = [...DRAFT_PROSE, ...DRAFT_NAMES]

  // Act
  const { fileCount, found } = await findInBuild(
    page,
    PRODUCTION_OUTPUT,
    needles,
  )

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('the production build bundles the specimens of the variants it shows, and no code and no style rule of any other', async ({
  page,
}) => {
  // Arrange
  const hidden = VARIANTS.filter(({ isShown }) => !isShown).map(
    ({ id }) => SPECIMEN_TEXTS[id] ?? '',
  )
  const shown = VARIANTS.filter(({ isShown }) => isShown).map(
    ({ id }) => SPECIMEN_TEXTS[id] ?? '',
  )

  // Act
  const ofHidden = await findInBuild(page, PRODUCTION_OUTPUT, hidden)
  // A shown specimen's code is looked for in the build's scripts alone, each text on its own
  const missing = shown.filter(
    (text) => findInScripts(PRODUCTION_OUTPUT, [text]).found.length === 0,
  )

  // Assert
  expect(ofHidden.found).toEqual([])
  expect(missing).toEqual([])
})

test("the style sheets of the production build hold the rules of the specimens of the variants it shows, and no rule that only another variant's specimen asks for", async ({
  page,
}) => {
  // Arrange
  const shown = VARIANTS.filter(({ isShown }) => isShown).map(({ id }) => id)

  // Act
  const { ruleCount, homeClass, ruled } = await classRulesIn(
    page,
    PRODUCTION_OUTPUT,
    VARIANTS.map(({ id }) => SPECIMEN_CLASSES[id] ?? ''),
  )
  const styledVariants = VARIANTS.filter(({ id }) =>
    ruled.has(SPECIMEN_CLASSES[id] ?? ''),
  ).map(({ id }) => id)

  // Assert
  // No specimen's class having a rule counts only once the walk has read style rules, one of them for the home page
  expect([ruleCount > 0, homeClass !== undefined]).toEqual([true, true])
  expect(styledVariants).toEqual(shown)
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

test('while it shows no variant, the production build bundles no specimen: neither its sample text nor the host that runs one', async ({
  page,
}) => {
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
  const { fileCount, found } = await findInBuild(
    page,
    PRODUCTION_OUTPUT,
    isAnyVariantShown ? [] : specimenTexts,
  )

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('no file of the production build names a folder of the machine that built it', async ({
  page,
}) => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

  // Act
  const { fileCount, found } = await findInBuild(page, PRODUCTION_OUTPUT, [
    projectRoot,
  ])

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

test("a file of a build that holds one sentence of a draft's Prompt, and nothing else of the draft, is found", async ({
  page,
}) => {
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
  const { found } = await findInBuild(
    page,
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

test("a page of a build that sets a word of a draft's sentence in an inline element, or breaks the sentence's line, is found, as a reader reads the page's text", async ({
  page,
}) => {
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
  const { found } = await findInBuild(
    page,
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

test("a page of a build that breaks a draft's sentence with <br> between two words is found, as a reader reads the two words across the break", async ({
  page,
}) => {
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
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p>Open the details in a<br>drawer anchored to the right edge.</p>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [drawer], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'index.html: Open the details in a drawer anchored to the right edge.',
  ])
})

test("a page of a build that sets a word of a draft's sentence in an element whose attribute holds a > is found, as a reader reads the page's text", async ({
  page,
}) => {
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
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p>Open the details in a <em title="size > 0">drawer</em> anchored to the right edge.</p>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [drawer], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'index.html: Open the details in a drawer anchored to the right edge.',
  ])
})

test("a page of a build that splits a word of a draft's sentence with a tag is found, as a reader reads the word whole", async ({
  page,
}) => {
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
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p>Open the details in a dra<b>w</b>er anchored to the right edge.</p>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [drawer], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'index.html: Open the details in a drawer anchored to the right edge.',
  ])
})

test("a page of a build that sets a draft's sentence in capitals with a text-transform, across a <br>, is found, as a reader reads it whatever the case of its letters", async ({
  page,
}) => {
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
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p style="text-transform: uppercase">Open the details in a<br>drawer anchored to the right edge.</p>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [drawer], variants: [] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'index.html: Open the details in a drawer anchored to the right edge.',
  ])
})

test("a page of a build that hides a draft's sentence with a tag inside it, or breaks its line in the page's title, is found, as the page's text holds it", async ({
  page,
}) => {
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
    '<!doctype html><div hidden>Open the details in a <em>drawer</em> anchored to the right edge.</div>\n',
  )
  writeFileSync(
    join(output, 'atlas/index.html'),
    '<!doctype html><title>Open the details in a\n  drawer anchored to the right edge.</title>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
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

test("a text file of a build that breaks a draft's sentence across two lines is found, as a reader reads the two lines on one", async ({
  page,
}) => {
  // Arrange
  const confirm = {
    id: 'modal--confirm',
    prompt:
      'Ask before deleting a file in a modal dialog centred on the screen.',
    keptBecause: 'One question, two answers, nothing else on the screen.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Ask before deleting a file in a modal dialog centred on the screen.',
      'One question, two answers, nothing else on the screen.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'llms-full.txt'),
    '# Design World\n\nOne question, two answers,\nnothing else on the screen.\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [], variants: [confirm] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'llms-full.txt: One question, two answers, nothing else on the screen.',
  ])
})

test("a page of a build whose style sheet writes a draft's id into the page with an escape is found, as the browser writes the style sheet back", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><style>p::before{content:"drawer--\\70 ush"}</style><p></p>\n',
  )

  // Act
  const { found } = await findInBuild(page, output, [whole('drawer--push')])

  // Assert
  expect(found).toEqual([
    'index.html: /(?<![\\w-])\\x64rawer\\x2d\\x2dpush(?![\\w-])/u',
  ])
})

test("a page of a build whose noscript element parts a draft's sentence with a tag is found, as a reader without scripts reads the page", async ({
  page,
}) => {
  // Arrange
  const confirm = {
    id: 'modal--confirm',
    prompt:
      'Ask before deleting a file in a modal dialog centred on the screen.',
    keptBecause: 'One question, two answers, nothing else on the screen.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Ask before deleting a file in a modal dialog centred on the screen.',
      'One question, two answers, nothing else on the screen.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'specimens/modal--confirm'), { recursive: true })
  writeFileSync(
    join(output, 'specimens/modal--confirm/index.html'),
    '<!doctype html><noscript>One question, <em>two answers</em>, nothing else on the screen.</noscript>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [], variants: [confirm] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'specimens/modal--confirm/index.html: One question, two answers, nothing else on the screen.',
  ])
})

test("the style check of a build reads style rules, and one for a class the home page bears, before no specimen's class having a rule counts: a build whose style sheets were emptied has neither", async ({
  page,
}) => {
  // Arrange
  const emptied = test.info().outputPath('emptied')
  const kept = test.info().outputPath('kept')
  mkdirSync(join(emptied, '_astro'), { recursive: true })
  mkdirSync(join(kept, '_astro'), { recursive: true })
  const homePage =
    '<!doctype html><link rel="stylesheet" href="/_astro/site.css"><style>STYLES</style><main class="page"><p class="lead">Design World</p></main>\n'
  writeFileSync(join(emptied, 'index.html'), homePage.replace('STYLES', ''))
  writeFileSync(join(emptied, '_astro/site.css'), '')
  writeFileSync(
    join(kept, 'index.html'),
    homePage.replace('STYLES', '.lead{color:#fff}'),
  )
  writeFileSync(join(kept, '_astro/site.css'), '.row{gap:8px}\n')

  // Act
  const ofEmptied = await classRulesIn(page, emptied, [
    'md:data-open:w-[360px]',
  ])
  const ofKept = await classRulesIn(page, kept, ['md:data-open:w-[360px]'])

  // Assert
  expect([
    [ofEmptied.ruleCount, ofEmptied.homeClass, ofEmptied.ruled.size],
    [ofKept.ruleCount, ofKept.homeClass, ofKept.ruled.size],
  ]).toEqual([
    [0, undefined, 0],
    [3, 'lead', 0],
  ])
})
