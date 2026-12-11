import {
  comparedVariantsOf,
  decisionAtAddress,
  decisionLayoutAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Decision } from '../../lib/catalog.ts'

/**
 * How a decision page sets its article: with its contents in a column beside it, as every decision page stands at its
 * own address, or with each second-level section folded under its heading and no contents.
 */
export type ArticleLayout = 'contents-beside' | 'sections-folded'

/** The layout a decision page has at its own address. */
type OwnAddressLayout = Extract<ArticleLayout, 'contents-beside'>

/** One layout of a page decision: the variant it stands for, and how the article is set. */
interface VariantLayout<Layout extends ArticleLayout> {
  /** The variant the layout stands for, which the decision compares. */
  readonly variantId: string
  readonly layout: Layout
}

/**
 * The layouts of one page decision, in the order of the variants it compares. The first is the page at the decision's
 * own address, set as every decision page is; each after it has an address of its own, the decision's address and the
 * variant's id ({@link layoutAddressOf}).
 */
type PageDecisionLayouts = readonly [
  VariantLayout<OwnAddressLayout>,
  ...VariantLayout<Exclude<ArticleLayout, OwnAddressLayout>>[],
]

/**
 * The page decisions, by the decision's id: the decisions whose own page is the specimen, its article set in one layout
 * for each variant the decision compares. No other module names a page decision or a layout by an id: each asks this
 * table. `article-layouts.test.ts` holds it to the catalog: every decision and variant here exists, and the variants
 * stand in the decision's order.
 */
export const PAGE_DECISIONS: Readonly<Record<string, PageDecisionLayouts>> = {
  'contents-beside-or-sections-folded': [
    { variantId: 'scrollspy--states', layout: 'contents-beside' },
    { variantId: 'accordion--help-list', layout: 'sections-folded' },
  ],
}

/** The id of the switch between a page decision's layouts: each of its links leads there, so the next page opens on it. */
export const LAYOUT_SWITCH_ID = 'article-layout'

/** One link of the switch between a page decision's layouts. */
interface LayoutLink {
  /** The variant the layout stands for. */
  readonly variantId: string
  /** The link's words: the title of the entry the variant belongs to. */
  readonly label: string
  /** The layout's address, with the fragment that lands on the switch. */
  readonly address: string
  /** `page` on the link to the page it stands on, as `aria-current` takes it; none on the other. */
  readonly ariaCurrent: 'page' | undefined
}

/** A decision's page at one address: the decision, how its article is set there and the switch to its other layouts. */
export interface DecisionLayoutPage {
  readonly decision: Decision
  readonly layout: ArticleLayout
  /** The page's own address: the decision's, or one of its layouts'. */
  readonly address: `/${string}`
  /** A link to each layout of a page decision; none for a decision with one layout. */
  readonly layoutLinks: readonly LayoutLink[]
}

/** One layout of a page decision with its address, as the layout route and the decision's Markdown copy name it. */
interface AddressedLayout {
  readonly variantId: string
  readonly address: `/${string}`
}

/**
 * Gives the address of one layout of a page decision: the first is the decision's own page, each after it the address
 * the catalog builds from the decision's id and the variant's id ({@link decisionLayoutAddress}), one name for the
 * layout and the variant.
 *
 * @param decision - The decision's id and its address.
 * @param position - The layout's place among the decision's layouts, from 0.
 * @param variantId - The variant the layout stands for.
 * @returns The root-relative address.
 *
 * @example
 * ```ts
 * layoutAddressOf({ id: 'a-or-b', address: '/decisions/a-or-b' }, 1, 'accordion--help-list') // => '/decisions/a-or-b/accordion--help-list'
 * ```
 */
function layoutAddressOf(
  decision: Pick<Decision, 'id' | 'address'>,
  position: number,
  variantId: string,
): `/${string}` {
  // The first layout is the decision's own page
  return position === 0
    ? decision.address
    : decisionLayoutAddress(decision.id, variantId)
}

/**
 * Lists the layouts of a decision with the address of each: the first at the decision's own address, each after it at
 * an address of its own.
 *
 * {@link laterLayoutsOf} calls it, and so does the decision's Markdown copy (`decision-markdown.ts`), which names each
 * layout's address under its variant.
 *
 * @param decision - The decision's id and address.
 * @returns The layouts, in the decision's order; none for a decision that is no page decision.
 *
 * @example
 * ```ts
 * layoutsOf({ id: 'contents-beside-or-sections-folded', address: '/decisions/contents-beside-or-sections-folded' })
 * // => [
 * //   { variantId: 'scrollspy--states', address: '/decisions/contents-beside-or-sections-folded' },
 * //   { variantId: 'accordion--help-list', address: '/decisions/contents-beside-or-sections-folded/accordion--help-list' },
 * // ]
 * ```
 */
