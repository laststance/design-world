/**
 * Every specimen, by the id of the variant it runs: the path of its component under `specimens/`. It is data and
 * imports no component, so that no module of the site names every specimen: each build turns the entries of the
 * variants it shows into the registry the specimen host reads ({@link specimenRegistrySource}), and the specimen of a
 * variant the build leaves out is not in its output.
 *
 * Read when the build starts, by the integration in `blume.config.ts` (through {@link specimenRegistrySource}), and
 * by the specimen route (through {@link SPECIMEN_IDS}) when it lists its pages. A variant shown by the build without
 * an entry here fails the build.
 */
export const SPECIMEN_FILES: Readonly<Record<string, string>> = {
  'drawer--overlay': 'drawer/Overlay.tsx',
  'drawer--push': 'drawer/Push.tsx',
  'drawer--inline': 'drawer/Inline.tsx',
  'modal--confirm': 'modal/Confirmation.tsx',
}

/** The ids of every variant that has a specimen, for the route to check the build's variants against. */
export const SPECIMEN_IDS: readonly string[] = Object.keys(SPECIMEN_FILES)
