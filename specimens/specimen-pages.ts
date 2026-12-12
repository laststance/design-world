import {
  entryOnVariantAddress,
  shownVariants,
  stillAddress,
} from '../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../lib/catalog.ts'
import { SITE_NAME } from '../lib/site.ts'
import { specimenWindowOf } from '../lib/specimen-window.ts'
import type { SpecimenWindow } from '../lib/specimen-window.ts'

/**
 * What a page read without scripts says when it shows the variant's still in the specimen's place: no script will
 * come, so nothing is waited for and no reload helps.
 */
const WITHOUT_SCRIPTS_WITH_STILL_WORDS =
  'Scripts are off in this browser, so this page shows a still of the specimen: the specimen itself runs only as a script.'

/**
 * What a page read without scripts says for a variant that has no still: the specimen runs only as a script, and
 * there is no picture to show in its place, so none is promised.
 */
const WITHOUT_SCRIPTS_WITHOUT_STILL_WORDS =
  'Scripts are off in this browser, and the specimen runs only as a script: this variant has no still to show in its place.'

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
  /** What the page says where no script runs, chosen with the still: it promises the picture only when there is one. */
  readonly withoutScriptsWords: string
  /**
   * The link that the page opened on its own shows under the specimen (#492): the entry's title, which is the name of
   * the thing, and the entry's page on this variant.
   */
  readonly entryLink: { readonly title: string; readonly address: string }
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
 * @returns The picture, or `null` for a variant that has none.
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
 * Chooses what a page read without scripts says, with the picture it shows: the still, where the variant has one;
 * else words alone, which promise no picture.
 *
 * @param still - The picture that stands in for the specimen, or `null` where the variant has none.
 * @returns The words for the page's `<noscript>`.
 */
function withoutScriptsWordsFor(still: SpecimenPage['still']): string {
  // A variant without a still has no picture to show: the words say only that the specimen needs a script
  return still === null
    ? WITHOUT_SCRIPTS_WITHOUT_STILL_WORDS
    : WITHOUT_SCRIPTS_WITH_STILL_WORDS
}

/**
 * Lists the specimen pages the site has: one per variant, and none for any other id.
 *
 * The specimen route (`pages/_specimens/[id].astro`) returns it from `getStaticPaths`, with the catalog.
 *
 * @param catalog - The catalog.
 * @returns One path per variant, carrying what its page needs.
 *
 * @example
 * ```ts
 * specimenPagePaths(catalog)[0]
 * // => { params: { id: 'drawer--overlay' }, props: { page: { variantId: 'drawer--overlay', stillState: 'open', title: 'Drawer, Overlay variant - Design World', still: { … }, withoutScriptsWords: 'Scripts are off in this browser, so this page shows a still of the specimen: …', entryLink: { title: 'Drawer', address: '/atlas/components/drawer?variant=drawer--overlay' } } } }
 * ```
 */
export function specimenPagePaths(catalog: Catalog): SpecimenPagePath[] {
  return shownVariants(catalog).map(({ entry, variant }) => {
    const still = stillOf(entry, variant)
    return {
      params: { id: variant.id },
      props: {
        page: {
          variantId: variant.id,
          stillState: variant.stillState,
          title: `${entry.title}, ${variant.title} variant - ${SITE_NAME}`,
          still,
          withoutScriptsWords: withoutScriptsWordsFor(still),
          entryLink: {
            title: entry.title,
            address: entryOnVariantAddress(entry, variant.id),
          },
        },
      },
    }
  })
}
