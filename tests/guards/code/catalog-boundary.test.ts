import { readFileSync } from 'node:fs'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'
import { mayHold } from './text-words.ts'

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
 *
 * The parser is the cost of these tests (it ran for every code file, four times over, and under coverage it is several
 * times slower), and nearly all of the files it read are specimens that name no module of the kinds below, take no
 * frontmatter and write no address. So a rule parses a file only when the file's text holds one of the rule's words
 * ({@link mayHold}): the cost follows the files that can matter and not the number of files. The words are sound
 * because each thing a rule looks for is written out in the text, and the tests after the five prove that for one
 * wrong file of each kind (a file that names fs, a content file, a glob, a frontmatter, the reader, an address, and each
 * of them written with an escape).
 */

/** The project's root, which the files' paths start from. */
const PROJECT_ROOT = new URL('../../../', import.meta.url)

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
const READERS_OF_A_PAGE_FILE = [
  'lib/catalog.ts',
  'scripts/content/entry-keywords.ts',
]

/**
 * An address of the site written out: the root of a section, of the licence page, of the specimen pages, of the
 * variants' files or of their stills, alone or with what follows it.
 */
const SITE_ADDRESS =
  /^\/(?:about|atlas|decisions|exhibitions|galleries|licence|specimens|stills|systems|variants)(?:[/?#.]|$)/u

/** The words that a module naming Node's file system holds: `fs`, `node:fs`, `fs/promises` and `node:fs/promises`. */
const FILE_SYSTEM_WORDS = /\bfs\b/u

/**
 * The words that a module bringing content in past the catalog holds: Astro's content collections, Blume's snapshot,
 * the extension of a content or data file (`.json`, `.md`, `.mdx`, `.yml`, `.yaml`) and the `glob` of a glob of files.
 */
const CONTENT_WORDS = /astro:content|blume:data|\.(?:json|mdx?|ya?ml)|glob/u

/** The word that a module taking a page's frontmatter holds, whichever way it takes it. */
const FRONTMATTER_WORDS = new RegExp(FRONTMATTER, 'u')

/** The name of the reader beside the catalog, which a module that loads it holds in the module's address. */
const READER_WORDS = /entry-keywords/u

/** The beginning of every address of the site written out: a string, or a template, that starts with a slash. */
const ADDRESS_WORDS = /['"`]\//u

/** The reader of a page's file beside the catalog, as an address that a module's own address is compared with. */
const PAGE_FILE_READER = new URL(
  'scripts/content/entry-keywords.ts',
  PROJECT_ROOT,
).href

/**
 * Tells whether a file is a module of the site, its build or its scripts: code outside the tests.
 *
 * @param file - A file of the project, as a path from its root.
 * @returns Whether its code is read by these tests.
 */
function isModuleOutsideTheTests(file: string): boolean {
  return CODE.test(file) && !TEST_CODE.test(file) && !TYPES_ALONE.test(file)
}

/** The text of each file of the project that a test has read, so that a file is read once for the five tests. */
const textsRead = new Map<string, string>()

/**
 * Reads the text of a file of the project, once.
 *
 * @param file - The file, as a path from the project's root.
 * @returns The file's text.
 */
function textOf(file: string): string {
  const textKnown = textsRead.get(file)
  // A file that an earlier test read is not read again
  if (textKnown !== undefined) {
    return textKnown
  }
  const text = readFileSync(new URL(file, PROJECT_ROOT), 'utf8')
  textsRead.set(file, text)
  return text
}

/**
 * Keeps the files that a rule has to parse.
 *
 * @param files - Files of the project, as paths from its root.
 * @param words - The rule's words ({@link mayHold}).
 * @returns The files whose text can hold what the rule looks for, in the order given.
 */
function filesThatMayHold(files: string[], words: RegExp): string[] {
  return files.filter((file) => mayHold(textOf(file), words))
}

/**
 * Parses the code of a file's text.
 *
 * @param file - The file's path, which tells a module from an Astro component and a `.tsx` module from a `.ts` one.
 * @param text - The file's text.
 * @returns The code as TypeScript's parser reads it, each node knowing its parent: of an Astro component its
 *   frontmatter and its inline scripts.
 */
function parseCode(file: string, text: string): ts.SourceFile {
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

/** The code of each file of the project that a test has parsed, so that a file is parsed once for the five tests. */
const codesParsed = new Map<string, ts.SourceFile>()

/**
 * Parses the code of a file of the project, once.
 *
 * @param file - The file, as a path from the project's root: a module, or an Astro component, of which the
 *   frontmatter and the inline scripts are read.
 * @returns The code as TypeScript's parser reads it, each node knowing its parent.
 */
function parsedCodeOf(file: string): ts.SourceFile {
  const codeKnown = codesParsed.get(file)
  // A file that an earlier test parsed is not parsed again
  if (codeKnown !== undefined) {
    return codeKnown
  }
  const code = parseCode(file, textOf(file))
  codesParsed.set(file, code)
  return code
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
 * Lists the modules a code names, as it writes them.
 *
 * @param code - The parsed code of a file.
 * @returns The modules, in the order written.
 */
function modulesNamedBy(code: ts.SourceFile): string[] {
  return nodesOf(code)
    .map(moduleNamedBy)
    .filter((module) => module !== undefined)
}

/**
 * Tells whether a code names a module of Node's file system, which opens, lists or writes files.
 *
 * @param code - The parsed code of a file.
 * @returns Whether it imports, re-exports, loads or requires one.
 */
function opensFiles(code: ts.SourceFile): boolean {
  return modulesNamedBy(code).some((module) => FILE_SYSTEM.test(module))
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

/**
 * Lists the ways a code brings content in past the catalog: Astro's content collections, Blume's snapshot of the
 * site, a file of content or data imported as a module, and a glob of files.
 *
 * @param code - The parsed code of a file.
 * @returns Each way, as the module the code names or `import.meta.glob()`; empty for a code that has none.
 */
function waysPastTheCatalogIn(code: ts.SourceFile): string[] {
  const nodes = nodesOf(code)
  return [
    ...nodes
      .map(moduleNamedBy)
      .filter((module) => module !== undefined)
      .filter((module) => CONTENT_PAST_THE_CATALOG.test(module)),
    ...nodes.filter(isGlobOfFiles).map(() => 'import.meta.glob()'),
  ]
}

/**
 * Lists the lines of a code that take a page's frontmatter.
 *
 * @param code - The parsed code of a file.
 * @returns The lines, without the space around them; empty for a code that takes none.
 */
function linesThatTakeAFrontmatterIn(code: ts.SourceFile): string[] {
  return nodesOf(code)
    .filter(isFrontmatterTaken)
    .map((node) => lineOf(code, node))
}

/**
 * Tells whether a code names the reader of a page's file beside the catalog as a module.
 *
 * @param file - The file the code is of, as a path from the project's root, which the module is found from.
 * @param code - The parsed code of that file.
 * @returns Whether one of its modules is `scripts/content/entry-keywords.ts`.
 */
function loadsThePageFileReader(file: string, code: ts.SourceFile): boolean {
  return modulesNamedBy(code).some(
    (module) =>
      new URL(module, new URL(file, PROJECT_ROOT)).href === PAGE_FILE_READER,
  )
}

/**
 * Tells whether a code writes an address of the site out.
 *
 * @param code - The parsed code of a file.
 * @returns Whether a string or a template of it begins as an address ({@link SITE_ADDRESS}).
 */
function writesAnAddress(code: ts.SourceFile): boolean {
  return nodesOf(code).some(isSiteAddressWritten)
}

test('the content comes from its files through the catalog alone: of the modules outside the tests only those listed here open a file, each for the files its line names', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)

  // Act
  // A module that never writes the word fs cannot name Node's file system, so only the ones that do are parsed
  const modulesThatOpenFiles = filesThatMayHold(
    modules,
    FILE_SYSTEM_WORDS,
  ).filter((file) => opensFiles(parsedCodeOf(file)))

  // Assert
  expect(modulesThatOpenFiles).toEqual([
    // theme.css, for the two colours Blume is given
    'blume.config.ts',
    // The code of each variant's specimen and of the modules it imports, and package.json's versions, which a registry item carries; no content of the pages
    'features/registry/registry-item.ts',
    // The real path of the command that runs, to tell which of Blume's commands it is
    'lib/blume-command.ts',
    // The search index a build wrote (dist/blume-search.json), which the search proof asks of Blume's own search
    'lib/blume-search.ts',
    // The content: every page, source and variant file, and whether a variant has its stills and its tree
    'lib/catalog.ts',
    // CHANGELOG.md, the versions of the site, which is no content of the pages: it checks the file with its own format
    'lib/changelog.ts',
    // The CSS definitions of every spec (@webref/css's css.json, a development dependency), which say which words are CSS names; no content of the site
    'lib/css-names.ts',
    // The host files of a build and of the checkout (vercel.json, _headers, _redirects)
    'lib/host-headers.ts',
    // The inventory of the world's interface names (lib/inventory.json), which is no content of the site: it checks the file with its schema
    'lib/inventory.ts',
    // The hashes of NameThatUI's runs of words (lib/namethatui-runs.json), which are no content of the site: it checks the file with its schema
    'lib/namethatui-runs.ts',
    // The version files of the reviews (reviews/v<N>.json), DESIGN.md and CHANGELOG.md, which are no content of the site: it checks the files with their schemas
    'lib/review-record.ts',
    // The model's own files (its tokenizer and its table of word vectors), which pnpm meaning:make fetches once into a cache outside the repository and cuts the meaning layer's table from; no content of the site
    'lib/search-meaning-model-source.ts',
    // The committed table of the meaning layer (features/search-meaning/data/), which pnpm meaning:make writes and the build reads; no content of the site
    'lib/search-meaning-table-files.ts',
    // The meaning layer's file that a build wrote (dist/search-meaning.bin.gz), which pnpm search:dev and the tests read; no content of the site
    'lib/search-meaning.ts',
    // The search proof's own data, no content of the site: the questions and the results it keeps in lib/
    'lib/search-proof.ts',
    // The Markdown twins a build has written, and the full file of each section it writes from them
    'lib/section-llms.ts',
    // The ledger of destinations (lib/source-ledger.json), which is no content of the site: it checks the file with its schema
    'lib/source-ledger.ts',
    // The hashes of the runs of words of the vocab.design pages the entries cite (lib/vocab-design-runs.json), which are no content of the site: it checks the file with its schema
    'lib/vocab-design-runs.ts',
    // The entries' files, whose search keywords it writes anew (pnpm keywords:fix)
    'scripts/content/fix-keywords.ts',
    // The pages' and the variants' files, whose titles, marks and spelling it writes anew (pnpm writing:fix)
    'scripts/content/fix-writing.ts',
    // The sitemap of a local hosted build, which lists the pages Page QA opens and a version's round draws from; no content of the site
    'scripts/qa/page-qa.ts',
    // The code of the folders a page is made from, to find the files of lib/ it is rendered from
    'scripts/qa/pull-request-qa.ts',
    // The result file of a run of Page QA
    'scripts/qa/qa-pages.ts',
    // The folder of the end-to-end suite's reports, which it empties before a whole run; no content of the site
    'scripts/qa/run-e2e.ts',
    // The development questions it takes the near-repeats of the search proof out of (pnpm search:dev:prune)
    'scripts/search/prune-near-repeats.ts',
    // The search index a build writes (dist/blume-search.json) and the development questions (lib/search-dev-questions.json), neither of them content
    'scripts/search/search-dev-set.ts',
    // The two files for the writer of the questions that replace the flagged ones, in a folder outside the repository (pnpm search:proof:flags)
    'scripts/search/search-proof-flags.ts',
    // The search proof's results, which it writes (pnpm search:proof)
    'scripts/search/search-proof.ts',
    // The pages of the Japanese names' addresses, which it keeps in a folder outside the repository when given --cache (pnpm names:check); no content of the site
    'scripts/sources/check-japanese-names.ts',
    // The hashes of NameThatUI's runs of words, which it writes from the pages it fetched (pnpm namethatui:runs)
    'scripts/sources/make-namethatui-runs.ts',
    // The hashes of the runs of words of the vocab.design pages the entries cite, which it writes from the pages it fetched (pnpm vocab:runs)
    'scripts/sources/make-vocab-design-runs.ts',
    // The files of the owner's tried ideas, which the ledger of destinations counts by hash; no content of the site
    'scripts/sources/source-ledger-walk.ts',
    // The proof file by which a script knows the server of the build it started
    'scripts/specimens/own-build-server.ts',
    // The stills and trees it writes beside the variants' files
    'scripts/specimens/specimen-recording.ts',
    // The code under specimens/ and what it imports, for the style sheets' scan
    'specimens/specimen-styles.ts',
  ])
})

test('no module takes the content in past the catalog: none loads Astro’s content collections, a file of content or data as a module, or a glob of files, and Blume’s snapshot of the site comes in through lib/blume-data.ts alone', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)
  const waysPastTheCatalog: Record<string, string[]> = {}

  // Act
  // A module that holds no word of those ways cannot load one, so only the ones that do are parsed
  for (const file of filesThatMayHold(modules, CONTENT_WORDS)) {
    const ways = waysPastTheCatalogIn(parsedCodeOf(file))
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
  // Blume hands a frontmatter to components and serializers alike, but a module that never writes the word cannot take
  // one, so only the ones that do are parsed
  for (const file of filesThatMayHold(modules, FRONTMATTER_WORDS)) {
    const lines = linesThatTakeAFrontmatterIn(parsedCodeOf(file))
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

test('the reader of a page’s file beside the catalog, scripts/content/entry-keywords.ts, is loaded by the script that writes the entries’ search keywords anew (pnpm keywords:fix) and by its own test alone, and by no module of the site', () => {
  // Arrange
  const codeFiles = projectFiles().filter(
    (file) => CODE.test(file) && !TYPES_ALONE.test(file),
  )

  // Act
  // A file that never writes the reader's name cannot name its module, so only the ones that do are parsed
  const filesThatLoadIt = filesThatMayHold(codeFiles, READER_WORDS).filter(
    (file) => loadsThePageFileReader(file, parsedCodeOf(file)),
  )

  // Assert
  expect(filesThatLoadIt).toEqual([
    'scripts/content/entry-keywords.test.ts',
    'scripts/content/fix-keywords.ts',
  ])
})

test('the catalog builds the site’s addresses: no other module writes one out but those listed here, each for what its line names', () => {
  // Arrange
  const modules = projectFiles().filter(isModuleOutsideTheTests)

  // Act
  // An address is written as a text that begins with a slash, so only the modules that hold one are parsed
  const modulesThatWriteAnAddress = filesThatMayHold(
    modules,
    ADDRESS_WORDS,
  ).filter((file) => writesAnAddress(parsedCodeOf(file)))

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

/*
 * The text test that decides which files a rule parses must never leave out a file the rule would flag. Each test
 * below holds one wrong file of each kind its rule looks for, and checks two things of it: the rule flags it, and the
 * rule's words select it. So a kind that one of them forgets (a new extension of a content file, a new section of the
 * site) fails here, in the file that names it, and not by a module that goes past the guard unseen.
 */

test('the file system rule parses every module that names Node’s fs, however it names it: a module that opens files would go unlisted', () => {
  // Arrange
  const modulesThatNameFs: [file: string, text: string][] = [
    ['probe.ts', "import { readFileSync } from 'node:fs'"],
    ['probe.ts', "import { readFile } from 'node:fs/promises'"],
    ['probe.ts', "import { readFileSync } from 'fs'"],
    ['probe.ts', "import { readFile } from 'fs/promises'"],
    ['probe.ts', "export { readFileSync } from 'fs'"],
    ['probe.ts', "const fs = await import('node:fs')"],
    ['probe.ts', "const fs = require('fs')"],
    ['probe.tsx', "import fs from 'fs'\nexport const Probe = () => <p />"],
    ['Probe.astro', '---\nimport { readFileSync } from "node:fs"\n---\n<p />'],
    [
      'Probe.astro',
      '<p />\n<script>\n  const fs = await import("fs")\n</script>',
    ],
  ]

  // Act
  const flaggedByTheRule = modulesThatNameFs.filter(([file, text]) =>
    opensFiles(parseCode(file, text)),
  )
  const parsedForTheRule = modulesThatNameFs.filter(([, text]) =>
    mayHold(text, FILE_SYSTEM_WORDS),
  )

  // Assert
  expect(flaggedByTheRule).toEqual(modulesThatNameFs)
  expect(parsedForTheRule).toEqual(modulesThatNameFs)
})

test('the content rule parses every module that brings content in past the catalog, however it does: a content file imported as a module or a glob of files would go unlisted', () => {
  // Arrange
  const modulesThatBringContentIn: [file: string, text: string][] = [
    ['probe.ts', "import { getCollection } from 'astro:content'"],
    ['probe.ts', "import data from 'blume:data'"],
    ['probe.ts', "import page from './page.mdx'"],
    ['probe.ts', "import notes from './notes.md?raw'"],
    ['probe.ts', "import settings from './settings.json'"],
    ['probe.ts', "import rules from './rules.yaml'"],
    ['probe.ts', "import rules from './rules.yml?url'"],
    ['probe.ts', "export { default } from './page.md'"],
    ['probe.ts', "const page = await import('./page.mdx')"],
    ['probe.ts', "const pages = require('./pages.json')"],
    ['probe.ts', "const pages = import.meta.glob('./pages/*')"],
    [
      'probe.tsx',
      "import data from 'blume:data'\nexport const Probe = () => <p />",
    ],
    [
      'Probe.astro',
      '---\nimport { getCollection } from "astro:content"\n---\n<p />',
    ],
    [
      'Probe.astro',
      '<p />\n<script>\n  const all = import.meta.glob("./*")\n</script>',
    ],
  ]

  // Act
  const flaggedByTheRule = modulesThatBringContentIn.filter(
    ([file, text]) => waysPastTheCatalogIn(parseCode(file, text)).length > 0,
  )
  const parsedForTheRule = modulesThatBringContentIn.filter(([, text]) =>
    mayHold(text, CONTENT_WORDS),
  )

  // Assert
  expect(flaggedByTheRule).toEqual(modulesThatBringContentIn)
  expect(parsedForTheRule).toEqual(modulesThatBringContentIn)
})

test('the frontmatter rule parses every module that takes a page’s frontmatter, however it takes it: a module that takes one past the catalog would go unlisted', () => {
  // Arrange
  const modulesThatTakeAFrontmatter: [file: string, text: string][] = [
    ['probe.ts', 'const { title } = context.frontmatter'],
    ['probe.ts', "const title = context['frontmatter'].title"],
    ['probe.ts', 'const { frontmatter } = context'],
    ['probe.ts', 'const { frontmatter: page } = context'],
    [
      'probe.tsx',
      'export const Probe = (props) => <p>{props.frontmatter.title}</p>',
    ],
    ['Probe.astro', '---\nconst { frontmatter } = Astro.props\n---\n<p />'],
    [
      'Probe.astro',
      '<p />\n<script>\n  const title = page.frontmatter.title\n</script>',
    ],
  ]

  // Act
  const flaggedByTheRule = modulesThatTakeAFrontmatter.filter(
    ([file, text]) =>
      linesThatTakeAFrontmatterIn(parseCode(file, text)).length > 0,
  )
  const parsedForTheRule = modulesThatTakeAFrontmatter.filter(([, text]) =>
    mayHold(text, FRONTMATTER_WORDS),
  )

  // Assert
  expect(flaggedByTheRule).toEqual(modulesThatTakeAFrontmatter)
  expect(parsedForTheRule).toEqual(modulesThatTakeAFrontmatter)
})

test('the reader rule parses every file that loads scripts/content/entry-keywords.ts, however it loads it: a module of the site that loads the reader would go unlisted', () => {
  // Arrange
  const filesThatLoadTheReader: [file: string, text: string][] = [
    [
      'scripts/content/probe.ts',
      "import { sampleOf } from './entry-keywords.ts'",
    ],
    [
      'lib/probe.ts',
      "import { sampleOf } from '../scripts/content/entry-keywords.ts'",
    ],
    [
      'lib/probe.ts',
      "export { sampleOf } from '../scripts/content/entry-keywords.ts'",
    ],
    [
      'lib/probe.ts',
      "const reader = await import('../scripts/content/entry-keywords.ts')",
    ],
    [
      'scripts/content/probe.test.ts',
      "import { sampleOf } from './entry-keywords.ts'",
    ],
    [
      'features/probe/Probe.astro',
      '---\nimport { sampleOf } from "../../scripts/content/entry-keywords.ts"\n---\n<p />',
    ],
  ]

  // Act
  const flaggedByTheRule = filesThatLoadTheReader.filter(([file, text]) =>
    loadsThePageFileReader(file, parseCode(file, text)),
  )
  const parsedForTheRule = filesThatLoadTheReader.filter(([, text]) =>
    mayHold(text, READER_WORDS),
  )

  // Assert
  expect(flaggedByTheRule).toEqual(filesThatLoadTheReader)
  expect(parsedForTheRule).toEqual(filesThatLoadTheReader)
})

test('the address rule parses every module that writes an address of the site out, for each root of the site and each way to write a text: a module that writes an address would go unlisted', () => {
  // Arrange
  const modulesThatWriteAnAddressOut: [file: string, text: string][] = [
    ['probe.ts', "export const root = '/about'"],
    ['probe.ts', 'export const root = "/atlas/"'],
    ['probe.ts', "export const root = '/decisions?sort=date'"],
    ['probe.ts', "export const root = '/exhibitions#top'"],
    ['probe.ts', "export const root = '/galleries'"],
    ['probe.ts', "export const root = '/licence'"],
    ['probe.ts', "export const root = '/specimens/modal--confirm'"],
    ['probe.ts', "export const root = '/stills'"],
    ['probe.ts', "export const root = '/systems/index.md'"],
    ['probe.ts', "export const root = '/variants'"],
    ['probe.ts', 'export const address = `/atlas/${id}`'],
    ['probe.ts', 'export const root = `/about`'],
    ['probe.tsx', 'export const Probe = () => <a href="/licence">Licence</a>'],
    ['Probe.astro', '---\nconst root = "/variants"\n---\n<p />'],
    ['Probe.astro', '<p />\n<script>\n  const root = "/stills"\n</script>'],
  ]

  // Act
  const flaggedByTheRule = modulesThatWriteAnAddressOut.filter(([file, text]) =>
    writesAnAddress(parseCode(file, text)),
  )
  const parsedForTheRule = modulesThatWriteAnAddressOut.filter(([, text]) =>
    mayHold(text, ADDRESS_WORDS),
  )

  // Assert
  expect(flaggedByTheRule).toEqual(modulesThatWriteAnAddressOut)
  expect(parsedForTheRule).toEqual(modulesThatWriteAnAddressOut)
})

test('every rule parses a module that writes what it looks for with an escape: a name or an address spelt with \\x, \\u or a line continuation would go unlisted', () => {
  // Arrange
  const fsWithAnEscape = "import { readFileSync } from 'f\\x73'"
  const fsAcrossTwoLines = "import { readFileSync } from 'f\\\ns'"
  const contentWithAnEscape = "import data from 'blume:\\u0064ata'"
  const frontmatterWithAnEscape = 'const { title } = context.front\\u006datter'
  const readerWithAnEscape =
    "import { sampleOf } from './entry-k\\u0065ywords.ts'"
  const addressWithAnEscape = "export const root = '/\\u0061tlas'"

  // Act
  const flaggedByTheRules = [
    opensFiles(parseCode('probe.ts', fsWithAnEscape)),
    opensFiles(parseCode('probe.ts', fsAcrossTwoLines)),
    waysPastTheCatalogIn(parseCode('probe.ts', contentWithAnEscape)).length > 0,
    linesThatTakeAFrontmatterIn(parseCode('probe.ts', frontmatterWithAnEscape))
      .length > 0,
    loadsThePageFileReader(
      'scripts/content/probe.ts',
      parseCode('scripts/content/probe.ts', readerWithAnEscape),
    ),
    writesAnAddress(parseCode('probe.ts', addressWithAnEscape)),
  ]
  const parsedForTheRules = [
    mayHold(fsWithAnEscape, FILE_SYSTEM_WORDS),
    mayHold(fsAcrossTwoLines, FILE_SYSTEM_WORDS),
    mayHold(contentWithAnEscape, CONTENT_WORDS),
    mayHold(frontmatterWithAnEscape, FRONTMATTER_WORDS),
    mayHold(readerWithAnEscape, READER_WORDS),
    mayHold(addressWithAnEscape, ADDRESS_WORDS),
  ]

  // Assert
  expect(flaggedByTheRules).toEqual([true, true, true, true, true, true])
  expect(parsedForTheRules).toEqual([true, true, true, true, true, true])
})

test('a module that names no module of those kinds, takes no frontmatter and writes no address is parsed by no rule: the cost follows the files that can matter', () => {
  // Arrange
  const specimenThatMatters = [
    "import { useState } from 'react'",
    'export function Toggle() {',
    '  const [on, setOn] = useState(false)',
    '  return <button type="button" onClick={() => setOn(!on)}>{on ? "On" : "Off"}</button>',
    '}',
  ].join('\n')

  // Act
  const rulesThatParseIt = [
    FILE_SYSTEM_WORDS,
    CONTENT_WORDS,
    FRONTMATTER_WORDS,
    READER_WORDS,
    ADDRESS_WORDS,
  ].filter((words) => mayHold(specimenThatMatters, words))

  // Assert
  expect(rulesThatParseIt).toEqual([])
})
