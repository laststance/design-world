import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import {
  classRulesIn,
  findInBuild,
  findInScripts,
  openBuildPage,
  whole,
} from './built-files.ts'
import {
  decisionStates,
  draftOnlyProse,
  entryStates,
  variantStates,
} from './content-state.ts'
import { SPECIMEN_CLASSES, SPECIMEN_TEXTS } from './specimen-texts.ts'

/** The folder of the sample build: Drawer published with its Overlay variant checked, everything else a draft. */
const SAMPLE_OUTPUT = fileURLToPath(
  new URL('../../.published-sample/dist/', import.meta.url),
)

/** The folder of the same sample built with a base address: only a build that has one writes a sitemap. */
const HOSTED_SAMPLE_OUTPUT = fileURLToPath(
  new URL('../../.published-sample/hosted/dist/', import.meta.url),
)

/** An address of a specimen page, wherever a file writes one. */
const SPECIMEN_ADDRESS = /\/specimens\/[a-z0-9-]*/gu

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

test('the page a shown variant runs on is listed nowhere: the sitemap of the sample built with a base address, its search index and its two files for agents name the published entry’s page and no address under /specimens/', () => {
  // Arrange
  const lists = [
    'sitemap.xml',
    'blume-search.json',
    'llms.txt',
    'llms-full.txt',
  ]

  // Act
  const isTheSpecimenPageBuilt = existsSync(
    join(HOSTED_SAMPLE_OUTPUT, 'specimens/drawer--overlay/index.html'),
  )
  const listed = lists.map((file) => {
    const text = readFileSync(join(HOSTED_SAMPLE_OUTPUT, file), 'utf8')
    return {
      file,
      namesThePublishedEntry: text.includes('/atlas/components/drawer'),
      specimenAddresses: text.match(SPECIMEN_ADDRESS) ?? [],
    }
  })

  // Assert
  expect(isTheSpecimenPageBuilt).toBe(true)
  expect(listed).toEqual([
    {
      file: 'sitemap.xml',
      namesThePublishedEntry: true,
      specimenAddresses: [],
    },
    {
      file: 'blume-search.json',
      namesThePublishedEntry: true,
      specimenAddresses: [],
    },
    { file: 'llms.txt', namesThePublishedEntry: true, specimenAddresses: [] },
    {
      file: 'llms-full.txt',
      namesThePublishedEntry: true,
      specimenAddresses: [],
    },
  ])
})

