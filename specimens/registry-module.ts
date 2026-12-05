import {
  isStaticSpecimen,
  specimenFile,
  specimenFileOfPiece,
} from '../lib/catalog.ts'
import type { ExhibitionPiece, Variant } from '../lib/catalog.ts'

/**
 * The id the specimen host imports its registry by. No file has it: the integration in `blume.config.ts` serves it
 * to Vite, with the text {@link specimenRegistrySource} builds for the build that runs.
 */
export const SPECIMEN_REGISTRY_MODULE = 'virtual:design-world/specimen-registry'

/**
 * The id the exhibition piece host imports its registry by. No file has it: the integration in `blume.config.ts`
 * serves it to Vite, with the text {@link pieceRegistrySource} builds for the build that runs.
 */
export const PIECE_REGISTRY_MODULE = 'virtual:design-world/piece-registry'

/** The module that turns a fragment of markup into a specimen the host can run, from the project's folder. */
const STATIC_SPECIMEN_MODULE = 'specimens/StaticSpecimen.tsx'

/**
 * Builds the source text of the registry the specimen host imports ({@link SPECIMEN_REGISTRY_MODULE}): `SPECIMENS`,
 * with one lazily loaded component per variant, from the file each variant names (`specimen`). A React specimen
 * (`.tsx`) is loaded as the component it exports; a static one (`.html`) is loaded as text and wrapped
 * ({@link staticSpecimen}). The bundler makes a chunk of each, so a specimen page loads its own specimen and no other.
 *
 * The integration in `blume.config.ts` calls it when Vite loads the module, with the catalog's variants: no list of
 * specimens is kept by hand.
 *
 * @param variants - Every variant: its id and the file it names.
 * @param projectRoot - The absolute path of the project, without a trailing slash. Astro's root is Blume's runtime
 * folder, so the module names each file by its absolute path.
 * @returns The module's text: one entry per variant, or an empty registry when there is none.
 *
 * @example
 * ```ts
 * specimenRegistrySource([{ id: 'drawer--push', specimen: 'drawer/Push.tsx' }], '/project')
 * // => 'import { lazy } from "react"\n\nexport const SPECIMENS = {\n  "drawer--push": lazy(() => import("/project/specimens/drawer/Push.tsx")),\n}\n'
 * specimenRegistrySource([], '/project') // => 'export const SPECIMENS = {}\n'
 * ```
 */
export function specimenRegistrySource(
  variants: readonly Pick<Variant, 'id' | 'specimen'>[],
  projectRoot: string,
): string {
  // With nothing to load, the module imports nothing either
  if (variants.length === 0) {
    return 'export const SPECIMENS = {}\n'
  }
  const hasStaticSpecimen = variants.some(isStaticSpecimen)
  const entries = variants.map((variant) => {
    const path = `${projectRoot}/${specimenFile(variant)}`
    const loading = isStaticSpecimen(variant)
      ? // The fragment's text, as Vite gives a file asked for with ?raw, made a component
        `import(${JSON.stringify(`${path}?raw`)}).then((fragment) => ({ default: staticSpecimen(fragment.default) }))`
      : `import(${JSON.stringify(path)})`
    return `  ${JSON.stringify(variant.id)}: lazy(() => ${loading}),`
  })
  return [
    'import { lazy } from "react"',
    // Only a build with a static specimen loads what wraps one
    ...(hasStaticSpecimen
      ? [
          `import { staticSpecimen } from ${JSON.stringify(`${projectRoot}/${STATIC_SPECIMEN_MODULE}`)}`,
        ]
      : []),
    '',
    'export const SPECIMENS = {',
    ...entries,
    '}',
    '',
  ].join('\n')
}

/**
 * Builds the source text of the registry the exhibition piece host imports ({@link PIECE_REGISTRY_MODULE}): `PIECES`,
 * with one lazily loaded component per piece, from the file each piece names (`specimen`). The bundler makes a chunk of
 * each, so an exhibition's page loads the code of its own pieces and no other's.
 *
 * The integration in `blume.config.ts` calls it when Vite loads the module, with the pieces of the catalog's
 * exhibitions: no list of pieces is kept by hand.
 *
 * @param pieces - Every piece of every exhibition: its id and the file it names.
 * @param projectRoot - The absolute path of the project, without a trailing slash. Astro's root is Blume's runtime
 * folder, so the module names each file by its absolute path.
 * @returns The module's text: one entry per piece, or an empty registry when there is none.
 *
 * @example
 * ```ts
 * pieceRegistrySource([{ id: 'easing--curves', specimen: 'exhibitions/easing/Curves.tsx' }], '/project')
 * // => 'import { lazy } from "react"\n\nexport const PIECES = {\n  "easing--curves": lazy(() => import("/project/specimens/exhibitions/easing/Curves.tsx")),\n}\n'
 * pieceRegistrySource([], '/project') // => 'export const PIECES = {}\n'
 * ```
 */
export function pieceRegistrySource(
  pieces: readonly Pick<ExhibitionPiece, 'id' | 'specimen'>[],
  projectRoot: string,
): string {
  // With nothing to load, the module imports nothing either
  if (pieces.length === 0) {
    return 'export const PIECES = {}\n'
  }
  const entries = pieces.map(
    (piece) =>
      `  ${JSON.stringify(piece.id)}: lazy(() => import(${JSON.stringify(`${projectRoot}/${specimenFileOfPiece(piece)}`)})),`,
  )
  return [
    'import { lazy } from "react"',
    '',
    'export const PIECES = {',
    ...entries,
    '}',
    '',
  ].join('\n')
}
