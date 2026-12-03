import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import matter from 'blume/core/frontmatter.ts'
import type { z } from 'zod'

import {
  draftSwitchProblem,
  isOneOffBlumeCommand,
  withOwnProgramPath,
} from './draft-mode.ts'
import { isPageFile } from './page-files.ts'
import {
  AREA_IDS,
  AREA_LABELS,
  ENTRY_ID,
  TERM_PAGE,
  VARIANT,
} from './schemas.ts'
import type { AreaId, Source, VariantData } from './schemas.ts'
import { deriveSearchKeywords } from './search-keywords.ts'

/** The folder Blume reads pages from (`content.root` in blume.config.ts). */
export const CONTENT_FOLDER = 'content'

/** The folder that holds one JSON file per variant, in a folder per entry. */
const VARIANTS_FOLDER = 'variants'

/** The environment variable that lets the catalog show drafts; `build:review` and `dev` set it to `1`. */
const SHOW_DRAFTS_VARIABLE = 'DESIGN_WORLD_SHOW_DRAFTS'

/** The address of the Atlas, the one section that holds entries so far. */
const ATLAS_ADDRESS = '/atlas'

/** The Atlas's folder under the content root. */
const ATLAS_FOLDER = 'atlas'

/** Where an entry's file lives: `content/atlas/<area>/<entry-id>.mdx` (or `.md`). */
const ENTRY_FILE = /^content\/atlas\/(?<area>[^/]+)\/(?<id>[^/]+)\.mdx?$/u

/** Where a variant's file lives: `variants/<entry-id>/<variant-id>.json`. */
const VARIANT_FILE = /^variants\/(?<entry>[^/]+)\/(?<id>[^/]+)\.json$/u

/** The end of a variant file's name, which its still and its accessibility tree replace. */
const VARIANT_FILE_EXTENSION = /\.json$/u

/** Which of a variant's stills: the one at the variant's own window, or the one at a phone's stage. */
export type StillSize = 'window' | 'narrow'

/** A variant's stills: the pictures of its specimen in its still state, beside the variant file. */
const STILL_EXTENSIONS: Readonly<Record<StillSize, string>> = {
  window: '.png',
  narrow: '.narrow.png',
}

/** A variant's accessibility tree: the text of its specimen's tree, beside the variant file. */
const ACCESSIBILITY_TREE_EXTENSION = '.aria.yml'

/** A page file as the reader found it: where it is and its frontmatter, before any schema. */
export interface ContentFile {
  /** The path from the project root, with forward slashes (`content/atlas/components/drawer.mdx`). */
  readonly path: string
  /** The frontmatter as Blume's own parser reads the YAML. */
  readonly frontmatter: Readonly<Record<string, unknown>>
}

/** A variant file as the reader found it: where it is and its parsed JSON, before any schema. */
export interface VariantFile {
  /** The path from the project root, with forward slashes (`variants/drawer/drawer--overlay.json`). */
  readonly path: string
  /** The file's JSON value. */
  readonly data: unknown
  /** Whether the variant's still (`<variant-id>.png`) is beside the file; no when not given. */
  readonly hasStill?: boolean
  /** Whether its narrow still (`<variant-id>.narrow.png`) is beside the file; no when not given. */
  readonly hasNarrowStill?: boolean
  /** The text of the variant's committed accessibility tree (`<variant-id>.aria.yml`), or `null` without one. */
  readonly accessibilityTree?: string | null
}

/** What {@link buildCatalog} builds from: every page file, every variant file, and whether drafts show. */
interface CatalogInput {
  readonly contentFiles: readonly ContentFile[]
  readonly variantFiles: readonly VariantFile[]
  readonly showDrafts: boolean
}

/** A near entry that readers confuse with an entry, as the entry's frontmatter names it. */
interface NotTheSameAs {
  /** The near entry's id. */
  readonly entry: string
  /** The difference, in a few words. */
  readonly difference: string
}

/** One entry of the Atlas, read and checked. */
export interface Entry {
  /** The entry's id: its file name, which no other entry has. */
  readonly id: string
  readonly area: AreaId
  /** The root-relative address of the entry's page, the same route Blume gives the file. */
  readonly address: `/${string}`
  /** The path of the entry's file from the project root. */
  readonly file: string
  /** The entry's name (its frontmatter `title`). */
  readonly title: string
  /** The entry's one-sentence definition (its frontmatter `description`). */
  readonly definition: string
  /** Whether the entry is still a draft (Blume's `draft`). */
  readonly draft: boolean
  readonly otherNames: readonly string[]
  readonly describedAs: readonly string[]
  readonly notTheSameAs: readonly NotTheSameAs[]
  /** The entry's own Prompt. */
  readonly prompt: string
  readonly checks: readonly string[]
  readonly read: readonly Source[]
  readonly see: readonly Source[]
}

/** One variant of an entry, read and checked. */
export interface Variant extends VariantData {
  /** The path of the variant's file from the project root. */
  readonly file: string
  /** Whether the variant's still is beside its file. */
  readonly hasStill: boolean
  /** Whether the variant's narrow still, for a phone's stage, is beside its file. */
  readonly hasNarrowStill: boolean
  /** The text of the variant's committed accessibility tree, or `null` while it has none. */
  readonly accessibilityTree: string | null
}

/** Everything the site publishes about entries and variants, and whether this build shows drafts. */
export interface Catalog {
  /** Whether drafts show: true in the review build, false in the production build. */
  readonly showDrafts: boolean
  /** Every entry, drafts included, by title. */
  readonly entries: readonly Entry[]
  /** Every variant, drafts included, by entry and then title. */
  readonly variants: readonly Variant[]
}

/** One thing wrong with the content: the file, the key in it, and what is wrong. */
interface CatalogProblem {
  readonly file: string
  readonly key: string
  readonly message: string
}

/** An area of the Atlas with at least one entry shown in this build. */
interface LiveArea {
  readonly id: AreaId
  readonly label: string
  readonly address: `/${string}`
  readonly entryCount: number
}

