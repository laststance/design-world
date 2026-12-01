// The registry the specimen host imports has no file: the integration in blume.config.ts serves it to Vite for each
// build, with the text specimenRegistrySource (specimens/registry-module.ts) builds from the variants the build shows.
// This declares its type, for tsc and astro check.
declare module 'virtual:design-world/specimen-registry' {
  import type { ComponentType, LazyExoticComponent } from 'react'

  import type { SpecimenProps } from './specimen-state.ts'

  /** Every specimen this build shows, by its variant's id; each loads as a chunk of its own when it first renders. */
  export const SPECIMENS: Readonly<
    Record<string, LazyExoticComponent<ComponentType<SpecimenProps>>>
  >
}
