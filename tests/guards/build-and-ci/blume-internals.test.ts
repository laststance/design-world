import { readdirSync, readFileSync } from 'node:fs'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'
import { mayHold } from '../code/text-words.ts'

/**
 * The parts of Blume the site uses that are no part of Blume's public entry: files inside the package, the modules
 * Blume serves to a build, and the marks Blume writes into its pages. Blume may rename any of them in a release, so
 * each sits behind one file of the site, and a test of its own fails when the installed Blume no longer has it,
 * naming the one file to change.
 */

/** The project's root, which the files' paths start from. */
const PROJECT_ROOT = new URL('../../../', import.meta.url)

/** The sources of the installed Blume. */
const BLUME_SOURCE = new URL(
  '../../../node_modules/blume/src/',
  import.meta.url,
)

/** A module of Blume that its public entry (`blume`) does not export: a file of the package, or a served module. */
const BLUME_INTERNAL = /^blume[/:]/u

/**
 * The words that a file which imports a module of Blume holds: a quotation mark and then `blume/` or `blume:`, the
 * start of the module's name in its import. {@link mayHold} adds an escape, which may write a letter of it. A file whose
 * text holds neither imports no module of Blume, so it is not parsed: 199 code files write the word "blume", most in
 * prose, and the TypeScript parser was 47 % of the test's time under coverage (#567); 27 hold these words, and 33
 * more an escape.
 */