/** A near entry as a page shows it: its name, the difference, and its address when its page is in this build. */
export interface NearEntry {
  readonly title: string
  readonly difference: string
  /** The near entry's address, or `null` when this build leaves its page out (a draft in production). */
  readonly address: `/${string}` | null
}

/**
 * Writes every problem on a line of its own, file first, so that a failed build names each file and key.
 *
 * @param problems - The problems {@link buildCatalog} found.
 * @returns The message of the {@link CatalogError}.
 */
function describeProblems(problems: readonly CatalogProblem[]): string {
  const lines = problems.map(
    (problem) => `- ${problem.file}, ${problem.key}: ${problem.message}`,
  )
  return [
    `The content has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}:`,
    ...lines,
  ].join('\n')
}

/**
 * The error a build fails with when the content is wrong: its message lists every problem with its file and key.
 *
 * {@link buildCatalog} throws it after checking every file, so that one build reports every problem at once; the
 * file readers throw it for a file that cannot be parsed at all.
 *
 * @example
 * ```ts
 * throw new CatalogError([{ file: 'variants/drawer/drawer--push.json', key: 'entry', message: 'no entry "drawr" exists' }])
 * ```
 */
export class CatalogError extends Error {
  readonly problems: readonly CatalogProblem[]

  constructor(problems: readonly CatalogProblem[]) {
    super(describeProblems(problems))
    this.name = 'CatalogError'
    this.problems = problems
  }
}

/**
 * Writes a schema issue's path the way a reader finds the key in the file (`notTheSameAs[0].entry`).
 *
 * @param path - The issue's path, as Zod gives it.
 * @returns The key, or `(whole file)` for an issue about the file as a whole.
 */
function keyFromPath(path: readonly PropertyKey[]): string {
  const key = path.reduce<string>((written, part) => {
    // A list position reads as an index; a key follows a dot (none before the first)
    if (typeof part === 'number') {
      return `${written}[${part}]`
    }
    return written === '' ? String(part) : `${written}.${String(part)}`
  }, '')
  return key === '' ? '(whole file)' : key
}

/**
 * Turns the issues of a schema into problems that name the file and the key.
 *
 * @param file - The file the schema checked.
 * @param issues - The schema's issues.
 * @returns One problem per issue, and one per unknown key.
 */
function problemsFromIssues(
  file: string,
  issues: readonly z.core.$ZodIssue[],
): CatalogProblem[] {
  return issues.flatMap((issue) => {
    // Zod reports unknown keys on their parent; each unknown key is named on its own
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((unknownKey) => ({
        file,
        key: keyFromPath([...issue.path, unknownKey]),
        message:
          'is not a key this file can have: remove it, or declare it in lib/schemas.ts.',
      }))
    }
    return [{ file, key: keyFromPath(issue.path), message: issue.message }]
  })
}

/**
 * Tells whether a folder name is one of the twelve areas.
 *
 * @param folder - A folder name under `content/atlas/`.
 * @returns Whether it is an area id.
 */
function isAreaId(folder: string): folder is AreaId {
  return AREA_IDS.some((areaId) => areaId === folder)
}

/**
 * Builds the root-relative address of an entry's page, the route Blume gives `content/atlas/<area>/<id>.mdx`.
 *
 * The catalog calls it for every entry it reads; nothing else builds an entry's address.
 *
 * @param area - The entry's area.
 * @param id - The entry's id.
 * @returns The address, such as `/atlas/components/drawer`.
 *
 * @example
 * ```ts
 * entryAddress('components', 'drawer') // => '/atlas/components/drawer'
 * ```
 */
export function entryAddress(area: AreaId, id: string): `/${string}` {
  return `${ATLAS_ADDRESS}/${area}/${id}`
}

/**
 * Builds the address of an area's index page, the page that lists the area's entries.
 *
 * The lists of live areas and the index pages call it.
 *
 * @param area - The area.
 * @returns The address, such as `/atlas/components`.
 *
 * @example
 * ```ts
 * areaAddress('components') // => '/atlas/components'
 * ```
 */
export function areaAddress(area: AreaId): `/${string}` {
  return `${ATLAS_ADDRESS}/${area}`
}

/**
 * Builds the address of an entry's page showing one of its variants, which readers share to point at that variant.
 *
 * The entry page's Markdown copy calls it for each variant; the entry page will read the parameter once it shows
 * one variant at a time.
 *
 * @param entry - The entry (its address is enough).
 * @param variantId - The variant's id.
 * @returns The entry's address with `?variant=<id>`.
 *
 * @example
 * ```ts
 * entryOnVariantAddress({ address: '/atlas/components/drawer' }, 'drawer--push')
 * // => '/atlas/components/drawer?variant=drawer--push'
 * ```
 */
export function entryOnVariantAddress(
  entry: Pick<Entry, 'address'>,
  variantId: string,
): string {
  return `${entry.address}?variant=${encodeURIComponent(variantId)}`
}

/**
 * Builds the address of a variant's own page, where the variant runs alone (its specimen page).
 *
 * Without a trailing slash, as Blume serves every page (`trailingSlash: "never"`). The stage frames it, its "Open
 * in a new tab" link opens it, and the variant's JSON file names it.
 *
 * @param variantId - The variant's id.
 * @returns The address, such as `/specimens/drawer--push`.
 *
 * @example
 * ```ts
 * specimenAddress('drawer--push') // => '/specimens/drawer--push'
 * ```
 */
export function specimenAddress(variantId: string): `/${string}` {
  return `/specimens/${variantId}`
}

/**
 * Builds the address of a variant's still: the picture the stage shows until the running specimen is ready.
 *
 * The still route writes the file there for each variant this build shows; the stage's picture points at it.
 *
 * @param variantId - The variant's id.
 * @param size - Which of its stills; the one at the variant's own window unless given.
 * @returns The address, such as `/stills/drawer--push.png`.
 *
 * @example
 * ```ts
 * stillAddress('drawer--push') // => '/stills/drawer--push.png'
 * stillAddress('drawer--push', 'narrow') // => '/stills/drawer--push.narrow.png'
 * ```
 */
