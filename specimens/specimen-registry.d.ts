// The registry the specimen host imports has no file: the integration in blume.config.ts serves it to Vite for each
// build, with the text specimenRegistrySource (specimens/registry-module.ts) builds from the variants' files.
// This declares its type, for tsc and astro check.
declare module 'virtual:design-world/piece-registry' {
  import type { ComponentType, LazyExoticComponent } from 'react'

  /** Every exhibition piece, by its id; each loads as a chunk of its own when it first renders. */
  export const PIECES: Readonly<
    Record<string, LazyExoticComponent<ComponentType>>
  >
}

declare module 'virtual:design-world/specimen-registry' {
  import type { ComponentType, LazyExoticComponent } from 'react'

  import type { SpecimenProps } from './specimen-state.ts'

  /** Every specimen, by its variant's id; each loads as a chunk of its own when it first renders. */
  export const SPECIMENS: Readonly<
    Record<string, LazyExoticComponent<ComponentType<SpecimenProps>>>
  >
}
