import { readFileSync } from 'node:fs'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

/**
 * What the catalog alone does. `lib/catalog.ts` is the one reader of the content and the one builder of the site's
 * addresses: it checks every file with the schemas, applies the drafts' rule and knows what a build shows. A module
 * that opened a file of the content itself, took a page's frontmatter as Blume hands it over (checked there, but not
 * converted: an unquoted day is a date in one and a text in the other) or wrote an address out would go past all
 * three. So these tests list the few modules that open a file, take a frontmatter or write an address, each for the
 * reason its line gives, and fail on a module that is not on its list: such a module is a decision made here.
 *
 * The tests read the code with TypeScript's parser: of a module the whole text, of an Astro component its frontmatter
 * and its inline scripts (a component's markup holds no logic, which `astro-files.test.ts` keeps).
 */

/** The project's root, which the files' paths start from. */
const PROJECT_ROOT = new URL('./', import.meta.url)

/** A file of code: a module, or an Astro component. */
const CODE = /\.(?:astro|mjs|tsx?)$/u

/** A file of the tests, which read the content and the builds by themselves: a unit test, or a file of a Playwright suite. */
const TEST_CODE = /(?:\.test\.tsx?$|^tests\/)/u

/** A declaration file, which holds types alone and loads nothing. */
const TYPES_ALONE = /\.d\.ts$/u

/** The code of an Astro component: its frontmatter and each of its inline scripts. */
const ASTRO_CODE =
  /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---|<script(?:\s[^>]*)?>(?<script>[\s\S]*?)<\/script>/gu

/** Node's modules that open, list or write files. */
const FILE_SYSTEM = /^(?:node:)?fs(?:\/promises)?$/u

/**
 * A module that would bring content in past the catalog: Astro's content collections, Blume's snapshot of the site,
 * or a file of content or data imported as a module (with a query or without).
 */
const CONTENT_PAST_THE_CATALOG =
  /^(?:astro:content|blume:data)$|\.(?:json|mdx?|ya?ml)(?:\?.*)?$/u

/** The property a page's frontmatter has in what Blume hands a component or a serializer. */
const FRONTMATTER = 'frontmatter'

/** The two modules whose work is to take a page's text apart: the catalog, and the reader beside it for the sample. */
const READERS_OF_A_PAGE_FILE = ['lib/catalog.ts', 'scripts/entry-keywords.ts']

/**
 * An address of the site written out: the root of a section, of the licence page, of the specimen pages, of the
 * variants' files or of their stills, alone or with what follows it.
 */
const SITE_ADDRESS =
  /^\/(?:about|atlas|decisions|exhibitions|galleries|licence|specimens|stills|systems|variants)(?:[/?#.]|$)/u

/**
 * Tells whether a file is a module of the site, its build or its scripts: code outside the tests.
 *
 * @param file - A file of the project, as a path from its root.
 * @returns Whether its code is read by these tests.
 */
function isModuleOutsideTheTests(file: string): boolean {
  return CODE.test(file) && !TEST_CODE.test(file) && !TYPES_ALONE.test(file)
}

/**
 * Parses the code of a file of the project.
 *
 * @param file - The file, as a path from the project's root: a module, or an Astro component, of which the
 *   frontmatter and the inline scripts are read.
 * @returns The code as TypeScript's parser reads it, each node knowing its parent.
 */
function parsedCodeOf(file: string): ts.SourceFile {
  const text = readFileSync(new URL(file, PROJECT_ROOT), 'utf8')
  // Of an Astro component the code is read, never the markup
  const code = file.endsWith('.astro')
    ? [...text.matchAll(ASTRO_CODE)]
        .map((part) => part.groups?.frontmatter ?? part.groups?.script ?? '')
        .join('\n')
    : text
  return ts.createSourceFile(
    file,
    code,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

/**
 * Lists every node of a file's code, however deep: an import inside a function is found like one at the top.
 *
 * @param code - The parsed code of a file.
 * @returns The nodes, each before what it holds.
 */
function nodesOf(code: ts.SourceFile): ts.Node[] {
  const nodes: ts.Node[] = []
  const visit = (node: ts.Node): void => {
    nodes.push(node)
    ts.forEachChild(node, visit)
  }
  visit(code)
  return nodes
}

/**
 * Gives the module an import or an export from another module names, after its `from`.
 *
 * @param node - A node of the code.
 * @returns The module as the code writes it, or `undefined` for any other node.
 */
function moduleDeclaredBy(node: ts.Node): string | undefined {
  // Only an import and an export from another module name one after `from`
  if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node))) {
    return undefined
  }
  const specifier = node.moduleSpecifier
  return specifier !== undefined && ts.isStringLiteralLike(specifier)
    ? specifier.text
    : undefined
}

/**
 * Tells whether a node of code is a call that loads a module where it stands: an `import()` or a `require()`.
 *
 * @param node - A node of the code.
 * @returns Whether it is such a call.
 */
function isLoadingCall(node: ts.Node): node is ts.CallExpression {
  return (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
  )
}

/**
 * Gives the module an `import()` or a `require()` names, as its argument.
 *
 * @param node - A node of the code.
 * @returns The module as the code writes it, or `undefined` for any other node, and for a module not written out.
 */
function moduleLoadedBy(node: ts.Node): string | undefined {
  // Any other node loads no module
  if (!isLoadingCall(node)) {
    return undefined
  }
  const [argument] = node.arguments
  return argument !== undefined && ts.isStringLiteralLike(argument)
    ? argument.text
    : undefined
}

/**
 * Gives the module a node of code names, if it names one ({@link moduleDeclaredBy}, {@link moduleLoadedBy}).
 *
 * @param node - A node of the code.
 * @returns The module as the code writes it, or `undefined` for a node that names none.
 */
function moduleNamedBy(node: ts.Node): string | undefined {
  return moduleDeclaredBy(node) ?? moduleLoadedBy(node)
}

/**
 * Lists the modules a file of the project names, as its code writes them.
 *
 * @param file - The file, as a path from the project's root.
 * @returns The modules, in the order written.
 */
function modulesNamedIn(file: string): string[] {
  return nodesOf(parsedCodeOf(file))
    .map(moduleNamedBy)
    .filter((module) => module !== undefined)
}

/**
 * Tells whether a node of code is a call of `import.meta.glob`, with which Vite loads every file a pattern matches.
 *
 * @param node - A node of the code.
 * @returns Whether it is such a call.
 */
function isGlobOfFiles(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isMetaProperty(node.expression.expression) &&
    node.expression.name.text === 'glob'
  )
}

