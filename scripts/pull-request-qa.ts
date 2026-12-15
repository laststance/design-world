import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

/**
 * The folders whose files are what a page shows; a file in one of them changes the pages. `scripts/patches/` holds the
 * patches of Blume, Astro, its React renderer and Base UI, which change the search dialog, the page tree, the social
 * cards and the hover of every page (#545).
 */
const FOLDERS_THAT_SHOW = [
  'components/',
  'features/',
  'specimens/',
  'pages/',
  'content/',
  'variants/',
  'scripts/patches/',
]

/** The files at the root that shape every page: the theme, the registry of the site's tags and the site's configuration. */
const ROOT_FILES_THAT_SHOW = ['theme.css', 'components.ts', 'blume.config.ts']

/** A unit test: it renders no page, whatever folder it stands in. */
const UNIT_TEST = /\.test\.tsx?$/u

/**
 * What a module imports from a file next to it or above it: `from './x.ts'`, `import './x.css'` and
 * `import('./x.ts')`.
 */
const RELATIVE_IMPORT =
  /(?:\bfrom|\bimport)\s*\(?\s*['"](?<specifier>\.{1,2}\/[^'"]+)['"]/gu

/** The kinds of file that hold imports. */
const CODE_FILE = /\.(?:astro|tsx?|mjs)$/u

/**
 * Lists the paths a module imports, resolved from the project's root, that name a file of `lib/`.
 *
 * @param file - The importing file's path from the project's root.
 * @param text - Its text.
 * @param exists - Whether a path from the project's root is a file.
 * @returns The paths of the files of `lib/` it imports, each as a file that exists.
 *
 * @example
 * ```ts
 * libImportsOf('features/a/A.astro', "import { x } from '../../lib/catalog.ts'", () => true) // => ['lib/catalog.ts']
 * ```
 */
export function libImportsOf(
  file: string,
  text: string,
  exists: (path: string) => boolean,
): string[] {
  return [...text.matchAll(RELATIVE_IMPORT)].flatMap((match) => {
    const specifier = match.groups?.specifier ?? ''
    // A module may name a `.ts` file with `.js`, as TypeScript lets it
    const resolved = posix
      .normalize(posix.join(posix.dirname(file), specifier))
      .replace(/\.js$/u, '.ts')
    return resolved.startsWith('lib/') &&
      CODE_FILE.test(resolved) &&
      !UNIT_TEST.test(resolved) &&
      exists(resolved)
      ? [resolved]
      : []
  })
}

/**
 * Lists the files of a folder and under it that hold code a page is made from, as paths from the project's root.
 *
 * @param projectRoot - The project's folder.
 * @param folder - The folder, from the root.
 * @returns The files that are code and no unit test.
 */
function codeFilesUnder(projectRoot: string, folder: string): string[] {
  const path = join(projectRoot, folder)
  return existsSync(path)
    ? readdirSync(path, { recursive: true, encoding: 'utf8' })
        .map((file) => posix.join(folder, file))
        .filter((file) => CODE_FILE.test(file) && !UNIT_TEST.test(file))
    : []
}

/**
 * Finds the files of `lib/` that a page is rendered from: the ones that the components, the features, the pages, the
 * specimens and the site's configuration import, and the ones those import in turn.
 *
 * {@link changesWhatAPageShows} asks it, so that a change to such a file asks for the design review. Read from
 * the code each time, so that a new file of `lib/` is counted from the commit that imports it.
 *
 * @param projectRoot - The project's folder.
 * @returns The paths from the project's root.
 *
 * @example
 * ```ts
 * pageRenderingLibFiles('.').has('lib/catalog.ts') // => true
 * ```
 */
export function pageRenderingLibFiles(projectRoot: string): Set<string> {
  const exists = (path: string): boolean => existsSync(join(projectRoot, path))
  const roots = [
    ...['components', 'features', 'pages', 'specimens'].flatMap((folder) =>
      codeFilesUnder(projectRoot, folder),
    ),
    ...ROOT_FILES_THAT_SHOW.filter(
      (file) => CODE_FILE.test(file) && exists(file),
    ),
  ]
  const found = new Set<string>()
  const queue = [...roots]
  // Each file is read once, and a file of lib/ it imports is read in its turn
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const text = readFileSync(join(projectRoot, file), 'utf8')
    // Each file of lib/ the file imports is followed once
    for (const imported of libImportsOf(file, text, exists)) {
      // A file already found has had its imports followed
      if (!found.has(imported)) {
        found.add(imported)
        queue.push(imported)
      }
    }
  }
  return found
}

/**
 * Says whether a change changes what a page shows: the theme, a component, a feature, a specimen, a page, the content,
 * a variant, a patch of a package the site is built with, or a file of `lib/` that a page is rendered from. A unit test
 * shows nothing, wherever it stands. It is the rule of the PR cycle's chain (`PR_CYCLE.md`): a change that shows runs
 * `/plan-design-review` and `/design-review`, on a local build.
 *
 * The plan of a review ({@link reviewPlan} of `page-plan.ts`, `pnpm qa:plan`) asks it of each changed file.
 *
 * @param changedFiles - The pull request's files, as paths from the project's root.
 * @param renderingLibFiles - The files of `lib/` a page is rendered from ({@link pageRenderingLibFiles}).
 * @returns Whether any changed file is one that shows.
 *
 * @example
 * ```ts
 * changesWhatAPageShows(['theme.css'], new Set()) // => true
 * changesWhatAPageShows(['README.md', 'lib/catalog.test.ts'], new Set(['lib/catalog.ts'])) // => false
 * ```
 */
export function changesWhatAPageShows(
  changedFiles: readonly string[],
  renderingLibFiles: ReadonlySet<string>,
): boolean {
  return changedFiles.some(
    (file) =>
      !UNIT_TEST.test(file) &&
      (ROOT_FILES_THAT_SHOW.includes(file) ||
        FOLDERS_THAT_SHOW.some((folder) => file.startsWith(folder)) ||
        renderingLibFiles.has(file)),
  )
}