export function stillAddress(
  variantId: string,
  size: StillSize = 'window',
): `/${string}` {
  return `/stills/${variantId}${STILL_EXTENSIONS[size]}`
}

/**
 * Builds the address of a variant's JSON file, the variant as data for an agent: its Prompt, its entry's checks and
 * its addresses.
 *
 * The JSON route writes the file there for each variant this build shows; the entry's Markdown copy links it.
 *
 * @param variantId - The variant's id.
 * @returns The address, such as `/variants/drawer--push.json`.
 *
 * @example
 * ```ts
 * variantDataAddress('drawer--push') // => '/variants/drawer--push.json'
 * ```
 */
export function variantDataAddress(variantId: string): `/${string}` {
  return `/variants/${variantId}.json`
}

/**
 * Gives the path of a variant's still from the project root: beside the variant's file, with `.png`.
 *
 * The still script writes there; the catalog's reader looks there.
 *
 * @param variant - The variant (its file is enough).
 * @param size - Which of its stills; the one at the variant's own window unless given.
 * @returns The path, such as `variants/drawer/drawer--push.png`.
 *
 * @example
 * ```ts
 * stillFile({ file: 'variants/drawer/drawer--push.json' }) // => 'variants/drawer/drawer--push.png'
 * stillFile({ file: 'variants/drawer/drawer--push.json' }, 'narrow') // => 'variants/drawer/drawer--push.narrow.png'
 * ```
 */
export function stillFile(
  variant: Pick<Variant, 'file'>,
  size: StillSize = 'window',
): string {
  return variant.file.replace(VARIANT_FILE_EXTENSION, STILL_EXTENSIONS[size])
}

/**
 * Gives the path of a variant's committed accessibility tree from the project root: beside the variant's file,
 * with `.aria.yml`.
 *
 * The still script writes there; the catalog's reader and the lens test read there.
 *
 * @param variant - The variant (its file is enough).
 * @returns The path, such as `variants/drawer/drawer--push.aria.yml`.
 *
 * @example
 * ```ts
 * accessibilityTreeFile({ file: 'variants/drawer/drawer--push.json' })
 * // => 'variants/drawer/drawer--push.aria.yml'
 * ```
 */
export function accessibilityTreeFile(variant: Pick<Variant, 'file'>): string {
  return variant.file.replace(
    VARIANT_FILE_EXTENSION,
    ACCESSIBILITY_TREE_EXTENSION,
  )
}

/**
 * Builds the address of a page's Markdown copy, which Blume writes beside every content page.
 *
 * @param pageAddress - The page's root-relative address.
 * @returns `/index.md` for the home page, else the address with `.md`.
 *
 * @example
 * ```ts
 * markdownCopyAddress('/') // => '/index.md'
 * markdownCopyAddress('/atlas/components/drawer') // => '/atlas/components/drawer.md'
 * ```
 */
export function markdownCopyAddress(pageAddress: string): string {
  return pageAddress === '/' ? '/index.md' : `${pageAddress}.md`
}

/**
 * Makes a root-relative address absolute when the site's base address is known, so that a link pasted elsewhere
 * (an issue, a chat) still opens the page.
 *
 * @param address - A root-relative address.
 * @param siteUrl - The site's base address (`SITE_URL`), or nothing while no domain is chosen.
 * @returns
 * - The absolute address when `siteUrl` is set
 * - `address` unchanged when it is not
 *
 * @example
 * ```ts
 * absoluteAddress('/atlas', 'https://design-world.example') // => 'https://design-world.example/atlas'
 * absoluteAddress('/atlas', null) // => '/atlas'
 * ```
 */
export function absoluteAddress(
  address: string,
  siteUrl: string | null | undefined,
): string {
  return siteUrl ? new URL(address, siteUrl).href : address
}

/**
 * Tells whether a build shows drafts, from the environment variable that the review build sets.
 *
 * {@link loadCatalog} calls it with `process.env`.
 *
 * @param environment - The environment variables.
 * @returns Whether `DESIGN_WORLD_SHOW_DRAFTS` is `1`.
 *
 * @example
 * ```ts
 * showDraftsFrom({ DESIGN_WORLD_SHOW_DRAFTS: '1' }) // => true
 * showDraftsFrom({}) // => false
 * ```
 */
export function showDraftsFrom(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return environment[SHOW_DRAFTS_VARIABLE] === '1'
}

/**
 * Reads one entry: checks where its file is and parses its frontmatter with the entry schema.
 *
 * @param file - A page file whose frontmatter has `type: term`.
 * @param problems - Where problems are collected.
 * @returns The entry, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readEntry(
  file: ContentFile,
  problems: CatalogProblem[],
): Entry | undefined {
  const location = ENTRY_FILE.exec(file.path)?.groups
  const folder = location?.area ?? ''
  const id = location?.id ?? ''
  const isPlacedRight =
    isAreaId(folder) && id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of an entry comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      file: file.path,
      key: 'type',
      message:
        'a page with type: term lives at content/atlas/<area>/<entry-id>.mdx, its file name the entry id.',
    })
  }
  const parsed = TERM_PAGE.safeParse(file.frontmatter)
  // Every schema problem is reported, with the file and the key
  if (!parsed.success) {
    problems.push(...problemsFromIssues(file.path, parsed.error.issues))
  }
  // A misplaced file or a failed schema is reported above, and no entry is built from either
  if (!(isPlacedRight && parsed.success)) {
    return undefined
  }
  const page = parsed.data
  // The folder and the area key both name the entry's area, so they have to agree
  if (page.area !== folder) {
    problems.push({
      file: file.path,
      key: 'area',
      message: `is "${page.area}", but the file is in the "${folder}" folder.`,
    })
  }
  // A slug would move the page away from the address the catalog gives it
  if ('slug' in file.frontmatter) {
    problems.push({
      file: file.path,
      key: 'slug',
      message: "an entry's address comes from its file; remove slug.",
    })
  }
  const keywords = deriveSearchKeywords(page.otherNames, page.describedAs)
  // Blume indexes search.keywords, which have to follow otherNames and describedAs
  if (JSON.stringify(page.search.keywords) !== JSON.stringify(keywords)) {
    problems.push({
      file: file.path,
      key: 'search.keywords',
      message: `must be ${JSON.stringify(keywords)}, the words derived from otherNames and describedAs.`,
    })
  }
  return {
    id,
    area: page.area,
    address: entryAddress(page.area, id),
    file: file.path,
    title: page.title,
    definition: page.description,
    draft: page.draft,
    otherNames: page.otherNames,
    describedAs: page.describedAs,
    notTheSameAs: page.notTheSameAs,
    prompt: page.prompt,
    checks: page.checks,
    read: page.read,
    see: page.see,
  }
}

/**
 * Reports the second and later entries that share an id or a title with an earlier one: ids are what other files
 * point at, and titles are what the Markdown copy finds an entry by.
 *
 * @param entries - The entries read so far.
 * @param problems - Where problems are collected.
 */
