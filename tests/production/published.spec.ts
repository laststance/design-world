import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { classesSelectedIn, findInBuild, whole } from './built-files.ts'
import { draftOnlyProse, entryStates, variantStates } from './content-state.ts'
import { SPECIMEN_CLASSES, SPECIMEN_TEXTS } from './specimen-texts.ts'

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

test('no file of a partly published build names a draft variant, carries its Prompt, its code or its styles, and none links to a draft entry', () => {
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

test("the style sheets of a partly published build hold the rules of the checked variant's specimen, and no rule that only a draft's specimen asks for", () => {
  // Arrange
  const variantIds = variantStates().map(({ id }) => id)

  // Act
  const selected = classesSelectedIn(SAMPLE_OUTPUT)
  const styled = variantIds.filter((id) =>
    selected.has(SPECIMEN_CLASSES[id] ?? ''),
  )

  // Assert
  expect(variantIds.length).toBeGreaterThan(1)
  expect(styled).toEqual(['drawer--overlay'])
})

test('a build styles a class only where a style sheet holds a rule for it, whole or in a page: a script that selects the class gives it none', () => {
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

  // Act
  const selected = classesSelectedIn(output)
  const styled = [
    'md:data-open:w-[360px]',
    'max-h-[55%]',
    'text-neutral-950',
    'invisible',
  ].map((name) => selected.has(name))

  // Assert
  expect(styled).toEqual([true, true, false, false])
})

test("a build's style sheet gives a class a rule only in a rule's selector: not in a comment, a declaration's value or a string, nor in an at-rule's condition or a keyframe", () => {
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

  // Act
  const selected = classesSelectedIn(output)
  const styled = [
    'md:data-open:w-[360px]',
    'panel',
    'row',
    'text-neutral-950',
    'invisible',
    'max-h-[55%]',
    'hidden',
    'size-8',
    '5',
  ].map((name) => selected.has(name))

  // Assert
  expect(styled).toEqual([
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

test("a page's style element gives a class a rule, and one that the page's comment or script writes gives it none", () => {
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

  // Act
  const selected = classesSelectedIn(output)
  const styled = ['max-h-[55%]', 'text-neutral-950', 'invisible'].map((name) =>
    selected.has(name),
  )

  // Assert
  expect(styled).toEqual([true, false, false])
})

test('a style element that a page writes inside an element whose content is text (textarea, title, iframe, noembed, noframes, noscript, xmp, plaintext) gives no class a rule', () => {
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

  // Act
  const selected = classesSelectedIn(output)
  const styled = [
    'max-h-[55%]',
    'invisible',
    'hidden',
    'size-8',
    'row',
    'panel',
    'text-neutral-950',
    'rounded-md',
    'border',
  ].map((name) => selected.has(name))

  // Assert
  // The page's one style element stands before <plaintext>, after which the whole page is text
  expect(styled).toEqual([
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
})

test("a style sheet's url() without quotes is one value: a brace inside it opens and closes no block, so that the rules after it are read where they stand", () => {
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

  // Act
  const selected = classesSelectedIn(output)
  const styled = ['text-neutral-950', '5'].map((name) => selected.has(name))

  // Assert
  // A rule after the keyframes is a rule, and a keyframe after the url() is still a keyframe
  expect(styled).toEqual([true, false])
})

test("a link of a partly published build that writes each slash of a draft's address as &sol; is found, as a browser reads the link", () => {
  // Arrange
  const output = test.info().outputPath('build')
  mkdirSync(join(output, 'atlas/components/drawer'), { recursive: true })
  writeFileSync(
    join(output, 'atlas/components/drawer/index.html'),
    '<p>Not the same as <a href="&sol;atlas&sol;components&sol;modal">Modal</a>.</p>\n',
  )

  // Act
  const { found } = findInBuild(output, [whole('/atlas/components/modal')])

  // Assert
  expect(found).toEqual([
    'atlas/components/drawer/index.html: /\\/atlas\\/components\\/modal(?![\\w-])/u',
  ])
})

test("a class name a page's style element writes with backslashes is found as a browser reads it there, and not where the page's script writes the same backslashes", () => {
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
  const { found } = findInBuild(output, ['md:data-open:w-[360px]'])

  // Assert
  expect(found).toEqual([
    'specimens/drawer--overlay/index.html: md:data-open:w-[360px]',
  ])
})

test("the published entry's page says where its opened source stands as of the moment the sample's build is pinned at, not as of the day it is read", () => {
  // Arrange
  // The sample's build is pinned at 2026-11-27T12:00:00.000Z, 180 days after the owner opened the entry's first source
  // to read on 2026-05-31: seen then, but over 180 days ago as of any later day, which a page of its own clock would say
  const page = 'atlas/components/drawer/index.html'

  // Act
  const states =
    readFileSync(`${SAMPLE_OUTPUT}${page}`, 'utf8').match(
      /<p class="entry-state"[^>]*>[^<]*<\/p>/gu,
    ) ?? []

  // Assert
  // The source the owner opened comes first, and no source is over 180 days old
  expect(states[0]).toBe(
    '<p class="entry-state" data-state="seen">Seen May 31, 2026</p>',
  )
  expect(states.filter((state) => state.includes('over 180 days ago'))).toEqual(
    [],
  )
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

test("a file of a partly published build that holds a draft's sentence with its apostrophe written as a character reference, as Astro and React write it, is found", () => {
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
  const { found } = findInBuild(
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

test('a file of a partly published build that holds a draft\'s sentences as JSON writes them, a double quote as \\", a backslash as \\\\ and a line break as \\n, is found', () => {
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
  const { found } = findInBuild(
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

test("a file of a partly published build that holds a draft's sentence as a script writes it, or as the props of an island write it in a page, is found", () => {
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
  const { found } = findInBuild(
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

test('a class name a style sheet writes with backslashes is found as a browser reads the style sheet, and not where a script writes the same backslashes, which are no escape of its strings', () => {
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
  const { found } = findInBuild(output, ['md:data-open:w-[360px]'])

  // Assert
  expect(found).toEqual(['_astro/site.css: md:data-open:w-[360px]'])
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
