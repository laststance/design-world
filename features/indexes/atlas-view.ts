import { twelveColumnSpans } from '../../lib/balanced-rows.ts'
import {
  entryById,
  isLive,
  shownEntries,
  shownVariantsOf,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'
import { AREA_DESCRIPTIONS, AREA_LABELS } from '../../lib/schemas.ts'
import type { AreaId } from '../../lib/schemas.ts'
import { SECTIONS } from '../../lib/site.ts'
import { systemsIndexView } from '../system/systems-index.ts'
import { variantTile } from '../variants-index/variants-index-view.ts'
import type { VariantTile } from '../variants-index/variants-index-view.ts'

import { cropStyleOf } from './cover-crop.ts'
import {
  browseAllEntriesLink,
  entriesInAreasLine,
  liveAreaLinks,
} from './index-lists.ts'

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

/**
 * The variant whose still stands for Systems on the Atlas: a token's three tiers written out (a primitive, the semantic
 * token that points at it, the component token that asks for that), which is how a design system names what it hands a
 * team, on the dark ground every tile shares. Its file names the box of the still the tile shows (`areaCrop`), as an
 * area's cover does. It was a light shopping form of a made-up app, the one white picture of the grid and nothing of a
 * system (#814).
 */
export const SYSTEMS_COVER_VARIANT_ID = 'color-token--accent'

/**
 * One place the Atlas draws as a tile: a live area, or Systems, the twelfth area of the design, which holds system pages
 * and not entries. A picture, its name, its count and its sentence, all one link's target.
 */
interface AtlasTile {
  /** The area's id, which names the tile for a test (`data-area-id`). */
  readonly id: AreaId
  readonly label: string
  readonly address: string
  /** What the place holds, in one sentence ({@link AREA_DESCRIPTIONS}). */
  readonly description: string
  /** What the place holds, counted: "127 entries" for an area, "8 systems" for Systems. */
  readonly count: string
  /** The inline style of the tile's title: the name it shares with the area's own headline; none for Systems. */
  readonly titleStyle: string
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

/** A place of the Atlas before it is laid out: what its tile says, and the cover found for it. */
type AtlasPlace = Omit<AtlasTile, 'cover' | 'coverStyle' | 'tileStyle'> & {
  readonly found: AreaCover | undefined
}

/**
 * Finds the Systems tile's place: the section's address and name, its sentence, the number of systems and the cover
 * {@link SYSTEMS_COVER_VARIANT_ID}, only while the systems' index is live, so that the Atlas never links an empty page
 * (#482). The address is the top bar's own link to the section, so the two cannot lead apart.
 *
 * {@link atlasTiles} calls it after the areas, so that Systems stands last.
 *
 * @param catalog - The catalog.
 * @returns The place; none while no system is published.
 *
 * @example
 * ```ts
 * systemsPlaces(catalog)[0]?.count // => '8 systems'
 * ```
 */
function systemsPlaces(catalog: Catalog): AtlasPlace[] {
  const label = AREA_LABELS.systems
  const section = SECTIONS.find((candidate) => candidate.label === label)
  // A section the top bar does not name, or one with nothing published, has no tile
  if (section === undefined || !isLive(catalog, section.path)) {
    return []
  }
  const variant = catalog.variants.find(
    (candidate) => candidate.id === SYSTEMS_COVER_VARIANT_ID,
  )
  const entry =
    variant === undefined ? undefined : entryById(catalog, variant.entry)
  return [
    {
      id: 'systems',
      label,
      address: section.path,
      description: AREA_DESCRIPTIONS.systems,
      // The count the systems' index gives itself
      count: systemsIndexView(catalog).count,
      // No other page takes its title from the tile
      titleStyle: '',
      // A cover that is not published, or has no still, leaves the tile its plain ground
      found:
        entry === undefined || variant === undefined || !variant.hasStill
          ? undefined
          : { entry, variant },
    },
  ]
}

/**
 * Works out the Atlas index's tiles: one for each live area, in the Atlas's order, with the still that stands for it, then
 * Systems while a system is published.
 *
 * `AtlasAreas.astro` calls it while the page builds, and the Atlas index's Markdown copy lists the same places.
 *
 * @param catalog - The catalog.
 * @returns The tiles; none while no area is live and no system is published.
 *
 * @example
 * ```ts
 * atlasTiles(catalog)[0]?.cover?.title // => 'Button · States'
 * atlasTiles(catalog).at(-1)?.label // => 'Systems'
 * ```
 */
export function atlasTiles(catalog: Catalog): AtlasTile[] {
  const places: AtlasPlace[] = [
    ...liveAreaLinks(catalog).map((link) => ({
      id: link.id,
      label: link.label,
      address: link.address,
      description: link.description,
      count: link.entryCount,
      titleStyle: link.titleStyle,
      found: coverOf(catalog, shownEntries(catalog, link.id)),
    })),
    ...systemsPlaces(catalog),
  ]
  const spansAt3 = twelveColumnSpans(places.length, 3, 'shorter-first')
  const spansAt4 = twelveColumnSpans(places.length, 4, 'shorter-first')
  return places.map(({ found, ...place }, index) => {
    const cover =
      found === undefined
        ? null
        : variantTile(
            found.entry,
            found.variant,
            index < EAGER_TILES ? 'eager' : 'lazy',
          )
    return {
      ...place,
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
