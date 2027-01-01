import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { WHOLE_WORD } from '../../lib/code-spans.ts'
import { decodePng } from '../../lib/png-pixels.ts'
import type { PngPixels } from '../../lib/png-pixels.ts'

/** Where the installed Blume's command line is. */
const BLUME_CODE = new URL(
  '../../node_modules/blume/dist/cli/',
  import.meta.url,
)

/** A look of Blume's through the whole project, from its root, with what it leaves out. */
const LOOK_FROM_THE_ROOT =
  /glob\(\["\*\*\/\*[^\]]*\], \{\s*cwd: root,\s*ignore: \[(?<leftOut>[^\]]*)\]/gu

test("each of Blume's two looks through the whole project, for Markdown with math and for components, leaves reference/ out", () => {
  // Arrange
  const code = readdirSync(BLUME_CODE)
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(new URL(name, BLUME_CODE), 'utf8'))
    .join('\n')

  // Act
  const looks = [...code.matchAll(LOOK_FROM_THE_ROOT)].map(
    ({ 0: look, groups }) => ({
      for: /\{[^}]*\}/u.exec(look)?.[0],
      leavesOutReference: groups?.leftOut?.includes('"**/reference/**"'),
    }),
  )

  // Assert
  expect(looks).toEqual([
    { for: '{tsx,jsx}', leavesOutReference: true },
    { for: '{md,mdx}', leavesOutReference: true },
  ])
})

/** Where the installed Blume renders social card text (`#198`). */
const BLUME_OG_CARD = new URL(
  '../../node_modules/blume/src/og/card.ts',
  import.meta.url,
)

test("Blume's social card description truncation cuts at the last whole word within 140 code points and never mid-word", async () => {
  // Arrange
  const card: { truncate: (value: string, max: number) => string } =
    await import(BLUME_OG_CARD.href)
  const longSentence =
    'A stepper lets a person raise or lower a small whole number one step at a time, with minus and plus buttons beside the value so it runs the variant cleanly.'
  const singleLongToken = 'A'.repeat(20)

  // Act
  const cut = card.truncate(longSentence, 140)
  const shortKept = card.truncate('Short description.', 140)
  const hardCut = card.truncate(singleLongToken, 10)

  // Assert
  expect(cut).toBe(
    'A stepper lets a person raise or lower a small whole number one step at a time, with minus and plus buttons beside the value so it runs the…',
  )
  expect([...cut].length).toBeLessThanOrEqual(140)
  expect(shortKept).toBe('Short description.')
  expect(hardCut).toBe('AAAAAAAAA…')
})

/** What a test hands Blume's card renderer: the words and the colours of a card (`OgCardOptions` of `og/card.ts`). */
interface CardOptions {
  readonly title: string
  readonly description: string
  readonly logo: false
  readonly palette: Readonly<
    Record<'background' | 'foreground' | 'muted', string>
  >
}

/**
 * Finds the rightmost column of a drawn card that holds anything but the card's black ground.
 *
 * @param card - The card's pixels, three channels.
 * @returns The column, from 0.
 */
function rightmostInkOf(card: PngPixels): number {
  let rightmost = -1
  // Each pixel, row by row; a pixel that is not black is ink
  for (let pixel = 0; pixel < card.width * card.height; pixel += 1) {
    const at = pixel * card.channels
    const isInk =
      (card.data[at] ?? 0) +
        (card.data[at + 1] ?? 0) +
        (card.data[at + 2] ?? 0) >
      0
    // The rightmost ink so far moves only to the right
    if (isInk) {
      rightmost = Math.max(rightmost, pixel % card.width)
    }
  }
  return rightmost
}

