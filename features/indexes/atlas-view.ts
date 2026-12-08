import { twelveColumnSpans } from '../../lib/balanced-rows.ts'
import { shownEntries, shownVariantsOf } from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'
import { variantTile } from '../variants-index/variants-index-view.ts'
import type { VariantTile } from '../variants-index/variants-index-view.ts'

import { cropStyleOf } from './cover-crop.ts'
import {
  browseAllEntriesLink,
  entriesInAreasLine,
  liveAreaLinks,
} from './index-lists.ts'
import type { AreaLink } from './index-lists.ts'

/** The Atlas index's title: its tab's words, the name of its link in the top bar and its entry in search. */
export const ATLAS_TITLE = 'Atlas'

/**
 * The Atlas index's description for a search engine (`content/atlas/index.mdx` says the same words, and
 * `atlas-view.test.ts` fails when the two differ).
 */
export const ATLAS_DESCRIPTION =
  'The patterns of interface design, one entry for each, grouped into areas.'

/** The word over the Atlas's headline: the section the page is the front door of. */
export const ATLAS_EYEBROW = 'Atlas'

/** The Atlas index's one headline, set at the display step. */
export const ATLAS_HEADLINE = 'Every pattern, grouped by area'

/**
 * The Atlas index's lead under the headline: what every entry gives, so that a reader knows what a tile opens onto.
 */
export const ATLAS_LEAD =
  'Each entry names one pattern, defines it in one sentence, says what it is used for and gives checks for it.'

/** How many tiles, from the first, load their picture at once: the ones in the first screen. The rest load as the page scrolls. */
const EAGER_TILES = 3

/** One live area as the Atlas draws it: a picture, its name, its count and its sentence, all one link's target. */
interface AtlasTile extends AreaLink {
  /** The tile of one of the area's variants, whose still is the area's picture; `null` while none of its entries has a variant with a still. */
  readonly cover: VariantTile | null
  /**
   * The `style` of the picture: the three numbers that show the part of the still that the cover's `areaCrop` boxes
   * ({@link cropStyleOf}); empty where the cover has no crop and the still is shown whole, or where there is no cover.
   */
  readonly coverStyle: string
  /**
   * The `style` of the tile's column spans at 40rem and 64rem (`--span-3` and `--span-4`, from {@link twelveColumnSpans}),
   * with the wider top rows first so no tile stands alone on the last row and every still stays inside its scale bounds.
   */
  readonly tileStyle: string
}

/** An entry of an area and the variant whose still stands for the area. */
interface AreaCover {
  readonly entry: Entry
  readonly variant: Variant
}

/**
 * Finds the cover a person marked: the first variant that carries `areaCover` and can be a cover, a variant with a still
 * that is no phone's (an upright still would stand small in a wide tile). Entries come by title and a variant by its
 * position, so two marks in one area give the same cover on every run.
 *
 * {@link coverOf} calls it before it falls back to a rule.
 *
 * @param catalog - The catalog.
 * @param entries - The area's published entries, by title.
 * @returns The entry and its marked variant, or `undefined` while no variant of the area is marked.
 *
 * @example
 * ```ts
 * markedCoverOf(catalog, shownEntries(catalog, 'color'))?.variant.id // => 'additive-colour--states'
 * ```
 */
function markedCoverOf(
  catalog: Catalog,
  entries: readonly Entry[],
): AreaCover | undefined {
  // Entries by title, then each entry's variants by position: the first mark found is the one that stands
  for (const entry of entries) {
    const variant = shownVariantsOf(catalog, entry).find(
      (candidate) =>
        candidate.areaCover === true &&
        candidate.hasStill &&
        candidate.platform !== 'mobile',
    )
    // The first entry with a usable mark gives the cover
    if (variant !== undefined) {
      return { entry, variant }
    }
  }
  return undefined
}

/**
 * Finds the cover of an area by a rule, for an area in which no variant is marked: the first variant with a still of the
 * entry that has the most variants (a tie goes to the first by title), and one that is no phone's, since a phone's
 * upright still stands small in a wide tile. It is a rule over the catalog and no list of names, so that a new entry or
 * variant is considered at once and no name can go stale.
 *
 * {@link coverOf} calls it when {@link markedCoverOf} finds nothing.
 *
 * @param catalog - The catalog.
 * @param entries - The area's published entries, by title.
 * @returns The entry and its variant, or `undefined` when no entry of the area has a variant with a still.
 *
 * @example
 * ```ts
 * mostVariantsCoverOf(catalog, shownEntries(catalog, 'components'))?.variant.id // => 'drawer--overlay'
 * ```
 */
