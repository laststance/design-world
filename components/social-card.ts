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
 * Works out the canonical address and the social card of a page of the site's own that has a content page at the same
 * address (the home page, the Atlas index): Blume writes the card `/og/<slug>.png` for that content page (named index
 * for the home page) and, on its own pages, the head that names it. A page under `pages/` renders Blume's layout without that
 * head, so it names them here and a link to the home page or the Atlas keeps its preview.
 *
 * {@link SiteLayout} calls it while a page that asks for its card renders.
 *
 * @param route - The page's root-relative address.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen (Blume writes cards only with one).
 * @param isAsked - Whether the page has a card: a page with no content page at its address names neither.
 * @returns The canonical address and the card's address; `null` for both without a base address or for a page that
 * asks for no card.
 *
 * @example
 * ```ts
 * socialCardOf('/', 'https://design-world.example', true).ogImage // => 'https://design-world.example/og/index.png'
 * socialCardOf('/atlas', 'https://design-world.example', true).canonical // => 'https://design-world.example/atlas'
 * socialCardOf('/atlas', null, true) // => { canonical: null, ogImage: null, isGenerated: false }
 * ```
 */
export function socialCardOf(
  route: `/${string}`,
  siteUrl: string | null | undefined,
  isAsked: boolean,
): SocialCard {
  // Without a base address Blume writes no card and no page can name an absolute address; a page that asks for none names none
  if (!siteUrl || !isAsked) {
    return { canonical: null, ogImage: null, isGenerated: false }
  }
  const slug = route === '/' ? 'index' : route.slice(1)
  return {
    canonical: absoluteAddress(route, siteUrl),
    ogImage: absoluteAddress(`/og/${slug}.png`, siteUrl),
    isGenerated: true,
  }
}
