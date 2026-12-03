import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'blume'
import type { BlumeConfig } from 'blume'
import type { LocalFontConfig } from 'blume/theme/fonts.ts'

import { decisionPageMarkdown } from './features/decision/decision-markdown.ts'
import { entryPageMarkdown } from './features/entry/entry-markdown.ts'
import { VARIANT_ADDRESS_LINE } from './features/entry/variant-address-line.ts'
import {
  areaEntriesMarkdown,
  atlasAreasMarkdown,
  entryPageDirectionsMarkdown,
  liveContentsMarkdown,
} from './features/indexes/index-markdown.ts'
import { licenceLinksMarkdown } from './features/licence/licence-links.ts'
import { recordBuildMoment, takeBuildMoment } from './lib/build-moment.ts'
import {
  CONTENT_FOLDER,
  isLive,
  loadCatalog,
  shownVariants,
  unpublishedIndexPages,
} from './lib/catalog.ts'
import { readCustomProperty } from './lib/custom-property.ts'
import {
  addSpecimenFrameRule,
  assertCheckoutRootLetsOnlyTheSiteFrame,
  assertOutputCarriesTheRule,
  assertStaticBuild,
} from './lib/host-headers.ts'
import { PAGE_MOVES_LINE } from './lib/page-moves-line.ts'
import { DECISION_KEYS, TERM_KEYS } from './lib/schemas.ts'
import {
  sectionLlmsDetails,
  writeSectionLlmsFiles,
} from './lib/section-llms.ts'
import {
  LICENCE_LINE,
  LICENCE_PAGE,
  liveSections,
  SECTIONS,
  SITE_DESCRIPTION,
  SITE_NAME,
  siteUrlFrom,
} from './lib/site.ts'
import {
  SPECIMEN_REGISTRY_MODULE,
  specimenRegistrySource,
} from './specimens/registry-module.ts'
import {
  leftOutSourcesTransform,
  projectFoldersOf,
  scanJudge,
  sourcesLeftOutOfStyles,
  SPECIMEN_ROUTE,
} from './specimens/specimen-styles.ts'

/** The project's folder. */
const PROJECT_ROOT = fileURLToPath(new URL('.', import.meta.url))

// The moment this command judges the sources from (how long ago the owner last opened each), taken once and before the
// content is read: Blume loads this file twice, and the environment carries the first load's moment
// (DESIGN_WORLD_BUILD_MOMENT, which can also be given) to the catalog's check of every lastSeen, to the second load, to
// every page and to every Markdown copy, which read it there. The dev server, which goes on for days, takes none unless
// it is given one (null): each check of the content and each page it renders judges from the clock.
const BUILD_MOMENT = takeBuildMoment(process.env, new Date())

// The catalog reads every entry and variant when Blume loads this file, so that a wrong file (an unknown entry, a
// near entry or a variant's entry that does not exist, keywords out of step, a lastSeen later than the day after the
// build's moment) fails every command at once, naming the file and the key. It shows drafts only when
// DESIGN_WORLD_SHOW_DRAFTS is 1 (the review build and dev).
const catalog = loadCatalog({ projectRoot: PROJECT_ROOT })

/** Astro's root, Blume's runtime folder for this build, where the build records its moment; known once Astro sets up. */
let runtimeFolder: string | undefined

/**
 * What Astro says this build is, static or a server build; known once its configuration is done. Until then it counts
 * as a server build, which the build refuses: the reading that fails closed.
 */
let buildOutput: 'static' | 'server' = 'server'

// theme.css holds the palette; the colours Blume's own settings take are read from it, not written twice.
const themeStylesheet = readFileSync(
  new URL('./theme.css', import.meta.url),
  'utf8',
)
const BACKGROUND = readCustomProperty(themeStylesheet, '--bg')
const TEXT = readCustomProperty(themeStylesheet, '--fg')
const SECONDARY_TEXT = readCustomProperty(themeStylesheet, '--fg-2')
const LINE = readCustomProperty(themeStylesheet, '--line')