function mostVariantsCoverOf(
  catalog: Catalog,
  entries: readonly Entry[],
): AreaCover | undefined {
  const candidates = entries.flatMap((entry) => {
    const variants = shownVariantsOf(catalog, entry)
    const withStills = variants.filter((variant) => variant.hasStill)
    // A wide still first; a phone's only when the entry has no other
    const cover =
      withStills.find((variant) => variant.platform !== 'mobile') ??
      withStills[0]
    return cover === undefined
      ? []
      : [{ entry, variant: cover, variantCount: variants.length }]
  })
  const [first, ...rest] = candidates
  // An area whose entries have no still has no picture
  if (first === undefined) {
    return undefined
  }
  // The entry with the most variants; `reduce` keeps the earlier of two with as many
  const best = rest.reduce(
    (leader, next) => (next.variantCount > leader.variantCount ? next : leader),
    first,
  )
  return { entry: best.entry, variant: best.variant }
}

/**
 * Finds the variant whose still stands for an area: the one a person marked with `areaCover` (the marks are chosen by
 * looking at the stills, `DESIGN.md`, "A still in a tile"), and where none is marked the first wide still of the entry
 * with the most variants. A mark on a variant that cannot be a cover (no still, or a phone's) is passed over, so that a
 * tile never loses its picture to a stale mark.
 *
 * {@link atlasTiles} calls it for each live area.
 *
 * @param catalog - The catalog.
 * @param entries - The area's published entries, by title.
 * @returns The entry and its variant, or `undefined` when no entry of the area has a variant with a still.
 *
 * @example
 * ```ts
 * coverOf(catalog, shownEntries(catalog, 'components'))?.variant.id // => 'gauge--readouts'
 * ```
 */
export function coverOf(
  catalog: Catalog,
  entries: readonly Entry[],
): AreaCover | undefined {
  return (
    markedCoverOf(catalog, entries) ?? mostVariantsCoverOf(catalog, entries)
  )
}

/**
 * Works out the Atlas index's tiles: one for each live area, in the Atlas's order, with the still that stands for it.
 *
 * `AtlasAreas.astro` calls it while the page builds, and the Atlas index's Markdown copy lists the same areas.
 *
 * @param catalog - The catalog.
 * @returns The tiles; none while no area is live.
 *
 * @example
 * ```ts
 * atlasTiles(catalog)[0]?.cover?.title // => 'Button · States'
 * ```
 */
export function atlasTiles(catalog: Catalog): AtlasTile[] {
  const links = liveAreaLinks(catalog)
  const spansAt3 = twelveColumnSpans(links.length, 3, 'shorter-first')
  const spansAt4 = twelveColumnSpans(links.length, 4, 'shorter-first')
  return links.map((link, index) => {
    const found = coverOf(catalog, shownEntries(catalog, link.id))
    const cover =
      found === undefined
        ? null
        : variantTile(
            found.entry,
            found.variant,
            index < EAGER_TILES ? 'eager' : 'lazy',
          )
    return {
      ...link,
      cover,
      // A cover that is not marked, or has no crop, is shown whole
      coverStyle:
        found === undefined || cover === null
          ? ''
          : cropStyleOf(found.variant.areaCrop, cover.stillWidth),
      tileStyle: `--span-3: ${String(spansAt3[index])}; --span-4: ${String(spansAt4[index])}`,
    }
  })
}

/**
 * Works out the Atlas index's opening below its headline and lead: the count of entries and areas, and the main
 * action, the link to every entry by name, only while the A to Z index lists something.
 *
 * `AtlasAreas.astro` calls it while the page builds, and the Atlas index's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The counts and the main action, each `null` while there is nothing behind it.
 *
 * @example
 * ```ts
 * atlasOpening(catalog).counts // => '345 entries in 14 areas'
 * ```
 */
export function atlasOpening(catalog: Catalog): {
  readonly counts: string | null
  readonly mainAction: ReturnType<typeof browseAllEntriesLink>
} {
  return {
    counts: entriesInAreasLine(catalog),
    mainAction: browseAllEntriesLink(catalog),
  }
}
