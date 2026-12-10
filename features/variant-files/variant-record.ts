import {
  absoluteAddress,
  entryOnVariantAddress,
  shownVariants,
  specimenAddress,
  variantDataAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, StillSize, Variant } from '../../lib/catalog.ts'

/** The shape version carried by every variant JSON file and the variants index JSON file. */
export const VARIANT_RECORD_VERSION = 1

/** What a variant kept from a trial says of the trial's choice: the one the product took, another one, or no record. */
export type TrialChoice =
  | 'Chosen in the product'
  | 'Not chosen in the product'
  | 'No choice was recorded'

/**
 * Says what a variant's copies tell of the trial it was kept from: whether the product chose it, and that no choice was
 * recorded where the trial's record names none, so that an agent reading one variant alone learns it and none is
 * invented.
 *
 * The variant's JSON file ({@link variantRecord}), the entry's Markdown copy (`entry-markdown.ts`) and the stage's mark
 * on the chosen tab (`first-screen-view.ts`) call it, so that the three say the same.
 *
 * @param variant - The variant: where it came from and, for a trial, whether it was chosen.
 * @returns The words, or `null` for a variant that came from no trial and so was never up for a choice.
 *
 * @example
 * ```ts
 * trialChoiceOf({ origin: 'trial', chosen: true }) // => 'Chosen in the product'
 * trialChoiceOf({ origin: 'trial' }) // => 'No choice was recorded'
 * trialChoiceOf({ origin: 'original' }) // => null
 * ```
 */
export function trialChoiceOf(
  variant: Pick<Variant, 'origin' | 'chosen'>,
): TrialChoice | null {
  // Only a variant kept from a trial was ever up for a choice
  if (variant.origin !== 'trial') {
    return null
  }
  // A trial whose record names no choice says so: none is invented
  if (variant.chosen === undefined) {
    return 'No choice was recorded'
  }
  return variant.chosen ? 'Chosen in the product' : 'Not chosen in the product'
}

/** A variant as its JSON file gives it to an agent: its schema version, what it is, what its entry is used for, its entry's checks and its addresses. */
interface VariantRecord {
  /** The schema version of this JSON shape, so agents can tell a change from an older file. */
  readonly version: typeof VARIANT_RECORD_VERSION
  readonly id: string
  /** The id of the variant's entry. */
  readonly entry: string
  readonly title: string
  readonly origin: Variant['origin']
  readonly credit: string
  readonly keptBecause: string
  /** For a variant kept from a trial, whether the product chose it ({@link trialChoiceOf}); `null` for any other. */
  readonly choice: TrialChoice | null
  /** What the variant's entry is used for. */
  readonly usedFor: string
  readonly platform: Variant['platform']
  /** The entry's checks, which hold for every variant. */
  readonly checks: readonly string[]
  /** The entry's page showing this variant. */
  readonly address: string
  /** The variant's own page, where it runs alone. */
  readonly specimenAddress: string
}

/** One entry in the variants JSON index (`/variants.json`): the variant's identity, entry and addresses. */
interface VariantIndexItem {
  readonly id: string
  /** The id of the variant's entry. */
  readonly entry: string
  readonly title: string
  readonly origin: Variant['origin']
  readonly platform: Variant['platform']
  /** The address of this variant's JSON file (`/variants/<id>.json`). */
  readonly dataAddress: string
  /** The entry's page showing this variant. */
  readonly address: string
  /** The variant's own page, where it runs alone. */
  readonly specimenAddress: string
}

/** The index of every variant a build shows (`/variants.json`), versioned like each variant's own record. */
interface VariantIndexRecord {
  /** The schema version of this JSON shape, matching {@link VARIANT_RECORD_VERSION}. */
  readonly version: typeof VARIANT_RECORD_VERSION
  /** Every shown variant of the build, in catalog order. */
  readonly variants: readonly VariantIndexItem[]
}

/** A variant and its entry, as the JSON route's and the still route's pages carry them. */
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
    version: VARIANT_RECORD_VERSION,
    id: variant.id,
    entry: entry.id,
    title: variant.title,
    origin: variant.origin,
    credit: variant.credit,
    keptBecause: variant.keptBecause,
    choice: trialChoiceOf(variant),
    usedFor: entry.usedFor,
    platform: variant.platform,
    checks: entry.checks,
    address: absoluteAddress(entryOnVariantAddress(entry, variant.id), siteUrl),
    specimenAddress: absoluteAddress(specimenAddress(variant.id), siteUrl),
  }
}

/**
 * Builds the index of every shown variant in the build (`/variants.json`), with each variant's id, entry id, title,
 * origin, platform and addresses made absolute once the site has a base address.
 *
 * The variants index JSON route (`variants-index-endpoint.ts`) calls it at build time with Astro's `site`.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The versioned index of shown variants.
 *
 * @example
 * ```ts
 * variantIndexRecord(catalog, null).variants[0]?.dataAddress // => '/variants/drawer--overlay.json'
 * ```
 */
export function variantIndexRecord(
  catalog: Catalog,
  siteUrl: string | null | undefined,
): VariantIndexRecord {
  return {
    version: VARIANT_RECORD_VERSION,
    variants: shownVariants(catalog).map(({ entry, variant }) => ({
      id: variant.id,
      entry: entry.id,
      title: variant.title,
      origin: variant.origin,
      platform: variant.platform,
      dataAddress: absoluteAddress(variantDataAddress(variant.id), siteUrl),
      address: absoluteAddress(
        entryOnVariantAddress(entry, variant.id),
        siteUrl,
      ),
      specimenAddress: absoluteAddress(specimenAddress(variant.id), siteUrl),
    })),
  }
}

/** One still as the still route's page carries it: the variant and which of its stills. */
export interface StillPath {
  readonly params: { readonly id: string }
  readonly props: { readonly variant: Variant; readonly size: StillSize }
}

/**
 * Lists the pages of the JSON route: one per variant, and none for an id no variant has.
 *
 * The JSON route returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @returns One path per variant, with the variant and its entry.
 *
 * @example
 * ```ts
 * variantRecordPaths(catalog).map((path) => path.params.id)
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
 * Lists the pages of the still route: one per still beside the variants' files (the one at the variant's window, and
 * the narrow one, whose id ends in `.narrow`). A variant without a still gets no file: stills are optional.
 *
 * The still route returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @returns One path per still.
 *
 * @example
 * ```ts
 * stillPaths(catalog).map((path) => path.params.id)
 * // => ['drawer--overlay', 'drawer--overlay.narrow', 'drawer--push', …]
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