// The fonts are the woff2 files of the installed Fontsource packages, found through each package by name: the site
// serves them itself, the build fetches nothing, and package.json pins their versions.
const ALBERT_SANS_FILES = new URL(
  'files/',
  import.meta.resolve('@fontsource/albert-sans/package.json'),
)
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
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-400-normal.woff2'),
      weight: 400,
      style: 'normal',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-400-italic.woff2'),
      weight: 400,
      style: 'italic',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-500-normal.woff2'),
      weight: 500,
      style: 'normal',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-600-normal.woff2'),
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

// The variants this build shows: the only ones with a specimen page, and the only specimens it bundles.
const shownVariantIds = shownVariants(catalog).map(({ variant }) => variant.id)

// The text of the specimen host's registry for this build: a lazy import of each variant the catalog shows, and
// nothing of the others, so that the bundler leaves every other specimen out of the build.
const specimenRegistry = specimenRegistrySource(
  shownVariantIds,
  projectFile('./specimens'),
)

// What this build's style sheets do not read for classes: the tests, the scripts, the test files, the documents at the
// root, and every file of specimens/ that no shown variant runs, so that Tailwind writes no rule that only a left-out
// specimen asks for.
const sourcesLeftOut = sourcesLeftOutOfStyles(PROJECT_ROOT, shownVariantIds)

// Vite's own loading judges that forecast: a module the command runs that it left out, and once a build is done a file
// it kept that the build never ran, or a file outside specimens/ that only what the build leaves out imports (the
// left-out specimens, and in a build that shows no variant the specimen route), stop the command.
const styleScanJudge = scanJudge({
  projectRoot: PROJECT_ROOT,
  shownVariantIds,
  sources: sourcesLeftOut,
})

