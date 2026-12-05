import { shownSystems } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

/** A page of Blume's snapshot of the site, as far as the system route reads it. */
interface ContentRoute {
  /** The page's root-relative address. */
  readonly path: string
  /** The id of the page's content entry, by which Blume renders its body. */
  readonly entryId: string
}

/** What one system page needs before its body renders. */
export interface SystemPageProps {
  readonly title: string
  /** What the system is in one sentence, which is also the page's description for a search engine. */
  readonly description: string
  /** The page's root-relative address. */
  readonly address: `/${string}`
  /** The id of the system's content entry, whose body the page renders. */
  readonly entryId: string
}

/** One path of the system route, in the shape Astro's `getStaticPaths` returns. */
interface SystemPagePath {
  readonly params: { readonly slug: string }
  readonly props: { readonly page: SystemPageProps }
}

/**
 * Lists the pages of the system route: one for each system, with what the page needs before its body renders.
 *
 * `pages/systems/[slug].astro` returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @param routes - The content pages of Blume's snapshot of the site, which hold each system's content entry.
 * @returns One path per shown system, by title.
 * @throws When Blume's snapshot holds no page at a shown system's address: the system's file would then have no body
 *   to render.
 *
 * @example
 * ```ts
 * systemPagePaths(loadCatalog(), blumeData.routes).map((path) => path.params.slug) // => ['material-design', 'primer']
 * ```
 */
export function systemPagePaths(
  catalog: Catalog,
  routes: readonly ContentRoute[],
): SystemPagePath[] {
  return shownSystems(catalog).map((system) => {
    const route = routes.find(({ path }) => path === system.address)
    // Blume builds a page for every content file it shows, so a missing one means the two disagree on what is shown
    if (route === undefined) {
      throw new Error(
        `The catalog has the system ${system.file}, but Blume has no page at ${system.address}: the catalog and Blume disagree on what the site holds.`,
      )
    }
    return {
      params: { slug: system.id },
      props: {
        page: {
          title: system.title,
          description: system.description,
          address: system.address,
          entryId: route.entryId,
        },
      },
    }
  })
}