test('a draft beside a published entry, a draft decision, and a draft variant beside a checked one, have no file', () => {
  // Arrange
  const paths = [
    ...[
      ...entryStates().filter(
        ({ address }) => address !== '/atlas/components/drawer',
      ),
      ...decisionStates(),
    ].flatMap(({ address }) => [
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

test('no file of a partly published build names a draft variant, carries its Prompt, its code or its styles, and none links to a draft entry or carries a sentence of a draft decision', async ({
  page,
}) => {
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
    ...[...draftEntries, ...decisionStates()].map(({ address }) =>
      whole(address),
    ),
    ...draftVariants.flatMap(({ id }) => [whole(id), SPECIMEN_TEXTS[id] ?? '']),
    // A sentence the published entry or the checked variant shares with a draft is theirs to publish
    ...draftOnlyProse(
      {
        entries: draftEntries,
        variants: draftVariants,
        // The sample publishes no decision: each is a draft there, whatever its file says
        decisions: decisionStates(),
      },
      {
        entries: entryStates().filter(isPublishedEntry),
        variants: variantStates().filter(isCheckedVariant),
      },
    ),
  ]

  // Act
  const { fileCount, found } = await findInBuild(page, SAMPLE_OUTPUT, needles)
  const ofTheChecked = findInScripts(SAMPLE_OUTPUT, [
    SPECIMEN_TEXTS['drawer--overlay'] ?? '',
  ])

  // Assert
  expect(needles.length).toBeGreaterThan(0)
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
  // What is looked for can be found: the code of the variant this build shows is in its scripts
  expect(ofTheChecked.found.length).toBeGreaterThan(0)
})

test("a build that keeps a shown specimen's style sheet and loses its script holds none of the specimen's code: the code is looked for in the build's scripts alone", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/specimen.css'),
    '.\\[transform\\:translateX\\(var\\(--drawer-swipe-movement-x\\)\\)\\]{transform:translateX(var(--drawer-swipe-movement-x))}\n',
  )
  writeFileSync(join(output, '_astro/page.js'), 'export const page = 1\n')
  const overlayCode = '[transform:translateX(var(--drawer-swipe-movement-x))]'

  // Act
  const inScripts = findInScripts(output, [overlayCode])
  const inAnyFile = await findInBuild(page, output, [overlayCode])

  // Assert
  expect([inScripts, inAnyFile.found]).toEqual([
    { scriptCount: 1, found: [] },
    [
      '_astro/specimen.css: [transform:translateX(var(--drawer-swipe-movement-x))]',
    ],
  ])
})

test("the style sheets of a partly published build hold the rules of the checked variant's specimen, and no rule that only a draft's specimen asks for", async ({
  page,
}) => {
  // Arrange
  const variantIds = variantStates().map(({ id }) => id)

  // Act
  const { ruled } = await classRulesIn(
    page,
    SAMPLE_OUTPUT,
    variantIds.map((id) => SPECIMEN_CLASSES[id] ?? ''),
  )
  const styledVariants = variantIds.filter((id) =>
    ruled.has(SPECIMEN_CLASSES[id] ?? ''),
  )

  // Assert
  expect(variantIds.length).toBeGreaterThan(1)
  expect(styledVariants).toEqual(['drawer--overlay'])
})

test('a build styles a class only where a style sheet holds a rule for it, whole or in a page: a script that selects the class gives it none', async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/site.css'),
    '@media (width>=48rem){.md\\:data-open\\:w-\\[360px\\][data-open]{width:360px}}\n',
  )
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><style>.max-h-\\[55\\%\\]{max-height:55%}</style><script>document.querySelector(".text-neutral-950")</script>\n',
  )
  writeFileSync(
    join(output, '_astro/specimen.js'),
    'document.querySelector(".invisible").hidden=true;\n',
  )
  const classes = [
    'md:data-open:w-[360px]',
    'max-h-[55%]',
    'text-neutral-950',
    'invisible',
  ]

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([
    true,
    true,
    false,
    false,
  ])
})

test("a build's style sheet gives a class a rule only in a rule's selector: not in a comment, a declaration's value or a string, nor in an at-rule's condition or a keyframe", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/site.css'),
    [
      '/* .text-neutral-950 */',
      '.panel{background:url(close.invisible);content:".max-h-\\[55\\%\\]"}',
      '[data-note=".hidden"]{display:none}',
      '@supports selector(.size-8){.row{gap:8px}}',
      '@keyframes fade{.5%{opacity:0}}',
      '@media (width>=48rem){.md\\:data-open\\:w-\\[360px\\][data-open]{width:360px}}',
      '',
    ].join('\n'),
  )
  const classes = [
    'md:data-open:w-[360px]',
    'panel',
    'row',
    'text-neutral-950',
    'invisible',
    'max-h-[55%]',
    'hidden',
    'size-8',
    '5',
  ]

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
})

test("a page's style element gives a class a rule, and one that the page's comment or script writes gives it none", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    [
      '<!doctype html>',
      '<!-- <style>.text-neutral-950{color:#0a0a0a}</style> -->',
      '<script>const example = "<style>.invisible{visibility:hidden}</style>"</script>',
      '<style>.max-h-\\[55\\%\\]{max-height:55%}</style>',
      '',
    ].join('\n'),
  )
  const classes = ['max-h-[55%]', 'text-neutral-950', 'invisible']

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([true, false, false])
})

test('a style element that a page writes inside an element whose content is text (textarea, title, iframe, noembed, noframes, xmp, plaintext) gives no class a rule, and one inside noscript gives its class a rule, as a reader without scripts gets it', async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    [
      '<!doctype html>',
      '<title><style>.invisible{visibility:hidden}</style></title>',
      '<textarea><style>.hidden{display:none}</style></textarea>',
      '<iframe><style>.size-8{width:2rem}</style></iframe>',
      '<noembed><style>.row{gap:8px}</style></noembed>',
      '<noframes><style>.panel{color:#fff}</style></noframes>',
      '<noscript><style>.text-neutral-950{color:#0a0a0a}</style></noscript>',
      '<xmp><style>.rounded-md{border-radius:6px}</style></xmp>',
      '<style>.max-h-\\[55\\%\\]{max-height:55%}</style>',
      '<plaintext><style>.border{border-width:1px}</style>',
      '',
    ].join('\n'),
  )
  const classes = [
    'max-h-[55%]',
    'invisible',
    'hidden',
    'size-8',
    'row',
    'panel',
    'text-neutral-950',
    'rounded-md',
    'border',
  ]

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  // The page's own style element stands before <plaintext>, after which the whole page is text, and a reader without
  // scripts gets the content of noscript as markup, its style element too
  expect(classes.map((name) => ruled.has(name))).toEqual([
    true,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    false,
  ])
})