const BLUME_IMPORT_WORDS = /['"]blume[/:]/u

/** A file that can import a module or name a mark: code, a component, a style sheet. */
const CODE_OR_STYLES = /\.(?:astro|css|mjs|tsx?)$/u

/** The code of an Astro component: its frontmatter and each of its inline scripts. */
const ASTRO_CODE =
  /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---|<script(?:\s[^>]*)?>(?<script>[\s\S]*?)<\/script>/gu

/** A mark Blume writes that the site's code and style sheets name: an attribute, a custom property, an id. */
const BLUME_MARK =
  /data-blume-[a-z-]*[a-z]|--blume-[a-z0-9-]*[a-z0-9]|#blume-[a-z-]*[a-z]/gu

/**
 * Reads a file of the installed Blume.
 *
 * @param path - The file's path inside Blume's `src` folder.
 * @returns The file's text.
 * @throws When the installed Blume has no file there: it was moved or renamed.
 */
function blumeSource(path: string): string {
  return readFileSync(new URL(path, BLUME_SOURCE), 'utf8')
}

/**
 * Lists the modules of Blume's internals that a file of the project imports or exports from, as its code writes them.
 *
 * Called by the test of the project's files, and by the test of the wrong files that shows the narrowed scan still
 * finds an import however it is written.
 *
 * @param file - The file, as a path from the project's root: TypeScript, or an Astro component, of which the
 *   frontmatter and the inline scripts are read.
 * @param text - The file's text.
 * @returns The module specifiers of Blume's internals ({@link BLUME_INTERNAL}), in the order written; none, without a
 *   parse, for a text that holds no {@link BLUME_IMPORT_WORDS}.
 *
 * @example
 * ```ts
 * internalsImportedBy('lib/a.ts', "import data from 'blume:data'\nimport { z } from 'zod'") // => ['blume:data']
 * internalsImportedBy('lib/b.ts', '// Blume renders the page') // => []
 * ```
 */
function internalsImportedBy(file: string, text: string): string[] {
  // A file that holds no quoted start of a module of Blume imports none
  if (!mayHold(text, BLUME_IMPORT_WORDS)) {
    return []
  }
  const code = file.endsWith('.astro')
    ? [...text.matchAll(ASTRO_CODE)]
        .map((part) => part.groups?.frontmatter ?? part.groups?.script ?? '')
        .join('\n')
    : text
  const sourceFile = ts.createSourceFile(
    file,
    code,
    ts.ScriptTarget.Latest,
    false,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  return sourceFile.statements
    .filter(
      (statement) =>
        ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement),
    )
    .map((statement) => statement.moduleSpecifier)
    .filter((specifier) => specifier !== undefined)
    .filter((specifier) => ts.isStringLiteral(specifier))
    .map((specifier) => specifier.text)
    .filter((module) => BLUME_INTERNAL.test(module))
}

/**
 * Lists the props a component of Blume declares, so that a test can say which of the props the site passes it no
 * longer takes.
 *
 * @param path - The component's path inside Blume's `src` folder.
 * @returns The names of the members of the component's `Props` interface.
 * @throws When the installed Blume has no file there ({@link blumeSource}).
 */
function propsOfBlumePart(path: string): string[] {
  const frontmatter =
    /^---\r?\n(?<code>[\s\S]*?)\r?\n---/u.exec(blumeSource(path))?.groups
      ?.code ?? ''
  const sourceFile = ts.createSourceFile(
    path,
    frontmatter,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  )
  return sourceFile.statements
    .filter((statement) => ts.isInterfaceDeclaration(statement))
    .filter((declaration) => declaration.name.text === 'Props')
    .flatMap((declaration) => declaration.members)
    .map((member) => member.name)
    .filter((name) => name !== undefined)
    .filter((name) => ts.isIdentifier(name))
    .map((name) => name.text)
}

test('each internal of Blume the site uses is imported by one file of the site, which the rest of the site goes through', () => {
  // Arrange
  const codeFiles = projectFiles().filter(
    (file) => CODE_OR_STYLES.test(file) && !file.endsWith('.css'),
  )
  const importersOf: Record<string, string[]> = {}

  // Act
  // Each file's imports are read, since any file can reach into Blume
  for (const file of codeFiles) {
    const text = readFileSync(new URL(file, PROJECT_ROOT), 'utf8')
    // Each internal the file imports gets the file as one of its importers
    for (const internal of internalsImportedBy(file, text)) {
      importersOf[internal] = [...(importersOf[internal] ?? []), file]
    }
  }

  // Assert
  expect(importersOf).toEqual({
    'blume/components/BlumePage.astro': [
      'pages/decisions/[slug].astro',
      'pages/decisions/[slug]/[variant].astro',
      'pages/exhibitions/[slug].astro',
      'pages/systems/[slug].astro',
    ],
    'blume/components/layout/NavTree.astro': ['components/SiteNavTree.astro'],
    'blume/components/layout/PageActions.astro': [
      'features/page-actions/PageActionsRow.astro',
    ],
    'blume/components/layout/Pagination.astro': [
      'components/SitePagination.astro',
    ],
    'blume/components/layout/RootLayout.astro': ['components/SiteLayout.astro'],
    'blume/components/layout/Search.astro': ['components/SiteHeader.astro'],
    'blume/components/layout/TableOfContents.astro': [
      'components/PageContents.astro',
    ],
    'blume/components/layout/search/types.ts': ['lib/blume-search.ts'],
    'blume/core/frontmatter.ts': ['lib/catalog.ts'],
    'blume/search/meaning.ts': ['lib/search-meaning.ts'],
    'blume/search/orama-index.ts': ['lib/blume-search.ts'],
    'blume/search/words.ts': ['lib/blume-search.ts'],
    'blume/theme/fonts.ts': ['blume.config.ts'],
    'blume:data': ['lib/blume-data.ts'],
    'blume:examples-theme': ['specimens/SpecimenDocument.astro'],
  })
})

test('the scan of imports names an internal of Blume imported by a module, exported from one, imported by the frontmatter or a script of a component, and spelt through an escape, and parses no file that only names Blume in prose', () => {
  // Arrange
  const imported = "import { matter } from 'blume/core/frontmatter.ts'"
  const exported = 'export { data } from "blume:data"'
  const inAFrontmatter =
    "---\nimport Search from 'blume/components/layout/Search.astro'\n---\n<Search />"
  const inAScript =
    "<div /><script>\nimport { words } from 'blume/search/words.ts'\n</script>"
  const throughAnEscape = "import { words } from '\\x62lume/search/words.ts'"
  const inProse =
    "// Blume renders the page; blume/core is its folder\nimport { z } from 'zod'"

  // Act
  const found = [
    internalsImportedBy('wrong.ts', imported),
    internalsImportedBy('wrong.ts', exported),
    internalsImportedBy('wrong.astro', inAFrontmatter),
    internalsImportedBy('wrong.astro', inAScript),
    internalsImportedBy('wrong.ts', throughAnEscape),
  ]
  const areParsed = [imported, throughAnEscape, inProse].map((text) =>
    mayHold(text, BLUME_IMPORT_WORDS),
  )

  // Assert
  expect(found).toEqual([
    ['blume/core/frontmatter.ts'],
    ['blume:data'],
    ['blume/components/layout/Search.astro'],
    ['blume/search/words.ts'],
    ['blume/search/words.ts'],
  ])
  expect(areParsed).toEqual([true, true, false])
})

test('Blume still has the page tree the menu and the sidebar render, NavTree.astro, with the props components/SiteNavTree.astro passes it', () => {
  // Arrange
  const propsTheTreePasses = [
    'currentRoute',
    'depth',
    'fragmentBase',
    'idPrefix',
    'ids',
    'items',
    'root',
    'strings',
  ]

  // Act
  const propsOfThePageTree = propsOfBlumePart('components/layout/NavTree.astro')
  const propsBlumeNoLongerTakes = propsTheTreePasses.filter(
    (prop) => !propsOfThePageTree.includes(prop),
  )

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
})

test('Blume still has the contents of a page, TableOfContents.astro, with the props components/PageContents.astro passes it, and still moves the page’s actions into the mount its layout gives the footer part', () => {
  // Arrange
  const propsTheContentsPartPasses = ['headings', 'title', 'variant']

  // Act
  const contentsSource = blumeSource('components/layout/TableOfContents.astro')
  const layoutSource = blumeSource('components/layout/RootLayout.astro')
  const propsOfTheContents = propsOfBlumePart(
    'components/layout/TableOfContents.astro',
  )
  const propsBlumeNoLongerTakes = propsTheContentsPartPasses.filter(
    (prop) => !propsOfTheContents.includes(prop),
  )
  const whatTheContentsPartReads = [
    'Astro.slots.has("default")',
    'headings.length > 0 || hasChildren',
  ].filter((written) => contentsSource.includes(written))
  const slotsTheLayoutReads = [
    'layout.TableOfContents',
    'layout.PageFooter',
  ].filter((slot) => layoutSource.includes(slot))
  const mountTheLayoutPasses = layoutSource.includes(
    '<div data-blume-page-actions-mount />',
  )

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
  expect(whatTheContentsPartReads).toEqual([
    'Astro.slots.has("default")',
    'headings.length > 0 || hasChildren',
  ])
  expect(slotsTheLayoutReads).toEqual([
    'layout.TableOfContents',
    'layout.PageFooter',
  ])
  expect(mountTheLayoutPasses).toBe(true)
})

test('Blume still has the page’s actions an entry page and a decision page render, PageActions.astro, with the props features/page-actions/PageActionsRow.astro passes it', () => {
  // Arrange
  const propsTheActionsRowPasses = ['divider', 'openInChat', 'route', 'strings']

  // Act
  const propsOfThePageActions = propsOfBlumePart(
    'components/layout/PageActions.astro',
  )
  const propsBlumeNoLongerTakes = propsTheActionsRowPasses.filter(
    (prop) => !propsOfThePageActions.includes(prop),
  )

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
})

test('Blume still has the part that renders a content page’s body inside a page of the site’s own, BlumePage.astro, with the props pages/decisions/[slug].astro passes it', () => {
  // Arrange
  const propsTheDecisionRoutePasses = ['components', 'id']

  // Act
  const propsOfThePart = propsOfBlumePart('components/BlumePage.astro')
  const propsBlumeNoLongerTakes = propsTheDecisionRoutePasses.filter(
    (prop) => !propsOfThePart.includes(prop),
  )

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
})

test('Blume still has the layout the site’s own pages stand in, RootLayout.astro: it takes the props components/SiteLayout.astro passes it and the four parts the site replaces in its own pages, Footer, Header, MobileNav and Sidebar', () => {
  // Arrange
  const propsThePageShellPasses = [
    'analytics',
    'appleIcon',
    'banner',
    'codeWrap',
    'discovery',
    'favicon',
    'feedback',
    'feeds',
    'fontCssVars',
    'headings',
    'imageZoom',
    'indexable',
    'layout',
    'logo',
    'navFragmentBase',
    'navigation',
    'noindex',
    'page',
    'pageMode',
    'pagination',
    'related',
    'searchEnabled',
    'site',
    'siteUrl',
    'structuredDataEnabled',
    'themeMode',
    'toc',
    'ui',
  ]

  // Act
  const layoutSource = blumeSource('components/layout/RootLayout.astro')
  const propsOfTheLayout = propsOfBlumePart(
    'components/layout/RootLayout.astro',
  )
  const propsBlumeNoLongerTakes = propsThePageShellPasses.filter(
    (prop) => !propsOfTheLayout.includes(prop),
  )
  const replacedPartsTheLayoutReads = [
    'layout.Footer',
    'layout.Header',
    'layout.MobileNav',
    'layout.Sidebar',
  ].filter((part) => layoutSource.includes(part))

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
  expect(replacedPartsTheLayoutReads).toEqual([
    'layout.Footer',
    'layout.Header',
    'layout.MobileNav',
    'layout.Sidebar',
  ])
})

test('Blume still has the search the top bar renders, Search.astro, with the props components/SiteHeader.astro passes it, and still writes the chord for a device that is no Apple one into the button’s tooltip, which the field’s key hint reads', () => {
  // Arrange
  const propsTheTopBarPasses = [
    'assistantEnabled',
    'locale',
    'navigation',
    'popularPages',
    'strings',
    'version',
  ]

  // Act
  const searchSource = blumeSource('components/layout/Search.astro')
  const propsOfTheSearch = propsOfBlumePart('components/layout/Search.astro')
  const propsBlumeNoLongerTakes = propsTheTopBarPasses.filter(
    (prop) => !propsOfTheSearch.includes(prop),
  )
  const whatTheKeyHintReads = [
    'data-blume-search-open',
    'data-label={',
    'data-blume-tooltip={',
    'trigger.dataset.blumeTooltip = `${trigger.dataset.label ?? ""} (\\u2066Ctrl K\\u2069)`',
  ].filter((written) => searchSource.includes(written))

  // Assert
  expect(propsBlumeNoLongerTakes).toEqual([])
  expect(whatTheKeyHintReads).toEqual([
    'data-blume-search-open',
    'data-label={',
    'data-blume-tooltip={',
    'trigger.dataset.blumeTooltip = `${trigger.dataset.label ?? ""} (\\u2066Ctrl K\\u2069)`',
  ])
})

test('Blume still has the frontmatter reader lib/catalog.ts reads every page with, core/frontmatter.ts, as its default export', () => {
  // Arrange
  const frontmatterReader = 'core/frontmatter.ts'

  // Act
  const defaultExports = blumeSource(frontmatterReader).match(
    /^export default \w+;?$/gmu,
  )

  // Assert
  expect(defaultExports).toEqual(['export default matter;'])
})

test('Blume still has the type of a font served from files, LocalFontConfig of theme/fonts.ts, which blume.config.ts declares the two typefaces with', () => {
  // Arrange
  const fontTypes = 'theme/fonts.ts'

  // Act
  const declarations = blumeSource(fontTypes).match(
    /^export interface LocalFontConfig\b/gmu,
  )

  // Assert
  expect(declarations).toEqual(['export interface LocalFontConfig'])
})

test('Blume still serves its snapshot of the site to a build as the module blume:data, which lib/blume-data.ts hands to the site', () => {
  // Arrange
  const moduleWriter = 'astro/generate.ts'

  // Act
  const servedModules = blumeSource(moduleWriter).match(
    /modules\.set\("blume:data", /gu,
  )

  // Assert
  expect(servedModules).toEqual(['modules.set("blume:data", '])
})

test('Blume still serves the style sheet of its example previews as the module blume:examples-theme, which specimens/SpecimenDocument.astro gives a specimen’s page', () => {
  // Arrange
  const configurationWriter = 'astro/templates.ts'

  // Act
  const servedModules = blumeSource(configurationWriter).match(
    /"blume:examples-theme": /gu,
  )

  // Assert
  expect(servedModules).toEqual(['"blume:examples-theme": '])
})

test('every mark of Blume the site’s code, style sheets and tests name is still written by the installed Blume: its data attributes, its custom properties and the ids of its parts', () => {
  // Arrange
  const ownFiles = projectFiles().filter(
    (file) =>
      CODE_OR_STYLES.test(file) &&
      file !== 'tests/guards/build-and-ci/blume-internals.test.ts',
  )
  const blumeText = readdirSync(BLUME_SOURCE, {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => CODE_OR_STYLES.test(file))
    .map((file) => blumeSource(file))
    .join('\n')

  // Act
  const marksTheSiteNames = [
    ...new Set(
      ownFiles.flatMap((file) =>
        [
          ...readFileSync(new URL(file, PROJECT_ROOT), 'utf8').matchAll(
            BLUME_MARK,
          ),
        ].map(([mark]) => mark),
      ),
    ),
  ]
  const marksBlumeNoLongerWrites = marksTheSiteNames.filter(
    (mark) => !blumeText.includes(mark.replace(/^#/u, '')),
  )

  // Assert
  expect(marksTheSiteNames.length).toBeGreaterThan(20)
  expect(marksBlumeNoLongerWrites).toEqual([])
})
