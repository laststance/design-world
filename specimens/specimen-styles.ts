import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import {
  dirname,
  extname,
  isAbsolute,
  join,
  posix,
  relative,
  resolve,
  sep,
} from 'node:path'

import ts from 'typescript'

import { SPECIMEN_FILES } from '../lib/specimen-files.ts'

/**
 * The specimen route, as a path from the project's folder. The integration in `blume.config.ts` mounts it, and what it
 * imports, however deep, is what every build that shows a variant runs, whichever variant it shows.
 */
export const SPECIMEN_ROUTE = 'pages/_specimens/[id].astro'

/**
 * The extensions Vite tries, in this order, for an import that leaves its own out: `DEFAULT_EXTENSIONS`, the default
 * of its `resolve.extensions`, which neither Astro nor Blume changes.
 */
const VITE_EXTENSIONS = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']

/** What follows a module's path in an import, a query or a fragment, which Vite takes off before it looks for the file. */
const IMPORT_POSTFIX = /[?#][\s\S]*$/u

/** A path from the importer's own folder, the one kind of import that names a file of the project. */
const RELATIVE_PATH = /^\.{1,2}(?:\/|$)/u

/** A specifier Vite reads from the project's root (`/…`) or from the `imports` of package.json (`#…`). */
const ROOT_OR_SUBPATH = /^[/#]/u

/**
 * An address with a scheme that names a file of the machine or of the network: `file:`, `data:`, `http:`, `https:`.
 * The schemes of Node, of Astro and of virtual modules (`node:`, `astro:`, `virtual:`) name no file of the project.
 */
const ADDRESS_WITH_SCHEME = /^(?:file|data|https?):/iu

/** A Markdown or MDX page, by the extensions Astro reads as one: its own imports, and its layout, are not read. */
const MARKDOWN_FILE = /\.(?:mdx?|markdown|mdown|mkdn|mkd|mdwn)$/iu

/** The configurations from which Blume gives Vite the project's path aliases: the first one there, in this order. */
const ALIAS_CONFIGS = ['tsconfig.json', 'jsconfig.json']

/** What TypeScript reports of a configuration whose `include` finds no file, as it does when it may list no folder. */
const NO_INPUTS_FOUND = 18003

/**
 * The host the scan reads a configuration with, as Blume reads it: files as the disk has them, and no folder listed,
 * so that no folder is walked (`reference/` never may be).
 */
const CONFIG_HOST: ts.ParseConfigHost = {
  fileExists: (path) => ts.sys.fileExists(path),
  readDirectory: () => [],
  readFile: (path) => ts.sys.readFile(path),
  useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
}

/** The extension of a script that may be TypeScript's output, which Vite also looks for as its TypeScript source. */
const TYPESCRIPT_OUTPUT = /^\.(?:js|mjs|cjs|jsx)$/u

/** A file whose code imports modules: a script, or an Astro component (its frontmatter and its script elements). */
const MODULE_FILE = /\.(?:[cm]?[jt]sx?|astro)$/u

/** An Astro component's frontmatter, its code on the server, between the two fences at its top. */
const ASTRO_FRONTMATTER = /^\s*---\r?\n([\s\S]*?)\r?\n---/u

/** A script element of an Astro component, which Astro bundles with what it imports. */
const ASTRO_SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/giu

/** The attributes of a script element's start tag in an Astro component, read up to the first `>`. */
const ASTRO_SCRIPT_START = /<script\b([^>]*)/giu

/** The word `src` in a start tag: the attribute by which Astro bundles the file a script element names. */
const SOURCE_ATTRIBUTE = /\bsrc\b/iu

/** The quotes around an attribute's value in an Astro component's template, a template literal's among them. */
const QUOTES = ['"', "'", '`']

/**
 * Tells whether a path leads to a file, as Vite asks it: through a link too, which {@link assertFileOfProject} then
 * refuses for a file a build needs.
 *
 * @param path - The path.
 * @returns Whether a file is there.
 */
function isFile(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false
}

/**
 * Names a file from the project's folder, with slashes, as the scan's errors name it.
 *
 * @param file - The file's path.
 * @param projectRoot - The absolute path of the project.
 * @returns The path from the project's folder.
 */
function pathFromProject(file: string, projectRoot: string): string {
  return relative(projectRoot, file).split(sep).join('/')
}

/** What the scan's error says to do about an import it does not read. */
const IMPORT_REMEDY =
  'Write the import plainly (a relative path written out, without a query, in an import of the code), or teach specimens/specimen-styles.ts to read it.'

/** What the scan's error says to do about a configuration that gives Vite path aliases. */
const ALIAS_REMEDY =
  'Take paths and baseUrl out of it and write each import of a file of the project as a relative path, or teach specimens/specimen-styles.ts to read the aliases.'

/** What the scan's error says to do about a configuration TypeScript cannot read whole. */
const UNREAD_CONFIG_REMEDY =
  'Install the configuration its extends names where TypeScript finds it (a package in the node_modules of the project, where pnpm-workspace.yaml hoists astro), or take that extends out, and mend what else TypeScript reports; or teach specimens/specimen-styles.ts to read it.'

/** What the scan's error says to do about an import that leads out of the project. */
const OUTSIDE_REMEDY =
  'A file a build runs is a file of the project, which a clean checkout has: put the file in the project, or install it as a package.'

/** What the scan's error says to do about a script element that may load a file by its `src`. */
const SCRIPT_SOURCE_REMEDY =
  'Import the file in the frontmatter or in the code of a script element, or teach specimens/specimen-styles.ts to read it. A script element in an HTML comment counts as well: the scan does not tell a comment from markup.'

/** The module that lists the specimens' files, which the scan's error names for a path it refuses. */
const SPECIMEN_FILES_MODULE = 'lib/specimen-files.ts'

/** What the scan's error says to do about a registered specimen that is no file of specimens/. */
const REGISTRY_REMEDY =
  'Register a file of specimens/ for the variant: a build keeps in its styles, of what the registry names, only the files of specimens/ it follows.'

/**
 * Makes the error with which the scan stops at what it does not read, rather than guess: a guess that missed a file
 * the specimen route or a shown specimen runs would leave that file's classes out of the build's styles without a word.
 *
 * @param file - The file that holds the construct.
 * @param projectRoot - The absolute path of the project.
 * @param construct - What the file does, as the error says it.
 * @param remedy - What to do, by default about an import ({@link IMPORT_REMEDY}).
 * @returns The error, naming the file and the construct, and saying what to do.
 */
function unreadConstruct(
  file: string,
  projectRoot: string,
  construct: string,
  remedy = IMPORT_REMEDY,
): Error {
  return new Error(
    `${pathFromProject(file, projectRoot)} ${construct}: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. ${remedy}`,
  )
}

/**
 * Tells whether a script element's start tag may have Astro bundle a file: when it names a `src`, and when the reader
 * cannot see all of the tag, for an expression or a spread in braces (which may give it a `src`) or a quote the reader
 * found no end of (the `>` it stopped at stood inside a value, and the tag goes on after it).
 *
 * @param attributes - The start tag's text after `<script`, up to its first `>`.
 * @returns Whether the scan refuses the element.
 */
function mayLoadScriptFile(attributes: string): boolean {
  return (
    SOURCE_ATTRIBUTE.test(attributes) ||
    attributes.includes('{') ||
    QUOTES.some((quote) => attributes.split(quote).length % 2 === 0)
  )
}

/**
 * Gives the code of a module that may import others: a script whole, and of an Astro component its frontmatter and the
 * script elements of its template (the rest of its template is markup and expressions, where the scan reads no import;
 * what that misses, or what it reads in a comment, the bundler's own loading stops: {@link scanJudge}).
 *
 * @param file - The module's path.
 * @param projectRoot - The absolute path of the project, from which an error names the file.
 * @returns Its code.
 * @throws When a script element of an Astro component has a `src`, or may have one ({@link mayLoadScriptFile}), one in
 * an HTML comment too: Astro bundles the file it names, which the scan does not follow.
 */
function codeOf(file: string, projectRoot: string): string {
  const text = readFileSync(file, 'utf8')
  // A script is code whole
  if (!file.endsWith('.astro')) {
    return text
  }
  const frontmatter = ASTRO_FRONTMATTER.exec(text)
  // The template follows the frontmatter: only there does a script element stand
  const template = text.slice(frontmatter?.[0].length ?? 0)
  // A script element that loads a file by its src brings in code that the scan does not follow
  if (
    [...template.matchAll(ASTRO_SCRIPT_START)].some(([, attributes]) =>
      mayLoadScriptFile(attributes ?? ''),
    )
  ) {
    throw unreadConstruct(
      file,
      projectRoot,
      'has a script element that may load a file by its src (<script src>)',
      SCRIPT_SOURCE_REMEDY,
    )
  }
  return [
    frontmatter?.[1] ?? '',
    ...[...template.matchAll(ASTRO_SCRIPT)].map(([, script]) => script ?? ''),
  ].join('\n')
}

/**
 * Gives the text of a string written out in code: a string literal, or a template without a value in it.
 *
 * @param node - A node of the code, or nothing.
 * @returns The string's text, or `undefined` for any other node.
 */
function writtenString(node: ts.Node | undefined): string | undefined {
  // A path held in a value, or put together in a template, is no path written out
  return node !== undefined && ts.isStringLiteralLike(node)
    ? node.text
    : undefined
}

/**
 * Gives the path a node of code imports when the code runs, if it is an import: `import … from` and `import '…'` (but
 * `import type`, which the build erases), `export … from` (but `export type`), and `import()` of a path written out.
 *
 * @param node - A node of the code.
 * @returns The path as written, or `undefined` for a node that imports nothing when the code runs.
 */
function importedPathOf(node: ts.Node): string | undefined {
  // An import stays in the build unless the whole of it is a type's
  if (ts.isImportDeclaration(node)) {
    return node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword
      ? undefined
      : writtenString(node.moduleSpecifier)
  }
  // An export from another module brings that module in unless it is a type's
  if (ts.isExportDeclaration(node)) {
    return node.isTypeOnly ? undefined : writtenString(node.moduleSpecifier)
  }
  // A module loaded when the code asks for it, by a path written out
  return ts.isCallExpression(node) &&
    node.expression.kind === ts.SyntaxKind.ImportKeyword
    ? writtenString(node.arguments[0])
    : undefined
}

/**
 * Tells whether a node of code is a property of `import.meta`.
 *
 * @param node - A node of the code, or nothing.
 * @param name - The property's name (`glob`, `url`).
 * @returns Whether the node is `import.meta.<name>`.
 */
function isImportMeta(node: ts.Node | undefined, name: string): boolean {
  return (
    node !== undefined &&
    ts.isPropertyAccessExpression(node) &&
    ts.isMetaProperty(node.expression) &&
    node.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
    node.name.text === name
  )
}

/**
 * Names what a `new` expression loads that the scan does not follow: a worker's module (`new Worker(…)`,
 * `new SharedWorker(…)`), which Vite bundles apart, and a file named by its address next to the module
 * (`new URL(…, import.meta.url)`), which Vite emits apart, as an asset or as a worker's code.
 *
 * @param node - A `new` expression.
 * @returns The construct, as the scan's error says it, or `undefined` for one that loads nothing.
 */
function unreadLoadOf(node: ts.NewExpression): string | undefined {
  const name = ts.isIdentifier(node.expression) ? node.expression.text : ''
  // A worker's module is bundled apart, by a path the scan does not follow
  if (name === 'Worker' || name === 'SharedWorker') {
    return `starts a worker (new ${name}(…)), whose module Vite bundles apart`
  }
  // A file named by its address next to the module is emitted apart, whatever the address
  return name === 'URL' && isImportMeta(node.arguments?.[1], 'url')
    ? 'names a file by its address next to the module (new URL(…, import.meta.url)), which Vite emits apart'
    : undefined
}

/**
 * Names an import in a node of code that the scan does not follow: an `import()` of a path that is not written out,
 * known only when the code runs, `import.meta.glob()`, which imports every file its pattern matches, and what a `new`
 * expression loads ({@link unreadLoadOf}).
 *
 * @param node - A node of the code.
 * @returns The construct, as the scan's error says it, or `undefined` for a node the scan reads.
 */
function unreadImportOf(node: ts.Node): string | undefined {
  // An import() of a value: its path is known only when the code runs
  if (
    ts.isCallExpression(node) &&
    node.expression.kind === ts.SyntaxKind.ImportKeyword &&
    writtenString(node.arguments[0]) === undefined
  ) {
    return 'imports a module by a path that is not written out (an import() of a value)'
  }
  // A worker, or a file named by its address, is loaded apart from the imports
  if (ts.isNewExpression(node)) {
    return unreadLoadOf(node)
  }
  // import.meta.glob() imports every file its pattern matches
  return isImportMeta(node, 'glob')
    ? 'imports the files a pattern matches (import.meta.glob)'
    : undefined
}

/**
 * Gives the names an import takes from a module by name, as the build keeps them: `import { A, B as C } from '…'`
 * takes `A` and `B`, and a name marked `type`, which the build erases, is none. The guard of shared class lists in
 * `specimen-styles.test.ts` compares them with the lists a module exports.
 *
 * @param node - A node of the code that imports a module ({@link importedPathOf}).
 * @returns The names; none for an import by default, of a namespace or for its effects, an export from another module
 * and an `import()`.
 */
function namesImportedBy(node: ts.Node): string[] {
  const bindings = ts.isImportDeclaration(node)
    ? node.importClause?.namedBindings
    : undefined
  // Only names in braces are taken by name
  return bindings !== undefined && ts.isNamedImports(bindings)
    ? bindings.elements
        .filter((element) => !element.isTypeOnly)
        .map((element) => (element.propertyName ?? element.name).text)
    : []
}

/** An import as a module's code writes it. */
interface WrittenImport {
  /** The path, as written. */
  readonly path: string
  /** The names it takes by name ({@link namesImportedBy}). */
  readonly names: readonly string[]
}

/**
 * Lists the imports a module's code makes when it runs, read by TypeScript's parser, so that an import in a comment or
 * in a string names nothing ({@link importedPathOf}).
 *
 * @param file - The module's path, whose extension tells the parser the language (TSX for `.tsx`).
 * @param code - Its code.
 * @param projectRoot - The absolute path of the project, from which an error names the file.
 * @returns The imports, in order.
 * @throws When the code imports in a way the scan does not follow ({@link unreadImportOf}).
 */
function importedPaths(
  file: string,
  code: string,
  projectRoot: string,
): WrittenImport[] {
  const imports: WrittenImport[] = []
  const visit = (node: ts.Node): void => {
    const unread = unreadImportOf(node)
    // What the scan cannot follow stops it: a guess could leave out a file a shown specimen runs
    if (unread !== undefined) {
      throw unreadConstruct(file, projectRoot, unread)
    }
    const path = importedPathOf(node)
    // A node that imports a module adds its path; any node may hold an import() deeper down
    if (path !== undefined) {
      imports.push({ path, names: namesImportedBy(node) })
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest))
  return imports
}

/**
 * Lists the TypeScript sources Vite looks for in place of a script's output that is not there: `.ts` for `.js` (and
 * `.tsx`), `.mts` for `.mjs`, `.cts` for `.cjs`, `.tsx` for `.jsx`.
 *
 * @param file - The path a module names.
 * @returns The paths of its possible sources, or none for a path that names no script's output.
 */
function typeScriptSourcesOf(file: string): string[] {
  const extension = extname(file)
  // Only a script's output stands for a TypeScript source
  if (!TYPESCRIPT_OUTPUT.test(extension)) {
    return []
  }
  const name = file.slice(0, -extension.length)
  return [
    `${name}${extension.replace('js', 'ts')}`,
    // A `.js` output may come from a `.tsx` source too
    ...(extension === '.js' ? [`${name}.tsx`] : []),
  ]
}

/**
 * Finds a file at a path as Vite's resolver looks for a file before a folder (`tryCleanFsResolve`): the file itself,
 * the TypeScript source of a script's output, and the path with each of {@link VITE_EXTENSIONS}.
 *
 * @param file - The absolute path, its query and fragment taken off.
 * @returns The file's path, or `undefined` when none is there.
 */
function fileFoundAt(file: string): string | undefined {
  return [
    file,
    ...typeScriptSourcesOf(file),
    ...VITE_EXTENSIONS.map((extension) => `${file}${extension}`),
  ].find(isFile)
}

/**
 * Finds a folder's index as Vite does when no file is at the path: `index` with each of {@link VITE_EXTENSIONS}.
 *
 * @param folder - The folder's absolute path.
 * @returns The index's path, or `undefined` when none is there.
 */
function indexFoundIn(folder: string): string | undefined {
  return VITE_EXTENSIONS.map((extension) =>
    join(folder, `index${extension}`),
  ).find(isFile)
}

/**
 * Tells whether a path stands inside a folder. The folder itself does not: Vite looks for a file beside the path an
 * import names (`<path>.ts`), which for the folder itself is a file outside it.
 *
 * @param path - The absolute path.
 * @param folder - The folder's absolute path: the project's, or `specimens/`.
 * @returns Whether the path is inside the folder.
 */
function isInside(path: string, folder: string): boolean {
  const fromFolder = relative(folder, path)
  // Not inside: the folder itself (no answer), a path on another drive (an absolute answer), one that climbs out (`..`)
  return (
    fromFolder !== '' &&
    !isAbsolute(fromFolder) &&
    fromFolder.split(sep)[0] !== '..'
  )
}

/**
 * Finds the file a module imports by a path, as Vite finds it ({@link fileFoundAt}, then {@link indexFoundIn}), its
 * query and fragment taken off: a style sheet or an asset imported with one (`?inline`, `?url`) is a leaf, whose text
 * is never read. What it cannot find as Vite does it refuses: a path from the project's root or a subpath import, an
 * address with a scheme (`file:`, `data:`, `http:`, `https:`), a path that leads out of the project (a file of the
 * machine that builds the site is in no clean checkout; a file reached through a link inside the project is refused
 * when the walk finds it, {@link assertFileOfProject}), a folder that holds a `package.json` (Vite reads that file
 * before the folder's index), a path that names no file (the bundler may find one there, whose classes the build's
 * styles would then leave out), a Markdown or MDX page (whose own imports are not read), and a code file with a query,
 * which Vite may load as its text, its address or a worker.
 *
 * Called for each import the scan follows from the specimen route and the specimens ({@link importsOf}).
 *
 * @param importer - The importing module's path.
 * @param path - The path it imports, as written.
 * @param projectRoot - The absolute path of the project, from which an error names the importer.
 * @returns The file's path, as the system writes it; `undefined` for a module that is no file of the project (a
 * package, a virtual module, a module of Node or of Astro).
 * @throws When the path is one the scan refuses, naming the importer and the path.
 *
 * @example
 * ```ts
 * fileImported('/project/specimens/drawer/Overlay.tsx', '../shared/class-names', '/project')
 * // => '/project/specimens/shared/class-names.ts'
 * fileImported('/project/specimens/drawer/Overlay.tsx', '@base-ui/react/drawer', '/project') // => undefined
 * fileImported('/project/specimens/drawer/Overlay.tsx', './Help.tsx?raw', '/project') // throws, naming the import
 * fileImported('/project/specimens/drawer/Overlay.tsx', '../../../shared/caption.ts', '/project') // throws, naming it
 * ```
 */
function fileImported(
  importer: string,
  path: string,
  projectRoot: string,
): string | undefined {
  // A path from the project's root, or a subpath import, is found by Vite from elsewhere than the importer's folder
  if (ROOT_OR_SUBPATH.test(path)) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports '${path}', which Vite finds from the project's root or from the imports of package.json, not from the importer's folder`,
    )
  }
  // An address with a scheme names a file of the machine, or of the network, as no package does
  if (ADDRESS_WITH_SCHEME.test(path)) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports '${path}', an address with a scheme, which Vite may load from a file or from the network`,
    )
  }
  // A package or a virtual module is no file of the project
  if (!RELATIVE_PATH.test(path)) {
    return undefined
  }
  const base = resolve(dirname(importer), path.replace(IMPORT_POSTFIX, ''))
  // A path that leads out of the project is refused; one that leads through a link is refused when its file is found
  if (!isInside(base, projectRoot)) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports '${path}', which leads out of the project`,
      OUTSIDE_REMEDY,
    )
  }
  const asFile = fileFoundAt(base)
  // A folder that holds a package.json is a package to Vite, which reads that file before the folder's index
  if (asFile === undefined && isFile(join(base, 'package.json'))) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports '${path}', a folder that holds a package.json, which Vite reads before the folder's index`,
    )
  }
  const file = asFile ?? indexFoundIn(base)
  // A path the scan finds no file for may be one the bundler finds, which the build's styles would then leave out
  if (file === undefined) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports '${path}', which names no file`,
    )
  }
  // A Markdown page imports what the scan does not read
  if (MARKDOWN_FILE.test(file)) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports a Markdown page ('${path}'), whose own imports the scan does not read`,
    )
  }
  // A query makes a code file its text, its address or a worker, which the scan cannot tell apart
  if (IMPORT_POSTFIX.test(path) && MODULE_FILE.test(file)) {
    throw unreadConstruct(
      importer,
      projectRoot,
      `imports a code file with a query ('${path}'), which Vite may load as its text, its address or a worker`,
    )
  }
  return file
}

