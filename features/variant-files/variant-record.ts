import {
  absoluteAddress,
  entryOnVariantAddress,
  shownVariants,
  specimenAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'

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
 * Lists the pages of the still route: one per variant this build shows that has a still beside its file, so that the
 * production build holds no still of a draft. A shown variant without a still gets no file; the stills guard test
 * fails on it.
 *
 * The still route returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog, which decides what this build shows.
 * @returns One path per shown variant with a still.
 *
 * @example
 * ```ts
 * stillPaths(productionCatalogOfDrafts) // => []
 * ```
 */
export function stillPaths(catalog: Catalog): VariantFilePath[] {
  return variantRecordPaths(catalog).filter(
    (path) => path.props.variant.hasStill,
  )
}

/**
 * Lists the shown variants that have no still, so that a test can fail on them by name.
 *
 * The stills guard test calls it with the review build's catalog.
 *
 * @param catalog - The catalog.
 * @returns The files of the shown variants that have no still beside them.
 *
 * @example
 * ```ts
 * variantsWithoutStill(reviewCatalog) // => [] once every still is taken
 * ```
 */
export function variantsWithoutStill(catalog: Catalog): string[] {
  return shownVariants(catalog)
    .filter(({ variant }) => !variant.hasStill)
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