test("a style sheet's url() without quotes is one value: a brace inside it opens and closes no block, so that the rules after it are read where they stand", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/fade.css'),
    '@keyframes fade{0%{background:url(x{y)}}.text-neutral-950{color:#0a0a0a}\n',
  )
  writeFileSync(
    join(output, '_astro/glow.css'),
    '@keyframes glow{0%{background:url(x}y)}.5%{opacity:0}}\n',
  )
  const classes = ['text-neutral-950', '5']

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  // A rule after the keyframes is a rule, and a keyframe after the url() is still a keyframe
  expect(classes.map((name) => ruled.has(name))).toEqual([true, false])
})

test("markup inside an attribute's value neither makes a style element of its own nor hides the page's style elements that follow it", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas/components'), { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><div title="<style>.text-neutral-950{color:black}</style>"></div>\n',
  )
  writeFileSync(
    join(output, 'atlas/index.html'),
    '<!doctype html><div title="<script>">info</div><style>.max-h-\\[55\\%\\]{max-height:55%}</style>\n',
  )
  writeFileSync(
    join(output, 'atlas/components/index.html'),
    '<!doctype html><p title="<textarea>">Example</p><style>.invisible{visibility:hidden}</style>\n',
  )
  const classes = ['text-neutral-950', 'max-h-[55%]', 'invisible']

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([false, true, true])
})

test("a class named in a custom property's value has no rule: the browser keeps the braces as the property's value, and reads the rule after it", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/site.css'),
    '.panel{--example:{.text-neutral-950{color:black}}}.row{gap:8px}\n',
  )
  const classes = ['text-neutral-950', 'row']

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([false, true])
})

test("a rule that holds only on a narrow screen is a rule of its class, whatever the tests' window, and a class's name is read whole: neither one it begins nor one after an escaped full stop is it", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/site.css'),
    '@media (max-width:767px){.max-h-\\[60dvh\\]{max-height:60dvh}}.note\\.hidden{display:none}\n',
  )
  const classes = ['max-h-[60dvh]', 'max-h', 'hidden']

  // Act
  const { ruled } = await classRulesIn(page, output, classes)

  // Assert
  expect(classes.map((name) => ruled.has(name))).toEqual([true, false, false])
})

test("a link of a partly published build that writes each slash of a draft's address as &sol; is found, as a browser reads the link", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas/components/drawer'), { recursive: true })
  writeFileSync(
    join(output, 'atlas/components/drawer/index.html'),
    '<p>Not the same as <a href="&sol;atlas&sol;components&sol;modal">Modal</a>.</p>\n',
  )

  // Act
  const { found } = await findInBuild(page, output, [
    whole('/atlas/components/modal'),
  ])

  // Assert
  expect(found).toEqual([
    'atlas/components/drawer/index.html: /\\/atlas\\/components\\/modal(?![\\w-])/u',
  ])
})

test("a class name a page's style element writes with backslashes has a rule as the browser reads it there, and none where the page's script writes the same backslashes", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'specimens/drawer--overlay'), { recursive: true })
  writeFileSync(
    join(output, 'specimens/drawer--overlay/index.html'),
    '<!doctype html><style>@media (width>=48rem){.md\\:data-open\\:w-\\[360px\\][data-open]{width:360px}}</style>\n',
  )
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><script>const selector=/\\.md\\:data-open\\:w-\\[360px\\]/;</script>\n',
  )

  // Act
  const { ruled } = await classRulesIn(page, output, ['md:data-open:w-[360px]'])

  // Assert
  expect(ruled.get('md:data-open:w-[360px]')).toEqual([
    'specimens/drawer--overlay/index.html',
  ])
})