/** One import of a module a build runs, as the scan's walk finds it. */
export interface ModuleImport {
  /** The file it brings in, found as Vite finds it ({@link fileImported}), as the system writes its path. */
  readonly file: string
  /** The names it takes from that file by name ({@link namesImportedBy}). */
  readonly names: readonly string[]
}

/**
 * Lists what a module imports when it runs ({@link importedPaths}, {@link fileImported}): each file of the project it
 * brings in, with the names it takes from it.
 *
 * @param file - The module's path.
 * @param projectRoot - The absolute path of the project, from which an error names the file.
 * @returns Its imports of files of the project, in order; none for a file that is no module (a style sheet, a picture).
 * @throws When the module imports in a way the scan does not read ({@link codeOf}, {@link importedPaths},
 * {@link fileImported}).
 */
function importsOf(file: string, projectRoot: string): ModuleImport[] {
  // A style sheet, a picture or a JSON file imports nothing the build runs
  if (!MODULE_FILE.test(file)) {
    return []
  }
  return importedPaths(file, codeOf(file, projectRoot), projectRoot).flatMap(
    ({ path, names }) => {
      const imported = fileImported(file, path, projectRoot)
      // A package or a virtual module is no file of the project
      return imported === undefined ? [] : [{ file: imported, names }]
    },
  )
}

