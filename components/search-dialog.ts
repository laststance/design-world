import type { UIStrings } from 'blume'

import { ATLAS_ADDRESS, isLive, liveAreas } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { countWords } from '../lib/count-words.ts'
import { AREA_IDS, AREA_LABELS } from '../lib/schemas.ts'
import { SEARCH_PROMPT, SECTIONS, SITE_NAME } from '../lib/site.ts'

import { areaTileStyle } from './area-tiles.ts'

/** What the dialog says when the search cannot load or answer (design review D22). */
const FAILURE_HEADING = 'Search is not available right now.'

/**
 * The words of the search dialog that Blume words for documentation ("Search", "Search docs", "Search documentation…",
 * "Popular", "Something went wrong"), said for this site: the top bar's field and the dialog invite a name or a
 * description, the dialog names itself, the list it shows before a word is typed is called what it is, the areas to
 * browse, and a search that cannot answer says so in the words of the failure state.
 */
const DIALOG_WORDS = {
  button: SEARCH_PROMPT,
  error: FAILURE_HEADING,
  label: `Search ${SITE_NAME}`,
  placeholder: SEARCH_PROMPT,
  popular: 'Browse by area',
} as const

/**
 * The words of the closing link of every list of results, which name what it opens, the Atlas index that lists the
 * areas (design review MISS-W1).
 */
const BROWSE_LABEL = 'Browse the areas of the Atlas'

/** What the preview says while the closing link is the current row: where it leads, since it has no page to show. */
const BROWSE_DESCRIPTION =
  'The Atlas lists its areas, each with the entries it holds. Open one to look through its entries by name.'

/**
 * Three descriptions the dialog offers before a word is typed (design review D22), each in the words of a person who
 * does not know the name, and each putting its entry first (`tests/site/search-dialog.spec.ts` asks them).
 */
const SEARCH_EXAMPLES = [
  'a panel that slides in from the edge of the screen',
  'a short message that pops up in a corner and goes away by itself',
  'the trail of links at the top that shows the pages above this one',
] as const

/** The label over the example descriptions. */
const EXAMPLES_LABEL = 'Try a description'

/**
 * What the dialog says while the search's client and index are on their way: on a slow line that is many seconds
 * (#536), so it says that it loads, and that the wait is the line's.
 */
const LOADING_WORDS =
  'Loading the search… On a slow connection this can take some seconds.'

/** What the miss state offers for a misspelled query: the script writes the nearest names in place of `{query}`. */
const SUGGESTION_WORDS = 'Did you mean "{query}"?'

/** The words of the control that loads the search again after a failure. */
const RETRY_LABEL = 'Try again'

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

/** A link of the dialog that is no result: its words and its address. */
interface DialogLink {
  readonly label: string
  readonly href: string
}

/** The link that ends every list of results, with what the preview says of it while it is the current row. */
interface BrowseLink extends DialogLink {
  readonly description: string
}

/** What the dialog shows when a search finds nothing, as words and links; the query is written in by Blume's script. */
interface SearchMiss {
  /** "0 results for": the query follows. */
  readonly heading: string
  /** What to try next. */
  readonly advice: string
  /**
   * One sentence that names the areas not open yet (design review D16), in words and not as links; `null` when every
   * area is open.
   */
  readonly notOpenYet: string | null
  /**
   * `Did you mean "{query}"?`: the script writes in the nearest names of a misspelled query, when the search has some
   * (#532), as one run of words, so that the control's name reads as it shows.
   */
  readonly suggestionWords: string
  /** The label over the areas; `null` when no area is published, and then no list stands under it either. */
  readonly areasLabel: string | null
  /** The live areas, in the Atlas's order. */
  readonly areas: readonly DialogAreaLink[]
}

/** What the dialog shows when the search cannot load or answer (design review D22). */
interface SearchFailure {
  /** "Search is not available right now." */
  readonly heading: string
  /** The words of the control that loads the search again. */
  readonly retry: string
  /** The link to browse instead; `null` when no area is published. */
  readonly browse: DialogLink | null
}

/**
 * What the dialog's script reads from the site (as JSON, in the element marked `data-blume-search-site`): the words
 * while it loads, the examples before a word is typed, and the link that ends every list of results.
 */
interface SearchDialogSite {
  /** What the dialog says while the search loads (#536). */
  readonly loading: string
  /** The label over the examples. */
  readonly examplesLabel: string
  /** Three descriptions a reader can try with one press. */
  readonly examples: readonly string[]
  /** The link every list of results ends with (design review D7); `null` when no area is published. */
  readonly browse: BrowseLink | null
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
    notOpenYet: notOpenYetSentence(
      AREA_IDS.filter(
        (area) =>
          !live.some(({ id }) => id === area) &&
          !isLiveSectionNamed(catalog, AREA_LABELS[area]),
      ).map((area) => AREA_LABELS[area]),
    ),
    suggestionWords: SUGGESTION_WORDS,
    areasLabel: areas.length > 0 ? MISS_AREAS_LABEL : null,
    areas,
  }
}