function checkUniqueness(
  entries: readonly Entry[],
  problems: CatalogProblem[],
): void {
  const fileById = new Map<string, string>()
  const fileByTitle = new Map<string, string>()
  // The first entry with an id or a title keeps it; every later one that repeats it is reported
  for (const entry of entries) {
    const fileWithId = fileById.get(entry.id)
    // An id is the file name, so a clash is between areas
    if (fileWithId) {
      problems.push({
        file: entry.file,
        key: 'type',
        message: `the entry id "${entry.id}" is also the id of ${fileWithId}; entry ids are unique across areas.`,
      })
    }
    const fileWithTitle = fileByTitle.get(entry.title)
    // The Markdown copy finds an entry by its title, so no two entries may share one
    if (fileWithTitle) {
      problems.push({
        file: entry.file,
        key: 'title',
        message: `"${entry.title}" is also the title of ${fileWithTitle}; entry titles are unique.`,
      })
    }
    fileById.set(entry.id, entry.file)
    fileByTitle.set(entry.title, entry.file)
  }
}

/**
 * Reports every `notTheSameAs` that names no entry, or the entry itself.
 *
 * @param entries - Every entry.
 * @param problems - Where problems are collected.
 */
function checkNearEntries(
  entries: readonly Entry[],
  problems: CatalogProblem[],
): void {
  const ids = new Set(entries.map((entry) => entry.id))
  // Every entry's list of near entries is checked: a line of it may name no entry, or its own entry
  for (const entry of entries) {
    // Each line of the list is judged on its own, and a problem names its place in the list
    for (const [index, near] of entry.notTheSameAs.entries()) {
      const key = `notTheSameAs[${index}].entry`
      // An entry is never confused with itself
      if (near.entry === entry.id) {
        problems.push({
          file: entry.file,
          key,
          message:
            'names the entry itself: name another entry, or remove the line.',
        })
      } else if (!ids.has(near.entry)) {
        problems.push({
          file: entry.file,
          key,
          message: `no entry "${near.entry}" exists: an entry id is the name of its file under content/atlas/<area>/.`,
        })
      }
    }
  }
}

/**
 * Reads one variant: checks where its file is, parses it with the variant schema, and checks that its entry exists.
 *
 * @param file - A variant file.
 * @param entryIds - The ids of every entry.
 * @param problems - Where problems are collected.
 * @returns The variant, or `undefined` when its file is misplaced or fails the schema.
 */
function readVariant(
  file: VariantFile,
  entryIds: ReadonlySet<string>,
  problems: CatalogProblem[],
): Variant | undefined {
  const location = VARIANT_FILE.exec(file.path)?.groups
  // Only variants/<entry-id>/<variant-id>.json is a variant's place
  if (!location?.entry || !location.id) {
    problems.push({
      file: file.path,
      key: 'id',
      message: 'a variant file lives at variants/<entry-id>/<variant-id>.json.',
    })
    return undefined
  }
  const parsed = VARIANT.safeParse(file.data)
  // A variant that fails its schema has no id or entry to check any further
  if (!parsed.success) {
    problems.push(...problemsFromIssues(file.path, parsed.error.issues))
    return undefined
  }
  const variant = parsed.data
  // The file name and the id both name the variant, so they have to agree
  if (variant.id !== location.id) {
    problems.push({
      file: file.path,
      key: 'id',
      message: `is "${variant.id}", but the file is named "${location.id}.json".`,
    })
  }
  // So do the folder and the entry
  if (variant.entry !== location.entry) {
    problems.push({
      file: file.path,
      key: 'entry',
      message: `is "${variant.entry}", but the file is in the "${location.entry}" folder.`,
    })
  }
  // A variant of no entry would have no page to be shown on
  if (!entryIds.has(variant.entry)) {
    problems.push({
      file: file.path,
      key: 'entry',
      message: `no entry "${variant.entry}" exists: an entry id is the name of its file under content/atlas/<area>/.`,
    })
  }
  return {
    ...variant,
    file: file.path,
    hasStill: file.hasStill ?? false,
    hasNarrowStill: file.hasNarrowStill ?? false,
    accessibilityTree: file.accessibilityTree ?? null,
  }
}

/**
 * Reports the second and later variants of an entry that claim a place another one has (`position`): which of them
 * the stage opens on would otherwise hang on their titles.
 *
 * @param variants - Every variant read.
 * @param problems - Where problems are collected.
 */
