import { shownDecisions } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

/** A page of Blume's snapshot of the site, as far as the decision route reads it. */
interface ContentRoute {
  /** The page's root-relative address. */
  readonly path: string
  /** The id of the page's content entry, by which Blume renders its body. */
  readonly entryId: string
}

/** What one decision page needs before its article renders. */
export interface DecisionPageProps {
  readonly title: string
  /** The decision in one sentence, which is also the page's description for a search engine. */
  readonly description: string
  /** The page's root-relative address. */
  readonly address: `/${string}`
  /** The id of the decision's content entry, whose body the page renders. */
  readonly entryId: string
}

/** One path of the decision route, in the shape Astro's `getStaticPaths` returns. */
interface DecisionPagePath {
  readonly params: { readonly slug: string }
  readonly props: { readonly page: DecisionPageProps }
}

/**
 * Lists the pages of the decision route: one for each decision the build shows, with what the page needs before its
 * article renders. A draft decision has no page in the production build.
 *
 * `pages/decisions/[slug].astro` returns it from `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @param routes - The content pages of Blume's snapshot of the site, which hold each decision's content entry.
 * @returns One path per shown decision, by title.
 * @throws When Blume's snapshot holds no page at a shown decision's address: the decision's file would then have
 *   no body to render.
 *
 * @example
 * ```ts
 * decisionPagePaths(loadCatalog(), blumeData.routes).map((path) => path.params.slug) // => ['drawer-over-or-beside']
 * ```
 */
export function decisionPagePaths(
  catalog: Catalog,
  routes: readonly ContentRoute[],
): DecisionPagePath[] {
  return shownDecisions(catalog).map((decision) => {
    const route = routes.find(({ path }) => path === decision.address)
    // Blume builds a page for every content file it shows, so a missing one means the two disagree on what is shown
    if (route === undefined) {
      throw new Error(
        `The build shows the decision ${decision.file}, but Blume has no page at ${decision.address}: the catalog and Blume disagree on what this build shows.`,
      )
    }
    return {
      params: { slug: decision.id },
      props: {
        page: {
          title: decision.title,
          description: decision.description,
          address: decision.address,
          entryId: route.entryId,
        },
      },
    }
  })
}