test("a page of a build that a folder's index of the same address hides (atlas.html beside atlas/index.html) is read at its own path: its style element gives its class a rule", async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas'), { recursive: true })
  // A host gives /atlas as atlas/index.html; atlas.html is given at its own path alone
  writeFileSync(
    join(output, 'atlas/index.html'),
    '<!doctype html><p>Atlas</p>\n',
  )
  writeFileSync(
    join(output, 'atlas.html'),
    '<!doctype html><style>.text-neutral-950{color:#0a0a0a}</style><p class="text-neutral-950">Atlas</p>\n',
  )

  // Act
  const { ruled } = await classRulesIn(page, output, ['text-neutral-950'])

  // Assert
  expect(ruled.get('text-neutral-950')).toEqual(['atlas.html'])
})

test("the published entry's page says where its opened source stands as of the moment the sample's build is pinned at, not as of the day it is read", async ({
  page,
}) => {
  // Arrange
  // The sample's build is pinned at 2026-11-27T12:00:00.000Z, 180 days after the owner opened the entry's first source
  // to read on 2026-05-31: seen then, but over 180 days ago as of any later day, which a page of its own clock would say
  const address = '/atlas/components/drawer'

  // Act
  await openBuildPage(page, SAMPLE_OUTPUT, address)
  const states = page.locator('p.entry-state')
  const words = await states.allTextContents()

  // Assert
  // The source the owner opened comes first, and no source is over 180 days old
  await expect(states.first()).toHaveAttribute('data-state', 'seen')
  expect(words[0]).toBe('Seen May 31, 2026')
  expect(words.filter((state) => state.includes('over 180 days ago'))).toEqual(
    [],
  )
})

test("the sample's entry page, given at the address a host gives it, has its stage's frame load the specimen page it asks for, not the build's 404 page", async ({
  page,
}) => {
  // Arrange
  // The stage asks for /specimens/drawer--overlay?token=…, which a host gives as specimens/drawer--overlay/index.html
  const address = '/atlas/components/drawer'

  // Act
  await openBuildPage(page, SAMPLE_OUTPUT, address)
  const frame = page.frameLocator(
    'iframe[title="Drawer, the Overlay variant, running"]',
  )

  // Assert
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await expect(
    frame.getByRole('dialog', { name: 'Release notes' }),
  ).toBeVisible()
})

test("the published entry's Markdown copy says where its opened source stands as of the moment the sample's build is pinned at, not as of the day it is read", () => {
  // Arrange
  // The same moment and the same day as for the page: the copy has to say what the page says
  const page = 'atlas/components/drawer.md'

  // Act
  const sourceLines = readFileSync(`${SAMPLE_OUTPUT}${page}`, 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('- [') && line.includes(' Look for: '))

  // Assert
  // The source the owner opened comes first, and no source is over 180 days old
  expect(sourceLines[0]).toMatch(/\. Seen May 31, 2026\.$/u)
  expect(
    sourceLines.filter((line) => line.includes('over 180 days ago')),
  ).toEqual([])
})

test('the published entry still names the draft it is confused with, as words without a link', () => {
  // Arrange
  const page = 'atlas/components/drawer.md'

  // Act
  const text = readFileSync(`${SAMPLE_OUTPUT}${page}`, 'utf8')

  // Assert
  expect(text).toContain('- Modal: always blocks the page; a drawer need not')
})

test('a build does not look into reference/: the math of a page there brings nothing into it', async ({
  page,
}) => {
  // Arrange
  // The fonts of the styles that draw math, which a build ships as soon as it has found some
  const mathTexts = ['KaTeX']

  // Act
  const { fileCount, found } = await findInBuild(page, SAMPLE_OUTPUT, mathTexts)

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
    readerTexts: [
      'Open the details beside the list.',
      'It moves the list aside.',
    ],
  }
  const overlay = {
    id: 'drawer--overlay',
    prompt: 'Open the details beside the list.',
    keptBecause: 'It covers the list.',
    hasNarrowStill: true,
    isShown: true,
    readerTexts: ['Open the details beside the list.', 'It covers the list.'],
  }

  // Act
  const prose = draftOnlyProse(
    { entries: [], variants: [push] },
    { entries: [], variants: [overlay] },
  )

  // Assert
  expect(prose).toEqual(['It moves the list aside.'])
})

