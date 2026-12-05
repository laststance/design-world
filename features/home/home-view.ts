import {
  ATLAS_ADDRESS,
  entryById,
  isLive,
  shownDecisions,
  shownVariants,
  VARIANTS_ADDRESS,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { entriesInAreasLine } from '../indexes/index-lists.ts'
import { variantTile } from '../variants-index/variants-index-view.ts'
import type { VariantTile } from '../variants-index/variants-index-view.ts'

/** The home page's title: the tab's words, the name of its link in the page tree and its entry in search. */
export const HOME_TITLE = 'Design World'

/** The home page's one headline, set at the display step: what the site is for, in a reader's words. */
export const HOME_HEADLINE = 'The right name for every interface part'

/**
 * The home page's lead under the headline, which is also the page's description for a search engine
 * (`content/index.mdx` says the same words, and `home-view.test.ts` fails when the two differ).
 */
export const HOME_LEAD =
  'Interface patterns for developers who build UI with a coding agent. Each entry names a pattern, says what it is used for and runs the variants it has.'

/** What the row of stills is called to a screen reader: it has no heading, since the tiles carry their own names. */
export const HOME_STILLS_LABEL = 'Parts that run on this site'

/** The label of the home page's main action, the white pill. */
const BROWSE_THE_ATLAS = 'Browse the Atlas'

/** The label of the home page's other action, a dark pill. */
const SEE_EVERY_VARIANT = 'See every variant'

/**
 * The variants whose stills the home page shows, the first as the large picture and the others beside it: three
 * pictures of different parts, with colour in them, so that a reader sees at once that the site holds working parts.
 * A variant that is not published, or has no still, leaves the row without it ({@link homeStills}).
 */
export const HOME_STILL_IDS: readonly string[] = [
  'image-cropper--crop-box',
  'liquid-glass--states',
  'comparison-slider--states',
]

/** A pill of the page's opening: where it leads and whether it is the page's main action. */
interface OpeningAction {
  readonly label: string
  readonly address: string
  /** Whether the pill is white, the one main action of the page. */
  readonly isMain: boolean
}

/** What the home page's opening shows under its headline. */
interface HomeOpening {
  /** "345 entries in 14 areas", "150 variants", "1 decision"; none while nothing is published. */
  readonly facts: readonly string[]
  /** The pills, the main action first; only the places that are live. */
  readonly actions: readonly OpeningAction[]
}

/**
 * Lists the facts under the home page's lead: the entries and their areas, the variants and the decisions, all from the
 * catalog and never from a number written out. The page sets them in one line with a dot between.
 *
 * {@link homeOpening} calls it while the page builds.
 *
 * @param catalog - The catalog.
 * @returns The facts; none while no entry is published.
 *
 * @example
 * ```ts
 * homeFacts(catalog) // => ['345 entries in 14 areas', '150 variants', '1 decision']
 * ```
 */
export function homeFacts(catalog: Catalog): string[] {
  const entriesAndAreas = entriesInAreasLine(catalog)
  // Nothing published says nothing of its size
  if (entriesAndAreas === null) {
    return []
  }
  const decisionCount = shownDecisions(catalog).length
  return [
    entriesAndAreas,
    countWords(shownVariants(catalog).length, 'variant', 'variants'),
    // A site with no decision does not count one
    ...(decisionCount > 0
      ? [countWords(decisionCount, 'decision', 'decisions')]
      : []),
  ]
}

/**
 * Works out the home page's opening below its headline and lead: the facts and the pills, so that no pill leads to a
 * place with nothing published (every list of links asks {@link isLive}).
 *
 * `HomePage.astro` calls it while the page builds, and the home page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The facts, and the pills with the main action first.
 *
 * @example
 * ```ts
 * homeOpening(catalog).actions.map((action) => action.label) // => ['Browse the Atlas', 'See every variant']
 * ```
 */
export function homeOpening(catalog: Catalog): HomeOpening {
  const actions: OpeningAction[] = [
    {
      label: BROWSE_THE_ATLAS,
      address: ATLAS_ADDRESS,
      isMain: true,
    },
    {
      label: SEE_EVERY_VARIANT,
      address: VARIANTS_ADDRESS,
      isMain: false,
    },
  ]
  return {
    facts: homeFacts(catalog),
    actions: actions.filter((action) => isLive(catalog, action.address)),
  }
}

/**
 * Works out the stills of the home page's picture: the variants of {@link HOME_STILL_IDS} that are published and have
 * a still, each as the tile the Variants index draws, in that order. The first tiles load at once, since they stand in
 * the first screen.
 *
 * `HomePage.astro` calls it while the page builds, and the home page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The tiles; fewer than three, or none, while a variant is missing.
 *
 * @example
 * ```ts
 * homeStills(catalog).map((tile) => tile.title) // => ['Image cropper · Crop box', 'Liquid glass · Floating glass controls']
 * ```
 */
export function homeStills(catalog: Catalog): VariantTile[] {
  const published = shownVariants(catalog)
  return HOME_STILL_IDS.flatMap((id) => {
    const found = published.find(({ variant }) => variant.id === id)
    const entry = found && entryById(catalog, found.entry.id)
    // A variant that is gone, or has no still yet, is no picture: the row shows the others
    if (!found || !entry || !found.variant.hasStill) {
      return []
    }
    return [variantTile(entry, found.variant, 'eager')]
  })
}
