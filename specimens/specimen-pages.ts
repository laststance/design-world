import { absoluteAddress, shownVariants } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { SITE_NAME } from '../lib/site.ts'

/** What a specimen page needs to render, worked out when the route lists its pages. */
export interface SpecimenPage {
  /** The variant the page runs. */
  readonly variantId: string
  /** The state the variant's specimen starts in. */
  readonly stillState: string
  /** The document's title. */
  readonly title: string
  /** The root-relative address of the variant's entry, which the page names as its canonical address. */
  readonly entryAddress: string
}

/** One page the specimen route builds, in the shape Astro's `getStaticPaths` takes. */
interface SpecimenPagePath {
  readonly params: { readonly id: string }
  readonly props: { readonly page: SpecimenPage }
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
 * // => { params: { id: 'drawer--overlay' }, props: { page: { variantId: 'drawer--overlay', stillState: 'open', title: 'Drawer, Overlay variant - Design World', entryAddress: '/atlas/components/drawer' } } }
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
        entryAddress: entry.address,
      },
    },
  }))
}

/**
 * Gives a specimen page's canonical address: its entry's page, absolute once the site has a base address. The
 * specimen page itself is never indexed (it carries `noindex`), so search engines are sent to the entry.
 *
 * The specimen route calls it while the page renders, with the site's address from Astro.
 *
 * @param page - The specimen page.
 * @param site - The site's base address, when the build has one.
 * @returns The entry's address.
 *
 * @example
 * ```ts
 * specimenCanonical(page, new URL('https://design-world.example')) // => 'https://design-world.example/atlas/components/drawer'
 * specimenCanonical(page, undefined) // => '/atlas/components/drawer'
 * ```
 */
export function specimenCanonical(
  page: Pick<SpecimenPage, 'entryAddress'>,
  site: URL | undefined,
): string {
  return absoluteAddress(page.entryAddress, site?.href)
}