function checkPositions(
  variants: readonly Variant[],
  problems: CatalogProblem[],
): void {
  const fileByPlace = new Map<string, string>()
  // Each variant claims the place its position names in its entry, the files in the order they were read
  for (const { entry, position, file } of variants) {
    // A variant without a position follows the others, so it takes no place
    if (position === undefined) {
      continue
    }
    const place = `${entry} ${position}`
    const other = fileByPlace.get(place)
    // The first variant to claim a place keeps it; a later one that claims it again is the one reported
    if (other === undefined) {
      fileByPlace.set(place, file)
    } else {
      problems.push({
        file,
        key: 'position',
        message: `is ${position}, which ${other} has too: give each variant of an entry a place of its own.`,
      })
    }
  }
}

/**
 * Reports an index page that is missing, or is a draft, although entries make the site link to it: the Atlas's own,
 * and the one of each area that holds an entry. An index needs no draft of its own, because a build that shows none of
 * its entries leaves it out ({@link unpublishedIndexPages}).
 *
 * @param entries - Every entry, shown or not: a draft's area is linked to in the review build.
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 */
function checkIndexPages(
  entries: readonly Entry[],
  contentFiles: readonly ContentFile[],
  problems: CatalogProblem[],
): void {
  const atlasRoot = `${CONTENT_FOLDER}/${ATLAS_FOLDER}`
  const indexFolders = new Set(
    entries.flatMap((entry) => [atlasRoot, `${atlasRoot}/${entry.area}`]),
  )
  // The Atlas's own folder and each folder of an area that holds an entry have to have an index page
  for (const folder of indexFolders) {
    const page = contentFiles.find(
      ({ path }) =>
        path === `${folder}/index.mdx` || path === `${folder}/index.md`,
    )
    // The site links to the index of each such folder, so it has to exist, and no draft of its own may hide it
    if (page === undefined) {
      problems.push({
        file: `${folder}/index.mdx`,
        key: '(whole file)',
        message:
          'is missing, and the site links to it because its folder holds an entry: copy the index page of another area.',
      })
    } else if (page.frontmatter.draft === true) {
      problems.push({
        file: page.path,
        key: 'draft',
        message:
          'is not for an index page: a build that shows none of its entries leaves the page out by itself.',
      })
    }
  }
}

/** Where the index pages are that need no draft of their own: the home page's, the Atlas's and each area's. */
const INDEX_FILE =
  /^content\/(?:index|atlas\/index|atlas\/(?<area>[^/]+)\/index)\.mdx?$/u

/**
 * Reports a page that Blume would publish although nobody has said so: in the Atlas one that is no entry (it lacks
 * `type: term`, which a file just begun can), and anywhere else one that does not say whether it is a draft. Blume
 * publishes every page that does not say `draft: true`. The index pages of the home page, the Atlas and its areas need
 * no such key ({@link unpublishedIndexPages} leaves out what lists nothing).
 *
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 */
function checkEveryPage(
  contentFiles: readonly ContentFile[],
  problems: CatalogProblem[],
): void {
  // Every page file is looked at, since Blume publishes any page that does not say it is a draft
  for (const { path, frontmatter } of contentFiles) {
    const index = INDEX_FILE.exec(path)
    const isKnownIndex =
      index !== null &&
      (index.groups?.area === undefined || isAreaId(index.groups.area))
    // The index pages, and the entries, which have checks of their own
    if (isKnownIndex || frontmatter.type === 'term') {
      continue
    }
    // A page in the Atlas's folder is an entry; a page elsewhere says whether it is published
    if (path.startsWith(`${CONTENT_FOLDER}/${ATLAS_FOLDER}/`)) {
      problems.push({
        file: path,
        key: 'type',
        message:
          'is missing: a page in the Atlas is an entry, and only type: term has its keys checked. Without it the page would be published as it is.',
      })
    } else if (typeof frontmatter.draft !== 'boolean') {
      problems.push({
        file: path,
        key: 'draft',
        message:
          'is missing: write draft: true. A page that does not say so is published.',
      })
    }
  }
}

/**
 * Builds the catalog from files already read, checking every entry and variant and the references between them.
 *
 * {@link loadCatalog} calls it with the files on disk; tests call it with plain objects. It is the one place that
 * turns content into entries and variants.
 *
 * @param input - The page files, the variant files and whether drafts show.
 * @returns The catalog: every entry by title, every variant by entry and title.
 * @throws {@link CatalogError} listing every problem (file and key) when any file is wrong: a misplaced or invalid
 * entry or variant, a page that would be published although nobody has said so, a `notTheSameAs` or a variant `entry`
 * that names no entry, keywords that differ from the derived ones, a repeated id, title or position, or an index page
 * that is missing or a draft.
 *
 * @example
 * ```ts
 * const catalog = buildCatalog({ contentFiles, variantFiles, showDrafts: false })
 * catalog.entries.map((entry) => entry.address) // => ['/atlas/components/drawer', '/atlas/components/modal']
 * ```
 */
export function buildCatalog(input: CatalogInput): Catalog {
  const problems: CatalogProblem[] = []
  const entries: Entry[] = []
  // Only pages with type: term are entries; checkEveryPage looks at the others
  for (const file of input.contentFiles) {
    // A page that is no term is no entry and has no entry keys to read
    if (file.frontmatter.type !== 'term') {
      continue
    }
    const entry = readEntry(file, problems)
    // A file that failed to read has its problems reported already and builds no entry
    if (entry) {
      entries.push(entry)
    }
  }
  checkUniqueness(entries, problems)
  checkNearEntries(entries, problems)

  checkEveryPage(input.contentFiles, problems)
  checkIndexPages(entries, input.contentFiles, problems)

  const entryIds = new Set(entries.map((entry) => entry.id))
  const variants: Variant[] = []
  // Each variant file is read on its own, so that one build reports every file that is wrong
  for (const file of input.variantFiles) {
    const variant = readVariant(file, entryIds, problems)
    // A variant file that failed to read has its problems reported already and builds no variant
    if (variant) {
      variants.push(variant)
    }
  }
  checkPositions(variants, problems)

  // One build reports every problem at once
  if (problems.length > 0) {
    throw new CatalogError(problems)
  }
  return {
    showDrafts: input.showDrafts,
    entries: entries.toSorted((first, second) =>
      first.title.localeCompare(second.title, 'en'),
    ),
    variants: variants.toSorted(
      (first, second) =>
        first.entry.localeCompare(second.entry, 'en') ||
        first.title.localeCompare(second.title, 'en'),
    ),
  }
}

