import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import {
  dirname,
  extname,
  join,
  posix,
  relative,
  resolve,
  sep,
} from 'node:path'

import ts from 'typescript'

import { SPECIMEN_FILES } from './registry.ts'

/**
 * The specimen route, as a path from the project's folder. The integration in `blume.config.ts` mounts it, and what it
 * imports of `specimens/` is what every build that shows a variant runs, whichever variant it shows.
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

/** The extension of a script that may be TypeScript's output, which Vite also looks for as its TypeScript source. */
const TYPESCRIPT_OUTPUT = /^\.(?:js|mjs|cjs|jsx)$/u

/** A file whose code imports modules: a script, or an Astro component (its frontmatter and its script elements). */
const MODULE_FILE = /\.(?:[cm]?[jt]sx?|astro)$/u

/** An Astro component's frontmatter, its code on the server, between the two fences at its top. */
const ASTRO_FRONTMATTER = /^\s*---\r?\n([\s\S]*?)\r?\n---/u

/** A script element of an Astro component, which Astro bundles with what it imports. */
const ASTRO_SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/giu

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
 * Gives the code of a module that may import others: a script whole, and of an Astro component its frontmatter and its
 * script elements (its template is HTML, which imports nothing).
 *
 * @param file - The module's path.
 * @returns Its code.
 */