/**
 * Tells whether a node of code takes the property `frontmatter` of something: read with a dot or with brackets, or
 * taken out by destructuring.
 *
 * @param node - A node of the code.
 * @returns Whether it takes a frontmatter.
 */
function isFrontmatterTaken(node: ts.Node): boolean {
  // Read with a dot: `context.frontmatter`
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === FRONTMATTER
  }
  // Read with brackets: `context['frontmatter']`
  if (ts.isElementAccessExpression(node)) {
    return (
      ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === FRONTMATTER
    )
  }
  // Taken out by destructuring: `const { frontmatter } = context`, also under another name
  if (ts.isBindingElement(node)) {
    const taken = node.propertyName ?? node.name
    return ts.isIdentifier(taken) && taken.text === FRONTMATTER
  }
  return false
}

/**
 * Gives the line of code a node starts on, so that a test can show what a module does there.
 *
 * @param code - The parsed code the node is part of.
 * @param node - A node of that code.
 * @returns The line, without the space around it.
 */
function lineOf(code: ts.SourceFile, node: ts.Node): string {
  const { line } = code.getLineAndCharacterOfPosition(node.getStart(code))
  return (code.text.split('\n')[line] ?? '').trim()
}

/**
 * Tells whether a node of code is a text that begins as an address of the site: a string, or a template up to its
 * first value.
 *
 * @param node - A node of the code.
 * @returns Whether it writes an address out.
 */
function isSiteAddressWritten(node: ts.Node): boolean {
  return (
    (ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) &&
    SITE_ADDRESS.test(node.text)
  )
}

test('the content comes from its files through the catalog alone: of the modules outside the tests only those listed here open a file, each for the files its line names', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)

  // Act
  const modulesThatOpenFiles = modules.filter((file) =>
    modulesNamedIn(file).some((module) => FILE_SYSTEM.test(module)),
  )

  // Assert
  expect(modulesThatOpenFiles).toEqual([
    // theme.css, for the two colours Blume is given
    'blume.config.ts',
    // The real path of the command that runs, to tell which of Blume's commands it is
    'lib/blume-command.ts',
    // The content: every page, source and variant file, and whether a variant has its stills and its tree
    'lib/catalog.ts',
    // CHANGELOG.md, the versions of the site, which is no content of the pages: it checks the file with its own format
    'lib/changelog.ts',
    // The host files of a build and of the checkout (vercel.json, _headers, _redirects)
    'lib/host-headers.ts',
    // The inventory of the world's interface names (lib/inventory.json), which is no content of the site: it checks the file with its schema
    'lib/inventory.ts',
    // The version files of the reviews (reviews/v<N>.json), DESIGN.md and CHANGELOG.md, which are no content of the site: it checks the files with their schemas
    'lib/review-record.ts',
    // The Markdown twins a build has written, and the full file of each section it writes from them
    'lib/section-llms.ts',
    // The ledger of destinations (lib/source-ledger.json), which is no content of the site: it checks the file with its schema
    'lib/source-ledger.ts',
    // The entries' files, whose search keywords it writes anew (pnpm keywords:fix)
    'scripts/fix-keywords.ts',
    // The pages' and the variants' files, whose titles, marks and spelling it writes anew (pnpm writing:fix)
    'scripts/fix-writing.ts',
    // The proof file by which a script knows the server of the build it started
    'scripts/own-build-server.ts',
    // The result files of the production QA that its page jobs wrote, the merged result and the summary it writes, and the code of the folders a page is made from, to find the files of lib/ it is rendered from
    'scripts/pull-request-qa.ts',
    // The plan file of a run of the production QA (the pages it opens)
    'scripts/qa-plan.ts',
    // The result file of a run of the production QA, the plan file it follows, and axe's script from its package
    'scripts/qa-production.ts',
    // The file that holds a visual review to record
    'scripts/qa-record.ts',
    // The search index a build writes (dist/blume-search.json) and the development questions (lib/search-dev-questions.json), neither of them content
    'scripts/search-dev-set.ts',
    // The files of the owner's tried ideas, which the ledger of destinations counts by hash; no content of the site
    'scripts/source-ledger-walk.ts',
    // The stills and trees it writes beside the variants' files
    'scripts/specimen-recording.ts',
    // The code under specimens/ and what it imports, for the style sheets' scan
    'specimens/specimen-styles.ts',
    // A style sheet a root guard test reads
    'style-sheets.ts',
  ])
})

