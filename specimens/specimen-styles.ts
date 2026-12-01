import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

import { SPECIMEN_FILES } from './registry.ts'

/**
 * The files of `specimens/` that the specimen route loads by itself: its island, its document and the list of its
 * pages. The files of its specimens are reached from them and from the shown variants' specimens.
 */
const ROUTE_FILES = [
  'SpecimenHost.tsx',
  'SpecimenDocument.astro',
  'specimen-pages.ts',
]

/** The path of a module that a file names from its own folder, in an `import` or an `export … from`. */
const RELATIVE_MODULE = /(?<=\b(?:from|import)\s*['"])\.{1,2}\/[^'"]+(?=['"])/gu

/**
 * Lists the modules a file names by their paths from its own folder.
 *
 * @param file - The file's absolute path.
 * @returns The absolute paths of the modules it names.
 */
function modulesNamedBy(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(RELATIVE_MODULE)].map(
    ([path]) => resolve(dirname(file), path),
  )
}

/**
 * Gives the files of `specimens/` reached from some of them, through the modules each names.
 *
 * @param files - The files reached last, inside `specimens/` or not.
 * @param specimensFolder - The absolute path of `specimens/`.
 * @param reached - The files reached before them.
 * @returns Every file of `specimens/` reached.
 */
function reachedFrom(
  files: readonly string[],
  specimensFolder: string,
  reached: ReadonlySet<string>,
): ReadonlySet<string> {
  const fresh = [
    ...new Set(
      files.filter(
        (file) =>
          file.startsWith(`${specimensFolder}${sep}`) && !reached.has(file),
      ),
    ),
  ]
  // Nothing new is reached: every file in use is known
  if (fresh.length === 0) {
    return reached
  }
  return reachedFrom(
    fresh.flatMap(modulesNamedBy),
    specimensFolder,
    new Set([...reached, ...fresh]),
  )
}

/**
 * Lists the files of `specimens/` a build runs: when it shows a variant, the specimen route's own files and the shown
 * variants' specimens, with every file of `specimens/` they name, however deep; when it shows none, nothing, since it
 * has no specimen route.
 *
 * @param specimensFolder - The absolute path of `specimens/`.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @returns The absolute paths of those files.
 */
function specimenFilesInUse(
  specimensFolder: string,
  shownVariantIds: readonly string[],
): ReadonlySet<string> {
  const shownSpecimens = shownVariantIds.flatMap((variantId) => {
    const file = SPECIMEN_FILES[variantId]
    // A shown variant without a specimen runs none (the specimen route fails the build on it)
    return file === undefined ? [] : [file]
  })
  // A build that shows no variant has no specimen route, and runs nothing of specimens/
  if (shownSpecimens.length === 0) {
    return new Set()
  }
  return reachedFrom(
    [...ROUTE_FILES, ...shownSpecimens].map((file) =>
      join(specimensFolder, file),
    ),
    specimensFolder,
    new Set(),
  )
}

/**
 * Lists the paths a build's style sheets must not read for classes, beside what Blume has them read (the whole
 * project): the tests, the scripts and every test file, none of them a source of the site's styles (the production
 * tests name each specimen's classes), and each file of `specimens/` the build runs none of
 * ({@link specimenFilesInUse}). Tailwind would otherwise write a rule for a class that only the specimen of a variant
 * the build leaves out asks for.
 *
 * Read when the build starts, by the integration in `blume.config.ts`, which hands the paths to Tailwind
 * ({@link withSourcesLeftOut}).
 *
 * @param projectRoot - The absolute path of the project.
 * @param shownVariantIds - The ids of the variants the build shows.
 * @returns The paths, each absolute: folders, files, and a pattern for the test files.
 *
 * @example
 * ```ts
 * sourcesLeftOutOfStyles('/project', ['drawer--overlay'])
 * // => ['/project/tests', '/project/scripts', '/project/**\/*.test.{ts,tsx}', '/project/specimens/drawer/Inline.tsx', …]
 * sourcesLeftOutOfStyles('/project', []) // => […, every file of /project/specimens]
 * ```
 */
export function sourcesLeftOutOfStyles(
  projectRoot: string,
  shownVariantIds: readonly string[],
): string[] {
  const specimensFolder = join(projectRoot, 'specimens')
  const inUse = specimenFilesInUse(specimensFolder, shownVariantIds)
  // Every file under specimens/, by its absolute path; its folders are no source
  const specimenFiles = readdirSync(specimensFolder, {
    recursive: true,
    encoding: 'utf8',
  })
    .map((path) => join(specimensFolder, path))
    .filter((path) => statSync(path).isFile())
  return [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**', '*.test.{ts,tsx}'),
    ...specimenFiles.filter((file) => !inUse.has(file)).toSorted(),
  ]
}

/**
 * Gives a style sheet that Tailwind reads with an `@source not` for each path a build leaves out of its styles
 * ({@link sourcesLeftOutOfStyles}): Tailwind then writes no rule for a class that only those paths name.
 *
 * The integration in `blume.config.ts` calls it for the two style sheets Blume generates (the site's and the
 * specimens'), as Vite loads them and before Tailwind's own transform reads them; Blume's files stay as they are.
 *
 * @param stylesheet - The style sheet's text.
 * @param sources - The paths to leave out.
 * @returns The style sheet with a line for each path at its end.
 *
 * @example
 * ```ts
 * withSourcesLeftOut('@import "tailwindcss";\n', ['/project/tests'])
 * // => '@import "tailwindcss";\n@source not "/project/tests";\n'
 * ```
 */
export function withSourcesLeftOut(
  stylesheet: string,
  sources: readonly string[],
): string {
  return [
    stylesheet.trimEnd(),
    ...sources.map((source) => `@source not ${JSON.stringify(source)};`),
    '',
  ].join('\n')
}