/**
 * Says whether a section of the top bar that goes by a name is live: an area with no entry of its own can still be open
 * under its name, as Systems is, whose systems stand at `/systems` and whose tile on the Atlas leads there (#747), so
 * the miss state must not call it closed (#807).
 *
 * {@link searchMiss} calls it for each area with no entry.
 *
 * @param catalog - The catalog.
 * @param label - The area's name, as {@link AREA_LABELS} gives it.
 * @returns Whether a section of that name is live; `false` when the top bar has no section of that name.
 *
 * @example
 * ```ts
 * isLiveSectionNamed(catalog, 'Systems') // => true, while a system is published
 * isLiveSectionNamed(catalog, 'Motion') // => false: no section goes by that name
 * ```
 */
function isLiveSectionNamed(catalog: Catalog, label: string): boolean {
  return SECTIONS.some(
    (section) => section.label === label && isLive(catalog, section.path),
  )
}

/**
 * Names the areas that are not open yet in one sentence, as the miss state says them (design review D16): words, never
 * links, since a link goes only to what is live.
 *
 * @param labels - The names of the areas with no entry, in the Atlas's order.
 * @returns The sentence; `null` when every area is open.
 *
 * @example
 * ```ts
 * notOpenYetSentence(['Motion']) // => 'The Motion area is not open yet.'
 * notOpenYetSentence(['Motion', 'Type']) // => 'The Motion and Type areas are not open yet.'
 * ```
 */
function notOpenYetSentence(labels: readonly string[]): string | null {
  // Every area open: nothing to say
  if (labels.length === 0) {
    return null
  }
  const names = new Intl.ListFormat('en-GB', {
    style: 'long',
    type: 'conjunction',
  }).format(labels)
  // One area is named in the singular, more in the plural
  return labels.length === 1
    ? `The ${names} area is not open yet.`
    : `The ${names} areas are not open yet.`
}

/**
 * The link that sends a reader to browse instead of searching: the Atlas index, which lists the areas, while it is
 * live.
 *
 * @param catalog - The catalog.
 * @returns The link, or `null` while the Atlas has no live area.
 */
function browseLink(catalog: Catalog): DialogLink | null {
  // A link goes only to what is live (design review D16)
  return isLive(catalog, ATLAS_ADDRESS)
    ? { label: BROWSE_LABEL, href: ATLAS_ADDRESS }
    : null
}

/**
 * Words and link of the failure state of the search dialog: what is said when the search cannot load or answer, the
 * control that tries again and the link to browse instead (design review D22).
 *
 * {@link SearchMissPanel} calls it while a page renders, beside {@link searchMiss}.
 *
 * @param catalog - The catalog.
 * @returns The failure state's words and its link.
 *
 * @example
 * ```ts
 * searchFailure(catalog)
 * // => { heading: 'Search is not available right now.', retry: 'Try again', browse: { label: 'Browse the areas of the Atlas', href: '/atlas' } }
 * ```
 */
export function searchFailure(catalog: Catalog): SearchFailure {
  return {
    heading: FAILURE_HEADING,
    retry: RETRY_LABEL,
    browse: browseLink(catalog),
  }
}

/**
 * What the search dialog's script reads from the site, as the JSON of a script element: the words it says while the
 * search loads, the three example descriptions it offers before a word is typed, and the link that ends every list of
 * results.
 *
 * {@link SearchMissPanel} calls it while a page renders and writes it into the element the patch of Blume's dialog
 * reads (`data-blume-search-site`). A `<` is escaped, so that no text of it can close the script element.
 *
 * @param catalog - The catalog.
 * @returns The dialog's site data, as JSON safe inside a script element.
 *
 * @example
 * ```ts
 * JSON.parse(searchDialogSiteJson(catalog)).browse // => { label: 'Browse the areas of the Atlas', href: '/atlas' }
 * ```
 */
export function searchDialogSiteJson(catalog: Catalog): string {
  const browse = browseLink(catalog)
  // With no entry published an example would find nothing, so none is offered, and no link leads to browse
  const site: SearchDialogSite = {
    loading: LOADING_WORDS,
    examplesLabel: EXAMPLES_LABEL,
    examples: browse === null ? [] : SEARCH_EXAMPLES,
    browse:
      browse === null ? null : { ...browse, description: BROWSE_DESCRIPTION },
  }
  return JSON.stringify(site).replaceAll('<', String.raw`\u003c`)
}
