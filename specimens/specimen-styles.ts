import { realpathSync } from 'node:fs'
import { join, posix, resolve } from 'node:path'

import { INVENTORY_FILE } from '../lib/inventory.ts'
import { NAMETHATUI_RUNS_FILE } from '../lib/namethatui-runs.ts'
import { REVIEWS_FOLDER } from '../lib/review-record.ts'
import { VOCAB_DESIGN_RUNS_FILE } from '../lib/vocab-design-runs.ts'

/**
 * The specimen route, as a path from the project's folder. The integration in `blume.config.ts` mounts it while the
 * site has a variant.
 */
export const SPECIMEN_ROUTE = 'pages/_specimens/[id].astro'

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
  'AGENTS.md',
  'CHANGELOG.md',
  'CLAUDE.md',
  'CONTRIBUTING.md',
  'DESIGN.md',
  'ERRORS.md',
  'PRODUCT_GOAL.md',
  'PR_CYCLE.md',
  'README.md',
]

/**
 * The folder that holds the specimen route (`pages/_specimens/[id].astro`), without glob brackets (`[id]` is a glob
 * character class in Tailwind's `@source not`, so excluding the folder skips the route cleanly when no variant is
 * mounted).
 */
const SPECIMEN_ROUTE_FOLDER = 'pages/_specimens'

/**
 * The modules at the root that hold the owner's code rules (`code-rules.test.ts` asks them): their sentences name words
 * of the rules (`if`, `for`, `table`, `container`) that were in a test file, which Tailwind does not read, and are no
 * source of the site's styles.
 */
const CODE_RULE_MODULES = ['code-rules.ts', 'code-rules-worker.ts']

/**
 * Lists the paths a build's style sheets must not read for classes, beside what Blume has them read (the whole
 * project): the tests, the scripts, every test file, the documents at the root, the modules of the code rules, the
 * inventory of names, the hashes of NameThatUI's and vocab.design's runs of words (whose names, such as Sticky and
 * Card, would write rules), the version files of the reviews and the agents' folder `.claude/`, whose skills git tracks.
 * When a build mounts no variants (`hasVariants: false`), it also leaves out `pages/_specimens` by its folder path so
 * Tailwind skips `pages/_specimens/[id].astro` without tripping on `[id]` as a glob character class. None of them is a
 * source of the site's styles, and they name classes in prose, in expected values and in a list of the world's
 * interface names (`container`, `table`, `grid`), for which Tailwind would otherwise write rules.
 *
 * Read when the build starts, by the integration in `blume.config.ts`, which hands the paths to Tailwind
 * ({@link leftOutSourcesTransform}).
 *
 * @param projectRoot - The absolute path of the project.
 * @param options - Whether the build mounts specimen pages (`hasVariants`, defaults to `true`).
 * @returns The paths, each absolute and in Vite's form ({@link toVitePath}): folders, files, and a pattern for the
 * test files.
 *
 * @example
 * ```ts
 * sourcesLeftOutOfStyles('/project')
 * // => ['/project/tests', '/project/scripts', '/project/**\/*.test.{ts,tsx}', '/project/CHANGELOG.md', …]
 * ```
 */
export function sourcesLeftOutOfStyles(
  projectRoot: string,
  options: { readonly hasVariants?: boolean } = {},
): string[] {
  const { hasVariants = true } = options
  const paths = [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**', '*.test.{ts,tsx}'),
    ...ROOT_DOCUMENTS.map((document) => join(projectRoot, document)),
    ...CODE_RULE_MODULES.map((module) => join(projectRoot, module)),
    join(projectRoot, INVENTORY_FILE),
    join(projectRoot, NAMETHATUI_RUNS_FILE),
    join(projectRoot, VOCAB_DESIGN_RUNS_FILE),
    join(projectRoot, REVIEWS_FOLDER),
    join(projectRoot, '.claude'),
  ]
  // When no variant is mounted, skip the whole specimen-route folder without naming `[id]` in a glob
  if (!hasVariants) {
    paths.push(join(projectRoot, SPECIMEN_ROUTE_FOLDER))
  }
  return paths.map((path) => toVitePath(path))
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
 * @param onMatch - Optional callback notified with the matched project-relative stylesheet path, so the build can verify
 * that at least one generated style sheet was transformed ({@link assertLeftOutSourcesApplied}).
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
  onMatch?: (stylesheet: string) => void,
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
    if (!stylesheetFiles.has(file)) {
      return undefined
    }
    onMatch?.(file)
    return withSourcesLeftOut(code, sources)
  }
}

/**
 * Verifies that {@link leftOutSourcesTransform} matched at least one of Blume's generated style sheets during a build.
 * Without a match (for example if Vite changed how it spells module ids or Blume renamed its generated stylesheet),
 * every `@source not` line would silently be skipped and Tailwind would emit rules for left-out files.
 *
 * The integration in `blume.config.ts` calls it in `astro:build:done`.
 *
 * @param matched - The project-relative style sheet paths that {@link leftOutSourcesTransform} transformed.
 * @param expected - The style sheet paths the transform was configured to look for.
 * @throws When no expected style sheet was matched during the build.
 *
 * @example
 * ```ts
 * assertLeftOutSourcesApplied(new Set(['.blume/src/generated/app.css']), ['/project/.blume/src/generated/app.css'])
 * ```
 */
export function assertLeftOutSourcesApplied(
  matched: ReadonlySet<string>,
  expected: readonly string[],
): void {
  // A build that transformed none of Blume's generated style sheets dropped every `@source not` line silently
  if (matched.size === 0) {
    throw new Error(
      `leftOutSourcesTransform matched none of Blume's style sheets (${expected.join(', ')}): check how Vite spells module ids and whether Blume renamed its generated CSS.`,
    )
  }
}

/** The project's folder twice, in Vite's form: as the style sheets' paths are given, and as Vite names a module. */
interface ProjectFolders {
  /** The folder as given, from which the style sheets' paths are named. */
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
 * Gives the project's folder twice, in Vite's form ({@link toVitePath}): as given, from which the style sheets'
 * paths are named, and as Vite names a module ({@link realPathAsVite}), from the spelling the disk gives the folder
 * (`realpathSync.native`, the call Vite names its modules with). Taken once by the integration in `blume.config.ts`,
 * for the transform that finds Blume's style sheets ({@link leftOutSourcesTransform}).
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
 * or through its real path as the disk spells it, as Vite names a module once it has resolved the folder's links (a
 * home or a projects folder that is a link) and taken each name's spelling from the disk (a folder given in another
 * letter case or Unicode form than the disk's). A path under neither stays as it is: a package's file elsewhere, a
 * virtual module.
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