// protects=every card sets its sentence at one measure (the review's pr564-vl-102: the cards of /decisions and of the
// home page ran their two lines nearly the card's width, 62 characters, where a sentence of three lines balanced to about
// 47); fails_when=a sentence of two lines runs past 680px from the card's left padding of 72; no_claim=the font of a
// build's card, which is the site's Albert Sans where this draws Takumi's own
test("Blume's social card sets every sentence at one measure: no line ends past 680px from the card's left padding, the long sentences of /decisions and of the home page included", async () => {
  // Arrange
  const card: {
    renderOgImage: (options: CardOptions) => Promise<Uint8Array>
  } = await import(BLUME_OG_CARD.href)
  const palette = { background: '#000', foreground: '#fff', muted: '#a1a1a1' }
  const sentences = {
    decisions:
      'Choices between variants of a pattern: each decision asks one question and says when to choose which. The newest come first.',
    site: 'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.',
    accordion:
      'An accordion is a set of sections on one page, each opened and closed by its own heading button, so that a long page stays short until the reader opens what they need.',
  }

  // Act
  const rightmost = await Promise.all(
    Object.entries(sentences).map(async ([name, description]) => ({
      name,
      column: rightmostInkOf(
        decodePng(
          await card.renderOgImage({
            title: 'Cards',
            description,
            logo: false,
            palette,
          }),
        ),
      ),
    })),
  )

  // Assert
  // Each sentence reaches past 472px (it was drawn, in lines of some length) and none past its last column, 751 (72 + 680 - 1)
  expect(
    rightmost.filter(({ column }) => column <= 472 || column > 751),
  ).toEqual([])
})

/**
 * The sources of the installed Blume, which the social cards' endpoint compiles: the card's layout in `og/` and what it
 * imports from the other folders (`theme/palette.ts`, `core/svg-dimensions.ts`).
 */
const BLUME_SOURCES = new URL('../../node_modules/blume/src/', import.meta.url)

/** Where the installed Blume keeps the cards it has drawn between builds, and how it names one (`#494`). */
const BLUME_OG_CACHE = new URL(
  '../../node_modules/blume/src/og/cache.ts',
  import.meta.url,
)

/** The patch's version of the card code, as the file of Blume's command line that holds it defines it. */
const OG_CARD_VERSION_DEFINED = 'var getOgCardVersion = '

/** The cache that Blume's build gives the social cards' endpoint: the folder, and the version every key holds. */
const OG_ENDPOINT_CACHE =
  /cache: \{\s*dir: ogCacheDir\(project\.context\),\s*version: (?<version>[^\n]+?)\s*\}/gu

/**
 * Reads the files of the installed Blume's command line.
 *
 * @returns Each file's name and text, in the order of the folder.
 */
function blumeCommandLineFiles(): { name: string; text: string }[] {
  return readdirSync(BLUME_CODE)
    .filter((name) => name.endsWith('.js'))
    .map((name) => ({
      name,
      text: readFileSync(new URL(name, BLUME_CODE), 'utf8'),
    }))
}