function codeOf(file: string): string {
  const text = readFileSync(file, 'utf8')
  // Only a component's frontmatter and its scripts are code
  if (file.endsWith('.astro')) {
    return [
      ASTRO_FRONTMATTER.exec(text)?.[1] ?? '',
      ...[...text.matchAll(ASTRO_SCRIPT)].map(([, script]) => script ?? ''),
    ].join('\n')
  }
  return text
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
 * Lists the paths a module's code imports when it runs, read by TypeScript's parser, so that an import in a comment or
 * in a string names nothing ({@link importedPathOf}).
 *
 * @param file - The module's path, whose extension tells the parser the language (TSX for `.tsx`).
 * @param code - Its code.
 * @returns The paths as written, in order.
 */
function importedPaths(file: string, code: string): string[] {
  const paths: string[] = []
  const visit = (node: ts.Node): void => {
    const path = importedPathOf(node)
    // A node that imports a module adds its path; any node may hold an import() deeper down
    if (path !== undefined) {
      paths.push(path)
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest))
  return paths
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
 * Finds the file a module imports by a path, as Vite's resolver finds it (`tryCleanFsResolve`): the path's query and
 * fragment taken off (`?raw`, `#…`), then the file itself, the TypeScript source of a script's output, the path with
 * each of {@link VITE_EXTENSIONS}, and a folder's `index` with each of them. A folder of the specimens holds no
 * package, so a `package.json` there, which Vite would read first, is not looked for.
 *
 * @param importer - The importing module's path.
 * @param path - The path it imports, as written.
 * @returns The file's path; `undefined` for a module that is no file of the project (a package, a virtual module) and
 * for a path that names no file, which the bundler reports itself.
 */
function fileImported(importer: string, path: string): string | undefined {
  // A package or a virtual module is no file of the project
  if (!RELATIVE_PATH.test(path)) {
    return undefined
  }
  const file = resolve(dirname(importer), path.replace(IMPORT_POSTFIX, ''))
  return [
    file,
    ...typeScriptSourcesOf(file),
    ...VITE_EXTENSIONS.map((extension) => `${file}${extension}`),
    ...VITE_EXTENSIONS.map((extension) => join(file, `index${extension}`)),
  ].find(isFile)
}

/**
 * Lists the files a module imports when it runs ({@link importedPaths}, {@link fileImported}).
 *
 * @param file - The module's path.
 * @returns The files it imports, in order; none for a file that is no module (a style sheet, a picture).
 */
function filesImportedBy(file: string): string[] {
  // A style sheet, a picture or a JSON file imports nothing the build runs
  if (!MODULE_FILE.test(file)) {
    return []
  }
  return importedPaths(file, codeOf(file)).flatMap(
    (path) => fileImported(file, path) ?? [],
  )
}

/**
 * Refuses a file of `specimens/` that a build needs when it is a link or lies behind one (a folder on its way that is a
 * link): the bundler would read the file the link leads to, a file of the machine that builds the site.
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
  const path = relative(projectRoot, file)
  // Reached through real folders, the file's own path is its path on the disk
  if (realpathSync(file) !== join(realProjectRoot, path)) {
    throw new Error(
      `${path.split(sep).join('/')} is a link, or lies behind one, and a specimen this build shows needs it: a file of specimens/ is a file of the project, never a link, which would bring a file of the machine that builds the site into the build. Put the file itself there.`,
    )
  }
}

/** Where a walk through the files a build runs starts and what it keeps to. */
interface Walk {
  /** The absolute path of the project. */
  readonly projectRoot: string
  /** The same folder as the disk names it, its own links resolved. */
  readonly realProjectRoot: string
  /** The absolute path of `specimens/`, the one folder whose files the walk follows. */
  readonly specimensFolder: string
}

/**
 * Gives the files of `specimens/` reached from some files, through what each imports when it runs. Only `pages/` and
 * `specimens/` may import `specimens/` (the zones of `.fallowrc.json`), so the walk keeps to `specimens/`.
 *
 * @param files - The files reached last, inside `specimens/` or not.
 * @param walk - The project's folders.
 * @param reached - The files reached before them.
 * @returns Every file of `specimens/` reached.
 * @throws When a file reached is a link or lies behind one ({@link assertFileOfProject}).
 */
function reachedFrom(
  files: readonly string[],
  walk: Walk,
  reached: ReadonlySet<string>,
): ReadonlySet<string> {
  const fresh = [
    ...new Set(
      files.filter(
        (file) =>
          file.startsWith(`${walk.specimensFolder}${sep}`) &&
          !reached.has(file),
      ),
    ),
  ]
  // Nothing new is reached: every file in use is known
  if (fresh.length === 0) {
    return reached
  }
  // A file the build needs is checked before its imports are read
  for (const file of fresh) {
    assertFileOfProject(file, walk.projectRoot, walk.realProjectRoot)
  }
  return reachedFrom(
    fresh.flatMap(filesImportedBy),
    walk,
    new Set([...reached, ...fresh]),
  )
}

/**
 * Lists the files of `specimens/` a build runs: when it shows a variant, what the specimen route imports of
 * `specimens/` ({@link SPECIMEN_ROUTE}) and the shown variants' specimens, with every file of `specimens/` they import,
 * however deep; when it shows none, nothing, since it has no specimen route.
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @returns The absolute paths of those files.
 * @throws When one of them is a link or lies behind one ({@link assertFileOfProject}).
 */
function specimenFilesInUse(
  projectRoot: string,
  shownVariantIds: readonly string[],
): ReadonlySet<string> {
  const specimensFolder = join(projectRoot, 'specimens')
  const shownSpecimens = shownVariantIds.flatMap((variantId) => {
    const file = SPECIMEN_FILES[variantId]
    // A shown variant without a specimen runs none (the specimen route fails the build on it)
    return file === undefined ? [] : [join(specimensFolder, file)]
  })
  // A build that shows no variant has no specimen route, and runs nothing of specimens/
  if (shownSpecimens.length === 0) {
    return new Set()
  }
  const route = join(projectRoot, SPECIMEN_ROUTE)
  return reachedFrom(
    [
      // A route's file that is not there imports nothing: Astro fails the build on the route itself
      ...(isFile(route) ? filesImportedBy(route) : []),
      // A registered file that is not there is the bundler's to report
      ...shownSpecimens.filter(isFile),
    ],
    {
      projectRoot,
      realProjectRoot: realpathSync(projectRoot),
      specimensFolder,
    },
    new Set(),
  )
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
 * comparison.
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

/**
 * Lists the paths a build's style sheets must not read for classes, beside what Blume has them read (the whole
 * project): the tests, the scripts and every test file, none of them a source of the site's styles (the production
 * tests name each specimen's classes), and each file or link of `specimens/` the build runs none of
 * ({@link specimenFilesInUse}). Tailwind would otherwise write a rule for a class that only the specimen of a variant
 * the build leaves out asks for. A link is listed, never followed, so that one leading nowhere fails no build.
 *
 * Read when the build starts, by the integration in `blume.config.ts`, which hands the paths to Tailwind
 * ({@link leftOutSourcesTransform}).
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @returns The paths, each absolute and in Vite's form ({@link toVitePath}): folders, files, links, and a pattern for
 * the test files.
 * @throws When a file the build runs is a link or lies behind one, naming it.
 *
 * @example
 * ```ts
 * sourcesLeftOutOfStyles('/project', ['drawer--overlay'])
 * // => ['/project/tests', '/project/scripts', '/project/**\/*.test.{ts,tsx}', '/project/specimens/drawer/Inline.tsx', …]
 * sourcesLeftOutOfStyles('/project', []) // => […, every file and link of /project/specimens]
 * ```
 */
export function sourcesLeftOutOfStyles(
  projectRoot: string,
  shownVariantIds: readonly string[],
): string[] {
  const inUse = specimenFilesInUse(projectRoot, shownVariantIds)
  return [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**', '*.test.{ts,tsx}'),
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
 * style sheets with backslashes and Vite its modules with slashes.
 *
 * @param stylesheets - The paths of the style sheets, as the system writes them.
 * @param sources - The paths to leave out.
 * @param platform - The system, which the tests set to Windows.
 * @returns The transform: given a module's code and id, the style sheet with the lines, or `undefined` for any other
 * module and for a style sheet asked for as a script (`?raw`, `?url`, `?worker`).
 *
 * @example
 * ```ts
 * const transform = leftOutSourcesTransform(['/project/.blume/src/generated/app.css'], ['/project/tests'])
 * transform('@import "tailwindcss";\n', '/project/.blume/src/generated/app.css?direct')
 * // => '@import "tailwindcss";\n@source not "/project/tests";\n'
 * transform('@import "tailwindcss";\n', '/project/.blume/src/generated/app.css?raw') // => undefined
 * ```
 */
export function leftOutSourcesTransform(
  stylesheets: readonly string[],
  sources: readonly string[],
  platform: NodeJS.Platform = process.platform,
): (code: string, id: string) => string | undefined {
  const stylesheetIds = new Set(
    stylesheets.map((stylesheet) => toVitePath(stylesheet, platform)),
  )
  return (code, id) => {
    // A style sheet asked for as its text, its address or a worker is a script, which Tailwind does not read either
    if (SCRIPT_QUERY.test(id)) {
      return undefined
    }
    // Only Blume's two style sheets get the paths this build leaves out; any other module stays as it is
    return stylesheetIds.has(toVitePath(id.replace(MODULE_QUERY, ''), platform))
      ? withSourcesLeftOut(code, sources)
      : undefined
  }
}
