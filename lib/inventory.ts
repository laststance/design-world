import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import { shownEntries, type Catalog, type Entry } from './catalog.ts'

/**
 * The file the inventory is kept in, from the project's root. It is the one list of the world's interface names the
 * site collects entries from (`PRODUCT_GOAL.md`, "載せるもの 3"): data, written from the sources' own indexes by
 * `scripts/build-inventory.py` (`python3 -I scripts/build-inventory.py`), which is not part of the site, and read by
 * {@link readInventory} alone.
 */
export const INVENTORY_FILE = 'lib/inventory.json'

/**
 * The kinds of name the inventory holds, in the order the owner's goal lists them. Each row has exactly one.
 *
 * - `techniques`: web design techniques and the named styles of a look
 * - `components`: the parts of an interface
 * - `patterns`: what people do with several parts together
 * - `colour`: colour and theming
 * - `device-optimisation`: phone, tablet, desktop, touch, pointer
 * - `interaction-moments`: hover, focus, press, drag, drop, paste, scroll, resize, select
 * - `layout`, `typography`
 * - `css-effects`, `animation`
 * - `page-types`: kinds of page
 * - `ux-laws`
 * - `accessibility`
 */
const CATEGORIES = [
  'techniques',
  'components',
  'patterns',
  'colour',
  'device-optimisation',
  'interaction-moments',
  'layout',
  'typography',
  'css-effects',
  'animation',
  'page-types',
  'ux-laws',
  'accessibility',
] as const

/** Words a reader sees: never empty, never only spaces. */
const TEXT = z.string().trim().min(1)

/** The id of a source: lowercase words joined by single hyphens. */
const SOURCE_ID = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, {
  error: 'A source id is lowercase words joined by single hyphens.',
})

/** An address a link check can open: `https` only. */
const SOURCE_ADDRESS = z.url({
  protocol: /^https$/u,
  error: 'Give the full address, starting with https://.',
})

/** One place the names were collected from: its id, what it is called and the address its names were read from. */
const SOURCE = z.strictObject({
  id: SOURCE_ID,
  label: TEXT,
  index: SOURCE_ADDRESS,
})

/** One candidate source that was checked while building the inventory and could not provide a readable English name index. */
const UNREADABLE_SOURCE = z.strictObject({
  id: SOURCE_ID,
  label: TEXT,
  url: SOURCE_ADDRESS,
  checkedOn: z.iso.date(),
  status: z.int().min(0),
  reason: TEXT,
})

/**
 * One place a name stands: the source, the page there and, when the source writes the name otherwise than the row
 * does, the name as the source writes it. A name and an address only: no definition of a source is kept.
 */
const MENTION = z.strictObject({
  source: SOURCE_ID,
  name: TEXT.optional(),
  url: SOURCE_ADDRESS,
})

/** One thing the world has a name for: its name, its other spellings, its one kind and where sources hold it. */
const ROW = z.strictObject({
  name: TEXT,
  category: z.enum(CATEGORIES),
  spellings: z.array(TEXT),
  sources: z.array(MENTION).min(1),
})

/**
 * The inventory: where it came from, any sources checked and found unreadable, why the owner's captures and trials are
 * no source of their own (`capturesAndTrials`, the site's own sentence), and its rows from the most seen to the least.
 */
const INVENTORY = z
  .strictObject({
    generatedOn: z.iso.date(),
    sources: z.array(SOURCE).min(1),
    unreadableSources: z.array(UNREADABLE_SOURCE).default([]),
    capturesAndTrials: TEXT.optional(),
    rows: z.array(ROW).min(1),
  })
  .superRefine((inventory, context) => {
    const known = new Set(inventory.sources.map((source) => source.id))
    inventory.rows.forEach((row, rowIndex) => {
      row.sources.forEach((mention, mentionIndex) => {
        // A mention of a source the file does not list cannot be traced to its index
        if (!known.has(mention.source)) {
          context.addIssue({
            code: 'custom',
            path: ['rows', rowIndex, 'sources', mentionIndex, 'source'],
            message: `"${mention.source}" is no source of the inventory: list it under sources.`,
          })
        }
      })
    })
  })

/** The inventory, read and checked. */
type Inventory = z.infer<typeof INVENTORY>

/** One row of the inventory. */
export type InventoryRow = Inventory['rows'][number]

/**
 * Checks the text of an inventory file against its schema and hands the inventory out.
 *
 * The reader of the file calls it ({@link readInventory}), and so do the tests that hand it a wrong file.
 *
 * @param text - The file's text: JSON.
 * @returns The inventory.
 * @throws When the text is no JSON, or a key, a category, a source or an address is wrong: the error names each
 * problem with its place.
 *
 * @example
 * ```ts
 * parseInventory(text).rows[0]?.name // => 'Button'
 * ```
 */
