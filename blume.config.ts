import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'blume'
import type { BlumeConfig } from 'blume'
import type { LocalFontConfig } from 'blume/theme/fonts.ts'

import { searchPopularLinks } from './components/search-dialog.ts'
import { ATLAS_FRAGMENT_ID } from './components/site-tree.ts'
import { agentAddressesTag } from './features/agents/agent-addresses.ts'
import { bundleMcpServer, MCP_BUNDLE } from './features/agents/mcp-bundle.ts'
import { changelogMarkdown } from './features/changelog/changelog-markdown.ts'
import { decisionPageMarkdown } from './features/decision/decision-markdown.ts'
import { entryPageMarkdown } from './features/entry/entry-markdown.ts'
import { VARIANT_ADDRESS_LINE } from './features/entry/variant-address-line.ts'
import {
  exhibitionPageMarkdown,
  exhibitionPieceMarkdown,
  exhibitionsIndexMarkdown,
} from './features/exhibition/exhibition-markdown.ts'
import {
  galleryRowsMarkdown,
  pickPageMarkdown,
  pickRowsMarkdown,
} from './features/galleries/gallery-markdown.ts'
import { homePageMarkdown } from './features/home/home-markdown.ts'
import {
  areaEntriesMarkdown,
  atlasAreasMarkdown,
  aToZMarkdown,
  decisionsIndexMarkdown,
} from './features/indexes/index-markdown.ts'
import { licenceLinksMarkdown } from './features/licence/licence-links.ts'
import { REGISTRY_INDEX_ADDRESS } from './features/registry/registry-addresses.ts'
import {
  JAPANESE_MEANING_FILE_NAME,
  MEANING_FILE_NAME,
} from './features/search-meaning/meaning-file.ts'
import { MEANING_LICENCE_FILE_NAME } from './features/search-meaning/meaning-licence.ts'
import {
  systemPageMarkdown,
  systemsIndexMarkdown,
} from './features/system/system-markdown.ts'
import { VARIANTS_FILTER_LINE } from './features/variants-index/variants-filter-line.ts'
import { variantsIndexMarkdown } from './features/variants-index/variants-index-markdown.ts'
import {
  CONTENT_FOLDER,
  loadCatalog,
  shownVariants,
  unpublishedIndexPages,
  VARIANTS_DATA_ADDRESS,
} from './lib/catalog.ts'
import { readChangelog } from './lib/changelog.ts'
import { bindCodePunctuationInMdx } from './lib/code-spans.ts'
import { readCustomProperty } from './lib/custom-property.ts'
import {
  addImmutableAssetCacheRule,
  addSpecimenFrameRule,
  assertCheckoutRootLetsOnlyTheSiteFrame,
  assertOutputCarriesTheRule,
  assertStaticBuild,
} from './lib/host-headers.ts'
import { PAGE_MOVES_LINE } from './lib/page-moves-line.ts'
import {
  DECISION_KEYS,
  EXHIBITION_KEYS,
  GALLERIES_KEYS,
  PICK_KEYS,
  SYSTEM_KEYS,
  TERM_KEYS,
} from './lib/schemas.ts'
import {
  sectionLlmsDetails,
  sectionsWithPages,
  writeSectionLlmsFiles,
} from './lib/section-llms.ts'
import {
  SECTIONS,
  SITE_DESCRIPTION,
  SITE_NAME,
  siteUrlFrom,
} from './lib/site.ts'
import {
  PIECE_REGISTRY_MODULE,
  pieceRegistrySource,
  SPECIMEN_REGISTRY_MODULE,
  specimenRegistrySource,
} from './specimens/registry-module.ts'
import {
  assertLeftOutSourcesApplied,
  leftOutSourcesTransform,
  projectFoldersOf,
  sourcesLeftOutOfStyles,
  SPECIMEN_ROUTE,
} from './specimens/specimen-styles.ts'

/** The project's folder. */
const PROJECT_ROOT = fileURLToPath(new URL('./', import.meta.url))