test("a file of a partly published build that holds one sentence of a draft's Prompt is found, and a sentence the published entry shares with it is not", async ({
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
    isPublished: true,
    readerTexts: [
      'Drawer',
      'A drawer is a panel anchored to an edge of the screen.',
      'Open the details in a drawer anchored to the right edge. Return focus to the control that opened it.',
    ],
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
    '# Design World\n\n- [Drawer](/atlas/components/drawer): Return focus to the control that opened it.\n\nAsk for the confirmation in a modal dialog centred on the screen.\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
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

test('a sentence a draft variant shares with a check of the published entry is not taken for a leak: the published entry gives readers its checks', () => {
  // Arrange
  const drawer = {
    area: 'components',
    address: '/atlas/components/drawer',
    title: 'Drawer',
    definition: 'A drawer is a panel anchored to an edge of the screen.',
    prompt: 'Open the details in a drawer anchored to the right edge.',
    sources: [],
    isPublished: true,
    readerTexts: [
      'Drawer',
      'A drawer is a panel anchored to an edge of the screen.',
      'Open the details in a drawer anchored to the right edge.',
      'Escape closes the drawer.',
    ],
  }
  const push = {
    id: 'drawer--push',
    prompt: 'Open the details beside the list. Escape closes the drawer.',
    keptBecause: 'It moves the list aside.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Open the details beside the list. Escape closes the drawer.',
      'It moves the list aside.',
    ],
  }

  // Act
  const prose = draftOnlyProse(
    { entries: [], variants: [push] },
    { entries: [drawer], variants: [] },
  )

  // Assert
  expect(prose).toEqual([
    'Open the details beside the list.',
    'It moves the list aside.',
  ])
})

test('a sentence a draft variant shares with a published text in capitals, or across a line break, is not taken for a leak: it is told shared as the search compares it', async ({
  page,
}) => {
  // Arrange
  const confirm = {
    id: 'modal--confirm',
    prompt:
      'Ask before deleting a file in a modal dialog centred on the screen. Keep the page behind it still.',
    keptBecause: 'One question, two answers, nothing else on the screen.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Ask before deleting a file in a modal dialog centred on the screen. Keep the page behind it still.',
      'One question, two answers, nothing else on the screen.',
    ],
  }
  const overlay = {
    id: 'drawer--overlay',
    prompt: 'Open the details in a drawer. Keep the page behind\nit still.',
    keptBecause: 'ONE QUESTION, TWO ANSWERS, NOTHING ELSE ON THE SCREEN.',
    hasNarrowStill: true,
    isShown: true,
    readerTexts: [
      'Open the details in a drawer. Keep the page behind\nit still.',
      'ONE QUESTION, TWO ANSWERS, NOTHING ELSE ON THE SCREEN.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'index.html'),
    '<!doctype html><p style="text-transform: uppercase">One question, two answers, nothing else on the screen.</p><p>Keep the page behind it still.</p>\n',
  )

  // Act
  const prose = draftOnlyProse(
    { entries: [], variants: [confirm] },
    { entries: [], variants: [overlay] },
  )
  const { found } = await findInBuild(page, output, prose)

  // Assert
  expect([prose, found]).toEqual([
    ['Ask before deleting a file in a modal dialog centred on the screen.'],
    [],
  ])
})

test('what the content says readers get of an entry is every text of its frontmatter, its checks and the words of its sources too, and of a variant what its file and its row give', () => {
  // Arrange
  const entries = entryStates()
  const variants = variantStates()

  // Act
  const drawer = entries.find(
    ({ address }) => address === '/atlas/components/drawer',
  )
  const overlay = variants.find(({ id }) => id === 'drawer--overlay')

  // Assert
  expect([drawer?.readerTexts, overlay?.readerTexts]).toEqual([
    expect.arrayContaining([
      'Drawer',
      'Escape closes the drawer.',
      'Side sheets',
      'show() against showModal()',
    ]),
    expect.arrayContaining([
      'drawer--overlay',
      'Overlay',
      'Made for this site, November 2026',
      'web',
    ]),
  ])
})

test("a file of a partly published build that holds a draft's sentence with its apostrophe written as a character reference, as Astro and React write it, is found", async ({
  page,
}) => {
  // Arrange
  const inline = {
    id: 'drawer--inline',
    prompt:
      "Show the details in a panel that is part of the page's layout, to the right of the list. It opens in place.",
    keptBecause: 'Nothing moves over the content.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      "Show the details in a panel that is part of the page's layout, to the right of the list. It opens in place.",
      'Nothing moves over the content.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas/components/drawer'), { recursive: true })
  writeFileSync(
    join(output, 'atlas/components/drawer/index.html'),
    '<p>Show the details in a panel that is part of the page&#39;s layout, to the right of the list.</p>\n',
  )
  writeFileSync(
    join(output, 'atlas/components/drawer/stage.html'),
    '<p>Show the details in a panel that is part of the page&#x27;s layout, to the right of the list.</p>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [], variants: [inline] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found.toSorted()).toEqual([
    "atlas/components/drawer/index.html: Show the details in a panel that is part of the page's layout, to the right of the list.",
    "atlas/components/drawer/stage.html: Show the details in a panel that is part of the page's layout, to the right of the list.",
  ])
})