/**
 * Refuses a file a build needs when it is a link or lies behind one (a folder on its way that is a link): the bundler
 * would read the file the link leads to, a file of the machine that builds the site, under a path that is not the one
 * the scan compares with the files of `specimens/`.
 *
 * @param file - The file's path.
 * @param projectRoot - The absolute path of the project.
 * @param realProjectRoot - The same folder as the disk names it, its own links resolved.
 * @throws When the file is reached through a link, naming it from the project's folder.
 */
function assertFileOfProject(
  file: string,
  projectRoot: string,
  realProjectRoot: string,
): void {
  // Reached through real folders, the file's own path is its path on the disk
  if (
    realpathSync(file) !== join(realProjectRoot, relative(projectRoot, file))
  ) {
    throw new Error(
      `${pathFromProject(file, projectRoot)} is a link, or lies behind one, and a specimen needs it: a file the specimen route or a specimen loads is a file of the project, never a link, which would bring a file of the machine that builds the site into the build and leave the file of the project out of its styles. Put the file itself there.`,
    )
  }
}

/** Where a walk through the files a build runs starts from. */
interface Walk {
  /** The absolute path of the project. */
  readonly projectRoot: string
  /** The same folder as the disk names it, its own links resolved. */
  readonly realProjectRoot: string
}