// The catalog reads every entry, variant and decision when Blume loads this file, so that a wrong file (an unknown
// entry, a near entry or a variant's entry that does not exist, keywords out of step, a specimen file that is not
// there) fails every command at once, naming the file and the key. What is written is published: no page is a draft.
const catalog = loadCatalog({ projectRoot: PROJECT_ROOT })

// CHANGELOG.md is read the same way: a wrong line fails every command at once, with its line and its code.
readChangelog(PROJECT_ROOT)

/** Astro's root, Blume's runtime folder for this build; known once Astro sets up. */
let runtimeFolder: string | undefined

/** What Astro says this build is, static or a server build; known once its configuration is done. Until then it counts
 * as a server build, which the build refuses: the reading that fails closed.
 */
let buildOutput: 'static' | 'server' = 'server'

/** Blume's generated style sheet paths registered for this build, and the ones the Vite transform actually matched. */
let expectedBlumeStylesheets: readonly string[] = []
const matchedBlumeStylesheets = new Set<string>()

// theme.css holds the palette; the colours Blume's own settings take are read from it, not written twice.
const themeStylesheet = readFileSync(
  new URL('./theme.css', import.meta.url),
  'utf8',
)
const BACKGROUND = readCustomProperty(themeStylesheet, '--bg')
const TEXT = readCustomProperty(themeStylesheet, '--fg')
const SECONDARY_TEXT = readCustomProperty(themeStylesheet, '--fg-2')
const LINE = readCustomProperty(themeStylesheet, '--line')

// The fonts are woff2 files the site serves itself, and the build fetches nothing. Geist Mono's are the installed
// Fontsource package's, found through the package by name, and package.json pins its version. Albert Sans has no
// tabular figures, so the site's own build of Fontsource's four faces stands in `fonts/albert-sans/`, made from the
// package's files by `make-tabular-figures.py` (the package stays, for the specimens' documents).
const ALBERT_SANS_FOLDER = 'fonts/albert-sans/'
const GEIST_MONO_FILES = new URL(
  'files/',
  import.meta.resolve('@fontsource/geist-mono/package.json'),
)

// Named from the project's folder: Blume writes a font's path into every page, and an absolute one would publish the
// folders of the machine that built the site.
const fontFile = (folder: URL, fileName: string): string =>
  relative(PROJECT_ROOT, fileURLToPath(new URL(fileName, folder)))

// Latin only, and only the faces DESIGN.md uses.
const ALBERT_SANS: LocalFontConfig = {
  name: 'Albert Sans',
  variants: [
    {
      src: `${ALBERT_SANS_FOLDER}albert-sans-latin-400-normal.woff2`,
      weight: 400,
      style: 'normal',
    },
    {
      src: `${ALBERT_SANS_FOLDER}albert-sans-latin-400-italic.woff2`,
      weight: 400,
      style: 'italic',
    },
    {
      src: `${ALBERT_SANS_FOLDER}albert-sans-latin-500-normal.woff2`,
      weight: 500,
      style: 'normal',
    },
    {
      src: `${ALBERT_SANS_FOLDER}albert-sans-latin-600-normal.woff2`,
      weight: 600,
      style: 'normal',
    },
  ],
}

const GEIST_MONO: LocalFontConfig = {
  name: 'Geist Mono',
  variants: [
    {
      src: fontFile(GEIST_MONO_FILES, 'geist-mono-latin-400-normal.woff2'),
      weight: 400,
      style: 'normal',
    },
    {
      src: fontFile(GEIST_MONO_FILES, 'geist-mono-latin-500-normal.woff2'),
      weight: 500,
      style: 'normal',
    },
  ],
}

/** One Astro integration, as Blume's `integrations` takes it (astro is Blume's dependency, not the project's). */
type AstroIntegration = NonNullable<BlumeConfig['integrations']>[number]

/**
 * Gives the absolute path of a module of the project: Astro's root is Blume's runtime folder, so an injected route
 * names its module by an absolute path.
 *
 * @param path - The module's path from the project root.
 * @returns The absolute path.
 */
