import { shownExhibitions } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

/** A page of Blume's snapshot of the site, as far as the exhibition route reads it. */
interface ContentRoute {
  /** The page's root-relative address. */
  readonly path: string
  /** The id of the page's content entry, by which Blume renders its body. */
  readonly entryId: string
}

/** What one exhibition page needs before its article renders. */
export interface ExhibitionPageProps {
  readonly title: string
  /** The exhibition in one sentence, which is also the page's description for a search engine. */
  readonly description: string
  /** The page's root-relative address. */
  readonly address: `/${string}`
  /** The id of the exhibition's content entry, whose body the page renders. */
  readonly entryId: string
}

/** One path of the exhibition route, in the shape Astro's `getStaticPaths` returns. */
interface ExhibitionPagePath {
  readonly params: { readonly slug: string }
  readonly props: { readonly page: ExhibitionPageProps }
}

/**
 * Finds the page Blume builds at an address, so that a custom page can render the body of a content file.
 *
 * @param routes - The content pages of Blume's snapshot of the site.
 * @param address - The root-relative address of the page.
 * @param what - What the page is, for the message: "exhibition ./content/exhibitions/x.mdx".
 * @returns The page's route, which holds the id of its content entry.
 * @throws When Blume's snapshot holds no page at the address: the catalog and Blume then disagree on what the site
 *   holds.
 */
function routeAt(
  routes: readonly ContentRoute[],
  address: string,
  what: string,
): ContentRoute {
  const route = routes.find(({ path }) => path === address)
  // Blume builds a page for every content file it shows, so a missing one means the two disagree on what is shown
  if (route === undefined) {
    throw new Error(
      `The catalog has the ${what}, but Blume has no page at ${address}: the catalog and Blume disagree on what the site holds.`,
    )
  }
  return route
}

/**
 * Lists the pages of the exhibition route: one for each exhibition, with what the page needs before its article
 * renders.
 *
 * `pages/exhibitions/[slug].astro` returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @param routes - The content pages of Blume's snapshot of the site, which hold each exhibition's content entry.
 * @returns One path per shown exhibition, newest first.
 * @throws When Blume's snapshot holds no page at a shown exhibition's address.
 *
 * @example
 * ```ts
 * exhibitionPagePaths(loadCatalog(), blumeData.routes).map((path) => path.params.slug) // => ['five-ways-to-wait']
 * ```
 */
export function exhibitionPagePaths(
  catalog: Catalog,
  routes: readonly ContentRoute[],
): ExhibitionPagePath[] {
  return shownExhibitions(catalog).map((exhibition) => ({
    params: { slug: exhibition.id },
    props: {
      page: {
        title: exhibition.title,
        description: exhibition.description,
        address: exhibition.address,
        entryId: routeAt(
          routes,
          exhibition.address,
          `exhibition ${exhibition.file}`,
        ).entryId,
      },
    },
  }))
}