export function layoutsOf(
  decision: Pick<Decision, 'id' | 'address'>,
): AddressedLayout[] {
  const layouts = PAGE_DECISIONS[decision.id] ?? []
  return layouts.map(({ variantId }, position) => ({
    variantId,
    address: layoutAddressOf(decision, position, variantId),
  }))
}

/**
 * Lists the layouts of a decision that have an address of their own: every layout of a page decision but the first,
 * whose address is the decision's.
 *
 * {@link decisionLayoutPagePaths} calls it for each decision, for the pages the layout route builds.
 *
 * @param decision - The decision's id and address.
 * @returns The later layouts, in the decision's order; none for a decision that is no page decision.
 *
 * @example
 * ```ts
 * laterLayoutsOf({ id: 'contents-beside-or-sections-folded', address: '/decisions/contents-beside-or-sections-folded' })
 * // => [{ variantId: 'accordion--help-list', address: '/decisions/contents-beside-or-sections-folded/accordion--help-list' }]
 * ```
 */
export function laterLayoutsOf(
  decision: Pick<Decision, 'id' | 'address'>,
): AddressedLayout[] {
  return layoutsOf(decision).slice(1)
}

/**
 * Gives the page of a decision at one layout: how its article is set and, for a page decision, a link to each layout
 * with the entry title of its variant.
 *
 * @param catalog - The catalog.
 * @param decision - The decision.
 * @param position - The layout's place among the decision's layouts, from 0; 0 for a decision with one layout.
 * @returns The page.
 * @throws When a layout of the table names a variant the decision does not compare: the link would have no words.
 */
function layoutPageOf(
  catalog: Catalog,
  decision: Decision,
  position: number,
): DecisionLayoutPage {
  const layouts = PAGE_DECISIONS[decision.id]
  // A decision that is no page decision is set as every decision page is, and has no switch
  if (layouts === undefined) {
    return {
      decision,
      layout: 'contents-beside',
      address: decision.address,
      layoutLinks: [],
    }
  }
  const entryTitleOf = new Map(
    comparedVariantsOf(catalog, decision).map(({ variant, entry }) => [
      variant.id,
      entry.title,
    ]),
  )
  const layoutLinks = layouts.map(({ variantId }, index): LayoutLink => {
    const label = entryTitleOf.get(variantId)
    // The table and the decision's file name the same variants; a layout of none would be a link with no words
    if (label === undefined) {
      throw new Error(
        `PAGE_DECISIONS gives ${decision.id} a layout for ${variantId}, which ${decision.file} does not compare.`,
      )
    }
    return {
      variantId,
      label,
      address: `${layoutAddressOf(decision, index, variantId)}#${LAYOUT_SWITCH_ID}`,
      // The link to the page it stands on says so
      ariaCurrent: index === position ? 'page' : undefined,
    }
  })
  const current = layouts[position] ?? layouts[0]
  return {
    decision,
    layout: current.layout,
    address: layoutAddressOf(decision, position, current.variantId),
    layoutLinks,
  }
}

/**
 * Finds the decision whose page is at an address, at its own address or at one of its layouts', and how its article is
 * set there. A decision page asks it with its own address, so that one page's code serves every layout.
 *
 * {@link decisionPageView} calls it while `DecisionPage.astro` renders.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address; a trailing slash, a query and a fragment are ignored.
 * @returns The decision's page there, or `undefined` when no decision's page is there.
 *
 * @example
 * ```ts
 * decisionLayoutPageAt(catalog, '/decisions/contents-beside-or-sections-folded/accordion--help-list')?.layout
 * // => 'sections-folded'
 * ```
 */
export function decisionLayoutPageAt(
  catalog: Catalog,
  address: string,
): DecisionLayoutPage | undefined {
  const path = address.replace(/[?#].*$/u, '').replace(/(.)\/$/u, '$1')
  const decision = decisionAtAddress(catalog, path)
  // The decision's own address shows its first layout
  if (decision !== undefined) {
    return layoutPageOf(catalog, decision, 0)
  }
  // A later layout's address is the decision's address and the variant's id
  const lastSlash = path.lastIndexOf('/')
  const parent = decisionAtAddress(catalog, path.slice(0, lastSlash))
  const variantId = path.slice(lastSlash + 1)
  const position =
    parent === undefined
      ? -1
      : (PAGE_DECISIONS[parent.id] ?? []).findIndex(
          (layout) => layout.variantId === variantId,
        )
  // Only a later layout has an address of its own: the first one's is the decision's
  return parent !== undefined && position > 0
    ? layoutPageOf(catalog, parent, position)
    : undefined
}