const projectFile = (path: string): string =>
  fileURLToPath(new URL(path, import.meta.url))

/** The id Vite knows the specimen registry by once it is resolved; the NUL keeps other plugins from reading a file. */
const RESOLVED_SPECIMEN_REGISTRY = `\0${SPECIMEN_REGISTRY_MODULE}`

/** The id Vite knows the exhibition piece registry by once it is resolved. */
const RESOLVED_PIECE_REGISTRY = `\0${PIECE_REGISTRY_MODULE}`

// Every variant: each has a specimen page, and the specimen host loads each one's specimen as a chunk of its own.
const variants = shownVariants(catalog).map(({ variant }) => variant)

// The text of the specimen host's registry: a lazy import of each variant's specimen, from the file the variant names.
const specimenRegistry = specimenRegistrySource(
  variants,
  PROJECT_ROOT.replace(/\/$/u, ''),
)

// The text of the exhibition piece host's registry: a lazy import of each piece, from the file the piece names.
const pieceRegistry = pieceRegistrySource(
  catalog.exhibitions.flatMap((exhibition) => exhibition.pieces),
  PROJECT_ROOT.replace(/\/$/u, ''),
)

// What the style sheets do not read for classes: the tests, the scripts, the test files and the documents at the
// root, which name classes in prose and in expected values.
const sourcesLeftOut = sourcesLeftOutOfStyles(PROJECT_ROOT, {
  hasVariants: variants.length > 0,
})

