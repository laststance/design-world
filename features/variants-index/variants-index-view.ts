import {
  entryOnVariantAddress,
  stillAddress,
  variantsNewestFirst,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'
import { AREA_IDS, AREA_LABELS, ORIGINS, PLATFORMS } from '../../lib/schemas.ts'
import { dayLabel } from '../indexes/decisions-index.ts'

import type {
  FacetOption,
  FacetOptions,
  TileFacets,
} from './variants-filters.ts'

/** The words of each origin, in a tile's meta line and on the origin control. */
const ORIGIN_LABELS: Readonly<Record<(typeof ORIGINS)[number], string>> = {
  found: 'Found',
  trial: 'Trial',
  original: 'Original',
}

/** The words of each platform, in a tile's meta line and on the platform control. */
const PLATFORM_LABELS: Readonly<Record<(typeof PLATFORMS)[number], string>> = {
  web: 'Web',
  desktop: 'Desktop',
  mobile: 'Mobile',
  terminal: 'Terminal',
}

/** How many tiles, from the first, load their picture at once: the ones in the first screen. The rest load as the page scrolls. */
const EAGER_TILES = 8

/** The size of a still taken at a phone's window, which `platform: mobile` variants run in. */
const PHONE_STILL = { width: 390, height: 844 } as const

/** The size of a still taken at the window web, desktop and terminal variants run in. */
const WINDOW_STILL = { width: 1024, height: 576 } as const

/** The Variants index's title: its headline, the tab's words and the name of its link in the top bar. */
export const VARIANTS_INDEX_TITLE = 'Variants'

/** The Variants index's one sentence under its title, which is also its description for a search engine. */
export const VARIANTS_INDEX_LEAD =
  'Every variant of every entry, the newest first. A tile opens its entry on that variant.'

/** One variant as the Variants index draws it: a picture, a title, one meta line and the day it was added, all in one link. */
export interface VariantTile {
  /** The variant's id, which names its tile for a test and for the picture's file. */
  readonly id: string
  /** The address of the variant's entry opened on that variant (`?variant=<id>`). */
  readonly address: string
  /** The address of the variant's still, or `null` where it has none: the tile then shows a plain ground. */
  readonly still: string | null
  /** The still's own width in pixels, so that the browser keeps the tile's room before the picture arrives. */
  readonly stillWidth: number
  /** The still's own height in pixels. */
  readonly stillHeight: number
  /** Whether the picture loads at once (a tile of the first screen) or as the page scrolls to it. */
  readonly loading: 'eager' | 'lazy'
  /**
   * The entry's name and the variant's in one string, "Drawer · Push": for the Markdown copies and the text of a test. The
   * page itself draws the two apart ({@link VariantTile.entryTitle}, {@link VariantTile.variantTitle}), so that no
   * separator can end a line.
   */
  readonly title: string
  /** The entry's name, the first line of the tile's title: "Drawer". */
  readonly entryTitle: string
  /** The variant's name, the second line of the tile's title: "Push". */
  readonly variantTitle: string
  /** The one meta line under the title: the entry's area, the variant's origin and its platform. */
  readonly meta: string
  /**
   * The parts of {@link VariantTile.meta}, so that the page can wrap the line between parts and draw a separator only
   * where two parts stand on one line: the area, the origin and the platform.
   */
  readonly metaParts: readonly string[]
  /** The day the variant was added, `2026-12-06`, which orders the index: for the `datetime` of the tile's `<time>`. */
  readonly day: string
  /** The same day for a reader, as the Decisions index writes a day: "Dec 6, 2026". */
  readonly dayLabel: string
}

/** What the Variants index shows: the tiles, and what the filter island needs to filter them. */
interface VariantsIndexView {
  /** Every variant, newest first, as a tile. */
  readonly tiles: readonly VariantTile[]
  /** Each tile's value in each facet, in the order of {@link VariantsIndexView.tiles}. */
  readonly facets: readonly TileFacets[]
  /** The values each facet offers: those that a variant has, in the order of the schema. */
  readonly options: FacetOptions
  /** How many entries the variants belong to. */
  readonly entryCount: number
}

/** The parts of a tile's meta line split into leading parts and the final pair kept together when wrapping. */
interface MetaPartGroups {
  readonly head: readonly string[]
  readonly tail: readonly string[]
}

/**
 * Splits a variant tile's meta parts into leading parts and the trailing pair (`origin` and `platform`), so that a
 * narrow tile breaks after the area and keeps the last two parts together instead of stranding "web" or "mobile" alone
 * on the second line.
 *
 * `VariantTileLink.astro` calls it while rendering each variant tile.
 *
 * @param parts - The meta parts of a tile (`[area, origin, platform]`).
 * @returns Leading parts and the trailing pair kept on one line.
 *
 * @example
 * ```ts
 * metaPartGroups(['Components', 'original', 'web'])
 * // => { head: ['Components'], tail: ['original', 'web'] }
 * ```
 */
export function metaPartGroups(parts: readonly string[]): MetaPartGroups {
  // Fewer than two parts have no trailing pair to group
  if (parts.length < 2) {
    return { head: parts, tail: [] }
  }
  return { head: parts.slice(0, -2), tail: parts.slice(-2) }
}

/**
 * Works out one variant as a tile: its still, its title, its one meta line and the day it was added, in a link to the
 * variant's entry opened on that variant. The day is what the index is ordered by, the newest first, so each tile says
 * it: without it the tiles of one day ran A to Z and the next day's started at A again with nothing to say why (the
 * reviews' `pr554-dr-101`, `pr554-wd-101`, `pr554-mi-101`).
 *
 * {@link variantsIndexView} calls it for every tile of the Variants index; the home page and the Atlas index call it
 * for the stills they show, so that a still is drawn from the same words everywhere.
 *
 * @param entry - The variant's entry.
 * @param variant - The variant.
 * @param loading - Whether the picture loads at once or as the page scrolls to it.
 * @returns The tile.
 *
 * @example
 * ```ts
 * variantTile(drawer, push, 'lazy').title // => 'Drawer · Push'
 * ```
 */
export function variantTile(
  entry: Entry,
  variant: Variant,
  loading: VariantTile['loading'],
): VariantTile {
  const still = variant.platform === 'mobile' ? PHONE_STILL : WINDOW_STILL
  // A trial that was chosen says so on its meta line: the one mark a variant carries beyond where it came from
  const origin = [
    ORIGIN_LABELS[variant.origin].toLowerCase(),
    ...(variant.chosen === true ? ['chosen'] : []),
  ].join(', ')
  const metaParts = [
    AREA_LABELS[entry.area],
    origin,
    PLATFORM_LABELS[variant.platform].toLowerCase(),
  ]
  return {
    id: variant.id,
    address: entryOnVariantAddress(entry, variant.id),
    still: variant.hasStill ? stillAddress(variant.id) : null,
    stillWidth: still.width,
    stillHeight: still.height,
    loading,
    title: `${entry.title} · ${variant.title}`,
    entryTitle: entry.title,
    variantTitle: variant.title,
    meta: metaParts.join(' · '),
    metaParts,
    day: variant.added,
    dayLabel: dayLabel(variant.added),
  }
}

/**
 * Lists the options of a facet that at least one variant has, in the order the schema lists them, so that a control
 * never offers a value that shows nothing and the order never depends on what was added last.
 *
 * @param order - Every value the facet can take, in the schema's order.
 * @param labels - The words of each value.
 * @param present - The values the variants have.
 * @returns One option for each value that is present.
 */
function optionsPresent<Value extends string>(
  order: readonly Value[],
  labels: Readonly<Record<Value, string>>,
  present: ReadonlySet<Value>,
): FacetOption[] {
  return order
    .filter((value) => present.has(value))
    .map((value) => ({ value, label: labels[value] }))
}

/**
 * Works out what the Variants index shows from the catalog: every variant as a tile, newest first, and the controls'
 * options. The page's frontmatter calls it; the filter island gets the facets and the options as its props.
 *
 * @param catalog - The catalog.
 * @returns The tiles, their facets, the options and the number of entries; all empty while no variant is published.
 *
 * @example
 * ```ts
 * variantsIndexView(catalog).tiles[0]?.title // => 'File upload · Drop and paste'
 * ```
 */
export function variantsIndexView(catalog: Catalog): VariantsIndexView {
  const variants = variantsNewestFirst(catalog)
  const tiles = variants.map(({ entry, variant }, index) =>
    variantTile(entry, variant, index < EAGER_TILES ? 'eager' : 'lazy'),
  )
  const present = {
    origin: new Set(variants.map(({ variant }) => variant.origin)),
    platform: new Set(variants.map(({ variant }) => variant.platform)),
    area: new Set(variants.map(({ entry }) => entry.area)),
  }
  return {
    tiles,
    facets: variants.map(({ entry, variant }) => ({
      origin: variant.origin,
      platform: variant.platform,
      area: entry.area,
    })),
    options: {
      origin: optionsPresent(ORIGINS, ORIGIN_LABELS, present.origin),
      platform: optionsPresent(PLATFORMS, PLATFORM_LABELS, present.platform),
      area: optionsPresent(AREA_IDS, AREA_LABELS, present.area),
    },
    entryCount: new Set(variants.map(({ entry }) => entry.id)).size,
  }
}
