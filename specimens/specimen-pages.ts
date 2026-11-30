import { shownVariants, stillAddress } from '../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../lib/catalog.ts'
import { SITE_NAME } from '../lib/site.ts'
import { specimenWindowOf } from '../lib/specimen-window.ts'
import type { SpecimenWindow } from '../lib/specimen-window.ts'

/** What a specimen page needs to render, worked out when the route lists its pages. */
export interface SpecimenPage {
  /** The variant the page runs. */
  readonly variantId: string
  /** The state the variant's specimen starts in. */
  readonly stillState: string
  /** The document's title. */
  readonly title: string
  /** What stands in for a specimen whose script has not come: the variant's picture, or `null` while it has none. */
  readonly still: {
    readonly address: string
    readonly description: string
    readonly window: SpecimenWindow
  } | null
}

/** One page the specimen route builds, in the shape Astro's `getStaticPaths` takes. */
interface SpecimenPagePath {
  readonly params: { readonly id: string }
  readonly props: { readonly page: SpecimenPage }
}

/**
 * Works out the picture that stands in for a specimen.
 *
 * @param entry - The variant's entry.
 * @param variant - The variant.
 * @returns The picture, or `null` for a variant that has none yet.
 */
function stillOf(entry: Entry, variant: Variant): SpecimenPage['still'] {
  return variant.hasStill
    ? {
        address: stillAddress(variant.id),
        description: `${entry.title}, the ${variant.title} variant, in its ${variant.stillState} state`,
        window: specimenWindowOf(variant.platform),
      }
    : null
}

/**
 * Lists the specimen pages a build has: one per variant the build shows, so that a draft's page is absent from the
 * production build, and none for any other id.
 *
 * The specimen route (`pages/_specimens/[id].astro`) returns it from `getStaticPaths`, with the catalog and the
 * registry's ids.
 *
 * @param catalog - The catalog, which decides what this build shows.
 * @param specimenIds - The variant ids the specimen registry has a specimen for.
 * @returns One path per shown variant, carrying what its page needs.
 * @throws When a shown variant has no specimen: its page would run nothing.
 *
 * @example
 * ```ts
 * specimenPagePaths(reviewCatalog, SPECIMEN_IDS)[0]
 * // => { params: { id: 'drawer--overlay' }, props: { page: { variantId: 'drawer--overlay', stillState: 'open', title: 'Drawer, Overlay variant - Design World', still: { … } } } }
 * ```
 */
export function specimenPagePaths(
  catalog: Catalog,
  specimenIds: readonly string[],
): SpecimenPagePath[] {
  const shown = shownVariants(catalog)
  const withoutSpecimen = shown
    .filter(({ variant }) => !specimenIds.includes(variant.id))
    .map(({ variant }) => variant.file)
  // A variant the build shows has to run somewhere
  if (withoutSpecimen.length > 0) {
    throw new Error(
      `No specimen in specimens/registry.ts runs ${withoutSpecimen.join(', ')}. Add one under specimens/<entry-id>/ and register it.`,
    )
  }
  return shown.map(({ entry, variant }) => ({
    params: { id: variant.id },
    props: {
      page: {
        variantId: variant.id,
        stillState: variant.stillState,
        title: `${entry.title}, ${variant.title} variant - ${SITE_NAME}`,
        still: stillOf(entry, variant),
      },
    },
  }))
}