export function parseInventory(text: string): Inventory {
  const parsed = INVENTORY.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(`${INVENTORY_FILE}:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Reads the inventory file of a project.
 *
 * It is the one reader of the file: the tests that count the inventory call it, and so will whatever picks the
 * names an entry is written for.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The inventory.
 * @throws When the file is missing or wrong ({@link parseInventory}).
 *
 * @example
 * ```ts
 * readInventory().rows.length // => 2341
 * ```
 */
export function readInventory(projectRoot: string = process.cwd()): Inventory {
  return parseInventory(readFileSync(join(projectRoot, INVENTORY_FILE), 'utf8'))
}

/**
 * Counts the distinct sources that hold a name: how often the world sees it, as far as the sources tell.
 *
 * The rows stand in this order (most sources first).
 *
 * @param row - A row of the inventory.
 * @returns How many sources have a page for the name; a source with two pages counts once.
 *
 * @example
 * ```ts
 * sourceCountOf(row) // => 5
 * ```
 */
export function sourceCountOf(row: InventoryRow): number {
  return new Set(row.sources.map((mention) => mention.source)).size
}

/**
 * Lists every name a row goes by: its own, then its other spellings.
 *
 * @param row - A row of the inventory.
 * @returns The names, none twice.
 *
 * @example
 * ```ts
 * namesOf(row) // => ['Popover', 'Popup', 'Flyout']
 * ```
 */
export function namesOf(row: InventoryRow): string[] {
  return [row.name, ...row.spellings]
}

/**
 * Writes a name the way the inventory compares names: lowercase, with every character that is no letter and no digit
 * taken out, so that "Box shadow", "box-shadow" and "Box-Shadow()" are one name.
 *
 * {@link destinationsOf} and the tests that look for a name twice call it.
 *
 * @param name - A name as a source, a row or an entry writes it.
 * @returns The name to compare by.
 *
 * @example
 * ```ts
 * foldName('Linear-gradient()') // => 'lineargradient'
 * ```
 */
export function foldName(name: string): string {
  return name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '')
}

/** How a name is written: an all-caps acronym (`CART`), code (`<em>`, `::backdrop`, `@media`, `log()`) or a word. */
type NameWriting = 'acronym' | 'code' | 'word'

/** Every way a name can be written, so that the name index keeps one table for each. */
const NAME_WRITINGS: readonly NameWriting[] = ['acronym', 'code', 'word']

/**
 * Tells how a name is written. A name matches only a name written the same way: an all-caps acronym (`CART`) never an
 * ordinary word (`Cart`), and a name written as code (the element `<em>`, the selector `::backdrop`, the at-rule
 * `@media`, the function `log()`) never a word, which folds alike but names another thing (the unit Em, the Log role).
 *
 * @param name - A name or spelling from the inventory or catalog.
 * @returns `acronym` for two or more capitals and nothing else, `code` for an element, a selector, an at-rule or a
 * function, and `word` for anything else (a CSS property such as `box-shadow` is written as words would be).
 *
 * @example
 * ```ts
 * writingOf('<em>') // => 'code'
 * ```
 */
function writingOf(name: string): NameWriting {
  const trimmed = name.trim()
  // Two or more capitals and nothing else is an acronym
  if (/^\p{Lu}{2,}$/u.test(trimmed)) {
    return 'acronym'
  }
  // An element, a pseudo-class or pseudo-element, an at-rule or a function is code
  if (/^(?:<[^<>]+>|::?[a-z]|@[a-z])|\(\)$/u.test(trimmed)) {
    return 'code'
  }
  return 'word'
}

/**
 * Tells whether two interface names refer to the same folded name while keeping names written otherwise apart: an
 * all-caps acronym (such as `CART`) from an ordinary word (such as `Cart`), and code (such as `<em>`) from a word
 * (such as `Em`).
 *
 * {@link destinationsOf} and system row matching use this rule.
 *
 * @param candidate - One name (for example a row's spelling).
 * @param target - Another name (for example an entry's title or a system's part name).
 * @returns Whether the two names match.
 *
 * @example
 * ```ts
 * namesMatch('CART', 'Cart') // => false
 * ```
 */
export function namesMatch(candidate: string, target: string): boolean {
  // Names with different folded forms never match
  if (foldName(candidate) !== foldName(target)) {
    return false
  }
  // An acronym only matches an acronym, code only code
  return writingOf(candidate) === writingOf(target)
}

/**
 * Resolves a list of names to deduplicated live entries in catalog order using a caller-selected index bucket per name.
 *
 * {@link destinationsOf} and {@link entriesCalled} share this lookup so ordering and deduplication stay in one place.
 *
 * @param index - The catalog's folded name index.
 * @param names - Names to resolve.
 * @param bucketFor - Chooses which folded map to query for a given raw name.
 * @returns The matching entries, each once, in catalog order.
 */
function lookupEntries(
  index: NameIndex,
  names: readonly string[],
  bucketFor: (name: string) => ReadonlyMap<string, readonly number[]>,
): Entry[] {
  const positions = new Set<number>()
  // Collect matching catalog positions for each requested name
  for (const name of names) {
    // Record every entry position indexed under this folded name
    for (const position of bucketFor(name).get(foldName(name)) ?? []) {
      positions.add(position)
    }
  }
  return [...positions]
    .toSorted((first, second) => first - second)
    .map((position) => index.entries[position])
    .filter((entry) => entry !== undefined)
}

/**
 * Finds where a row leads in the site: the live entries whose title or other name matches a name of the row, folding
 * letter case, spaces and punctuation while requiring an all-caps acronym (such as `CART`) to match only an all-caps
 * name and a name written as code (such as `<em>`) only code ({@link namesMatch}).
 *
 * The destination is never stored: it is read from the catalog each time, so that a new entry takes its rows in the
 * moment it is written.
 *
 * @param catalog - The catalog.
 * @param row - A row of the inventory.
 * @returns The entries, each once, by title; none while the site has no entry for the name.
 *
 * @example
 * ```ts
 * destinationsOf(catalog, row).map((entry) => entry.id) // => ['drawer']
 * ```
 */
export function destinationsOf(catalog: Catalog, row: InventoryRow): Entry[] {
  const index = nameIndexOf(catalog)
  return lookupEntries(
    index,
    namesOf(row),
    (name) => index.positionsByWriting[writingOf(name)],
  )
}

/**
 * Finds the live entries that go by any of some names: those whose title or other name is one of them, however the
 * two write the letter case, the spaces and the punctuation.
 *
 * A system's page calls it for the names the system gives its parts.
 *
 * @param catalog - The catalog.
 * @param names - The names to look for.
 * @returns The entries, each once, by title; none while the site has no entry for any of the names.
 *
 * @example
 * ```ts
 * entriesCalled(catalog, ['Side sheet', 'Drawer']).map((entry) => entry.id) // => ['drawer']
 * ```
 */
export function entriesCalled(
  catalog: Catalog,
  names: readonly string[],
): Entry[] {
  const index = nameIndexOf(catalog)
  return lookupEntries(index, names, () => index.positionsByName)
}

/** What {@link nameIndexOf} keeps of a catalog: its live entries, and where each folded name stands, for all names and for each way a name is written. */
interface NameIndex {
  readonly entries: readonly Entry[]
  readonly positionsByName: ReadonlyMap<string, readonly number[]>
  readonly positionsByWriting: Readonly<
    Record<NameWriting, ReadonlyMap<string, readonly number[]>>
  >
}

/** The name index of each catalog looked up so far, so that a catalog's entries are folded once for all the rows. */
const nameIndexes = new WeakMap<Catalog, NameIndex>()

/**
 * Adds one catalog position to a map under a folded key, deduplicating per entry outside this call.
 *
 * @param bucket - The index map to update.
 * @param key - The folded name key.
 * @param position - The entry's index in the catalog's live entries.
 */
function addPosition(
  bucket: Map<string, number[]>,
  key: string,
  position: number,
): void {
  bucket.set(key, [...(bucket.get(key) ?? []), position])
}

/**
 * Folds the title, the other names and the kinds of a catalog's live entries once, and keeps where each folded name
 * stands: a kind points to its entry as an other name does ("Kebab menu" to The three dots, as in the A to Z index).
 *
 * {@link entriesCalled} and {@link destinationsOf} call it. Folding every entry's names for each of the inventory's
 * rows cost the product of the two (2342 rows by 389 entries, 2.5 s in CI), and the entries and the rows only grow. A
 * catalog is read once and never changed, so its index is kept for as long as the catalog lives.
 *
 * @param catalog - The catalog.
 * @returns The live entries, and folded lookup tables for all names and for the names written each way.
 */
function nameIndexOf(catalog: Catalog): NameIndex {
  const known = nameIndexes.get(catalog)
  // A catalog that was looked up before keeps its index
  if (known !== undefined) {
    return known
  }
  const entries = shownEntries(catalog)
  const positionsByName = new Map<string, number[]>()
  const positionsByWriting: Record<NameWriting, Map<string, number[]>> = {
    acronym: new Map(),
    code: new Map(),
    word: new Map(),
  }
  // Every entry is folded once, whatever the number of rows
  for (const [position, entry] of entries.entries()) {
    const rawNames = [entry.title, ...entry.otherNames, ...(entry.kinds ?? [])]
    // Each entry is listed once under each folded name for general lookup
    for (const key of new Set(rawNames.map(foldName))) {
      addPosition(positionsByName, key, position)
    }
    // For row-to-entry matching, names written one way stay apart from names written another way
    for (const writing of NAME_WRITINGS) {
      const folded = rawNames
        .filter((name) => writingOf(name) === writing)
        .map(foldName)
      // Each entry is listed once under each folded name written that way
      for (const key of new Set(folded)) {
        addPosition(positionsByWriting[writing], key, position)
      }
    }
  }
  const index = {
    entries,
    positionsByName,
    positionsByWriting,
  }
  nameIndexes.set(catalog, index)
  return index
}
