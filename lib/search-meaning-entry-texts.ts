import type { Catalog, Entry } from './catalog.ts'
import { shownVariantsOf } from './catalog.ts'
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
 * Lists every text of the catalog's entries that the table of the meaning layer has to be able to cut: what the
 * entries say of themselves, their phrases, their checks and their variants' lines (the sources' titles are left
 * out, since no vector is made of them).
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
  return catalog.entries.flatMap((entry) => [
    ...textsOfEntry(
      { ...entry, read: [], see: [] },
      shownVariantsOf(catalog, entry),
    ),
    ...entryBagTexts(entry),
  ])
}