// The site's own build steps, which Blume has no setting for: a JSON file per shown variant (for agents), a copy of
// each shown variant's still (for the stage), the specimen route, the two inline head lines (one marks <html> with the
// variant an entry's address asks for before the first paint, the other with where a move inside the site stands), and
// the registry the specimen host imports, served to Vite as a module with no file, and the paths Tailwind leaves out of
// Blume's two style sheets. The routes are prerendered from the catalog and the registry and the paths are built from
// it, so the production build holds nothing of a draft, not even a style rule. Once the build is done
// the host files Blume wrote into it get the specimen pages' frame-ancestors, the build stops unless both were there
// to get it (nothing in a build says which host it goes to; Blume publishes no build in a runtime folder of its own),
// it is a static one and the checkout's root lets only the site frame a specimen page, and its runtime folder gets the
// record of the moment it judged the sources from, which the review tests read.
const buildSteps: AstroIntegration = {
  name: 'design-world-build-steps',
  hooks: {
    // Blume's integration comes before the site's, so its vercel.json and _headers are there by now
    'astro:build:done': ({ dir }) => {
      styleScanJudge.buildDone()
      // The Markdown twins are written by now: each section gets every page of its own in one file
      writeSectionLlmsFiles(fileURLToPath(dir), SECTIONS)
      addSpecimenFrameRule(fileURLToPath(dir))
      // A build Blume publishes must carry the rule in both host files, or a host it goes to would send none
      assertOutputCarriesTheRule(fileURLToPath(dir), runtimeFolder)
      // These checks read only what a static build writes, and a host that builds from the checkout reads its root too
      assertStaticBuild(buildOutput)
      assertCheckoutRootLetsOnlyTheSiteFrame(PROJECT_ROOT)
      // Astro sets up before it builds, and a build takes its moment, so both are known by now
      if (runtimeFolder !== undefined && BUILD_MOMENT !== null) {
        recordBuildMoment(runtimeFolder, BUILD_MOMENT)
      }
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
      // Compared from the project's folder as Vite spells it, the disk's spelling, which may differ from the one given
      const withSourcesLeftOut = leftOutSourcesTransform(
        blumeStylesheets,
        sourcesLeftOut,
        projectFoldersOf(PROJECT_ROOT),
      )
      injectRoute({
        pattern: '/variants/[id].json',
        entrypoint: projectFile('./features/variant-files/variant-endpoint.ts'),
        prerender: true,
      })
      injectRoute({
        pattern: '/stills/[id].png',
        entrypoint: projectFile('./features/variant-files/still-endpoint.ts'),
        prerender: true,
      })
      // A route with no page still has its island bundled, so a build that shows no variant has no specimen route
      if (shownVariantIds.length > 0) {
        injectRoute({
          pattern: '/specimens/[id]',
          entrypoint: projectFile(`./${SPECIMEN_ROUTE}`),
          prerender: true,
        })
      }
      injectScript('head-inline', VARIANT_ADDRESS_LINE)
      injectScript('head-inline', PAGE_MOVES_LINE)
      updateConfig({
        vite: {
          // A preview server that took the next free port without a word would let a suite test another checkout's site
          preview: { strictPort: true },
          plugins: [
            {
              name: 'design-world-specimen-registry',
              resolveId: (id) =>
                id === SPECIMEN_REGISTRY_MODULE
                  ? RESOLVED_SPECIMEN_REGISTRY
                  : undefined,
              load: (id) =>
                id === RESOLVED_SPECIMEN_REGISTRY
                  ? specimenRegistry
                  : undefined,
            },
            {
              name: 'design-world-specimen-styles',
              enforce: 'pre',
              transform: {
                // Before Tailwind's own transform (an enforce: 'pre' one of no order), which writes the rules
                order: 'pre',
                // Every module Vite loads is held to the forecast, and only Blume's two style sheets get its paths
                handler: (code, id) => {
                  styleScanJudge.moduleLoaded(id)
                  return withSourcesLeftOut(code, id)
                },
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
    // An index page that would list nothing in this build is left out, so that no page, sidebar row, search result
    // or llms.txt line leads to an area or a section with nothing published.
    exclude: unpublishedIndexPages(catalog),
    types: {
      // An entry of the Atlas: Blume checks these keys on every page with `type: term` (a missing or unknown key
      // fails the build at the file); the catalog parses them again with the same schemas.
      term: { frontmatter: TERM_KEYS },
      // A decision: Blume checks these keys on every page with `type: decision`, and the catalog parses them again
      // with the same schemas.
      decision: { frontmatter: DECISION_KEYS },
    },
  },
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
  // No "Was this page helpful?" rating: without an analytics adapter the answers would go nowhere.
  feedback: false,
  // No "Open in chat": it hands the page's public address to other products, and a page copies in three ways only
  // (the Prompt with its checks, a Prompt, the page).
  ai: { openInChat: false },
  // The foot of every page: which licence covers what, in one line, and the page that says it in full.
  footer: {
    copyright: LICENCE_LINE,
    links: [{ label: LICENCE_PAGE.label, href: LICENCE_PAGE.path }],
  },
  agents: {
    // llms.txt names the full file of each section this build shows (`<section>/llms-full.txt`)
    llmsTxt: {
      details: sectionLlmsDetails(
        liveSections((path) => isLive(catalog, path)),
      ),
    },
    // The Markdown each of the site's tags becomes in the agent-facing copies (`<page>.md`, llms-full.txt, the
    // search index), so that no copy carries a component tag.
    markdownComponents: {
      EntryPage: entryPageMarkdown,
      DecisionPage: decisionPageMarkdown,
      EntryPageDirections: entryPageDirectionsMarkdown,
      LiveContents: liveContentsMarkdown,
      AtlasAreas: atlasAreasMarkdown,
      AreaEntries: areaEntriesMarkdown,
      LicenceLinks: licenceLinksMarkdown,
    },
  },
  seo: {
    // Social cards in the same dark scheme (Blume draws them only once the site has a base address).
    og: {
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