test('no module takes the content in past the catalog: none loads Astro’s content collections, a file of content or data as a module, or a glob of files, and Blume’s snapshot of the site comes in through lib/blume-data.ts alone', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)
  const waysPastTheCatalog: Record<string, string[]> = {}

  // Act
  // Each module's code is read, since any of them could load one of those
  for (const file of modules) {
    const nodes = nodesOf(parsedCodeOf(file))
    const ways = [
      ...nodes
        .map(moduleNamedBy)
        .filter((module) => module !== undefined)
        .filter((module) => CONTENT_PAST_THE_CATALOG.test(module)),
      ...nodes.filter(isGlobOfFiles).map(() => 'import.meta.glob()'),
    ]
    // Only a module that has such a way is listed
    if (ways.length > 0) {
      waysPastTheCatalog[file] = ways
    }
  }

  // Assert
  expect(waysPastTheCatalog).toEqual({ 'lib/blume-data.ts': ['blume:data'] })
})

test('a page’s frontmatter as Blume hands it over is taken for one thing: the Markdown copy of an entry, of a decision, of a pick, of an exhibition and of a system take the title from it, by which the catalog finds theirs', () => {
  // Arrange
  const modules = projectFiles()
    .filter(isModuleOutsideTheTests)
    .filter((file) => !READERS_OF_A_PAGE_FILE.includes(file))
  const linesThatTakeAFrontmatter: Record<string, string[]> = {}

  // Act
  // Each module's code is read, since Blume hands a frontmatter to components and serializers alike
  for (const file of modules) {
    const code = parsedCodeOf(file)
    const lines = nodesOf(code)
      .filter(isFrontmatterTaken)
      .map((node) => lineOf(code, node))
    // Only a module that takes one is listed
    if (lines.length > 0) {
      linesThatTakeAFrontmatter[file] = lines
    }
  }

  // Assert
  expect(linesThatTakeAFrontmatter).toEqual({
    'features/decision/decision-markdown.ts': [
      'const { title } = context.frontmatter',
    ],
    'features/entry/entry-markdown.ts': [
      'const { title } = context.frontmatter',
    ],
    'features/galleries/gallery-markdown.ts': [
      'const { title } = context.frontmatter',
    ],
    'features/exhibition/exhibition-markdown.ts': [
      'const { title } = context.frontmatter',
      'const { title } = context.frontmatter',
    ],
    'features/system/system-markdown.ts': [
      'const { title } = context.frontmatter',
    ],
  })
})

test('the reader of a page’s file beside the catalog, scripts/entry-keywords.ts, is loaded by the script that writes the entries’ search keywords anew (pnpm keywords:fix) and by its own test alone, and by no module of the site', () => {
  // Arrange
  const pageFileReader = new URL('scripts/entry-keywords.ts', PROJECT_ROOT).href
  const codeFiles = projectFiles().filter(
    (file) => CODE.test(file) && !TYPES_ALONE.test(file),
  )

  // Act
  // A file that never writes the reader's name cannot name its module, so only the ones that do are parsed
  const filesThatLoadIt = codeFiles
    .filter((file) =>
      readFileSync(new URL(file, PROJECT_ROOT), 'utf8').includes(
        'entry-keywords',
      ),
    )
    .filter((file) =>
      modulesNamedIn(file).some(
        (module) =>
          new URL(module, new URL(file, PROJECT_ROOT)).href === pageFileReader,
      ),
    )

  // Assert
  expect(filesThatLoadIt).toEqual([
    'scripts/entry-keywords.test.ts',
    'scripts/fix-keywords.ts',
  ])
})

test('the catalog builds the site’s addresses: no other module writes one out but those listed here, each for what its line names', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)

  // Act
  const modulesThatWriteAnAddress = modules.filter((file) =>
    nodesOf(parsedCodeOf(file)).some(isSiteAddressWritten),
  )

  // Assert
  expect(modulesThatWriteAnAddress).toEqual([
    // The patterns of the routes the integration adds, which Astro fills in
    'blume.config.ts',
    // Every address of the site
    'lib/catalog.ts',
    // The folder of the specimen pages, as a host's header rule names it
    'lib/host-headers.ts',
    // The seven sections and the licence page: the list the catalog reports the live ones of
    'lib/site.ts',
  ])
})