/**
 * Tells whether this build shows an entry: a published one always, a draft only in the review build.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns Whether the entry's page is in this build.
 *
 * @example
 * ```ts
 * isEntryShown({ ...catalog, showDrafts: false }, drawerDraft) // => false
 * ```
 */
function isEntryShown(catalog: Catalog, entry: Entry): boolean {
  return catalog.showDrafts || !entry.draft
}

/**
 * Lists the entries this build shows, optionally in one area, for the index lists and the live areas.
 *
 * @param catalog - The catalog.
 * @param area - Only this area's entries, when given.
 * @returns The shown entries, by title.
 *
 * @example
 * ```ts
 * shownEntries(reviewCatalog, 'components').map((entry) => entry.title) // => ['Drawer', 'Modal']
 * ```
 */
export function shownEntries(catalog: Catalog, area?: AreaId): Entry[] {
  return catalog.entries.filter(
    (entry) =>
      isEntryShown(catalog, entry) &&
      (area === undefined || entry.area === area),
  )
}

/**
 * Puts an entry's variants in their order: those with a `position` first, by it, then the others in the order they
 * came (by title).
 *
 * @param variants - The entry's variants, by title.
 * @returns The same variants, reordered.
 */
function orderVariants(variants: readonly Variant[]): Variant[] {
  // A variant without a position follows every one that has one
  const place = (variant: Variant): number =>
    variant.position ?? Number.MAX_SAFE_INTEGER
  return variants.toSorted((first, second) => place(first) - place(second))
}

/**
 * Lists the variants of an entry that this build shows: none when the entry itself is not shown, checked ones in
 * production, all of them in the review build. They come by their `position`, then by title, so the first is the one
 * the stage opens on.
 *
 * The entry page's first screen and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns The shown variants, in their order.
 *
 * @example
 * ```ts
 * shownVariantsOf(reviewCatalog, drawer).map((variant) => variant.id)
 * // => ['drawer--overlay', 'drawer--push', 'drawer--inline']
 * ```
 */
export function shownVariantsOf(catalog: Catalog, entry: Entry): Variant[] {
  // A variant appears only on its entry's page, so it goes when the page does
  if (!isEntryShown(catalog, entry)) {
    return []
  }
  return orderVariants(
    catalog.variants.filter(
      (variant) =>
        variant.entry === entry.id &&
        (catalog.showDrafts || variant.status === 'checked'),
    ),
  )
}

/**
 * Lists every variant this build shows, entry by entry (by title) and in each entry's order: the variants that get a
 * specimen page, a still and a JSON file in this build, and nothing more.
 *
 * The specimen route, the JSON route and the still route list their pages from it; the still script and the guard
 * tests walk it.
 *
 * @param catalog - The catalog.
 * @returns The shown variants with the entry each belongs to.
 *
 * @example
 * ```ts
 * shownVariants(reviewCatalog).map(({ variant }) => variant.id)
 * // => ['drawer--overlay', 'drawer--push', 'drawer--inline', 'modal--confirm']
 * shownVariants(productionCatalogOfDrafts) // => []
 * ```
 */
export function shownVariants(
  catalog: Catalog,
): { readonly entry: Entry; readonly variant: Variant }[] {
  return catalog.entries.flatMap((entry) =>
    shownVariantsOf(catalog, entry).map((variant) => ({ entry, variant })),
  )
}

/**
 * Says whether a section or an area of the site is live in this build: whether a reader who opens it finds anything
 * there. It is the one judge of that, so that no navigation list, chip or list of links leads to an empty place: an
 * area is live while the build shows one of its entries, and the Atlas while one of its areas is. No other section
 * holds content yet, so none of them is live.
 *
 * {@link liveAreas} and {@link unpublishedIndexPages} ask it for the areas, and the top bar and the menu for the
 * sections ({@link liveSectionLinks}).
 *
 * @param catalog - The catalog.
 * @param address - The root-relative address of a section's landing page or of an area's index, with no slash at
 *   its end.
 * @returns
 * - `true` for an area with a shown entry, and for the Atlas while one of its areas has one
 * - `false` for any other section, for an area without a shown entry, and for an address that is neither's
 *
 * @example
 * ```ts
 * isLive(reviewCatalog, '/atlas/components') // => true
 * isLive(reviewCatalog, '/atlas') // => true
 * isLive(reviewCatalog, '/decisions') // => false
 * isLive(productionCatalogOfDrafts, '/atlas') // => false
 * ```
 */
export function isLive(catalog: Catalog, address: string): boolean {
  // The Atlas is live while one of its areas is
  if (address === ATLAS_ADDRESS) {
    return AREA_IDS.some((area) => isLive(catalog, areaAddress(area)))
  }
  const areaAtAddress = AREA_IDS.find((area) => areaAddress(area) === address)
  // An area is live while this build shows one of its entries; any other address is no place that can be live
  return (
    areaAtAddress !== undefined &&
    shownEntries(catalog, areaAtAddress).length > 0
  )
}

/**
 * Lists the areas with at least one entry in this build, so that lists link to no empty area.
 *
 * The home page and the Atlas index call it; {@link isLive} says which areas they are.
 *
 * @param catalog - The catalog.
 * @returns The live areas in the Atlas's order, each with its address and its number of shown entries.
 *
 * @example
 * ```ts
 * liveAreas(reviewCatalog)
 * // => [{ id: 'components', label: 'Components', address: '/atlas/components', entryCount: 2 }]
 * ```
 */