// The site's own build steps, which Blume has no setting for: a JSON file per variant (for agents), a copy of each
// variant's still where it has one (for the stage), the specimen route, the two inline head lines (one marks <html>
// with the variant an entry's address asks for before the first paint, the other with where a move inside the site
// stands), the registry the specimen host imports, served to Vite as a module with no file, and the paths Tailwind
// leaves out of Blume's two style sheets. Once the build is done the host files Blume wrote into it get the specimen
// pages' frame-ancestors, and the build stops unless both were there to get it (nothing in a build says which host it
// goes to), it is a static one and the checkout's root lets only the site frame a specimen page. Last, the MCP server is
// bundled for the function that Vercel runs beside the static build (api/mcp.ts).
const buildSteps: AstroIntegration = {
  name: 'design-world-build-steps',
  hooks: {
    // Blume's integration comes before the site's, so its vercel.json and _headers are there by now
    'astro:build:done': async ({ dir }) => {
      // Fail loudly if leftOutSourcesTransform never matched Blume's generated style sheets during this build
      assertLeftOutSourcesApplied(
        matchedBlumeStylesheets,
        expectedBlumeStylesheets,
      )
      // The Markdown twins are written by now: each section gets every page of its own in one file
      writeSectionLlmsFiles(fileURLToPath(dir), SECTIONS)
      addSpecimenFrameRule(fileURLToPath(dir))
      addImmutableAssetCacheRule(fileURLToPath(dir))
      // A build Blume publishes must carry the rule in both host files, or a host it goes to would send none
      assertOutputCarriesTheRule(fileURLToPath(dir), runtimeFolder)
      // These checks read only what a static build writes, and a host that builds from the checkout reads its root too
      assertStaticBuild(buildOutput)
      assertCheckoutRootLetsOnlyTheSiteFrame(PROJECT_ROOT)
      // The MCP server's function, bundled beside api/mcp.ts with Blume's search in it (#474)
      await bundleMcpServer(PROJECT_ROOT, MCP_BUNDLE)
    },
    'astro:config:done': ({ buildOutput: output }) => {
      buildOutput = output
    },
    'astro:config:setup': ({
      config,
      injectRoute,
      injectScript,
      updateConfig,
    }) => {
      runtimeFolder = fileURLToPath(config.root)
      // The two style sheets Blume generates in its runtime folder, which Tailwind reads: the site's and the specimens'
      const blumeStylesheets = ['app.css', 'examples.css'].map((name) =>
        fileURLToPath(new URL(`src/generated/${name}`, config.root)),
      )
      expectedBlumeStylesheets = blumeStylesheets
      matchedBlumeStylesheets.clear()
      // Compared from the project's folder as Vite spells it, the disk's spelling, which may differ from the one given
      const withSourcesLeftOut = leftOutSourcesTransform(
        blumeStylesheets,
        sourcesLeftOut,
        projectFoldersOf(PROJECT_ROOT),
        process.platform,
        (matched): void => {
          matchedBlumeStylesheets.add(matched)
        },
      )
      injectRoute({
        pattern: VARIANTS_DATA_ADDRESS,
        entrypoint: projectFile(
          './features/variant-files/variants-index-endpoint.ts',
        ),
        prerender: true,
      })
      injectRoute({
        pattern: '/variants/[id].json',
        entrypoint: projectFile('./features/variant-files/variant-endpoint.ts'),
        prerender: true,
      })
      // The registry: each variant's code as an item that `npx shadcn@latest add <address>` installs (#474), and the
      // index of every item
      injectRoute({
        pattern: REGISTRY_INDEX_ADDRESS,
        entrypoint: projectFile(
          './features/registry/registry-index-endpoint.ts',
        ),
        prerender: true,
      })
      injectRoute({
        pattern: '/r/[id].json',
        entrypoint: projectFile(
          './features/registry/registry-item-endpoint.ts',
        ),
        prerender: true,
      })
      // The file the search dialog fetches beside its index when it first opens: the meaning layer's table and vectors
      injectRoute({
        pattern: `/${MEANING_FILE_NAME}`,
        entrypoint: projectFile(
          './features/search-meaning/meaning-endpoint.ts',
        ),
        prerender: true,
      })
      // The file a question that holds a Japanese character fetches, once: the Japanese table and vectors
      injectRoute({
        pattern: `/${JAPANESE_MEANING_FILE_NAME}`,
        entrypoint: projectFile(
          './features/search-meaning/meaning-ja-endpoint.ts',
        ),
        prerender: true,
      })
      // The notices of the models those tables are cut from, which the licence page links
      injectRoute({
        pattern: `/${MEANING_LICENCE_FILE_NAME}`,
        entrypoint: projectFile(
          './features/search-meaning/meaning-licence-endpoint.ts',
        ),
        prerender: true,
      })
      // The site's icon as a file, for the browsers, crawlers and tools that ask for it at this address (#541)
      injectRoute({
        pattern: '/favicon.ico',
        entrypoint: projectFile('./features/site-icon/favicon-endpoint.ts'),
        prerender: true,
      })
      injectRoute({
        pattern: '/stills/[id].png',
        entrypoint: projectFile('./features/variant-files/still-endpoint.ts'),
        prerender: true,
      })
      // The two front doors: a route of its own outranks Blume's page at the address, which stays for the copy, the
      // search record and the card, drawn from the page's own sentence (as for every page of `pages/` that stands in
      // for a content page: the patch of Blume's card endpoint, #535).
      injectRoute({
        pattern: '/',
        entrypoint: projectFile('./pages/_front-doors/index.astro'),
        prerender: true,
      })
      injectRoute({
        pattern: '/atlas',
        entrypoint: projectFile('./pages/_front-doors/atlas.astro'),
        prerender: true,
      })
      // The deferred Atlas fragment that includes the hand-built "A to Z" row above the deferred area groups
      injectRoute({
        pattern: `/blume-nav/[version]/[locale]/${ATLAS_FRAGMENT_ID}`,
        entrypoint: projectFile('./pages/_nav/atlas.astro'),
        prerender: true,
      })
      // A route with no page still has its island bundled, so a site without a variant has no specimen route
      if (variants.length > 0) {
        injectRoute({
          pattern: '/specimens/[id]',
          entrypoint: projectFile(`./${SPECIMEN_ROUTE}`),
          prerender: true,
        })
      }
      injectScript('head-inline', VARIANT_ADDRESS_LINE)
      injectScript('head-inline', VARIANTS_FILTER_LINE)
      injectScript('head-inline', PAGE_MOVES_LINE)
      updateConfig({
        // Markdown renders a page's text as written: the Sätteri processor curls `'` and `"`, and turns `--` and `...`
        // into a dash and an ellipsis, unless smart punctuation is off. Blume gives its two processors (`.md` and
        // `.mdx`) no setting for it, and the `.mdx` one is made in Blume's own Astro configuration, out of this file's
        // reach: only Astro's shared `markdown.smartypants` reaches both (`@astrojs/mdx` reads it when it is done).
        // The straight marks of `DESIGN.md` ("The site's words") hold on the page a reader sees, not in the sources only.
        markdown: { smartypants: false },
        vite: {
          // A preview server that took the next free port without a word would let a suite test another checkout's site
          preview: { strictPort: true },
          plugins: [
            {
              name: 'design-world-specimen-registry',
              resolveId: (id) => {
                // The specimen host's registry
                if (id === SPECIMEN_REGISTRY_MODULE) {
                  return RESOLVED_SPECIMEN_REGISTRY
                }
                return id === PIECE_REGISTRY_MODULE
                  ? RESOLVED_PIECE_REGISTRY
                  : undefined
              },
              load: (id) => {
                // The specimen host's registry, once Vite has resolved it
                if (id === RESOLVED_SPECIMEN_REGISTRY) {
                  return specimenRegistry
                }
                return id === RESOLVED_PIECE_REGISTRY
                  ? pieceRegistry
                  : undefined
              },
            },
            {
              name: 'design-world-specimen-styles',
              enforce: 'pre',
              transform: {
                // Before Tailwind's own transform (an enforce: 'pre' one of no order), which writes the rules
                order: 'pre',
                // Only Blume's two style sheets get the paths; every other module stays as it is
                handler: (code, id) => withSourcesLeftOut(code, id),
              },
            },
            {
              name: 'design-world-mdx-code-punctuation',
              transform: (code, id) => {
                // Run after @mdx-js/rolldown (enforce: 'pre') to bind inline code spans to trailing punctuation
                if (!id.split('?')[0]?.endsWith('.mdx')) {
                  return undefined
                }
                const next = bindCodePunctuationInMdx(code)
                return next === code ? undefined : { code: next, map: null }
              },
            },
          ],
        },
      })
    },
  },
}

