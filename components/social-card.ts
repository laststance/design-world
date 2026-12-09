import { absoluteAddress } from '../lib/catalog.ts'

/** What a page's head says of its address and its social card: the canonical address and the picture a link preview shows. */
interface SocialCard {
  /** The page's own absolute address; `null` while no domain is chosen. */
  readonly canonical: string | null
  /** The absolute address of the page's generated card (`/og/<slug>.png`); `null` while no domain is chosen. */
  readonly ogImage: string | null
  /** Whether the picture is Blume's generated card, whose size and type the head then declares. */
  readonly isGenerated: boolean
}

/**
 * Works out the canonical address and the social card of a page of the site's own (a route under `pages/`), so that its
 * head says what the head of a page Blume builds says: the card `/og/<slug>.png` (named index for the home page), its
 * size and its own address. Each such page that a search engine may list stands in for a content page at the same
 * address (a front door, an index, a decision, an exhibition, a system), and Blume draws that page's card from its own
 * title and sentence (`scripts/patches/blume@2.2.7.patch`: Blume gave a page of `pages/` the site's one subtitle, #535).
 * Blume's layout writes that head only on its own pages, so a page of `pages/` names it here and a link to it keeps its
 * preview.
 *
 * {@link SiteLayout} calls it while each page under `pages/` renders.
 *
 * @param route - The page's root-relative address.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen (Blume writes cards only with one).
 * @param isListed - Whether a search engine may list the page: one that may not (the "Page not found" page) names no
 * address and no card.
 * @returns The canonical address and the card's address; `null` for both without a base address or for a page that is
 * not listed.
 *
 * @example
 * ```ts
 * socialCardOf('/', 'https://design-world.example', true).ogImage // => 'https://design-world.example/og/index.png'
 * socialCardOf('/atlas/a-z', 'https://design-world.example', true).ogImage // => 'https://design-world.example/og/atlas/a-z.png'
 * socialCardOf('/404', 'https://design-world.example', false) // => { canonical: null, ogImage: null, isGenerated: false }
 * ```
 */
export function socialCardOf(
  route: `/${string}`,
  siteUrl: string | null | undefined,
  isListed: boolean,
): SocialCard {
  // Without a base address Blume writes no card and no page can name an absolute address; a page kept out of search names none
  if (!siteUrl || !isListed) {
    return { canonical: null, ogImage: null, isGenerated: false }
  }
  const slug = route === '/' ? 'index' : route.slice(1)
  return {
    canonical: absoluteAddress(route, siteUrl),
    ogImage: absoluteAddress(`/og/${slug}.png`, siteUrl),
    isGenerated: true,
  }
}