export function liveAreas(catalog: Catalog): LiveArea[] {
  return AREA_IDS.filter((area) => isLive(catalog, areaAddress(area))).map(
    (area) => ({
      id: area,
      label: AREA_LABELS[area],
      address: areaAddress(area),
      entryCount: shownEntries(catalog, area).length,
    }),
  )
}

/**
 * Lists the index pages this build must leave out because they would list nothing: an area's index without a shown
 * entry, and the Atlas's index without a live area. `blume.config.ts` hands them to Blume as `content.exclude`, so
 * that no page, sidebar row, search result or `llms.txt` line leads to an empty area.
 *
 * @param catalog - The catalog.
 * @returns Globs relative to the content root, such as `atlas/layout/index.{md,mdx}`.
 *
 * @example
 * ```ts
 * unpublishedIndexPages(productionCatalogOfDrafts)
 * // => ['atlas/index.{md,mdx}', 'atlas/components/index.{md,mdx}', 'atlas/patterns/index.{md,mdx}', ...]
 * ```
 */
export function unpublishedIndexPages(catalog: Catalog): string[] {
  const emptyAreaPages = AREA_IDS.filter(
    (area) => !isLive(catalog, areaAddress(area)),
  ).map((area) => `${ATLAS_FOLDER}/${area}/index.{md,mdx}`)
  // The Atlas's own index goes too when no area is live
  return isLive(catalog, ATLAS_ADDRESS)
    ? emptyAreaPages
    : [`${ATLAS_FOLDER}/index.{md,mdx}`, ...emptyAreaPages]
}

/**
 * Finds the entry whose page is at an address, ignoring a trailing slash, a query and a fragment.
 *
 * The entry page calls it with its own address.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address.
 * @returns The entry, or `undefined` when no entry's page is there.
 *
 * @example
 * ```ts
 * entryAtAddress(catalog, '/atlas/components/drawer/')?.id // => 'drawer'
 * ```
 */