export default defineConfig({
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  integrations: [buildSteps],
  content: {
    root: CONTENT_FOLDER,
    // An index page that would list nothing is left out, so that no page, sidebar row, search result or llms.txt
    // line leads to an area with no entry.
    exclude: unpublishedIndexPages(catalog),
    types: {
      // An entry of the Atlas: Blume checks these keys on every page with `type: term` (a missing or unknown key
      // fails the build at the file); the catalog parses them again with the same schemas.
      term: { frontmatter: TERM_KEYS },
      // A decision: Blume checks these keys on every page with `type: decision`, and the catalog parses them again
      // with the same schemas.
      decision: { frontmatter: DECISION_KEYS },
      // The Galleries page: Blume checks these keys on the page with `type: galleries`, and the catalog parses them again
      // with the same schemas.
      galleries: { frontmatter: GALLERIES_KEYS },
      // A pick: Blume checks these keys on every page with `type: pick`, and the catalog parses them again with the same
      // schemas.
      pick: { frontmatter: PICK_KEYS },
      // An exhibition: Blume checks these keys on every page with `type: exhibition`, and the catalog parses them
      // again with the same schemas.
      exhibition: { frontmatter: EXHIBITION_KEYS },
      // A system: Blume checks these keys on every page with `type: system`, and the catalog parses them again with
      // the same schemas.
      system: { frontmatter: SYSTEM_KEYS },
    },
  },
  // The page tree: every group is a disclosure (`<details>`), closed unless it holds the page on screen, and the rows of
  // a closed group are left out of the page and fetched when it first opens. With 400 entries in a dozen areas a tree
  // of every row on every page was 20,000px tall in the menu (DESIGN.md, "The page tree").
  navigation: { sidebar: { display: 'group' } },
  // A static build; the base address is configuration (SITE_URL) and stays unset until a domain is chosen.
  deployment: {
    site: siteUrlFrom(process.env),
  },
  theme: {
    // One dark scheme: no light scheme and no toggle.
    mode: 'dark',
    toggle: false,
    accent: TEXT,
    background: BACKGROUND,
    // The nearest preset to the 14px card radius; theme.css sets the exact value.
    radius: 'lg',
    // Albert Sans for text and headings, Geist Mono for code.
    fonts: {
      display: ALBERT_SANS,
      body: ALBERT_SANS,
      mono: GEIST_MONO,
    },
  },
  // What the search dialog lists before a word is typed: the areas that have an entry, not the first pages of the tree
  search: { popular: searchPopularLinks(catalog) },
  // One name for the page's copy action on every page ("Copy page", as an entry page and a decision say it): Blume words
  // it "Copy as Markdown" and lets a site change a UI word only through `i18n.ui`, which asks for a list of locales. The
  // list has the one language the site is written in, so no second language, switcher or prefixed address appears.
  i18n: {
    defaultLocale: 'en',
    locales: [{ code: 'en', label: 'English' }],
    ui: { en: { actions: { copyMarkdown: 'Copy page' } } },
  },
  // No "Was this page helpful?" rating: without an analytics adapter the answers would go nowhere.
  feedback: false,
  // No "Open in chat": it hands the page's public address to other products, and a page copies one way only: its
  // own "Copy page".
  ai: { openInChat: false },
  agents: {
    // llms.txt names the full file of each section that has a page (`<section>/llms-full.txt`)
    llmsTxt: {
      details: sectionLlmsDetails(
        sectionsWithPages(
          SECTIONS,
          [
            ...catalog.entries,
            ...catalog.decisions,
            ...catalog.picks,
            ...catalog.exhibitions,
            ...catalog.systems,
          ].map((page) => page.address),
        ),
      ),
    },
    // The copy for an agent (`<page>.md`, which "Copy page" copies, and the JSON API's `markdown`) leaves out what only
    // the search reads: the derived keywords and the two lists of phrases, 7 to 11 KB of an entry's copy that an agent
    // pays for and reads nothing in (#539). The search index still gets them from the pages themselves.
    omitFrontmatter: ['search', 'describedAs', 'describedAsJa'],
    // The Markdown each of the site's tags becomes in the agent-facing copies (`<page>.md`, llms-full.txt, the
    // search index), so that no copy carries a component tag.
    markdownComponents: {
      EntryPage: entryPageMarkdown,
      DecisionPage: decisionPageMarkdown,
      HomePage: homePageMarkdown,
      AtlasAreas: atlasAreasMarkdown,
      AreaEntries: areaEntriesMarkdown,
      LicenceLinks: licenceLinksMarkdown,
      GalleryRows: galleryRowsMarkdown,
      PickRows: pickRowsMarkdown,
      PickPage: pickPageMarkdown,
      AgentAddresses: agentAddressesTag,
      Changelog: changelogMarkdown,
      ExhibitionPage: exhibitionPageMarkdown,
      ExhibitionPiece: exhibitionPieceMarkdown,
      ExhibitionsIndex: exhibitionsIndexMarkdown,
      SystemPage: systemPageMarkdown,
      SystemsIndex: systemsIndexMarkdown,
      DecisionsIndex: decisionsIndexMarkdown,
      VariantsIndex: variantsIndexMarkdown,
      AToZ: aToZMarkdown,
    },
  },
  seo: {
    // Social cards in the same dark scheme (Blume draws them only once the site has a base address).
    og: {
      // No mark at the card's top left: the site has none (its top bar names it in words), and Blume's stand-in, a tile
      // of the accent with the site's initial in white, was a blank white square on a white accent (#586).
      logo: false,
      palette: {
        accent: TEXT,
        background: BACKGROUND,
        foreground: TEXT,
        muted: SECONDARY_TEXT,
        border: LINE,
      },
    },
  },
})