/**
 * Gives the files reached from some files, through what each imports when it runs, wherever each file is, each with
 * its imports: a helper of the specimen route under `pages/` is read like a file of `specimens/`, so that what it
 * imports of `specimens/` is known too.
 *
 * @param files - The files reached last.
 * @param walk - The project's folder.
 * @param reached - The files reached before them, with their imports.
 * @returns Every file reached, with its imports ({@link importsOf}).
 * @throws When a file reached is a link or lies behind one ({@link assertFileOfProject}), or imports in a way the scan
 * does not read ({@link importsOf}).
 */
function reachedFrom(
  files: readonly string[],
  walk: Walk,
  reached: ReadonlyMap<string, readonly ModuleImport[]>,
): ReadonlyMap<string, readonly ModuleImport[]> {
  const fresh = [...new Set(files.filter((file) => !reached.has(file)))]
  // Nothing new is reached: every file in use is known
  if (fresh.length === 0) {
    return reached
  }
  // A file the build needs is checked before its imports are read
  for (const file of fresh) {
    assertFileOfProject(file, walk.projectRoot, walk.realProjectRoot)
  }
  const freshImports = fresh.map((file): [string, ModuleImport[]] => [
    file,
    importsOf(file, walk.projectRoot),
  ])
  return reachedFrom(
    freshImports.flatMap(([, imports]) => imports.map(({ file }) => file)),
    walk,
    new Map([...reached, ...freshImports]),
  )
}

/**
 * Gives the files of the specimens of some variants, as the registry names them, each a file of `specimens/`: a path
 * of the registry that leads out of `specimens/` is refused at the start of the walk, naming the variant, as an import
 * that leads out of the project is.
 *
 * @param projectRoot - The absolute path of the project.
 * @param variantIds - The ids of the variants.
 * @param specimenFiles - The file of each specimen by its variant's id, from `specimens/`.
 * @returns The specimens' files, as the system writes their paths; none for a variant without a specimen.
 * @throws When the registry names a path that leads out of `specimens/` for one of the variants, naming it.
 */
function specimenFilesOf(
  projectRoot: string,
  variantIds: readonly string[],
  specimenFiles: Readonly<Record<string, string>>,
): string[] {
  const specimensFolder = join(projectRoot, 'specimens')
  return variantIds.flatMap((variantId) => {
    const registered = specimenFiles[variantId]
    // A variant without a specimen runs none (the specimen route fails the build on a shown one)
    if (registered === undefined) {
      return []
    }
    const file = join(specimensFolder, registered)
    // A specimen is a file of specimens/, which a build that does not show it leaves out of its styles
    if (!isInside(file, specimensFolder)) {
      throw unreadConstruct(
        join(projectRoot, SPECIMEN_FILES_MODULE),
        projectRoot,
        `names '${registered}' for ${variantId}, which leads out of specimens/`,
        REGISTRY_REMEDY,
      )
    }
    return [file]
  })
}

/**
 * Gives the modules a build runs, each with what it imports: when it shows a variant, the specimen route
 * ({@link SPECIMEN_ROUTE}) and the shown variants' specimens, with every file of the project they import, however
 * deep; when it shows none, nothing, since it has no specimen route.
 *
 * The one walk of what a build runs: {@link sourcesLeftOutOfStyles} keeps in a build's styles the files of
 * `specimens/` it reaches, {@link scanJudge} holds it to what Vite loads, and the guard of shared class lists in
 * `specimen-styles.test.ts` reads from it which modules use a list of classes, so that it reads what the build reads.
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @param specimenFiles - The file of each specimen by its variant's id: the registry's ({@link SPECIMEN_FILES}), or a
 * test's own.
 * @returns Each file the build runs, by its absolute path, with its imports of files of the project.
 * @throws When the registry names a file outside `specimens/` for a shown variant ({@link specimenFilesOf}), when one of
 * the files is a link or lies behind one ({@link assertFileOfProject}), or imports in a way the scan does not read
 * ({@link importsOf}).
 *
 * @example
 * ```ts
 * modulesInUse('/project', ['drawer--overlay']).get('/project/specimens/drawer/Overlay.tsx')
 * // => [{ file: '/project/specimens/shared/AppScreen.tsx', names: ['AppScreen'] },
 * //     { file: '/project/specimens/shared/class-names.ts', names: ['PANEL_SURFACE_CLASS', …] }, …]
 * modulesInUse('/project', []) // => an empty map
 * ```
 */
export function modulesInUse(
  projectRoot: string,
  shownVariantIds: readonly string[],
  specimenFiles: Readonly<Record<string, string>> = SPECIMEN_FILES,
): ReadonlyMap<string, readonly ModuleImport[]> {
  const shownSpecimens = specimenFilesOf(
    projectRoot,
    shownVariantIds,
    specimenFiles,
  )
  // A build that shows no variant has no specimen route, and runs nothing of specimens/
  if (shownSpecimens.length === 0) {
    return new Map()
  }
  const route = join(projectRoot, SPECIMEN_ROUTE)
  return reachedFrom(
    [
      // A route's file that is not there imports nothing: Astro fails the build on the route itself
      ...(isFile(route) ? [route] : []),
      // A registered file that is not there is the bundler's to report
      ...shownSpecimens.filter(isFile),
    ],
    { projectRoot, realProjectRoot: realpathSync(projectRoot) },
    new Map(),
  )
}

/**
 * Gives the files that what a build leaves out imports, however deep, walked as what it runs is ({@link modulesInUse}):
 * what it leaves out is the specimens of the variants it does not show, and, in a build that shows none, the specimen
 * route ({@link SPECIMEN_ROUTE}), which such a build does not mount, so that no page of it runs the route, the specimen
 * host or anything they import. What only they import would come into the build by nothing it runs. The route and the
 * specimens themselves are what is left out, not what it imports. Read once a build is done ({@link scanJudge}).
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @param specimenFiles - The file of each specimen by its variant's id.
 * @returns The absolute paths of those files.
 * @throws As {@link modulesInUse} does, for what the build leaves out.
 */
function filesBehindWhatIsLeftOut(
  projectRoot: string,
  shownVariantIds: readonly string[],
  specimenFiles: Readonly<Record<string, string>>,
): ReadonlySet<string> {
  const leftOutVariantIds = Object.keys(specimenFiles).filter(
    (variantId) => !shownVariantIds.includes(variantId),
  )
  const showsNone =
    specimenFilesOf(projectRoot, shownVariantIds, specimenFiles).length === 0
  const route = join(projectRoot, SPECIMEN_ROUTE)
  const reached = reachedFrom(
    [
      ...specimenFilesOf(projectRoot, leftOutVariantIds, specimenFiles),
      // A build that shows no variant has no specimen route: none of its pages runs the route or what it imports
      ...(showsNone ? [route] : []),
    ].filter(isFile),
    { projectRoot, realProjectRoot: realpathSync(projectRoot) },
    new Map(),
  )
  return new Set(
    [...reached.values()].flatMap((imports) => imports.map(({ file }) => file)),
  )
}

/**
 * Refuses a project whose configuration gives Vite path aliases. Blume reads `paths` from the project's
 * `tsconfig.json` (else its `jsconfig.json`), its `extends` included, and hands each to Vite as an alias, and `baseUrl`
 * has TypeScript read bare specifiers from a folder: through either, a specifier the scan takes for a package
 * (`@/specimens/…`) may name a file of the project. A configuration TypeScript cannot read whole, or whose `extends` it
 * cannot follow, may hold either, so it is refused too: every build stops on it, a build that shows no variant too,
 * with what TypeScript says (the `extends` it found no file for, or the file it could not read) and what to do.
 *
 * @param projectRoot - The absolute path of the project.
 * @throws When the configuration holds `paths` or `baseUrl`, or cannot be read whole, naming it.
 */
