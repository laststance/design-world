import { SPECIMEN_FILES } from '../lib/specimen-files.ts'

/**
 * The id the specimen host imports its registry by. No file has it: the integration in `blume.config.ts` serves it
 * to Vite, with the text {@link specimenRegistrySource} builds for the build that runs.
 */
export const SPECIMEN_REGISTRY_MODULE = 'virtual:design-world/specimen-registry'

/**
 * Builds the source text of the registry the specimen host imports ({@link SPECIMEN_REGISTRY_MODULE}): `SPECIMENS`,
 * with one lazily loaded component per variant the build shows and none for the others. The bundler makes a chunk
 * of each specimen the text imports and of no other, so a build that leaves a variant out holds none of its code.
 *
 * The integration in `blume.config.ts` calls it when Vite loads the module, with the variants the catalog shows.
 *
 * @param shownVariantIds - The ids of the variants the build shows.
 * @param specimensFolder - The absolute path of the `specimens/` folder, without a trailing slash. Astro's root is
 * Blume's runtime folder, so the module names each component by its absolute path.
 * @returns The module's text: one entry per shown variant with a specimen, or an empty registry when the build shows
 * none. A shown variant without a specimen gets no entry; the specimen route fails the build on it.
 *
 * @example
 * ```ts
 * specimenRegistrySource(['drawer--push'], '/project/specimens')
 * // => 'import { lazy } from "react"\n\nexport const SPECIMENS = {\n  "drawer--push": lazy(() => import("/project/specimens/drawer/Push.tsx")),\n}\n'
 * specimenRegistrySource([], '/project/specimens') // => 'export const SPECIMENS = {}\n'
 * ```
 */
export function specimenRegistrySource(
  shownVariantIds: readonly string[],
  specimensFolder: string,
): string {
  const entries = shownVariantIds.flatMap((variantId) => {
    const file = SPECIMEN_FILES[variantId]
    // A variant without a specimen gets no entry: the specimen route fails the build on it, naming the variant's file
    if (file === undefined) {
      return []
    }
    const path = JSON.stringify(`${specimensFolder}/${file}`)
    return [`  ${JSON.stringify(variantId)}: lazy(() => import(${path})),`]
  })
  // With nothing to load, the module imports nothing either
  if (entries.length === 0) {
    return 'export const SPECIMENS = {}\n'
  }
  return [
    'import { lazy } from "react"',
    '',
    'export const SPECIMENS = {',
    ...entries,
    '}',
    '',
  ].join('\n')
}