// protects=a build draws every social card again after a change of the code that draws one, though the host restores
// the cards of the build before (the accordion's card kept "… and the s…" after #427, #494); fails_when=the cards'
// cache key holds Blume's version alone, misses a file the card imports from outside og/, or the same code no longer
// finds its card; no_claim=where the build's endpoint takes the version from, which the next test holds
test("a change to the code that draws Blume's social cards gives every card a new cache key, and unchanged code finds its card again", async () => {
  // Arrange
  const versionFile = blumeCommandLineFiles().find(({ text }) =>
    text.includes(OG_CARD_VERSION_DEFINED),
  )
  const blume: { getOgCardVersion: (srcDir?: string) => string } = await import(
    new URL(versionFile?.name ?? 'none.js', BLUME_CODE).href
  )
  const cache: {
    cardCacheKey: (
      version: string,
      options: { title: string; description: string },
    ) => Promise<string>
  } = await import(BLUME_OG_CACHE.href)
  const card = {
    title: 'Accordion',
    description:
      'An accordion is a vertical stack of headings that are each a button.',
  }
  // Two copies, at two places, of the card's layout (`og/`) and of a folder it imports from (`theme/`): 16 files. A copy
  // of all 685 files of Blume's sources proved nothing more and took 4 to 7 s on a loaded Mac (#921)
  const here = mkdtempSync(join(tmpdir(), 'blume-src-'))
  const elsewhere = mkdtempSync(join(tmpdir(), 'blume-src-'))

  // Act
  const versions = (() => {
    try {
      // Each copy holds the same two folders
      for (const copy of [here, elsewhere]) {
        // The card's layout, and the folder of the palette it imports
        for (const folder of ['og', 'theme']) {
          cpSync(
            fileURLToPath(new URL(folder, BLUME_SOURCES)),
            join(copy, folder),
            { recursive: true },
          )
        }
      }
      const installed = blume.getOgCardVersion()
      const installedNamed = blume.getOgCardVersion(
        fileURLToPath(BLUME_SOURCES),
      )
      const sameCode = blume.getOgCardVersion(here)
      const sameCodeElsewhere = blume.getOgCardVersion(elsewhere)
      writeFileSync(
        join(here, 'theme', 'palette.ts'),
        `${readFileSync(join(here, 'theme', 'palette.ts'), 'utf8')}\n// Another accent.\n`,
      )
      const changedImport = blume.getOgCardVersion(here)
      writeFileSync(
        join(here, 'og', 'card.ts'),
        `${readFileSync(join(here, 'og', 'card.ts'), 'utf8')}\n// Another way to draw a card.\n`,
      )
      const changedCard = blume.getOgCardVersion(here)
      return {
        installed,
        installedNamed,
        sameCode,
        sameCodeElsewhere,
        changedImport,
        changedCard,
      }
    } finally {
      rmSync(here, { recursive: true, force: true })
      rmSync(elsewhere, { recursive: true, force: true })
    }
  })()
  const keys = {
    sameCode: await cache.cardCacheKey(versions.sameCode, card),
    sameCodeElsewhere: await cache.cardCacheKey(
      versions.sameCodeElsewhere,
      card,
    ),
    changedImport: await cache.cardCacheKey(versions.changedImport, card),
    changedCard: await cache.cardCacheKey(versions.changedCard, card),
  }

  // Assert
  expect(versions.installed).toMatch(/^2\.3\.2\+src\.[0-9a-f]{16}$/u)
  expect(versions.installedNamed).toBe(versions.installed)
  expect(versions.sameCodeElsewhere).toBe(versions.sameCode)
  expect(
    new Set([versions.sameCode, versions.changedImport, versions.changedCard])
      .size,
  ).toBe(3)
  expect(keys.sameCodeElsewhere).toBe(keys.sameCode)
  expect(new Set(Object.values(keys)).size).toBe(3)
})

// protects=the cards' cache key that the build uses is the one that follows the card code (#494); fails_when=the
// build gives the endpoint Blume's version alone, as Blume does; no_claim=how the version follows the code, which the
// test before holds
test("Blume's build gives the social cards' endpoint the card code's version for its cache, not Blume's version alone", () => {
  // Arrange
  const code = blumeCommandLineFiles()
    .map(({ text }) => text)
    .join('\n')

  // Act
  const versions = [...code.matchAll(OG_ENDPOINT_CACHE)].map(
    ({ groups }) => groups?.version,
  )

  // Assert
  expect(versions).toEqual(['getOgCardVersion()'])
})

test("Blume's patched styles wrap :hover rules in @media (hover: hover) so taps on touch screens never stay lit", () => {
  // Arrange
  const files = [
    '../../node_modules/blume/src/theme/entry.ts',
    '../../node_modules/blume/src/theme/twoslash.ts',
    '../../node_modules/blume/dist/cli/chunk-tpfvcprg.js',
    '../../node_modules/blume/src/components/content/Tooltip.astro',
    '../../node_modules/blume/src/components/layout/PageActions.astro',
    '../../node_modules/blume/src/components/layout/NarrationPlayer.astro',
    '../../node_modules/blume/src/components/islands/assistant.tsx',
  ]

  // Act
  const texts = files.map((file) =>
    readFileSync(new URL(file, import.meta.url), 'utf8'),
  )
  const checks = {
    entryGuardsHover:
      texts[0]?.includes('@media (hover: hover)') &&
      !texts[0]?.includes('\n[data-blume-code-expand]:hover {'),
    twoslashGuardsHover: texts[1]?.includes('guardHoverRules('),
    cliGuardsHover:
      texts[2]?.includes('@media (hover: hover)') &&
      texts[2]?.includes('guardHoverRules('),
    tooltipGuardsHover: texts[3]?.includes(
      '@media (hover: hover) {\n    [data-blume-tooltip]:hover [data-blume-tooltip-panel]',
    ),
    pageActionsGuardsHover: texts[4]?.includes(
      '@media (hover: hover) {\n    [data-blume-page-actions-mount] [data-blume-menu] > :hover',
    ),
    narrationGuardsHover: texts[5]?.includes(
      '@media (hover: hover) {\n    [data-blume-narration-player]:not(.is-playing) [data-narration-shell]:hover',
    ),
    assistantGuardsHover: texts[6]?.includes(
      '[@media(hover:hover)]:[&_a:hover]:text-foreground!',
    ),
  }

  // Assert
  expect(checks).toEqual({
    entryGuardsHover: true,
    twoslashGuardsHover: true,
    cliGuardsHover: true,
    tooltipGuardsHover: true,
    pageActionsGuardsHover: true,
    narrationGuardsHover: true,
    assistantGuardsHover: true,
  })
})