function assertNoPathAliases(projectRoot: string): void {
  const config = ALIAS_CONFIGS.map((name) => join(projectRoot, name)).find(
    isFile,
  )
  // A project without a configuration has no aliases
  if (config === undefined) {
    return
  }
  const read = ts.readConfigFile(config, (path) => ts.sys.readFile(path))
  const parsed = ts.parseJsonConfigFileContent(
    read.error === undefined ? read.config : {},
    CONFIG_HOST,
    dirname(config),
    undefined,
    config,
  )
  const unreadable = [read.error, ...parsed.errors].find(
    (diagnostic) =>
      diagnostic !== undefined && diagnostic.code !== NO_INPUTS_FOUND,
  )
  // What TypeScript cannot read, or an extends it cannot follow, may hold aliases the scan cannot see
  if (unreadable !== undefined) {
    const unreadFile = pathFromProject(
      unreadable.file?.fileName ?? config,
      projectRoot,
    )
    // A configuration it extends that TypeScript found but could not read is named, which its message does not do
    const where =
      unreadFile === pathFromProject(config, projectRoot)
        ? ''
        : ` in ${unreadFile}`
    throw unreadConstruct(
      config,
      projectRoot,
      `cannot be read whole by TypeScript (${ts.flattenDiagnosticMessageText(unreadable.messageText, ' ')}${where}), so the scan cannot tell whether it gives Vite path aliases`,
      UNREAD_CONFIG_REMEDY,
    )
  }
  // An alias may lead a specifier the scan takes for a package to a file of the project
  if (
    parsed.options.paths !== undefined ||
    parsed.options.baseUrl !== undefined
  ) {
    throw unreadConstruct(
      config,
      projectRoot,
      'holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
      ALIAS_REMEDY,
    )
  }
}

/**
 * Lists every file and link under a folder, entering only its real folders: a link is listed as itself and never
 * followed, wherever it leads, to a file, a folder or nothing.
 *
 * @param folder - The folder's path.
 * @returns The paths of its files and links, at every depth.
 */
function entriesUnder(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    // A real folder holds entries of its own; a file, a link or anything else is one entry
    return entry.isDirectory() ? entriesUnder(path) : [path]
  })
}

/**
 * Writes a path as Vite writes the id of a module (its `normalizePath`): on Windows each backslash becomes a slash and
 * the drive stays, and on every system the path is normalized. A path of a build's style sheets compares with Vite's
 * ids only in this form, and a glob keeps its stars only with slashes: a backslash before a star escapes it.
 *
 * Called for the paths {@link sourcesLeftOutOfStyles} gives and for both sides of {@link leftOutSourcesTransform}'s
 * comparison, and by the tests, which compare paths in this form.
 *
 * @param path - The path, as the system writes it.
 * @param platform - The system, which the tests set to Windows.
 * @returns The path with slashes.
 *
 * @example
 * ```ts
 * toVitePath('C:\\project\\.blume\\src\\generated\\app.css', 'win32') // => 'C:/project/.blume/src/generated/app.css'
 * toVitePath('/project/tests', 'darwin') // => '/project/tests'
 * ```
 */
export function toVitePath(
  path: string,
  platform: NodeJS.Platform = process.platform,
): string {
  // Only Windows separates folders with a backslash; elsewhere it is a character of a name
  return posix.normalize(
    platform === 'win32' ? path.replaceAll('\\', '/') : path,
  )
}

/** The documents at the project's root, which name classes in prose and are no source of the site's styles. */
const ROOT_DOCUMENTS = [
  'CLAUDE.md',
  'DESIGN.md',
  'ERRORS.md',
  'PRODUCT_GOAL.md',
  'README.md',
]

/**
 * Lists the paths a build's style sheets must not read for classes, beside what Blume has them read (the whole
 * project): the tests, the scripts, the spec ledger, every test file and the documents at the root, none of them a
 * source of the site's styles (the production tests name each specimen's classes, the ledger's rows and the documents
 * name classes in prose), and each file or
 * link of `specimens/` the build runs none of ({@link modulesInUse}, which follows the specimen route and the shown
 * specimens wherever their imports lead, inside the project). Tailwind would otherwise write a rule for a class that
 * only the specimen of a variant the build leaves out asks for. A link is listed, never followed, so that one leading
 * nowhere fails no build. What the scan cannot read fails the build rather than leave out a file a shown specimen runs,
 * and so does a project whose configuration gives Vite path aliases ({@link assertNoPathAliases}), through which a
 * specifier the scan takes for a package may name a file of the project. The list is a forecast, which Vite's own
 * loading judges in every build ({@link scanJudge}).
 *
 * The scan cannot see whose classes a module the site loads too holds: a class written in such a module (a module of
 * `lib/` the stage imports as well) gets its rule in every build, whatever uses it, so a specimen's classes belong in a
 * file of `specimens/`.
 *
 * Read when the build starts, by the integration in `blume.config.ts`, which hands the paths to Tailwind
 * ({@link leftOutSourcesTransform}) and to the judge.
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @param specimenFiles - The file of each specimen by its variant's id: the registry's ({@link SPECIMEN_FILES}), or a
 * test's own.
 * @returns The paths, each absolute and in Vite's form ({@link toVitePath}): folders, files, links, and a pattern for
 * the test files.
 * @throws When the project's `tsconfig.json` (else `jsconfig.json`) holds `paths` or `baseUrl` or cannot be read whole;
 * when the registry names a file outside `specimens/` for a shown variant; when a file the build runs is a link or lies
 * behind one, naming it; and when a file it runs imports in a way the scan does not read (a code file with a query,
 * `import.meta.glob()`, an `import()` of a path not written out, a script element with a `src` in an Astro component, a
 * path from the project's root or a subpath import, an address with a scheme, a path that leads out of the project, a
 * Markdown page, `new URL(…, import.meta.url)`, a worker, a folder that holds a `package.json`, a relative path that
 * names no file), naming the file and the construct.
 *
 * @example
 * ```ts
 * sourcesLeftOutOfStyles('/project', ['drawer--overlay'])
 * // => ['/project/tests', '/project/scripts', '/project/spec', '/project/**\/*.test.{ts,tsx}', '/project/CLAUDE.md', …,
 * //     '/project/specimens/drawer/Inline.tsx', …]
 * sourcesLeftOutOfStyles('/project', []) // => […, every file and link of /project/specimens]
 * ```
 */
export function sourcesLeftOutOfStyles(
  projectRoot: string,
  shownVariantIds: readonly string[],
  specimenFiles: Readonly<Record<string, string>> = SPECIMEN_FILES,
): string[] {
  assertNoPathAliases(projectRoot)
  const inUse = modulesInUse(projectRoot, shownVariantIds, specimenFiles)
  return [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, 'spec'),
    join(projectRoot, '**', '*.test.{ts,tsx}'),
    ...ROOT_DOCUMENTS.map((document) => join(projectRoot, document)),
    // Of what the build runs only specimens/ is in question: every other file is the site's own, read in every build
    ...entriesUnder(join(projectRoot, 'specimens'))
      .filter((entry) => !inUse.has(entry))
      .toSorted(),
  ].map((path) => toVitePath(path))
}

/**
 * Gives a style sheet that Tailwind reads with an `@source not` for each path a build leaves out of its styles:
 * Tailwind then writes no rule for a class that only those paths name.
 *
 * @param stylesheet - The style sheet's text.
 * @param sources - The paths to leave out.
 * @returns The style sheet with a line for each path at its end.
 */
function withSourcesLeftOut(
  stylesheet: string,
  sources: readonly string[],
): string {
  return [
    stylesheet.trimEnd(),
    ...sources.map((source) => `@source not ${JSON.stringify(source)};`),
    '',
  ].join('\n')
}

/**
 * A query that makes a style sheet's module a script (its text, its address, a worker), which Tailwind's own plugin
 * leaves alone too (`@tailwindcss/vite`, its `SPECIAL_QUERY_RE`): its code is JavaScript, which a line of CSS breaks.
 */
const SCRIPT_QUERY = /[?&](?:worker|sharedworker|raw|url)\b/u

