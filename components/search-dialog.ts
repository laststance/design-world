import type { UIStrings } from 'blume'

import { liveAreas } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { countWords } from '../lib/count-words.ts'
import { SEARCH_PROMPT, SITE_NAME } from '../lib/site.ts'

import { areaTileStyle } from './area-tiles.ts'

/**
 * The words of the search dialog that Blume words for documentation ("Search", "Search docs", "Search documentation…",
 * "Popular"), said for this site: the top bar's field and the dialog invite a name or a description, the dialog names
 * itself, and the list it shows before a word is typed is called what it is, the areas to browse.
 */
const DIALOG_WORDS = {
  button: SEARCH_PROMPT,
  label: `Search ${SITE_NAME}`,
  placeholder: SEARCH_PROMPT,
  popular: 'Browse by area',
} as const

/** What the dialog says first when a search finds nothing; the query follows in quotes. */
const MISS_HEADING = '0 results for'

/** What the dialog advises when a search finds nothing and there are areas to browse. */
const MISS_ADVICE =
  'Nothing in the Atlas is described with these words yet. Try other words, or browse instead.'

/** What the dialog advises when a search finds nothing and no area is published: nothing invites the reader to browse. */
const MISS_ADVICE_WITHOUT_AREAS =
  'Nothing in the Atlas is described with these words yet. Try other words.'

/** The label over the areas a reader can browse. */
const MISS_AREAS_LABEL = DIALOG_WORDS.popular

/** The icon the dialog shows beside an area, before a word is typed (a name of Blume's icon set). */
const AREA_ICON = 'layout-grid'

/** An area as the dialog links to it. */
interface DialogAreaLink {
  readonly label: string
  readonly address: string
  /** "94 entries". */
  readonly entryCount: string
  /** The tile's share of the grid at each width the panel steps at (`area-tiles.ts`), as an inline style. */
  readonly tileStyle: string
}

/** What the dialog shows when a search finds nothing, as words and links; the query is written in by Blume's script. */
interface SearchMiss {
  /** "0 results for": the query follows. */
  readonly heading: string
  /** What to try next. */
  readonly advice: string
  /** The label over the areas; `null` when no area is published, and then no list stands under it either. */
  readonly areasLabel: string | null
  /** The live areas, in the Atlas's order. */
  readonly areas: readonly DialogAreaLink[]
}

/**
 * Gives the search dialog and the top bar's field the site's own words in place of Blume's documentation words, so
 * that both ask for a name or a description (the field's name is its visible word, and its tooltip's), and the dialog
 * names what it lists.
 *
 * {@link SiteHeader} calls it while a page renders, with the strings Blume passes the header.
 *
 * @param strings - The dialog's strings as Blume passes them to the header; none when the page has no search.
 * @returns The same strings with the site's `button`, `label`, `placeholder` and `popular` words; `undefined` when given
 *   none.
 *
 * @example
 * ```ts
 * searchDialogStrings(blumeStrings)?.placeholder // => 'Search or describe a UI'
 * ```
 */
export function searchDialogStrings(
  strings: UIStrings['search'] | undefined,
): UIStrings['search'] | undefined {
  // A page with no search has no strings to word
  return strings === undefined ? undefined : { ...strings, ...DIALOG_WORDS }
}

/**
 * Lists the areas the dialog shows before a word is typed, as `search.popular` links for Blume's configuration.
 *
 * `blume.config.ts` calls it when Blume loads the configuration. It lists only live areas, since {@link liveAreas}
 * asks {@link isLive} of each.
 *
 * @param catalog - The catalog.
 * @returns One link per live area, in the Atlas's order; none while the site has no entry.
 *
 * @example
 * ```ts
 * searchPopularLinks(catalog)
 * // => [{ label: 'Components', href: '/atlas/components', icon: 'layout-grid' }]
 * ```
 */
export function searchPopularLinks(
  catalog: Catalog,
): { label: string; href: string; icon: string }[] {
  return liveAreas(catalog).map((area) => ({
    label: area.label,
    href: area.address,
    icon: AREA_ICON,
  }))
}

/**
 * Words and links of the miss state of the search dialog: what is said when a search finds nothing, and the live areas
 * the reader can go to instead.
 *
 * {@link SearchMissPanel} calls it while a page renders. It lists only live areas, since {@link liveAreas}
 * asks {@link isLive} of each, and with none it promises nothing to browse.
 *
 * @param catalog - The catalog.
 * @returns The miss state's words, and its areas with their numbers of entries.
 *
 * @example
 * ```ts
 * searchMiss(catalog).areas[0]
 * // => { label: 'Components', address: '/atlas/components', entryCount: '94 entries', tileStyle: '--span-2: 6; --span-3: 4; --span-4: 3' }
 * searchMiss(catalogWithoutEntries).areasLabel // => null
 * ```
 */
export function searchMiss(catalog: Catalog): SearchMiss {
  const live = liveAreas(catalog)
  const areas = live.map((area, position) => ({
    label: area.label,
    address: area.address,
    entryCount: countWords(area.entryCount, 'entry', 'entries'),
    tileStyle: areaTileStyle(position, live.length),
  }))
  // With no area to browse the advice and the label that point to one are left out
  return {
    heading: MISS_HEADING,
    advice: areas.length > 0 ? MISS_ADVICE : MISS_ADVICE_WITHOUT_AREAS,
    areasLabel: areas.length > 0 ? MISS_AREAS_LABEL : null,
    areas,
  }
}
