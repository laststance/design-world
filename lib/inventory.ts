import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import { shownEntries, type Catalog, type Entry } from './catalog.ts'
import type { AreaId } from './schemas.ts'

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

/** One kind of name the inventory holds. */
type Category = (typeof CATEGORIES)[number]

/**
 * The area of the Atlas that holds things of each kind the inventory names: the kind of a row, read as the kind of an
 * entry. {@link destinationOf} reads it for a row that names a CSS property.
 */
const AREA_OF_CATEGORY: Readonly<Record<Category, AreaId>> = {
  techniques: 'styles',
  components: 'components',
  patterns: 'patterns',
  colour: 'color',
  'device-optimisation': 'devices',
  'interaction-moments': 'interactions',
  layout: 'layout',
  typography: 'typography',
  'css-effects': 'effects',
  animation: 'motion',
  'page-types': 'pages',
  'ux-laws': 'ux',
  accessibility: 'accessibility',
}

/** Where MDN keeps its pages of CSS: a row one of them holds names a CSS property, selector, at-rule or value. */
const CSS_PAGES = 'https://developer.mozilla.org/en-US/docs/Web/CSS/'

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

/** The inventory last read from each file, with the time the file last changed: every page of a build reads one. */
const inventoriesRead = new Map<
  string,
  { readonly changedAt: number; readonly inventory: Inventory }
>()

/**
 * Reads the inventory file of a project, once for as long as the file does not change: each entry page of a build
 * shows the design systems' names, which the inventory holds, and reading the file for each page would parse it
 * hundreds of times.
 *
 * It is the one reader of the file: the system pages, the entry pages and the tests that count the inventory call it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The inventory; the same object while the file has not changed since it was last read.
 * @throws When the file is missing or wrong ({@link parseInventory}).
 *
 * @example
 * ```ts
 * readInventory().rows.length // => 3030
 * ```
 */