export function entryAtAddress(
  catalog: Catalog,
  address: string,
): Entry | undefined {
  const path = address.replace(/[?#].*$/u, '').replace(/(.)\/$/u, '$1')
  return catalog.entries.find((entry) => entry.address === path)
}

/**
 * Finds the entry with a title. Titles are unique (the catalog refuses repeats), and a title is what the Markdown
 * copy has to go by: Blume hands a serializer the page's frontmatter, not its file.
 *
 * @param catalog - The catalog.
 * @param title - An entry's title.
 * @returns The entry, or `undefined` when no entry has that title.
 *
 * @example
 * ```ts
 * entryTitled(catalog, 'Drawer')?.id // => 'drawer'
 * ```
 */
export function entryTitled(
  catalog: Catalog,
  title: string,
): Entry | undefined {
  return catalog.entries.find((entry) => entry.title === title)
}

/**
 * Lists an entry's near entries as a page shows them, linking only those whose pages are in this build.
 *
 * The entry page and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns Each near entry's title, difference and address (`null` for a page this build leaves out).
 *
 * @example
 * ```ts
 * nearEntries(reviewCatalog, drawer)
 * // => [{ title: 'Modal', difference: 'blocks the page behind it until it is closed', address: '/atlas/components/modal' }]
 * ```
 */
export function nearEntries(catalog: Catalog, entry: Entry): NearEntry[] {
  return entry.notTheSameAs.flatMap((near) => {
    const nearEntry = catalog.entries.find(
      (candidate) => candidate.id === near.entry,
    )
    // The catalog refuses a reference to no entry, so this only skips what cannot happen
    if (!nearEntry) {
      return []
    }
    return [
      {
        title: nearEntry.title,
        difference: near.difference,
        address: isEntryShown(catalog, nearEntry) ? nearEntry.address : null,
      },
    ]
  })
}

/**
 * Lists the files under a folder of the project, with forward slashes, in a stable order; nothing when the folder is
 * missing. A link is refused, wherever it leads: what the site publishes is a file of the project, and a link would put
 * a file of the machine that builds the site in its place, or let the recording write over one.
 *
 * @param projectRoot - The project's folder.
 * @param folder - The folder's name.
 * @returns The paths relative to the folder.
 * @throws {@link CatalogError} naming each link.
 */
function listFiles(projectRoot: string, folder: string): string[] {
  const root = join(projectRoot, folder)
  const rootStats = lstatSync(root, { throwIfNoEntry: false })
  // A project without variants yet has no variants folder
  if (rootStats === undefined) {
    return []
  }
  const found = rootStats.isSymbolicLink()
    ? [{ path: folder, isLink: true }]
    : readdirSync(root, { recursive: true, withFileTypes: true }).map(
        (entry) => ({
          path: relative(projectRoot, join(entry.parentPath, entry.name))
            .split(sep)
            .join('/'),
          isLink: entry.isSymbolicLink(),
        }),
      )
  const links = found.filter(({ isLink }) => isLink)
  // One command reports every link at once
  if (links.length > 0) {
    throw new CatalogError(
      links.map(({ path }) => ({
        file: path,
        key: '(whole file)',
        message: 'is a link: put the file itself there.',
      })),
    )
  }
  return found.map(({ path }) => path.slice(folder.length + 1)).toSorted()
}

/**
 * Reads a page's frontmatter with Blume's own parser, so that the catalog sees the values Blume validates.
 *
 * @param path - The file's path from the project root, for the error.
 * @param text - The file's text.
 * @returns The frontmatter, before any schema.
 * @throws {@link CatalogError} naming the file when the YAML cannot be parsed.
 *
 * @example
 * ```ts
 * readFrontmatter('content/index.mdx', '---\ntitle: Home\n---\n') // => { title: 'Home' }
 * ```
 */
export function readFrontmatter(
  path: string,
  text: string,
): Record<string, unknown> {
  try {
    return matter(text).data
  } catch (error) {
    throw new CatalogError([
      {
        file: path,
        key: 'frontmatter',
        message: `is not valid YAML: ${String(error)}`,
      },
    ])
  }
}

/**
 * Parses a variant file's JSON.
 *
 * @param path - The file's path from the project root.
 * @param text - The file's text.
 * @returns The variant file, before any schema.
 * @throws {@link CatalogError} naming the file when the text is not JSON.
 *
 * @example
 * ```ts
 * parseVariantFile('variants/drawer/drawer--push.json', '{"id":"drawer--push"}').data // => { id: 'drawer--push' }
 * ```
 */
export function parseVariantFile(path: string, text: string): VariantFile {
  try {
    return { path, data: JSON.parse(text) }
  } catch (error) {
    throw new CatalogError([
      {
        file: path,
        key: '(whole file)',
        message: `is not valid JSON: ${String(error)}`,
      },
    ])
  }
}

/**
 * Reads every page file under the content root and every variant file under the variants folder, unchecked.
 *
 * {@link loadCatalog} builds the catalog from what it returns; the content guard test reads the raw frontmatter
 * through it.
 *
 * @param projectRoot - The project's folder.
 * @returns The page files and the variant files, each by path.
 * @throws {@link CatalogError} naming the file when a frontmatter or a variant file cannot be parsed, or is a link.
 *
 * @example
 * ```ts
 * readCatalogFiles(process.cwd()).variantFiles.map((file) => file.path)
 * // => ['variants/drawer/drawer--inline.json', ...]
 * ```
 */
export function readCatalogFiles(
  projectRoot: string,
): Pick<CatalogInput, 'contentFiles' | 'variantFiles'> {
  const contentRoot = join(projectRoot, CONTENT_FOLDER)
  const variantsRoot = join(projectRoot, VARIANTS_FOLDER)
  const contentFiles = listFiles(projectRoot, CONTENT_FOLDER)
    .filter(isPageFile)
    .map((relativePath) => {
      const path = `${CONTENT_FOLDER}/${relativePath}`
      const text = readFileSync(join(contentRoot, relativePath), 'utf8')
      return { path, frontmatter: readFrontmatter(path, text) }
    })
  const variantFiles = listFiles(projectRoot, VARIANTS_FOLDER)
    .filter((relativePath) => relativePath.endsWith('.json'))
    .map((relativePath) => {
      const file = parseVariantFile(
        `${VARIANTS_FOLDER}/${relativePath}`,
        readFileSync(join(variantsRoot, relativePath), 'utf8'),
      )
      const treePath = join(
        projectRoot,
        accessibilityTreeFile({ file: file.path }),
      )
      return {
        ...file,
        hasStill: existsSync(join(projectRoot, stillFile({ file: file.path }))),
        hasNarrowStill: existsSync(
          join(projectRoot, stillFile({ file: file.path }, 'narrow')),
        ),
        // A variant whose tree is not committed yet has none
        accessibilityTree: existsSync(treePath)
          ? readFileSync(treePath, 'utf8')
          : null,
      }
    })
  return { contentFiles, variantFiles }
}

/**
 * Reads the bytes of a variant's still, which the still route copies into a build's output.
 *
 * The still route calls it for each still of the variants this build shows ({@link Variant.hasStill},
 * {@link Variant.hasNarrowStill}).
 *
 * @param projectRoot - The project's folder.
 * @param variant - The variant (its file is enough).
 * @param size - Which of its stills; the one at the variant's own window unless given.
 * @returns The PNG file's bytes.
 * @throws When the still is missing: the caller lists only variants that have one.
 *
 * @example
 * ```ts
 * readStill(process.cwd(), overlay).subarray(1, 4).toString() // => 'PNG'
 * ```
 */
export function readStill(
  projectRoot: string,
  variant: Pick<Variant, 'file'>,
  size: StillSize = 'window',
): Uint8Array<ArrayBuffer> {
  return readFileSync(join(projectRoot, stillFile(variant, size)))
}

/** The catalogs a command that ends has read, by the project's folder and the draft switch. */
const readCatalogs = new Map<string, Catalog>()

/**
 * Reads the content from disk and builds the catalog: the one way any part of the site reads entries and variants.
 *
 * `blume.config.ts` calls it when Blume loads the configuration (for the pages to leave out and the Markdown
 * copies), and the site's components call it while a page renders, several times a page: a command of Blume's that
 * ends (a build, a check) reads the content once, the dev server and every other program each time. Blume runs every
 * command from the project's folder, so the working directory is the project root.
 *
 * @param options - Where the project is, which environment to read and which command line runs; the working
 * directory, `process.env` and `process.argv` unless given.
 * @returns The catalog, showing drafts when `DESIGN_WORLD_SHOW_DRAFTS` is `1`.
 * @throws {@link CatalogError} listing every problem with its file and key, which fails the build.
 * @throws When `DESIGN_WORLD_SHOW_DRAFTS` and Blume's own draft switch (`blume dev`, `blume sync`, `--preview`)
 * disagree.
 *
 * @example
 * ```ts
 * const catalog = loadCatalog()
 * liveAreas(catalog).map((area) => area.label) // => ['Components'] in the review build
 * ```
 */
export function loadCatalog(
  options: {
    readonly projectRoot?: string
    readonly environment?: Readonly<Record<string, string | undefined>>
    readonly argv?: readonly string[]
  } = {},
): Catalog {
  const {
    projectRoot = process.cwd(),
    argv = withOwnProgramPath(process.argv),
  } = options
  const showDrafts = showDraftsFrom(options.environment ?? process.env)
  const draftProblem = draftSwitchProblem({ argv, showDrafts })
  // The catalog's draft switch and Blume's must agree before anything is built from the content
  if (draftProblem !== null) {
    throw new Error(draftProblem)
  }
  const key = `${projectRoot} ${String(showDrafts)}`
  const read = readCatalogs.get(key)
  // The content cannot change under a command that ends
  if (read !== undefined && isOneOffBlumeCommand(argv)) {
    return read
  }
  const catalog = buildCatalog({ ...readCatalogFiles(projectRoot), showDrafts })
  readCatalogs.set(key, catalog)
  return catalog
}