test('a file of a partly published build that holds a draft\'s sentences as JSON writes them, a double quote as \\", a backslash as \\\\ and a line break as \\n, is found', async ({
  page,
}) => {
  // Arrange
  const push = {
    id: 'drawer--push',
    prompt:
      'Name the close button "Close details". Show the shortcut Ctrl+\\ beside it. Keep the list usable\nwhile the drawer is open.',
    keptBecause: 'The list stays readable.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Name the close button "Close details". Show the shortcut Ctrl+\\ beside it. Keep the list usable\nwhile the drawer is open.',
      'The list stays readable.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'variants'), { recursive: true })
  writeFileSync(
    join(output, 'variants/drawer--push.json'),
    `${JSON.stringify({ prompt: push.prompt }, null, 2)}\n`,
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [], variants: [push] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found).toEqual([
    'variants/drawer--push.json: Name the close button "Close details".',
    'variants/drawer--push.json: Show the shortcut Ctrl+\\ beside it.',
    'variants/drawer--push.json: Keep the list usable\nwhile the drawer is open.',
  ])
})

test("a file of a partly published build that holds a draft's sentence as a script writes it, or as the props of an island write it in a page, is found", async ({
  page,
}) => {
  // Arrange
  const push = {
    id: 'drawer--push',
    prompt: 'Name the close button "Close details".',
    keptBecause: 'The list stays readable.',
    hasNarrowStill: true,
    isShown: false,
    readerTexts: [
      'Name the close button "Close details".',
      'The list stays readable.',
    ],
  }
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  mkdirSync(join(output, 'atlas/components/drawer'), { recursive: true })
  writeFileSync(
    join(output, '_astro/stage.js'),
    'const label="Name the close button \\u0022Close details\\u0022.";\n',
  )
  writeFileSync(
    join(output, 'atlas/components/drawer/index.html'),
    '<astro-island props="{&quot;prompt&quot;:[0,&quot;Name the close button \\&quot;Close details\\&quot;.&quot;]}"></astro-island>\n',
  )

  // Act
  const { found } = await findInBuild(
    page,
    output,
    draftOnlyProse(
      { entries: [], variants: [push] },
      { entries: [], variants: [] },
    ),
  )

  // Assert
  expect(found.toSorted()).toEqual([
    '_astro/stage.js: Name the close button "Close details".',
    'atlas/components/drawer/index.html: Name the close button "Close details".',
  ])
})

test('a class name a style sheet writes with backslashes is found as a browser reads the style sheet, and not where a script writes the same backslashes, which are no escape of its strings', async ({
  page,
}) => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, '_astro'), { recursive: true })
  writeFileSync(
    join(output, '_astro/site.css'),
    '@media (width>=48rem){.md\\:data-open\\:w-\\[360px\\][data-open]{width:360px}}\n',
  )
  writeFileSync(
    join(output, '_astro/site.js'),
    'const selector=/\\.md\\:data-open\\:w-\\[360px\\]/;\n',
  )

  // Act
  const { found } = await findInBuild(page, output, ['md:data-open:w-[360px]'])

  // Assert
  expect(found).toEqual(['_astro/site.css: md:data-open:w-[360px]'])
})

test('no file of a partly published build names a folder of the machine that built it', async ({
  page,
}) => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

  // Act
  const { fileCount, found } = await findInBuild(page, SAMPLE_OUTPUT, [
    projectRoot,
  ])

  // Assert
  expect(fileCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})