/** A query after a module's path, which Vite adds to some ids (`?direct`, `?inline`). */
const MODULE_QUERY = /\?[\s\S]*$/u

/**
 * Makes the transform that gives Blume's style sheets the paths a build leaves out of its styles
 * ({@link sourcesLeftOutOfStyles}), one `@source not` line each at the end. Blume's files on the disk stay as they are.
 *
 * The integration in `blume.config.ts` makes it when Astro sets up, for the two style sheets Blume generates in its
 * runtime folder (the site's and the specimens'), and Vite runs it on every module it loads, before Tailwind's own
 * transform reads them. Both sides of the comparison are in Vite's form ({@link toVitePath}): on Windows Node names the
 * style sheets with backslashes and Vite its modules with slashes. And both are compared as paths from the project's
 * folder ({@link fromProjectFolder}): Vite names a module by its real path as the disk spells it, which may spell the
 * project's folder otherwise than the style sheets' paths were given (another letter case, another Unicode form, a link
 * on the way).
 *
 * @param stylesheets - The paths of the style sheets, as the system writes them.
 * @param sources - The paths to leave out.
 * @param folders - The project's folder as given and as Vite spells it, in Vite's form ({@link projectFoldersOf}).
 * @param platform - The system, which the tests set to Windows.
 * @returns The transform: given a module's code and id, the style sheet with the lines, or `undefined` for any other
 * module and for a style sheet asked for as a script (`?raw`, `?url`, `?worker`).
 *
 * @example
 * ```ts
 * const transform = leftOutSourcesTransform(['/project/.blume/src/generated/app.css'], ['/project/tests'], {
 *   given: '/project',
 *   real: '/disk/project',
 * })
 * transform('@import "tailwindcss";\n', '/disk/project/.blume/src/generated/app.css?direct')
 * // => '@import "tailwindcss";\n@source not "/project/tests";\n'
 * transform('@import "tailwindcss";\n', '/disk/project/.blume/src/generated/app.css?raw') // => undefined
 * ```
 */
export function leftOutSourcesTransform(
  stylesheets: readonly string[],
  sources: readonly string[],
  folders: ProjectFolders,
  platform: NodeJS.Platform = process.platform,
): (code: string, id: string) => string | undefined {
  const stylesheetFiles = new Set(
    stylesheets.map((stylesheet) =>
      fromProjectFolder(toVitePath(stylesheet, platform), folders),
    ),
  )
  return (code, id) => {
    // A style sheet asked for as its text, its address or a worker is a script, which Tailwind does not read either
    if (SCRIPT_QUERY.test(id)) {
      return undefined
    }
    const file = fromProjectFolder(
      toVitePath(id.replace(MODULE_QUERY, ''), platform),
      folders,
    )
    // Only Blume's two style sheets get the paths this build leaves out; any other module stays as it is
    return stylesheetFiles.has(file)
      ? withSourcesLeftOut(code, sources)
      : undefined
  }
}

/**
 * Gives the file a module Vite loads stands for: its id with the query taken off (an Astro component's script or
 * style part, `?inline`, `?url`), in Vite's form; none for a virtual module, whose id Vite begins with a NUL.
 *
 * @param id - The module's id, as Vite gives it to a plugin's transform.
 * @param platform - The system.
 * @returns The file, or `undefined` for a virtual module.
 */
function fileOfModule(
  id: string,
  platform: NodeJS.Platform,
): string | undefined {
  // A virtual module is no file
  return id.startsWith('\0')
    ? undefined
    : toVitePath(id.replace(MODULE_QUERY, ''), platform)
}

/** The project's folder twice, in Vite's form: as the scan names its files, and as Vite names a module. */
interface ProjectFolders {
  /** The folder as given, from which the scan names its files. */
  readonly given: string
  /**
   * Its real path as Vite spells it ({@link realPathAsVite}): its links resolved and each name as the disk spells it,
   * from which Vite names a module.
   */
  readonly real: string
}

/** A path that begins with a drive, as Windows writes one (`C:`). */
const WINDOWS_DRIVE = /^[A-Za-z]:/u

/**
 * Spells a real path as Vite 8.4.0 names a module (its `safeRealpathSync`): as the disk spells it, which Node's
 * `realpathSync.native` gives (each name in the disk's own letter case and Unicode form, where Node's `realpathSync`
 * keeps the spelling it was given), and on Windows with the drive letter as given where the disk writes it in the other
 * case, as Vite's `windowsNativeRealpathSync` keeps it.
 *
 * Called by {@link projectFoldersOf}, with the disk's spelling it takes.
 *
 * @param given - The path as given.
 * @param disk - Its real path as the disk spells it (`realpathSync.native`).
 * @param platform - The system, which the tests set to Windows.
 * @returns The real path as Vite spells it.
 *
 * @example
 * ```ts
 * realPathAsVite('/users/author/project', '/Users/author/Project', 'darwin') // => '/Users/author/Project'
 * realPathAsVite('c:\\work\\project', 'C:\\Work\\Project', 'win32') // => 'c:\\Work\\Project'
 * ```
 */
export function realPathAsVite(
  given: string,
  disk: string,
  platform: NodeJS.Platform = process.platform,
): string {
  const givenDrive = given.slice(0, 1)
  // On Windows Vite keeps the drive letter it was given, whichever case the disk writes it in
  return platform === 'win32' &&
    WINDOWS_DRIVE.test(given) &&
    WINDOWS_DRIVE.test(disk) &&
    givenDrive.toLowerCase() === disk.slice(0, 1).toLowerCase()
    ? `${givenDrive}${disk.slice(1)}`
    : disk
}

/**
 * Gives the project's folder twice, in Vite's form ({@link toVitePath}): as given, from which the scan names its
 * files, and as Vite names a module ({@link realPathAsVite}), from the spelling the disk gives the folder
 * (`realpathSync.native`, the call Vite names its modules with). Taken once by the judge ({@link scanJudge}), and by
 * the integration in `blume.config.ts` for the transform that finds Blume's style sheets ({@link leftOutSourcesTransform}).
 *
 * @param projectRoot - The project's folder, as given.
 * @param platform - The system, the one that runs the command unless given: the folder is read from its disk.
 * @returns The two spellings of the folder.
 * @throws When the folder is not there.
 *
 * @example
 * ```ts
 * projectFoldersOf('/users/author/project') // => { given: '/users/author/project', real: '/Users/author/Project' }
 * ```
 */
export function projectFoldersOf(
  projectRoot: string,
  platform: NodeJS.Platform = process.platform,
): ProjectFolders {
  const given = resolve(projectRoot)
  return {
    given: toVitePath(given, platform),
    real: toVitePath(
      realPathAsVite(given, realpathSync.native(given), platform),
      platform,
    ),
  }
}

/**
 * Writes a path as a path from the project's folder, whichever way it reaches the folder: through the folder as given,
 * as the scan names its files, or through its real path as the disk spells it, as Vite names a module once it has
 * resolved the folder's links (a home or a projects folder that is a link) and taken each name's spelling from the disk
 * (a folder given in another letter case or Unicode form than the disk's). A path under neither stays as it is: a
 * package's file elsewhere, a virtual module. The judge compares paths in this form alone, so that a checkout reached
 * through a link, or by another spelling, is judged as a plain one.
 *
 * @param path - The path, in Vite's form.
 * @param folders - The project's folder as given and as Vite spells it.
 * @returns The path from the project's folder, with slashes; the path itself when it lies under neither.
 */
function fromProjectFolder(path: string, folders: ProjectFolders): string {
  const folder = [folders.real, folders.given].find((candidate) =>
    path.startsWith(`${candidate}/`),
  )
  // A path under neither folder is no file of the project, and stays as it is
  return folder === undefined ? path : path.slice(folder.length + 1)
}