export function readInventory(projectRoot: string = process.cwd()): Inventory {
  const file = join(projectRoot, INVENTORY_FILE)
  const changedAt = statSync(file).mtimeMs
  const known = inventoriesRead.get(file)
  // A file not changed since it was read gives the inventory read then
  if (known?.changedAt === changedAt) {
    return known.inventory
  }
  const inventory = parseInventory(readFileSync(file, 'utf8'))
  inventoriesRead.set(file, { changedAt, inventory })
  return inventory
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
 * {@link destinationOf} and the tests that look for a name twice call it.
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
 * {@link destinationOf} and system row matching use this rule.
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
 * Finds the live entries that carry any of some names (title, other name or kind), each once, in catalog order: a name
 * matches a name written the same way only ({@link namesMatch}).
 *
 * {@link destinationOf}, {@link entryCalled} and {@link entriesCalled} read their candidates from it.
 *
 * @param index - The catalog's folded name index.
 * @param names - Names to look for.
 * @returns The matching entries, each once, in catalog order.
 */
function entriesCarrying(index: NameIndex, names: readonly string[]): Entry[] {
  const positions = new Set<number>()
  // Collect matching catalog positions for each requested name
  for (const name of names) {
    // Record every entry position indexed under this folded name, written this way
    for (const position of index.positionsByWriting[writingOf(name)].get(
      foldName(name),
    ) ?? []) {
      positions.add(position)
    }
  }
  return [...positions]
    .toSorted((first, second) => first - second)
    .map((position) => index.entries[position])
    .filter((entry) => entry !== undefined)
}

/**
 * Lists every name an entry goes by: its title, its other names and its kinds.
 *
 * @param entry - A live entry.
 * @returns The names as the entry's file writes them.
 */
function entryNamesOf(entry: Entry): string[] {
  return [entry.title, ...entry.otherNames, ...(entry.kinds ?? [])]
}

/**
 * Tells whether a page of MDN's CSS reference holds a row: the row then names a CSS property, a selector, an at-rule
 * or a value, which is written like a word ("white-space", "rule") and names a property of a thing, never a part.
 *
 * @param row - A row of the inventory.
 * @returns Whether one of the row's pages is a CSS page of MDN.
 */
function isCssName(row: InventoryRow): boolean {
  return row.sources.some((mention) => mention.url.startsWith(CSS_PAGES))
}

/**
 * Finds where a row leads in the site: the one live entry of the thing the row names, or none while the site has no
 * entry for it. A row is one thing and an entry is one thing, so a row never leads to two entries.
 *
 * Three steps, each read from the catalog and the row alone, so that a new entry takes its rows in the moment it is
 * written and no destination is stored:
 *
 * 1. The entries that carry a name of the row (title, other name or kind), however the two write the letter case, the
 *    spaces and the punctuation, an all-caps acronym (`CART`) matching only an all-caps name and code (`<em>`) only
 *    code ({@link namesMatch}).
 * 2. A row that names a CSS property keeps only the entries of its own kind (its category's area) and those that write
 *    one of its names exactly as the row does: "white-space" (how text wraps) never leads to Whitespace (the empty
 *    space of a layout), "text-box" to Text input or "rule" to Rule, while "box-shadow" leads to Box shadow and
 *    "mix-blend-mode" to Blend mode, which writes that name (#738).
 * 3. Of several entries, the one that the row's own name names: its title first, then another name of it, then the
 *    entry whose title is one of the row's other spellings. Row "Divider", which spells itself "horizontal rule", leads
 *    to Divider and not to Rule, which goes by that name too (#809). Where two entries stand even then, the names
 *    cannot tell the thing, and the row leads to none.
 *
 * The design systems' names and the inventory's tests call it.
 *
 * @param catalog - The catalog.
 * @param row - A row of the inventory.
 * @returns The entry; none while the site has no entry for the thing.
 *
 * @example
 * ```ts
 * destinationOf(catalog, dividerRow)?.id // => 'divider'
 * ```
 */
export function destinationOf(
  catalog: Catalog,
  row: InventoryRow,
): Entry | undefined {
  const index = nameIndexOf(catalog)
  const names = namesOf(row)
  const named = entriesCarrying(index, names)
  // A CSS name leads only to a thing of its kind, or to an entry that writes the name as the row does
  const candidates = isCssName(row)
    ? named.filter(
        (entry) =>
          entry.area === AREA_OF_CATEGORY[row.category] ||
          entryNamesOf(entry).some((name) => names.includes(name)),
      )
    : named
  return theOneNamed(candidates, row.name, names)
}

/**
 * Lists every live entry that a row's names name, by their spelling alone: the entries {@link destinationOf} chooses
 * from, before the kind of a CSS name and the row's own name pick one. It is {@link entriesCalled} of the row's names.
 *
 * The copy check of NameThatUI's pages (`lib/namethatui-runs.ts`) calls it, so that an entry stays held to every page
 * whose names it carries; issue #829 moves that caller to {@link entriesCalled} and removes this function.
 *
 * @param catalog - The catalog.
 * @param row - A row of the inventory.
 * @returns The entries, each once, in the catalog's order; none while no entry carries a name of the row.
 *
 * @example
 * ```ts
 * destinationsOf(catalog, dividerRow).map((entry) => entry.id) // => ['divider', 'rule']
 * ```
 */
export function destinationsOf(catalog: Catalog, row: InventoryRow): Entry[] {
  return entriesCalled(catalog, namesOf(row))
}

/**
 * Picks the one entry that some names name, of the entries that carry one of them: the entry whose title is the own
 * name, then the entry that goes by the own name, then the entry whose title is one of the other names. The first of
 * these that holds an entry decides, and it decides only when it holds one: two entries there are two things the
 * names cannot tell apart.
 *
 * {@link destinationOf} calls it for a row, and {@link entryCalled} for a name alone.
 *
 * @param candidates - The entries that carry one of the names.
 * @param ownName - The name the thing goes by first: a row's own name, or the name asked for.
 * @param names - Every name of the thing, the own name among them.
 * @returns The entry; none when no entry or more than one stands.
 */
function theOneNamed(
  candidates: readonly Entry[],
  ownName: string,
  names: readonly string[],
): Entry | undefined {
  const tiers: readonly ((entry: Entry) => boolean)[] = [
    (entry) => namesMatch(ownName, entry.title),
    (entry) => entryNamesOf(entry).some((name) => namesMatch(ownName, name)),
    (entry) => names.some((name) => namesMatch(name, entry.title)),
    () => true,
  ]
  // The first tier that holds an entry decides
  for (const holds of tiers) {
    const held = candidates.filter(holds)
    // A tier with no entry passes the choice on, and one with two entries leaves the thing unknown
    if (held.length > 0) {
      return held.length === 1 ? held[0] : undefined
    }
  }
  return undefined
}

/**
 * Finds the one live entry that goes by a name: the entry whose title is the name, else the one entry that has it as
 * another name or a kind, however the two write the letter case, the spaces and the punctuation, an all-caps acronym
 * matching only an all-caps name and code only code ({@link namesMatch}).
 *
 * A design system's page calls it for a name that the system's file gives one of its parts.
 *
 * @param catalog - The catalog.
 * @param name - The name to look for.
 * @returns The entry; none while no entry, or more than one entry that does not have it as its title, goes by it.
 *
 * @example
 * ```ts
 * entryCalled(catalog, 'Side panel')?.id // => 'drawer'
 * ```
 */
export function entryCalled(catalog: Catalog, name: string): Entry | undefined {
  const index = nameIndexOf(catalog)
  const candidates = entriesCarrying(index, [name])
  return theOneNamed(candidates, name, [name])
}

/**
 * Finds the live entries that a row's names, or any names, name: every entry whose title, other name or kind is one of
 * them, however the two write the letter case, the spaces and the punctuation, written the same way
 * ({@link namesMatch}). Several entries can carry one spelling ("Text field" names the input and is a spelling of
 * the row Form Field); where a row leads is the one entry of {@link destinationOf}.
 *
 * The inventory's tests call it to hold that every live entry has a name the sources hold.
 *
 * @param catalog - The catalog.
 * @param names - The names to look for.
 * @returns The entries, each once, in the catalog's order; none while no entry goes by any of the names.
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
  return entriesCarrying(nameIndexOf(catalog), names)
}

/** What {@link nameIndexOf} keeps of a catalog: its live entries, and where each folded name stands for each way a name is written. */
interface NameIndex {
  readonly entries: readonly Entry[]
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
 * {@link entriesCarrying} reads it. Folding every entry's names for each of the inventory's
 * rows cost the product of the two (2342 rows by 389 entries, 2.5 s in CI), and the entries and the rows only grow. A
 * catalog is read once and never changed, so its index is kept for as long as the catalog lives.
 *
 * @param catalog - The catalog.
 * @returns The live entries, and a folded lookup table for the names written each way.
 */
function nameIndexOf(catalog: Catalog): NameIndex {
  const known = nameIndexes.get(catalog)
  // A catalog that was looked up before keeps its index
  if (known !== undefined) {
    return known
  }
  const entries = shownEntries(catalog)
  const positionsByWriting: Record<NameWriting, Map<string, number[]>> = {
    acronym: new Map(),
    code: new Map(),
    word: new Map(),
  }
  // Every entry is folded once, whatever the number of rows
  for (const [position, entry] of entries.entries()) {
    const rawNames = entryNamesOf(entry)
    // Names written one way stay apart from names written another way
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
  const index = { entries, positionsByWriting }
  nameIndexes.set(catalog, index)
  return index
}