/** Blume's templates of the files it generates, among them the endpoint that draws the social cards. */
const BLUME_TEMPLATES = new URL(
  '../../node_modules/blume/dist/cli/chunk-2bdj8dre.js',
  import.meta.url,
)

/** What the card endpoint lists for one card: its address under `/og/` and the words it draws. */
interface CardPath {
  readonly params: { readonly slug: string }
  readonly props: {
    readonly title: string
    readonly description: string | null
  }
}

/**
 * Runs the `getStaticPaths` of the card endpoint that Blume's template writes, with the routes it would read from
 * `blume:data`.
 *
 * @param customRoutes - The pages of `pages/` that get a card, as Blume finds them.
 * @param routes - The content pages, as `blume:data` lists them.
 * @returns The cards the endpoint draws.
 */
async function cardsOfEndpoint(
  customRoutes: readonly { readonly slug: string; readonly title: string }[],
  routes: readonly {
    readonly path: string
    readonly title: string
    readonly description: string | null
  }[],
): Promise<CardPath[]> {
  const templates: {
    ogEndpointTemplate: (routes: readonly unknown[]) => string
  } = await import(BLUME_TEMPLATES.href)
  const source = templates.ogEndpointTemplate(customRoutes)
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  })
  // The routes stand in for `blume:data`, and the module that draws a card is not needed to list the cards
  const code = outputText
    .replace(
      /^import data from "blume:data";$/mu,
      `const data = ${JSON.stringify({ routes, config: {}, ui: {} })};`,
    )
    .replaceAll(/^import .* from "blume\/og";$/gmu, '')
  const folder = mkdtempSync(join(tmpdir(), 'design-world-og-endpoint-'))
  const file = join(folder, 'endpoint.mjs')
  writeFileSync(file, code)
  try {
    const endpoint: { getStaticPaths: () => CardPath[] } = await import(
      pathToFileURL(file).href
    )
    return endpoint.getStaticPaths()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

// protects=the card of a page of pages/ that stands in for a content page says that page's title and sentence (#535:
// A to Z showed "A Z" over the site's subtitle); fails_when=Blume's endpoint gives such a page its humanized path and
// no sentence again; no_claim=the head that names the card, which components/social-card.ts and
// tests/site/agents-files.spec.ts hold
test("Blume's card endpoint draws a page of pages/ with the title and the sentence of the content page at its address, and a page with none with its own name and the site's subtitle", async () => {
  // Arrange
  const customRoutes = [
    { slug: 'atlas/a-z', title: 'A Z' },
    { slug: '404', title: '404' },
  ]
  const routes = [
    {
      path: '/atlas/a-z',
      title: 'A to Z',
      description: 'Every entry of the Atlas by name.',
    },
    {
      path: '/atlas/components/drawer',
      title: 'Drawer',
      description: 'A drawer is a panel anchored to an edge of the screen.',
    },
  ]

  // Act
  const cards = await cardsOfEndpoint(customRoutes, routes)

  // Assert
  expect(cards).toEqual([
    {
      params: { slug: 'atlas/a-z' },
      props: {
        title: 'A to Z',
        description: 'Every entry of the Atlas by name.',
      },
    },
    { params: { slug: '404' }, props: { title: '404', description: null } },
    {
      params: { slug: 'atlas/components/drawer' },
      props: {
        title: 'Drawer',
        description: 'A drawer is a panel anchored to an edge of the screen.',
      },
    },
  ])
})

test("Blume's patch leaves the front matter keys that agents.omitFrontmatter names out of the copy for an agent, in the build's code and in its source, and accepts the option in its configuration", () => {
  // Arrange
  const files = [
    '../../node_modules/blume/dist/cli/chunk-9cegneh7.js',
    '../../node_modules/blume/src/ai/markdown.ts',
    '../../node_modules/blume/src/core/schema.ts',
    '../../node_modules/blume/dist/types/core/config-input.d.ts',
  ]

  // Act
  const texts = files.map((file) =>
    readFileSync(new URL(file, import.meta.url), 'utf8'),
  )
  const checks = {
    buildLeavesThemOut:
      texts[0]?.includes('omitFrontmatter: z71.array(') === true &&
      texts[0].includes(
        'omitFrontmatterKeys(downlevelComponents(source, components, frontmatter_default(source).data), project.config.agents.omitFrontmatter)',
      ),
    sourceLeavesThemOut:
      texts[1]?.includes('export const omitFrontmatterKeys = (') === true &&
      texts[1].includes('project.config.agents.omitFrontmatter'),
    schemaTakesTheOption: texts[2]?.includes(
      'omitFrontmatter: z.array(z.string().min(1)).default([])',
    ),
    typesTakeTheOption: texts[3]?.includes('omitFrontmatter?: string[];'),
  }

  // Assert
  expect(checks).toEqual({
    buildLeavesThemOut: true,
    sourceLeavesThemOut: true,
    schemaTakesTheOption: true,
    typesTakeTheOption: true,
  })
})

test("Blume's search dialog keeps a status in the page for its miss and failure panels, which takes the shown panel's line, and the panel itself is no live region", () => {
  // Arrange
  const dialog = readFileSync(
    new URL(
      '../../node_modules/blume/src/components/layout/Search.astro',
      import.meta.url,
    ),
    'utf8',
  )

  // Act
  const checks = {
    statusStands: dialog.includes(
      '<p\n      aria-live="polite"\n      class="sr-only"\n      data-blume-search-miss-status\n      role="status"\n    >',
    ),
    panelIsNoLiveRegion: dialog.includes(
      '      data-blume-search-miss\n      hidden\n    >',
    ),
    panelWritesItsLine: dialog.includes(
      'shown.querySelector("[data-blume-search-miss-line]") ??',
    ),
    goneLineIsEmptied: dialog.includes('this.missStatus.textContent = "";'),
  }

  // Assert
  expect(checks).toEqual({
    statusStands: true,
    panelIsNoLiveRegion: true,
    panelWritesItsLine: true,
    goneLineIsEmptied: true,
  })
})

test("Blume's patched lede puts each run of a page's definition that holds a word joined by hyphens, with every mark that touches it, in a span of its own, in the build's code and in its source, so that a page can keep a name such as prefers-reduced-motion whole (#1103)", () => {
  // Arrange
  const files = [
    '../../node_modules/blume/dist/cli/chunk-2bdj8dre.js',
    '../../node_modules/blume/src/astro/templates.ts',
  ]

  // Act
  const ledes = files.map((file) =>
    readFileSync(new URL(file, import.meta.url), 'utf8').includes(
      '{frontmatter.description.split(/(\\\\S*[a-z0-9]+(?:-[a-z0-9]+)+\\\\S*)/i).map((part, index) => index % 2 === 1 ? <span class="whole-word">{part}</span> : part)}',
    ),
  )

  // Assert
  expect(ledes).toEqual([true, true])
  // The lede and the site's lists of entries keep the same words whole (#1106)
  expect(WHOLE_WORD.source).toBe('\\S*[a-z0-9]+(?:-[a-z0-9]+)+\\S*')
})