/**
 * Tells whether a module Vite loads is a file the scan left out of the build's styles: one of the paths the build
 * leaves out, or one that lies under one, read as Tailwind reads them (a folder holds what lies under it, a pattern
 * matches as a glob), compared as paths from the project's folder ({@link fromProjectFolder}). Such a module is
 * imported in a way the scan does not follow, and a class only it names would get no rule in the build's styles.
 *
 * Called by {@link scanJudge} for every module Vite loads, in a build and in the dev server.
 *
 * @param id - The module's id, as Vite gives it to a plugin's transform.
 * @param sources - The paths the build leaves out ({@link sourcesLeftOutOfStyles}), in Vite's form.
 * @param folders - The project's folder as given and as Vite spells it, in Vite's form ({@link projectFoldersOf}).
 * @param platform - The system, which the tests set to Windows.
 * @returns The module's file, as a path from the project's folder, when the scan left it out; `undefined` otherwise,
 * and for a virtual module.
 *
 * @example
 * ```ts
 * const folders = { given: '/home/author/project', real: '/disk/project' }
 * leftOutFileOf('/disk/project/specimens/drawer/Push.tsx?v=1', ['/home/author/project/specimens/drawer/Push.tsx'], folders)
 * // => 'specimens/drawer/Push.tsx'
 * leftOutFileOf('/disk/project/lib/site.ts', ['/home/author/project/tests'], folders) // => undefined
 * ```
 */
export function leftOutFileOf(
  id: string,
  sources: readonly string[],
  folders: ProjectFolders,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  const file = fileOfModule(id, platform)
  // A virtual module is no file the scan could have left out
  if (file === undefined) {
    return undefined
  }
  const path = fromProjectFolder(file, folders)
  // A file the scan left out is one of its paths, under one or matched by one
  return sources.some((source) => {
    const leftOut = fromProjectFolder(source, folders)
    return (
      path === leftOut ||
      path.startsWith(`${leftOut}/`) ||
      posix.matchesGlob(path, leftOut)
    )
  })
    ? path
    : undefined
}

/**
 * Lists the files the scan kept in a build's styles that the build never loaded: the scan read an import of each that
 * the build does not run (one in an HTML comment, or in markup Astro leaves out), so that a class only such a file
 * names would get a rule the build does not need. Both sides are compared as paths from the project's folder
 * ({@link fromProjectFolder}).
 *
 * Called by {@link scanJudge} once a build is done.
 *
 * @param kept - The files the build runs by the scan's walk ({@link modulesInUse}), in Vite's form.
 * @param loaded - The files of the modules Vite loaded in the build (the server's and the client's), in Vite's form.
 * @param folders - The project's folder as given and as Vite spells it, in Vite's form ({@link projectFoldersOf}).
 * @returns Those never loaded, as paths from the project's folder, in order.
 *
 * @example
 * ```ts
 * keptFilesNeverLoaded(['/project/specimens/notes.ts', '/project/lib/catalog.ts'], new Set(['/project/lib/catalog.ts']), {
 *   given: '/project',
 *   real: '/project',
 * }) // => ['specimens/notes.ts']
 * ```
 */
export function keptFilesNeverLoaded(
  kept: Iterable<string>,
  loaded: Iterable<string>,
  folders: ProjectFolders,
): string[] {
  const loadedFromProject = new Set(
    [...loaded].map((file) => fromProjectFolder(file, folders)),
  )
  return [...kept]
    .map((file) => fromProjectFolder(file, folders))
    .filter((file) => !loadedFromProject.has(file))
    .toSorted()
}

/**
 * The kinds of file Tailwind's scanner never reads for classes, by the extension a file's name ends with, as the
 * installed scanner (`@tailwindcss/oxide` 4.3.5, in its native binary) holds them: the extensions of its
 * `crates/oxide/src/scanner/fixtures/binary-extensions.txt` (pictures, fonts, films, sounds, archives, documents,
 * compiled code) and of `ignored-extensions.txt` beside it (other style sheets, lock files, logs), which
 * `auto_source_detection.rs` makes rules that every walk of its sources leaves out, and `css`, whose files
 * `scanner/mod.rs` reads for the CSS variables they use and never for classes. Its documentation says the same in prose
 * ("Detecting classes in source files": binary files like images, videos or zip files, CSS files, lock files). An
 * `@source` pattern that names such an extension itself would have it read; neither of Blume's two style sheets has one
 * (theirs name `astro`, `jsx`, `mdx`, `svelte`, `ts`, `tsx` and `vue` files). Copied from the scanner's lists; an
 * upgrade of Tailwind needs them compared anew.
 */
const NEVER_READ_FOR_CLASSES: ReadonlySet<string> = new Set(
  [
    // binary-extensions.txt
    '3dm 3ds 3g2 3gp 7z a aac adp ai aif aiff alz ape apk appimage ar arj asf',
    'au avi avif bak baml bh bin bk bmp btif bz2 bzip2 cab caf cgm class cmx',
    'cpio cr2 cur dat db dcm deb dex djvu dll dmg dng doc docm docx dot dotm',
    'dra DS_Store dsk dts dtshd dvb dwg dxf ecelp4800 ecelp7470 ecelp9600 egg',
    'eol eot epub exe exr f4v fbs fh fla flac flatpak fli flv fpx fst fvt g3',
    'geojson gh gif graffle gz gzip h261 h263 h264 hdr icns ico ief img ipa',
    'iso jar jpeg jpg jpgv jpm jxr key ktx lha lib lockb lvp lz lzh lzma lzo',
    'm3u m4a m4v mar mdi mht mid midi mj2 mka mkv mmr mng mobi mov movie mp3',
    'mp4 mp4a mpeg mpg mpga mxu nef node npx numbers nupkg o oa odp ods odt',
    'oga ogg ogv otf ott pages pbm pcx pdb pdf pea pgm pic plist png pnm pot',
    'potm potx ppa ppam ppm pps ppsm ppsx ppt pptm pptx psd pya pyc pyo pyv',
    'qt rar ras raw resources rgb rip rlc rmf rmvb rpm rtf rz s3m s7z scpt',
    'sgi shar sil sketch slk smv snap snk so sqlite sqlite3 stl storedata sub',
    'suo swf symbolsarchive tar tbz tbz2 tga tgz thmx tif tiff tlz ttc ttf',
    'txz udf uvh uvi uvm uvp uvs uvu viv vob war wasm wav wax wbmp wdp weba',
    'webm webp whl wim wm wma wmv wmx woff woff2 wrm wvx xbm xif xla xlam xls',
    'xlsb xlsm xlsx xlt xltm xltx xm xmind xpi xpm xwd xz z zip zipx',
    // ignored-extensions.txt
    'less lock sass scss styl log',
    // A style sheet, which the scanner reads for the CSS variables it uses alone
    'css',
  ].flatMap((line) => line.split(' ')),
)

/**
 * Tells whether Tailwind's scanner never reads a file for classes, by its kind ({@link NEVER_READ_FOR_CLASSES}): the
 * text after the last dot of its name, in its own letter case, as the scanner's rules match it (`*.png` matches
 * `still.png` and not `still.PNG`, and `*.DS_Store` matches `.DS_Store`). A name without a dot is of no kind the list
 * knows.
 *
 * @param file - The file's path, with slashes.
 * @returns Whether the scanner never reads it for classes.
 */
function isNeverReadForClasses(file: string): boolean {
  const name = posix.basename(file)
  const lastDot = name.lastIndexOf('.')
  // A name without a dot has no extension for the scanner's rules to match
  return lastDot !== -1 && NEVER_READ_FOR_CLASSES.has(name.slice(lastDot + 1))
}

/** What {@link filesOnlyLeftOutSpecimensLoad} compares, each path in Vite's form. */
interface LeftOutSpecimensReading {
  /** The files the build runs by the scan's walk ({@link modulesInUse}). */
  readonly kept: Iterable<string>
  /** The files that what the build leaves out imports, however deep ({@link filesBehindWhatIsLeftOut}). */
  readonly fromLeftOut: Iterable<string>
  /** The files of the modules Vite loaded in the build. */
  readonly loaded: Iterable<string>
  /** The project's folder as given and as Vite spells it. */
  readonly folders: ProjectFolders
}

