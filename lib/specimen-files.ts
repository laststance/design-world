/**
 * Every specimen, by the id of the variant it runs: the path of its component under `specimens/`. It is data and
 * imports no component, so that no module of the site names every specimen: each build turns the entries of the
 * variants it shows into the registry the specimen host reads, and the specimen of a variant the build leaves out is
 * not in its output.
 *
 * It lives here, below every other folder, because readers that never meet need it: the build (the integration in
 * `blume.config.ts`, through {@link specimenRegistrySource}, and the styles' scan), the specimen route (through
 * {@link SPECIMEN_IDS}, when it lists its pages), and the catalog, which reads a variant's own code to see whether it
 * is still what the owner reviewed. A variant shown by the build without an entry here fails the build.
 */
export const SPECIMEN_FILES: Readonly<Record<string, string>> = {
  'drawer--overlay': 'drawer/Overlay.tsx',
  'drawer--push': 'drawer/Push.tsx',
  'drawer--inline': 'drawer/Inline.tsx',
  'modal--confirm': 'modal/Confirmation.tsx',
}

/** The ids of every variant that has a specimen, for the route to check the build's variants against. */
export const SPECIMEN_IDS: readonly string[] = Object.keys(SPECIMEN_FILES)
