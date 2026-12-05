import {
  ATLAS_ADDRESS,
  isLive,
  shownDecisions,
  shownVariants,
  VARIANTS_ADDRESS,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { entriesInAreasLine } from '../indexes/index-lists.ts'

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

/**
 * The heading of the home page's list of areas: the one name the top bar, the footer, the 404 and the Atlas index give
 * the list of areas ("The opening of a front door", DESIGN.md).
 */
export const HOME_ATLAS_HEADING = 'Atlas'

/** The label of the home page's main action, the white pill. */
const BROWSE_THE_ATLAS = 'Browse the Atlas'

/** The label of the home page's other action, a dark pill. */
const SEE_EVERY_VARIANT = 'See every variant'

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
