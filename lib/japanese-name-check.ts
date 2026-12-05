import type { Entry } from './catalog.ts'

/** A Japanese name of an entry, with the entry and the address of the page that is said to hold it. */
export interface NameToCheck {
  /** The id of the entry that holds the name. */
  readonly entry: string
  /** The name as the entry writes it. */
  readonly name: string
  /** The address of the page that holds it. */
  readonly url: string
}

/** A mark of HTML: a tag, a comment or a script that a reader of the page never sees as text. */
const MARKUP = /<[^>]*>/gu

/** The characters that stand for others in HTML text (`&amp;`, `&#39;`, `&#x27;`). */
const ENTITY = /&(?:#(?<decimal>\d+)|#x(?<hex>[\da-f]+)|(?<named>[a-z]+));/giu

/** The few named entities a page's text holds. */
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

/** Anything a name is written without when it is compared: spaces, and the marks around the words. */
const SPACING = /[\s ]+/gu

/**
 * Reads a page's HTML as the text a reader sees: the tags taken out, the entities decoded, the width of the letters
 * folded (NFKC), the spaces removed and the letters lowercased.
 *
 * {@link pageHoldsName} calls it for the page and for the name alike, so that "ナビゲーション バー" and
 * "ナビゲーションバー" are one name.
 *
 * @param html - A page, as it is served.
 * @returns The folded text.
 *
 * @example
 * ```ts
 * foldedTextOf('<h1>ナビゲーション &amp; バー</h1>') // => 'ナビゲーション&バー'
 * ```
 */
function foldedTextOf(html: string): string {
  return html
    .replaceAll(MARKUP, ' ')
    .replaceAll(ENTITY, (entity, decimal, hex, named) => {
      // A number stands for one character, a name for the character the table says
      if (decimal !== undefined) {
        return String.fromCodePoint(Number(decimal))
      }
      // A hexadecimal number stands for one character too
      if (hex !== undefined) {
        return String.fromCodePoint(Number.parseInt(hex, 16))
      }
      return NAMED_ENTITIES[String(named).toLowerCase()] ?? entity
    })
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(SPACING, '')
}

/**
 * Tells whether a page holds a name: the name stands in the text of the page, whatever the width of its letters, its
 * spaces and its case.
 *
 * `scripts/check-japanese-names.ts` (`pnpm names:check`) calls it for every `namesJa` of the catalog with the page
 * at its address: a name that no page holds is a name made up.
 *
 * @param html - The page at the address of the name, as it is served.
 * @param name - The name.
 * @returns Whether the page's text holds the name.
 *
 * @example
 * ```ts
 * pageHoldsName('<title>ツールチップ - Wikipedia</title>', 'ツールチップ') // => true
 * ```
 */
export function pageHoldsName(html: string, name: string): boolean {
  return foldedTextOf(html).includes(foldedTextOf(name))
}

/**
 * Lists every name of every entry with its address, in the order of the catalog.
 *
 * @param entries - The entries of the catalog.
 * @returns One item for each name.
 *
 * @example
 * ```ts
 * namesToCheck([drawer])[0] // => { entry: 'drawer', name: 'ドロワー', url: 'https://design.digital.go.jp/dads/components/drawer/' }
 * ```
 */
export function namesToCheck(
  entries: readonly Pick<Entry, 'id' | 'namesJa'>[],
): NameToCheck[] {
  return entries.flatMap((entry) =>
    entry.namesJa.map(({ name, url }) => ({ entry: entry.id, name, url })),
  )
}
