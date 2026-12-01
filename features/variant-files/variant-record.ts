import {
  absoluteAddress,
  entryOnVariantAddress,
  shownVariants,
  specimenAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, StillSize, Variant } from '../../lib/catalog.ts'
import { narrowWindowOf } from '../../lib/specimen-window.ts'

/** A variant as its JSON file gives it to an agent: what it is, its Prompt, its entry's checks and its addresses. */
interface VariantRecord {
  readonly id: string
  /** The id of the variant's entry. */
  readonly entry: string
  readonly title: string
  readonly origin: Variant['origin']
  readonly credit: string
  readonly keptBecause: string
  /** The variant's Prompt. */
  readonly prompt: string
  readonly platform: Variant['platform']
  /** The entry's checks, which hold for every variant. */
  readonly checks: readonly string[]
  /** The entry's page showing this variant. */
  readonly address: string
  /** The variant's own page, where it runs alone. */
  readonly specimenAddress: string
}

/** A shown variant and its entry, as the JSON route's and the still route's pages carry them. */
interface VariantFilePath {
  readonly params: { readonly id: string }
  readonly props: { readonly entry: Entry; readonly variant: Variant }
}

/**
 * Builds the record a variant's JSON file holds, with addresses made absolute once the site has a base address.
 *
 * The JSON route calls it for each page it writes, with the site's address from Astro.
 *
 * @param entry - The variant's entry.
 * @param variant - The variant.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The record.
 *
 * @example
 * ```ts
 * variantRecord(drawer, push, null).address // => '/atlas/components/drawer?variant=drawer--push'
 * ```
 */
export function variantRecord(
  entry: Entry,
  variant: Variant,
  siteUrl: string | null | undefined,
): VariantRecord {
  return {
    id: variant.id,
    entry: entry.id,
    title: variant.title,
    origin: variant.origin,
    credit: variant.credit,
    keptBecause: variant.keptBecause,
    prompt: variant.prompt,
    platform: variant.platform,
    checks: entry.checks,
    address: absoluteAddress(entryOnVariantAddress(entry, variant.id), siteUrl),
    specimenAddress: absoluteAddress(specimenAddress(variant.id), siteUrl),
  }
}

/** One still as the still route's page carries it: the variant and which of its stills. */
export interface StillPath {
  readonly params: { readonly id: string }
  readonly props: { readonly variant: Variant; readonly size: StillSize }
}

/**
 * Lists the pages of the JSON route: one per variant this build shows, so that a draft has no JSON file in the
 * production build and an id outside the list has none at all.
 *
 * The JSON route returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog, which decides what this build shows.
 * @returns One path per shown variant, with the variant and its entry.
 *
 * @example
 * ```ts
 * variantRecordPaths(reviewCatalog).map((path) => path.params.id)
 * // => ['drawer--overlay', 'drawer--push', 'drawer--inline', 'modal--confirm']
 * ```
 */
export function variantRecordPaths(catalog: Catalog): VariantFilePath[] {
  return shownVariants(catalog).map(({ entry, variant }) => ({
    params: { id: variant.id },
    props: { entry, variant },
  }))
}

/**
 * Lists the pages of the still route: one per still beside the files of the variants this build shows (the one at the
 * variant's window, and the narrow one, whose id ends in `.narrow`), so that the production build holds no still of a
 * draft. A still that is missing gets no file; the stills guard test fails on it.
 *
 * The still route returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog, which decides what this build shows.
 * @returns One path per still of the shown variants.
 *
 * @example
 * ```ts
 * stillPaths(reviewCatalog).map((path) => path.params.id)
 * // => ['drawer--overlay', 'drawer--overlay.narrow', 'drawer--push', …]
 * stillPaths(productionCatalogOfDrafts) // => []
 * ```
 */
export function stillPaths(catalog: Catalog): StillPath[] {
  return variantRecordPaths(catalog).flatMap(({ params, props }) => {
    const { variant } = props
    const atWindow: StillPath[] = variant.hasStill
      ? [{ params, props: { variant, size: 'window' } }]
      : []
    const atPhone: StillPath[] = variant.hasNarrowStill
      ? [
          {
            params: { id: `${params.id}.narrow` },
            props: { variant, size: 'narrow' },
          },
        ]
      : []
    return [...atWindow, ...atPhone]
  })
}

/**
 * Lists the shown variants that miss a still, so that a test can fail on them by name: every variant has one at its
 * own window, and one for a phone's stage unless its own window is a phone's.
 *
 * The stills guard test calls it with the review build's catalog.
 *
 * @param catalog - The catalog.
 * @returns The files of the shown variants that have not both of their stills beside them.
 *
 * @example
 * ```ts
 * variantsWithoutStill(reviewCatalog) // => [] once every still is taken
 * ```
 */
export function variantsWithoutStill(catalog: Catalog): string[] {
  return shownVariants(catalog)
    .filter(({ variant }) => {
      const needsNarrowStill = narrowWindowOf(variant.platform) !== null
      return !variant.hasStill || (needsNarrowStill && !variant.hasNarrowStill)
    })
    .map(({ variant }) => variant.file)
}

/**
 * Lists the shown variants whose accessibility tree is not committed, which the stage's "Accessibility tree" button
 * could not show.
 *
 * The stills guard test calls it with the review build's catalog.
 *
 * @param catalog - The catalog.
 * @returns The files of the shown variants that have no `.aria.yml` beside them.
 *
 * @example
 * ```ts
 * variantsWithoutAccessibilityTree(reviewCatalog) // => [] once every tree is recorded
 * ```
 */
export function variantsWithoutAccessibilityTree(catalog: Catalog): string[] {
  return shownVariants(catalog)
    .filter(({ variant }) => variant.accessibilityTree === null)
    .map(({ variant }) => variant.file)
}
