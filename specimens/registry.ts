import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

import type { SpecimenProps } from './specimen-state.ts'

/** A specimen as the registry holds it: a component that loads as a chunk of its own the first time it renders. */
type LazySpecimen = LazyExoticComponent<ComponentType<SpecimenProps>>

/**
 * Every specimen, by the id of the variant it runs. Astro cannot hydrate a component chosen by a dynamic tag, so the
 * specimen route renders one host island ({@link SpecimenHost}) with the variant's id, and the host takes the
 * component from here: each import is lazy, so a specimen page loads its own specimen and no other.
 *
 * Read by the specimen host when it renders, and by the specimen route (through {@link SPECIMEN_IDS}) when it lists
 * its pages. A variant shown by the build without an entry here fails the build.
 */
export const SPECIMENS: Readonly<Record<string, LazySpecimen>> = {
  'drawer--overlay': lazy(async () => import('./drawer/Overlay.tsx')),
  'drawer--push': lazy(async () => import('./drawer/Push.tsx')),
  'drawer--inline': lazy(async () => import('./drawer/Inline.tsx')),
  'modal--confirm': lazy(async () => import('./modal/Confirmation.tsx')),
}

/** The ids of every variant that has a specimen, for the route to check the build's variants against. */
export const SPECIMEN_IDS: readonly string[] = Object.keys(SPECIMENS)