/**
 * Lists the files outside `specimens/` that only what a build leaves out imports, that the build never loaded and that
 * Tailwind reads for classes: Tailwind reads such a file in every build, while only code this build leaves out runs it,
 * so that a class it holds for that code gets a rule here. What a build leaves out is the specimens of the variants it
 * does not show, and in a build that shows none the specimen route too, with the host and all they import
 * ({@link filesBehindWhatIsLeftOut}). Under `specimens/` a build that runs none of it leaves it out; and a file Tailwind
 * never reads for classes, by its kind (a picture, a font, a style sheet: {@link isNeverReadForClasses}), brings no class
 * into any build, whatever imports it. Every path is compared as a path from the project's folder
 * ({@link fromProjectFolder}).
 *
 * Called by {@link scanJudge} once a build is done.
 *
 * @param reading - The scan's two walks, what Vite loaded and the project's folders.
 * @returns Those files, as paths from the project's folder, in order.
 *
 * @example
 * ```ts
 * filesOnlyLeftOutSpecimensLoad({
 *   kept: [],
 *   fromLeftOut: ['/project/specimens/drawer/Push.tsx', '/project/lib/drawer-classes.ts', '/project/variants/push.png'],
 *   loaded: ['/project/lib/site.ts'],
 *   folders: { given: '/project', real: '/project' },
 * }) // => ['lib/drawer-classes.ts']
 * ```
 */
export function filesOnlyLeftOutSpecimensLoad(
  reading: LeftOutSpecimensReading,
): string[] {
  const fromProject = (files: Iterable<string>): Set<string> =>
    new Set([...files].map((file) => fromProjectFolder(file, reading.folders)))
  const kept = fromProject(reading.kept)
  const loaded = fromProject(reading.loaded)
  return [...fromProject(reading.fromLeftOut)]
    .filter(
      (file) =>
        // A file of specimens/ is left out with the specimens a build does not show
        !file.startsWith('specimens/') &&
        // A file Tailwind never reads for classes holds none for any build, whatever imports it
        !isNeverReadForClasses(file) &&
        !kept.has(file) &&
        !loaded.has(file),
    )
    .toSorted()
}

/** What judges the scan's forecast by what Vite loads in one command ({@link scanJudge}). */
interface ScanJudge {
  /** For the plugin's transform, on every module Vite loads: stops at one the scan left out, and notes the rest. */
  readonly moduleLoaded: (id: string) => void
  /** For `astro:build:done`: stops at a file the scan kept, or one only left-out code imports, never loaded. */
  readonly buildDone: () => void
}

/** What {@link scanJudge} is made from. */
interface ScanJudgeInput {
  /** The absolute path of the project. */
  readonly projectRoot: string
  /** The ids of the variants the command shows. */
  readonly shownVariantIds: readonly string[]
  /** The paths the command leaves out of its styles ({@link sourcesLeftOutOfStyles}), in Vite's form. */
  readonly sources: readonly string[]
  /** The file of each specimen by its variant's id: the registry's ({@link SPECIMEN_FILES}), or a test's own. */
  readonly specimenFiles?: Readonly<Record<string, string>>
  /** The system, the one that runs the command unless given: the judge reads the project's folder from its disk. */
  readonly platform?: NodeJS.Platform
}

/**
 * Makes the judge by which Vite's own loading checks the scan's forecast, for the bundler knows what a build runs.
 * Every module Vite loads, in a build and in the dev server, must be no file the scan left out ({@link leftOutFileOf}):
 * one that is was imported in a way the scan does not follow. Once a build is done, every file the scan kept must have
 * been loaded ({@link keptFilesNeverLoaded}): one that was not holds an import the scan read and the build does not
 * run. And every file outside `specimens/` that only what the build leaves out imports (the specimens of the variants
 * it does not show, and in a build that shows none the specimen route, the host and what they import) must have been
 * loaded, the site running it itself, unless Tailwind never reads it for classes ({@link filesOnlyLeftOutSpecimensLoad}):
 * one that was not belongs under `specimens/`. The review build, which shows every variant and which CI always builds,
 * is where the first two hold the walk of every specimen to what Vite loads. The dev server loads a module only when a
 * page asks for it, so it gets the first alone. Every path is compared as a path from the project's folder, which the
 * judge takes once, as given and as Vite spells it ({@link projectFoldersOf}), so that a checkout reached through a
 * link or by another spelling than the disk's is judged as a plain one.
 *
 * Made when the configuration is loaded, by the integration in `blume.config.ts`, whose plugin calls
 * {@link ScanJudge.moduleLoaded} in its transform and whose `astro:build:done` calls {@link ScanJudge.buildDone}.
 *
 * @param input - The project, the variants the command shows, the paths it leaves out and the registry.
 * @returns The judge.
 * @throws When the project's folder is not there; from {@link ScanJudge.moduleLoaded}, at a module the scan left out,
 * naming it; from {@link ScanJudge.buildDone}, naming each file the scan kept that the build never loaded, else each
 * file outside `specimens/` that only what the build leaves out imports and that the build never loaded.
 *
 * @example
 * ```ts
 * const judge = scanJudge({ projectRoot: '/project', shownVariantIds: [], sources: ['/project/specimens/drawer/Push.tsx'] })
 * judge.moduleLoaded('/project/specimens/drawer/Push.tsx') // throws, naming specimens/drawer/Push.tsx
 * ```
 */
export function scanJudge(input: ScanJudgeInput): ScanJudge {
  const specimenFiles = input.specimenFiles ?? SPECIMEN_FILES
  const platform = input.platform ?? process.platform
  // The project's folder as given and as Vite spells it, taken once: Vite names a module by its real path
  const folders = projectFoldersOf(input.projectRoot, platform)
  const loaded = new Set<string>()
  return {
    moduleLoaded: (id): void => {
      const leftOut = leftOutFileOf(id, input.sources, folders, platform)
      // The build runs a file the scan left out: it is imported in a way the scan does not follow
      if (leftOut !== undefined) {
        throw new Error(
          `${leftOut} is left out of this build's styles, yet the build runs it: it is imported in a way specimens/specimen-styles.ts does not follow, and a class only it names would get no style rule. Write the import plainly (a relative path written out, in an import of the code), or teach specimens/specimen-styles.ts to read it.`,
        )
      }
      const file = fileOfModule(id, platform)
      // A virtual module is no file of the forecast
      if (file !== undefined) {
        loaded.add(file)
      }
    },
    buildDone: (): void => {
      const kept = [
        ...modulesInUse(
          input.projectRoot,
          input.shownVariantIds,
          specimenFiles,
        ).keys(),
      ].map((file) => toVitePath(file, platform))
      const neverLoaded = keptFilesNeverLoaded(kept, loaded, folders)
      // The scan kept a file the build runs nothing of: it read an import the build does not run
      if (neverLoaded.length > 0) {
        throw new Error(
          `The scan kept in this build's styles what the build runs nothing of: ${neverLoaded.join(', ')}. specimens/specimen-styles.ts read an import of each that the build does not run (one in an HTML comment, or in markup Astro leaves out), so a class only such a file names would get a style rule this build does not need. Take the import out, or teach specimens/specimen-styles.ts to tell it apart.`,
        )
      }
      const onlyLeftOut = filesOnlyLeftOutSpecimensLoad({
        kept,
        fromLeftOut: [
          ...filesBehindWhatIsLeftOut(
            input.projectRoot,
            input.shownVariantIds,
            specimenFiles,
          ),
        ].map((file) => toVitePath(file, platform)),
        loaded,
        folders,
      })
      // Tailwind reads a file for classes that only code this build leaves out imports
      if (onlyLeftOut.length > 0) {
        throw new Error(
          `Only what this build leaves out imports ${onlyLeftOut.join(', ')} (the specimens of the variants it does not show, and in a build that shows none the specimen route and the host), and the build runs nothing of it, yet Tailwind reads it for classes in every build. Move each such file under specimens/, where a build that runs none of it leaves it out of its styles.`,
        )
      }
    },
  }
}
