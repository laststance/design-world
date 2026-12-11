import type { Catalog, Entry, SitePage } from './catalog.ts'
import {
  decisionAtAddress,
  exhibitionAtAddress,
  galleriesAddress,
  pickAtAddress,
  shownPages,
  shownVariantsOf,
  systemAtAddress,
} from './catalog.ts'
import { textsOfEntry } from './search-dev-set.ts'

/**
 * Gives the three texts of an entry that each get one vector of the meaning layer.
 *
 * The first holds what the entry says of itself (its names, its definition and its Used for text), the second its
 * English phrases under its title, the third its Japanese phrases: the three views that measured best on the read
 * questions (issue #304). The build step embeds each and writes the vectors into the file the dialog fetches
 * (`features/search-meaning/meaning-file.ts`).
 *
 * @param entry - The entry, as the catalog reads it.
 * @returns The three texts: names and sentences, English phrases, Japanese phrases.
 *
 * @example
 * ```ts
 * entryBagTexts(tooltip)[1] // => 'Tooltip. small label that pops up when I rest the mouse on an icon …'
 * ```
 */
export function entryBagTexts(
  entry: Pick<
    Entry,
    | 'title'
    | 'otherNames'
    | 'definition'
    | 'usedFor'
    | 'describedAs'
    | 'describedAsJa'
  >,
): [string, string, string] {
  return [
    `${[entry.title, ...entry.otherNames].join(', ')}. ${entry.definition} ${entry.usedFor}`,
    `${entry.title}. ${entry.describedAs.join(' ')}`,
    // An entry with no Japanese phrase falls back on its title, so that its vector is never empty
    entry.describedAsJa.join(' ') || entry.title,
  ]
}

/**
 * Gathers the structured prose the catalog knows for a non-entry page (a decision's question and variant rules, a
 * system's maker and scope, an exhibition's pieces, a pick's look-for items, or the galleries list).
 *
 * {@link pageBagTexts} puts this detail into the page's second bag so queries about the page's substance match it.
 *
 * @param catalog - The catalog.
 * @param page - A published non-entry page.
 * @returns Joined summary prose, or empty when the page has no structured catalog record beyond its title and description.
 */
function pageDetailText(catalog: Catalog, page: SitePage): string {
  const decision = decisionAtAddress(catalog, page.address)
  // A decision compares variants on one question, each with its choose-when rule
  if (decision !== undefined) {
    return [
      decision.question,
      ...decision.variants.map((variant) => variant.chooseWhen),
    ].join(' ')
  }
  const system = systemAtAddress(catalog, page.address)
  // A design system records its maker, what it covers and whom it serves
  if (system !== undefined) {
    return [system.maker, system.whatItIs, system.servesWhom].join(' ')
  }
  const exhibition = exhibitionAtAddress(catalog, page.address)
  // An exhibition's live pieces each have a title and a summary
  if (exhibition !== undefined) {
    return exhibition.pieces
      .map((piece) => `${piece.title}. ${piece.summary}`)
      .join(' ')
  }
  const pick = pickAtAddress(catalog, page.address)
  // A gallery pick lists what to look for on that kind of screen and the galleries where examples live
  if (pick !== undefined) {
    return [
      ...pick.lookFor.map((item) => `${item.title}. ${item.text}`),
      ...pick.findIn.map(
        (place) => `${place.galleryName}. ${place.title}. ${place.lookFor}`,
      ),
    ].join(' ')
  }
  // The Galleries landing page lists every gallery with what it is good for and when to open it
  if (page.address === galleriesAddress()) {
    return catalog.galleries
      .map(
        (gallery) => `${gallery.name}. ${gallery.goodFor} ${gallery.openWhen}`,
      )
      .join(' ')
  }
  return ''
}

/**
 * Gives the three texts of a non-entry page (a decision, system, exhibition, gallery, pick, index or About page) that
 * each get one vector of the meaning layer.
 *
 * Without vectors of their own, non-entry pages received a meaning score of zero and dropped whenever the meaning layer
 * arrived (issue #353). Bag 0 and bag 2 hold the title and description; bag 1 adds the page's structured catalog
 * summary when it has one.
 *
 * @param catalog - The catalog, used to look up structured text for decisions, systems, exhibitions, picks and galleries.
 * @param page - The published non-entry page.
 * @returns The three texts for the meaning layer's bags.
 *
 * @example
 * ```ts
 * pageBagTexts(loadCatalog(), shownPages(loadCatalog())[0]!)[0] // => 'Design World. Seen something on a screen …'
 * ```
 */
export function pageBagTexts(
  catalog: Catalog,
  page: SitePage,
): [string, string, string] {
  const base = page.description
    ? `${page.title}. ${page.description}`
    : page.title
  const detail = pageDetailText(catalog, page)
  return [base, detail ? `${base} ${detail}` : base, base]
}

/**
 * Lists every text of the catalog's entries and non-entry pages that the table of the meaning layer has to be able to
 * cut: what entries say of themselves, their phrases, checks and variants' lines, and the bag texts of published
 * non-entry pages (the sources' titles are left out, since no vector is made of them).
 *
 * The table maker cuts the model to the pieces these texts use, and a test counts the characters of them that the
 * table does not hold.
 *
 * @param catalog - The catalog.
 * @returns Each text, as written.
 *
 * @example
 * ```ts
 * catalogTexts(loadCatalog()).includes('Tooltip') // => true
 * ```
 */
export function catalogTexts(catalog: Catalog): string[] {
  return [
    ...catalog.entries.flatMap((entry) => [
      ...textsOfEntry(
        { ...entry, read: [], see: [] },
        shownVariantsOf(catalog, entry),
      ),
      ...entryBagTexts(entry),
    ]),
    ...shownPages(catalog).flatMap((page) => pageBagTexts(catalog, page)),
  ]
}
