import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'

import matter from 'blume/core/frontmatter.ts'
import { parse as parseYaml } from 'yaml'
import type { z } from 'zod'

import { describeProblems, problemsFromIssues } from './content-problems.ts'
import type { ContentProblem } from './content-problems.ts'
import {
  draftSwitchProblem,
  isOneOffBlumeCommand,
  withOwnProgramPath,
} from './draft-mode.ts'
import { isPageFile } from './page-files.ts'
import { useReviewHash, variantReviewHash } from './review-hash.ts'
import {
  AREA_IDS,
  AREA_LABELS,
  CHECKED_VARIANT_IDS,
  DECISION_PAGE,
  ENTRY_ID,
  SOURCE_FILE,
  SOURCE_ID,
  TERM_PAGE,
  VARIANT,
} from './schemas.ts'
import type {
  AreaId,
  SiteKindId,
  Source,
  SourceData,
  SourceUse,
  VariantData,
} from './schemas.ts'
import { deriveSearchKeywords } from './search-keywords.ts'
import { SPECIMEN_FILES } from './specimen-files.ts'

/** The folder Blume reads pages from (`content.root` in blume.config.ts). */
export const CONTENT_FOLDER = 'content'

/** The folder that holds one JSON file per variant, in a folder per entry. */
const VARIANTS_FOLDER = 'variants'

/** The folder that holds the specimens, each variant's own code among them, relative to the project root. */
const SPECIMENS_FOLDER = 'specimens'

/** The folder of the content that holds one YAML file per source, which every page that uses the source shares. */
const SOURCES_FOLDER = 'sources'

/** A source's own file: `content/sources/<id>.yaml`, in no folder of its own. */
const SOURCE_FILE_PLACE = /^content\/sources\/(?<id>[^/]+)\.yaml$/u

/** The environment variable that lets the catalog show drafts; `build:review` and `dev` set it to `1`. */
const SHOW_DRAFTS_VARIABLE = 'DESIGN_WORLD_SHOW_DRAFTS'

/** The address of the Atlas, the one section that holds entries so far. */
const ATLAS_ADDRESS = '/atlas'

/** The Atlas's folder under the content root. */
const ATLAS_FOLDER = 'atlas'

/** Where an entry's file lives: `content/atlas/<area>/<entry-id>.mdx` (or `.md`). */
const ENTRY_FILE = /^content\/atlas\/(?<area>[^/]+)\/(?<id>[^/]+)\.mdx?$/u

/**
 * The file that lists the id of every variant the owner has checked. A variant's id is part of addresses that people
 * keep (its own page, its JSON file, its still), so it never changes once the variant is checked: the list is what
 * remembers it.
 */
const CHECKED_VARIANTS_FILE = 'content/checked-variants.json'

/** The folder of the content that holds the decisions, and the start of their addresses. */
const DECISIONS_FOLDER = 'decisions'

/** A decision's own file: `content/decisions/<slug>.mdx`, the file named after the decision's id. */
const DECISION_FILE = /^content\/decisions\/(?<id>[^/]+)\.mdx?$/u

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
  /**
   * The text of the variant's own specimen file ({@link SPECIMEN_FILES}), or `null` without one: with the file's own
   * keys and values, what the owner's review of the variant vouches for.
   */
  readonly ownCode?: string | null
}

/** A source file as the reader found it: where it is and its parsed YAML, before any schema. */
export interface SourceFile {
  /** The path from the project root, with forward slashes (`content/sources/mdn-dialog-element.yaml`). */
  readonly path: string
  /** The file's YAML value. */
  readonly data: unknown
}

/** The list of checked variants as the reader found it: where it is and its parsed JSON, before any schema. */
export interface CheckedVariantsFile {
  /** The path from the project root (`content/checked-variants.json`). */
  readonly path: string
  /** The file's JSON value; an empty list where the project has no such file yet. */
  readonly data: unknown
}

/**
 * What {@link buildCatalog} builds from: every page file, every source file, every variant file, the list of checked
 * variants, and whether drafts show.
 */
interface CatalogInput {
  readonly contentFiles: readonly ContentFile[]
  /** The files of `content/sources/`; none unless given. */
  readonly sourceFiles?: readonly SourceFile[]
  readonly variantFiles: readonly VariantFile[]
  /**
   * The list of checked variants. The files on disk always come with it ({@link readCatalogFiles}); a catalog built
   * from plain objects without one is not judged by it.
   */
  readonly checkedVariantsFile?: CheckedVariantsFile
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
  /** The kinds of site the pattern is for; none while its page names none. */
  readonly siteKinds?: readonly SiteKindId[]
}

/** One variant a decision compares, as the decision's frontmatter names it. */
interface ComparedVariant {
  /** The variant's id. */
  readonly id: string
  /** The condition that favours this variant. */
  readonly chooseWhen: string
}

/** One decision, read and checked: two or three variants compared on one question. */
export interface Decision {
  /** The decision's id: its file name. */
  readonly id: string
  /** The root-relative address of the decision's page. */
  readonly address: `/${string}`
  /** The path of the decision's file from the project root. */
  readonly file: string
  readonly title: string
  /** The decision in one sentence (its frontmatter `description`). */
  readonly description: string
  /** Whether the decision is still a draft (Blume's `draft`). */
  readonly draft: boolean
  /** The one property being decided. */
  readonly question: string
  /** The variants compared, in the order the page shows them. */
  readonly variants: readonly ComparedVariant[]
  readonly read: readonly Source[]
  readonly checks: readonly string[]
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
  /**
   * Set when the owner once checked the variant, and its own text or code has changed since: its `status` here is
   * `draft` again, whatever its file says, and it waits for the owner's review.
   */
  readonly changedSinceReview?: true
}

/** Everything the site publishes about entries, variants and decisions, and whether this build shows drafts. */
export interface Catalog {
  /** Whether drafts show: true in the review build, false in the production build. */
  readonly showDrafts: boolean
  /** Every entry, drafts included, by title. */
  readonly entries: readonly Entry[]
  /** Every variant, drafts included, by entry and then title. */
  readonly variants: readonly Variant[]
  /** Every decision, drafts included, by title. */
  readonly decisions: readonly Decision[]
}

/** One variant a decision compares, as a page shows it: the variant, its entry, and the condition that favours it. */
export interface Compared {
  readonly variant: Variant
  readonly entry: Entry
  /** The condition that favours this variant. */
  readonly chooseWhen: string
}

/** What leads to an entry: the entries that name it as a near entry, and the decisions that compare its variants. */
interface Backlinks {
  readonly nearEntries: readonly Entry[]
  readonly decisions: readonly Decision[]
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
 * The error a build fails with when the content is wrong: its message lists every problem with its file, its key and
 * its code ({@link describeProblems}).
 *
 * {@link buildCatalog} throws it after checking every file, so that one build reports every problem at once; the
 * file readers throw it for a file that cannot be parsed at all.
 *
 * @example
 * ```ts
 * throw new CatalogError([
 *   { code: 'DW1304', file: 'variants/drawer/drawer--push.json', key: 'entry', message: 'no entry "drawr" exists' },
 * ])
 * ```
 */
export class CatalogError extends Error {
  readonly problems: readonly ContentProblem[]

  constructor(problems: readonly ContentProblem[]) {
    super(describeProblems(problems))
    this.name = 'CatalogError'
    this.problems = problems
  }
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
 * Builds the address of a decision's page, the same route Blume gives its file under `content/decisions/`.
 *
 * The catalog calls it for every decision it reads.
 *
 * @param id - The decision's id: its file name.
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * decisionAddress('drawer-over-or-beside') // => '/decisions/drawer-over-or-beside'
 * ```
 */
export function decisionAddress(id: string): `/${string}` {
  return `/${DECISIONS_FOLDER}/${id}`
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
 * Reads every source file: checks where each is and parses it with the source schema. Two files with one address are
 * one source written twice, which two pages could then date apart.
 *
 * @param files - The files of `content/sources/`.
 * @param problems - Where problems are collected.
 * @returns Each source by its id, the name of its file; a file that is misplaced, fails the schema or repeats an
 * address gives none.
 */
function readSources(
  files: readonly SourceFile[],
  problems: ContentProblem[],
): Map<string, SourceData> {
  const sources = new Map<string, SourceData>()
  const fileByAddress = new Map<string, string>()
  // Each source file is read on its own, so that one build reports every file that is wrong
  for (const file of files) {
    const id = SOURCE_FILE_PLACE.exec(file.path)?.groups?.id
    // Only content/sources/<id>.yaml is a source's place, and only an id names it: uses refer to the file by its name
    if (id === undefined || !SOURCE_ID.safeParse(id).success) {
      problems.push({
        code: 'DW1501',
        file: file.path,
        key: '(whole file)',
        message:
          'a source file lives at content/sources/<id>.yaml, its name the source id: lowercase words and numbers joined by single hyphens.',
      })
      continue
    }
    const parsed = SOURCE_FILE.safeParse(file.data)
    // A source that fails its schema has no address to show
    if (!parsed.success) {
      problems.push(
        ...problemsFromIssues(file.path, parsed.error.issues, file.data),
      )
      continue
    }
    const fileWithAddress = fileByAddress.get(parsed.data.url)
    // The first file with an address keeps it; a later one that repeats it is the one reported
    if (fileWithAddress !== undefined) {
      problems.push({
        code: 'DW1503',
        file: file.path,
        key: 'url',
        message: `is "${parsed.data.url}", which ${fileWithAddress} has too: one source has one file.`,
      })
      continue
    }
    fileByAddress.set(parsed.data.url, file.path)
    sources.set(id, parsed.data)
  }
  return sources
}

/**
 * Joins each use of a source on a page with the source's own file, so that a page shows where to go, what it is and
 * what to look for there.
 *
 * @param place - The page's file and the list the uses stand in.
 * @param uses - The uses, as the page's frontmatter writes them.
 * @param sources - Every source by its id.
 * @param problems - Where problems are collected.
 * @returns The sources as a page shows them; a use that names no source gives none and is reported.
 */
function resolveUses(
  place: { readonly file: string; readonly list: 'read' | 'see' },
  uses: readonly SourceUse[],
  sources: ReadonlyMap<string, SourceData>,
  problems: ContentProblem[],
): Source[] {
  return uses.flatMap(({ source: id, lastSeen, reviewHash, ...use }, index) => {
    const source = sources.get(id)
    // A use of a source that has no file leads nowhere
    if (source === undefined) {
      problems.push({
        code: 'DW1502',
        file: place.file,
        key: `${place.list}[${index}].source`,
        message: `no source "${id}" exists: a source id is the name of its file under content/sources/.`,
      })
      return []
    }
    // A use nobody has opened yet has no day to judge
    if (lastSeen === undefined) {
      return [{ ...source, ...use }]
    }
    // The day counts for what the owner looked at: this address, and this thing to look for there
    const isAsReviewed =
      reviewHash === useReviewHash({ url: source.url, lookFor: use.lookFor })
    return [
      isAsReviewed
        ? { ...source, ...use, lastSeen }
        : { ...source, ...use, changedSinceReview: true },
    ]
  })
}

/**
 * Parses a page's frontmatter with the schema of its type, and reports every schema problem with the file and the key.
 *
 * {@link readEntry} and {@link readDecision} call it, each with its own schema.
 *
 * @param schema - The schema of the page's type.
 * @param file - The page file.
 * @param problems - Where problems are collected.
 * @returns The page's keys and values, or `undefined` when the frontmatter fails the schema.
 */
function parsePage<Page>(
  schema: z.ZodType<Page>,
  file: ContentFile,
  problems: ContentProblem[],
): Page | undefined {
  const parsed = schema.safeParse(file.frontmatter)
  // Every schema problem is reported, with the file and the key
  if (!parsed.success) {
    problems.push(
      ...problemsFromIssues(file.path, parsed.error.issues, file.frontmatter),
    )
    return undefined
  }
  return parsed.data
}

/**
 * Reports a page that sets a slug although its address comes from its file: the slug would move the page away from
 * the address the catalog gives it, and from every link to it.
 *
 * @param file - The page file.
 * @param pageKind - What the page is, as the message names it.
 * @param problems - Where problems are collected.
 */
function checkNoSlug(
  file: ContentFile,
  pageKind: 'an entry' | 'a decision',
  problems: ContentProblem[],
): void {
  // Blume would take the slug for the page's address
  if ('slug' in file.frontmatter) {
    problems.push({
      code: 'DW1203',
      file: file.path,
      key: 'slug',
      message: `${pageKind}'s address comes from its file; remove slug.`,
    })
  }
}

/**
 * Reads one entry: checks where its file is, parses its frontmatter with the entry schema, and joins each source it
 * names with that source's file.
 *
 * @param file - A page file whose frontmatter has `type: term`.
 * @param sources - Every source by its id.
 * @param problems - Where problems are collected.
 * @returns The entry, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readEntry(
  file: ContentFile,
  sources: ReadonlyMap<string, SourceData>,
  problems: ContentProblem[],
): Entry | undefined {
  const location = ENTRY_FILE.exec(file.path)?.groups
  const folder = location?.area ?? ''
  const id = location?.id ?? ''
  const isPlacedRight =
    isAreaId(folder) && id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of an entry comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      code: 'DW1201',
      file: file.path,
      key: 'type',
      message:
        'a page with type: term lives at content/atlas/<area>/<entry-id>.mdx, its file name the entry id.',
    })
  }
  const page = parsePage(TERM_PAGE, file, problems)
  // A misplaced file or a failed schema is reported by now, and no entry is built from either
  if (!isPlacedRight || page === undefined) {
    return undefined
  }
  // The folder and the area key both name the entry's area, so they have to agree
  if (page.area !== folder) {
    problems.push({
      code: 'DW1202',
      file: file.path,
      key: 'area',
      message: `is "${page.area}", but the file is in the "${folder}" folder.`,
    })
  }
  checkNoSlug(file, 'an entry', problems)
  const keywords = deriveSearchKeywords(page.otherNames, page.describedAs)
  // Blume indexes search.keywords, which have to follow otherNames and describedAs
  if (JSON.stringify(page.search.keywords) !== JSON.stringify(keywords)) {
    problems.push({
      code: 'DW1204',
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
    read: resolveUses(
      { file: file.path, list: 'read' },
      page.read,
      sources,
      problems,
    ),
    see: resolveUses(
      { file: file.path, list: 'see' },
      page.see,
      sources,
      problems,
    ),
    siteKinds: page.siteKinds,
  }
}

/**
 * Reads one decision: checks where its file is, parses its frontmatter with the decision schema, and joins each source
 * it names with that source's file. Whether its variants exist is looked at once the variants are read
 * ({@link checkDecisions}).
 *
 * @param file - A page file whose frontmatter has `type: decision`.
 * @param sources - Every source by its id.
 * @param problems - Where problems are collected.
 * @returns The decision, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readDecision(
  file: ContentFile,
  sources: ReadonlyMap<string, SourceData>,
  problems: ContentProblem[],
): Decision | undefined {
  const id = DECISION_FILE.exec(file.path)?.groups?.id ?? ''
  const isPlacedRight = id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of a decision comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      code: 'DW1601',
      file: file.path,
      key: 'type',
      message:
        "a page with type: decision lives at content/decisions/<slug>.mdx, its file name the decision's id: lowercase words joined by single hyphens.",
    })
  }
  const page = parsePage(DECISION_PAGE, file, problems)
  // A misplaced file or a failed schema is reported by now, and no decision is built from either
  if (!isPlacedRight || page === undefined) {
    return undefined
  }
  checkNoSlug(file, 'a decision', problems)
  return {
    id,
    address: decisionAddress(id),
    file: file.path,
    title: page.title,
    description: page.description,
    draft: page.draft,
    question: page.question,
    variants: page.variants,
    read: resolveUses(
      { file: file.path, list: 'read' },
      page.read,
      sources,
      problems,
    ),
    checks: page.checks,
  }
}

/**
 * Says why production does not show a variant a published decision compares, if it does not: the variant is a draft,
 * or its entry is.
 *
 * @param variant - A variant the decision names.
 * @param entries - Every entry.
 * @returns What keeps the variant out of production, or `null` when nothing does.
 */
function whyNotPublished(
  variant: Variant,
  entries: readonly Entry[],
): string | null {
  // Only the owner's review checks a variant
  if (variant.status !== 'checked') {
    return `its variant "${variant.id}" is a draft: a decision is published only once the owner has checked every variant it compares.`
  }
  const isEntryADraft = entries.some(
    (entry) => entry.id === variant.entry && entry.draft,
  )
  // A checked variant of a draft entry has no page, no file and no still in production either
  return isEntryADraft
    ? `its variant "${variant.id}" belongs to the entry "${variant.entry}", which is a draft: a decision is published only once every variant it compares is.`
    : null
}

/**
 * Holds the variants to the list of checked variants: a checked variant whose id the list lacks is reported, so that
 * the list is whole, and so is an id on the list that no variant has any more, since a variant's id never changes once
 * it is checked (a file renamed, or removed, would break every address that holds the id).
 *
 * @param file - The list of checked variants.
 * @param variants - Every variant read.
 * @param problems - Where problems are collected.
 */
function checkCheckedVariants(
  file: CheckedVariantsFile,
  variants: readonly Variant[],
  problems: ContentProblem[],
): void {
  const parsed = CHECKED_VARIANT_IDS.safeParse(file.data)
  // A list that is no list of ids says nothing of any variant
  if (!parsed.success) {
    problems.push(
      ...problemsFromIssues(file.path, parsed.error.issues, file.data),
    )
    return
  }
  const listed = new Set(parsed.data)
  // Each checked variant is on the list from the moment it is checked
  for (const variant of variants) {
    // Only a checked variant has an id to keep
    if (variant.status === 'checked' && !listed.has(variant.id)) {
      problems.push({
        code: 'DW1306',
        file: variant.file,
        key: 'status',
        message: `is "checked", but ${file.path} does not hold "${variant.id}": add the id there, so that it is kept from now on.`,
      })
    }
  }
  const variantIds = new Set(variants.map((variant) => variant.id))
  // Each id on the list still names a variant, checked or a draft again
  for (const [index, id] of parsed.data.entries()) {
    // A variant that was renamed or removed has left its id behind
    if (!variantIds.has(id)) {
      problems.push({
        code: 'DW1307',
        file: file.path,
        key: `[${index}]`,
        message: `is "${id}", and no variant has that id any more: a variant's id never changes once it is checked. Give the variant its id back, or take the id off this list where the variant is withdrawn for good.`,
      })
    }
  }
}

/**
 * Judges one line of a decision's list of variants: the variant exists, the decision names it once, and a published
 * decision compares only what production shows.
 *
 * @param decision - The decision the line is part of.
 * @param compared - The line: a variant's id, and when to choose it.
 * @param index - The line's place in the list, which a problem names.
 * @param variants - Every variant.
 * @param entries - Every entry.
 * @returns The line's problem, or `undefined` when it has none.
 */
function comparedVariantProblem(
  decision: Decision,
  compared: ComparedVariant,
  index: number,
  variants: readonly Variant[],
  entries: readonly Entry[],
): ContentProblem | undefined {
  const key = `variants[${index}].id`
  const variant = variants.find(({ id }) => id === compared.id)
  // A decision compares variants that run somewhere
  if (variant === undefined) {
    return {
      code: 'DW1602',
      file: decision.file,
      key,
      message: `no variant "${compared.id}" exists: a variant id is the name of its file under variants/<entry-id>/.`,
    }
  }
  const isNamedBefore = decision.variants
    .slice(0, index)
    .some(({ id }) => id === compared.id)
  // A variant is compared once
  if (isNamedBefore) {
    return {
      code: 'DW1603',
      file: decision.file,
      key,
      message: `is "${compared.id}" again: a decision compares each variant once.`,
    }
  }
  const hindrance = decision.draft ? null : whyNotPublished(variant, entries)
  // A published decision would show a stage with a variant that production leaves out
  return hindrance === null
    ? undefined
    : {
        code: 'DW1604',
        file: decision.file,
        key: 'draft',
        message: `is false, but ${hindrance}`,
      }
}

/**
 * Reports, for each decision, a variant it names that does not exist or that it names twice, and, for a published
 * decision, a variant that production does not show: a decision is published only once every variant it compares is.
 *
 * @param decisions - Every decision read.
 * @param variants - Every variant read.
 * @param entries - Every entry read.
 * @param problems - Where problems are collected.
 */
function checkDecisions(
  decisions: readonly Decision[],
  variants: readonly Variant[],
  entries: readonly Entry[],
  problems: ContentProblem[],
): void {
  // Each decision's variants are looked at in their order, so that a problem names its place in the list
  for (const decision of decisions) {
    problems.push(
      ...decision.variants.flatMap(
        (compared, index) =>
          comparedVariantProblem(
            decision,
            compared,
            index,
            variants,
            entries,
          ) ?? [],
      ),
    )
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
  problems: ContentProblem[],
): void {
  const fileById = new Map<string, string>()
  const fileByTitle = new Map<string, string>()
  // The first entry with an id or a title keeps it; every later one that repeats it is reported
  for (const entry of entries) {
    const fileWithId = fileById.get(entry.id)
    // An id is the file name, so a clash is between areas
    if (fileWithId) {
      problems.push({
        code: 'DW1205',
        file: entry.file,
        key: 'type',
        message: `the entry id "${entry.id}" is also the id of ${fileWithId}; entry ids are unique across areas.`,
      })
    }
    const fileWithTitle = fileByTitle.get(entry.title)
    // The Markdown copy finds an entry by its title, so no two entries may share one
    if (fileWithTitle) {
      problems.push({
        code: 'DW1206',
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
 * Reports a decision whose title another decision has: the Markdown copy of a decision's page finds its decision by
 * the title, as an entry's does.
 *
 * @param decisions - Every decision read.
 * @param problems - Where problems are collected.
 */
function checkDecisionTitles(
  decisions: readonly Decision[],
  problems: ContentProblem[],
): void {
  const fileByTitle = new Map<string, string>()
  // The first decision with a title keeps it; every later one that repeats it is reported
  for (const decision of decisions) {
    const fileWithTitle = fileByTitle.get(decision.title)
    // A title is taken once
    if (fileWithTitle === undefined) {
      fileByTitle.set(decision.title, decision.file)
    } else {
      problems.push({
        code: 'DW1606',
        file: decision.file,
        key: 'title',
        message: `"${decision.title}" is also the title of ${fileWithTitle}; decision titles are unique.`,
      })
    }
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
  problems: ContentProblem[],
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
          code: 'DW1207',
          file: entry.file,
          key,
          message:
            'names the entry itself: name another entry, or remove the line.',
        })
      } else if (!ids.has(near.entry)) {
        problems.push({
          code: 'DW1208',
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
  problems: ContentProblem[],
): Variant | undefined {
  const location = VARIANT_FILE.exec(file.path)?.groups
  // Only variants/<entry-id>/<variant-id>.json is a variant's place
  if (!location?.entry || !location.id) {
    problems.push({
      code: 'DW1301',
      file: file.path,
      key: 'id',
      message: 'a variant file lives at variants/<entry-id>/<variant-id>.json.',
    })
    return undefined
  }
  const parsed = VARIANT.safeParse(file.data)
  // A variant that fails its schema has no id or entry to check any further
  if (!parsed.success) {
    problems.push(
      ...problemsFromIssues(file.path, parsed.error.issues, file.data),
    )
    return undefined
  }
  const variant = parsed.data
  // The file name and the id both name the variant, so they have to agree
  if (variant.id !== location.id) {
    problems.push({
      code: 'DW1302',
      file: file.path,
      key: 'id',
      message: `is "${variant.id}", but the file is named "${location.id}.json".`,
    })
  }
  // So do the folder and the entry
  if (variant.entry !== location.entry) {
    problems.push({
      code: 'DW1303',
      file: file.path,
      key: 'entry',
      message: `is "${variant.entry}", but the file is in the "${location.entry}" folder.`,
    })
  }
  // A variant of no entry would have no page to be shown on
  if (!entryIds.has(variant.entry)) {
    problems.push({
      code: 'DW1304',
      file: file.path,
      key: 'entry',
      message: `no entry "${variant.entry}" exists: an entry id is the name of its file under content/atlas/<area>/.`,
    })
  }
  const read = {
    ...variant,
    file: file.path,
    hasStill: file.hasStill ?? false,
    hasNarrowStill: file.hasNarrowStill ?? false,
    accessibilityTree: file.accessibilityTree ?? null,
  }
  // A check counts for what the owner looked at: the variant's own text and its own code as they were then
  const isChangedSinceReview =
    variant.status === 'checked' &&
    variant.reviewHash !== variantFileReviewHash(file)
  return isChangedSinceReview
    ? { ...read, status: 'draft', changedSinceReview: true }
    : read
}

/**
 * Gives the hash of what a review of a variant vouches for, from its file as the reader found it: its own keys and
 * values and the text of its own specimen file.
 *
 * {@link readVariant} compares it with the hash the variant's file records; the review helper writes it as the owner
 * checks the variant, and the sample of a partly published site as it checks its one.
 *
 * @param file - The variant file, with its own code.
 * @returns The hash, 64 characters of 0-9 and a-f.
 *
 * @example
 * ```ts
 * variantFileReviewHash(readCatalogFiles(process.cwd()).variantFiles[0]) // => 'c41d…' (64 characters)
 * ```
 */
export function variantFileReviewHash(
  file: Pick<VariantFile, 'data' | 'ownCode'>,
): string {
  return variantReviewHash({ data: file.data, code: file.ownCode ?? '' })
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
  problems: ContentProblem[],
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
        code: 'DW1305',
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
  problems: ContentProblem[],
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
        code: 'DW1401',
        file: `${folder}/index.mdx`,
        key: '(whole file)',
        message:
          'is missing, and the site links to it because its folder holds an entry: copy the index page of another area.',
      })
    } else if (page.frontmatter.draft === true) {
      problems.push({
        code: 'DW1402',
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

/** A page in the decisions' folder that is not the folder's index. */
const DECISIONS_PAGE = /^content\/decisions\/(?!index\.mdx?$)/u

/**
 * Reports a page that Blume would publish although nobody has said so: in the Atlas one that is no entry (it lacks
 * `type: term`, which a file just begun can), in the decisions' folder one that is no decision, and anywhere else one
 * that does not say whether it is a draft. Blume publishes every page that does not say `draft: true`. The index pages
 * of the home page, the Atlas and its areas need no such key ({@link unpublishedIndexPages} leaves out what lists
 * nothing).
 *
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 */
function checkEveryPage(
  contentFiles: readonly ContentFile[],
  problems: ContentProblem[],
): void {
  // Every page file is looked at, since Blume publishes any page that does not say it is a draft
  for (const { path, frontmatter } of contentFiles) {
    const index = INDEX_FILE.exec(path)
    const isKnownIndex =
      index !== null &&
      (index.groups?.area === undefined || isAreaId(index.groups.area))
    const hasChecksOfItsOwn =
      frontmatter.type === 'term' || frontmatter.type === 'decision'
    // The index pages, and the entries and the decisions, which have checks of their own
    if (isKnownIndex || hasChecksOfItsOwn) {
      continue
    }
    // A page in the Atlas's folder is an entry, one in the decisions' a decision; a page elsewhere says whether it is
    // published
    if (path.startsWith(`${CONTENT_FOLDER}/${ATLAS_FOLDER}/`)) {
      problems.push({
        code: 'DW1403',
        file: path,
        key: 'type',
        message:
          'is missing: a page in the Atlas is an entry, and only type: term has its keys checked. Without it the page would be published as it is.',
      })
    } else if (DECISIONS_PAGE.test(path)) {
      problems.push({
        code: 'DW1605',
        file: path,
        key: 'type',
        message:
          "is missing: a page in the decisions' folder is a decision, and only type: decision has its keys checked.",
      })
    } else if (typeof frontmatter.draft !== 'boolean') {
      problems.push({
        code: 'DW1404',
        file: path,
        key: 'draft',
        message:
          'is missing: write draft: true. A page that does not say so is published.',
      })
    }
  }
}

/**
 * Builds the catalog from files already read, checking every entry, variant, decision and source and the references
 * between them.
 *
 * {@link loadCatalog} calls it with the files on disk; tests call it with plain objects. It is the one place that
 * turns content into entries, variants and decisions.
 *
 * @param input - The page files, the source files, the variant files and whether drafts show.
 * @returns The catalog: every entry by title, every variant by entry and title, every decision by title.
 * @throws {@link CatalogError} listing every problem (file, key and code) when any file is wrong: a misplaced or invalid
 * entry, variant, decision or source, a page that would be published although nobody has said so, a `notTheSameAs`, a
 * variant `entry`, a use or a decision's variant that names nothing, keywords that differ from the derived ones, a
 * repeated id, title or position, a published decision that compares a variant production does not show, or an index
 * page that is missing or a draft.
 *
 * @example
 * ```ts
 * const catalog = buildCatalog({ contentFiles, variantFiles, showDrafts: false })
 * catalog.entries.map((entry) => entry.address) // => ['/atlas/components/drawer', '/atlas/components/modal']
 * ```
 */
export function buildCatalog(input: CatalogInput): Catalog {
  const problems: ContentProblem[] = []
  const sources = readSources(input.sourceFiles ?? [], problems)
  // Only pages with type: term are entries, and only those with type: decision are decisions; checkEveryPage looks at
  // the others. A file that failed to read has its problems reported already and builds nothing
  const entries = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'term')
    .flatMap((file) => readEntry(file, sources, problems) ?? [])
  const decisions = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'decision')
    .flatMap((file) => readDecision(file, sources, problems) ?? [])
  checkUniqueness(entries, problems)
  checkNearEntries(entries, problems)
  checkDecisionTitles(decisions, problems)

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
  // The files on disk come with the list of checked variants; a catalog built from plain objects may come without
  if (input.checkedVariantsFile !== undefined) {
    checkCheckedVariants(input.checkedVariantsFile, variants, problems)
  }
  checkDecisions(decisions, variants, entries, problems)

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
    decisions: decisions.toSorted((first, second) =>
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
 * Tells whether this build shows a decision: a published one always, a draft only in the review build.
 *
 * @param catalog - The catalog.
 * @param decision - The decision.
 * @returns Whether the decision counts as shown in this build.
 *
 * @example
 * ```ts
 * isDecisionShown({ ...catalog, showDrafts: false }, draftDecision) // => false
 * ```
 */
function isDecisionShown(catalog: Catalog, decision: Decision): boolean {
  return catalog.showDrafts || !decision.draft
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
 * Gives the path of a page's address: without its query, its fragment and a trailing slash.
 *
 * @param address - A root-relative address.
 * @returns The path, as the catalog writes a page's address.
 *
 * @example
 * ```ts
 * pagePathOf('/atlas/components/drawer/?variant=drawer--push#check') // => '/atlas/components/drawer'
 * ```
 */
function pagePathOf(address: string): string {
  return address.replace(/[?#].*$/u, '').replace(/(.)\/$/u, '$1')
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
  const path = pagePathOf(address)
  return catalog.entries.find((entry) => entry.address === path)
}

/**
 * Lists the decisions this build shows: every one in the review build, the published ones in production.
 *
 * The decision route calls it for the pages to build.
 *
 * @param catalog - The catalog.
 * @returns The shown decisions, by title.
 *
 * @example
 * ```ts
 * shownDecisions(catalog).map((decision) => decision.id) // => ['drawer-over-or-beside'] in the review build
 * ```
 */
export function shownDecisions(catalog: Catalog): Decision[] {
  return catalog.decisions.filter((decision) =>
    isDecisionShown(catalog, decision),
  )
}

/**
 * Finds the decision whose page is at an address, ignoring a trailing slash, a query and a fragment.
 *
 * The decision page calls it with its own address.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address.
 * @returns The decision, or `undefined` when no decision's page is there.
 *
 * @example
 * ```ts
 * decisionAtAddress(catalog, '/decisions/drawer-over-or-beside?variant=drawer--push')?.id // => 'drawer-over-or-beside'
 * ```
 */
export function decisionAtAddress(
  catalog: Catalog,
  address: string,
): Decision | undefined {
  const path = pagePathOf(address)
  return catalog.decisions.find((decision) => decision.address === path)
}

/**
 * Finds a decision by its title, which the catalog keeps unique among decisions.
 *
 * The Markdown copy of a decision's page calls it: a serializer gets the page's frontmatter only.
 *
 * @param catalog - The catalog.
 * @param title - A page's title.
 * @returns The decision, or `undefined` when no decision has that title.
 *
 * @example
 * ```ts
 * decisionTitled(catalog, 'A drawer over the page or beside it?')?.id // => 'drawer-over-or-beside'
 * ```
 */
export function decisionTitled(
  catalog: Catalog,
  title: string,
): Decision | undefined {
  return catalog.decisions.find((decision) => decision.title === title)
}

/**
 * Gives the variants a decision compares, in the decision's order, each with its entry and the condition that
 * favours it.
 *
 * The decision page and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param decision - A decision.
 * @returns The compared variants.
 *
 * @example
 * ```ts
 * comparedVariantsOf(catalog, decision).map(({ variant }) => variant.id) // => ['drawer--overlay', 'drawer--push']
 * ```
 */
export function comparedVariantsOf(
  catalog: Catalog,
  decision: Decision,
): Compared[] {
  return decision.variants.flatMap((compared) => {
    const variant = catalog.variants.find(({ id }) => id === compared.id)
    const entry = variant && entryById(catalog, variant.entry)
    // The catalog refuses a decision that names no variant, and a variant of no entry, so this only skips what
    // cannot happen
    if (!variant || !entry) {
      return []
    }
    return [{ variant, entry, chooseWhen: compared.chooseWhen }]
  })
}

/**
 * Finds the entry with an id, shown in this build or not: ids are what a variant, a near entry and a decision's
 * variant refer to.
 *
 * {@link nearEntries} and {@link backlinksOf} call it.
 *
 * @param catalog - The catalog.
 * @param id - An entry's id: its file name.
 * @returns The entry, or `undefined` when no entry has that id.
 *
 * @example
 * ```ts
 * entryById(catalog, 'drawer')?.title // => 'Drawer'
 * ```
 */
export function entryById(catalog: Catalog, id: string): Entry | undefined {
  return catalog.entries.find((entry) => entry.id === id)
}

/**
 * Finds the entries a name leads to in this build: those titled so, and those that go by it as another name, whatever
 * the case of the letters and the spaces around the name. A reader, or an agent, who knows a pattern by another of
 * its names finds the entry through it.
 *
 * @param catalog - The catalog.
 * @param name - A title or another name.
 * @returns The entries this build shows that carry the name, by title; none for a name no shown entry carries.
 *
 * @example
 * ```ts
 * entriesNamed(reviewCatalog, 'Side panel').map((entry) => entry.id) // => ['drawer']
 * ```
 */
export function entriesNamed(catalog: Catalog, name: string): Entry[] {
  const wanted = name.trim().toLowerCase()
  return shownEntries(catalog).filter((entry) =>
    [entry.title, ...entry.otherNames].some(
      (carried) => carried.trim().toLowerCase() === wanted,
    ),
  )
}

/**
 * Lists what leads to an entry in this build: the entries that name it as a near entry, and the decisions that compare
 * one of its variants. Nothing this build leaves out is among them.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns The shown entries that name it under `notTheSameAs`, and the shown decisions that compare a variant of it.
 *
 * @example
 * ```ts
 * backlinksOf(reviewCatalog, drawer).decisions.map((decision) => decision.id) // => ['drawer-over-or-beside']
 * ```
 */
export function backlinksOf(catalog: Catalog, entry: Entry): Backlinks {
  const variantIds = new Set(
    catalog.variants
      .filter((variant) => variant.entry === entry.id)
      .map((variant) => variant.id),
  )
  return {
    nearEntries: shownEntries(catalog).filter((other) =>
      other.notTheSameAs.some((near) => near.entry === entry.id),
    ),
    decisions: catalog.decisions.filter(
      (decision) =>
        isDecisionShown(catalog, decision) &&
        decision.variants.some(({ id }) => variantIds.has(id)),
    ),
  }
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
    const nearEntry = entryById(catalog, near.entry)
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
 * Lists the files under a folder of the project, however deep, with forward slashes, in a stable order; nothing when
 * the folder is missing. A link is refused, wherever it leads: what the site publishes is a file of the project, and a link would put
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
    ? [{ path: folder, isLink: true, isFolder: false }]
    : readdirSync(root, { recursive: true, withFileTypes: true }).map(
        (entry) => ({
          path: relative(projectRoot, join(entry.parentPath, entry.name))
            .split(sep)
            .join('/'),
          isLink: entry.isSymbolicLink(),
          isFolder: entry.isDirectory(),
        }),
      )
  const links = found.filter(({ isLink }) => isLink)
  // One command reports every link at once
  if (links.length > 0) {
    throw new CatalogError(
      links.map(({ path }) => ({
        code: 'DW1001',
        file: path,
        key: '(whole file)',
        message: 'is a link: put the file itself there.',
      })),
    )
  }
  return found
    .filter(({ isFolder }) => !isFolder)
    .map(({ path }) => path.slice(folder.length + 1))
    .toSorted()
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
        code: 'DW1002',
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
        code: 'DW1003',
        file: path,
        key: '(whole file)',
        message: `is not valid JSON: ${String(error)}`,
      },
    ])
  }
}

/**
 * Parses the JSON of the list of checked variants.
 *
 * @param path - The file's path from the project root.
 * @param text - The file's text.
 * @returns The list's file, before any schema.
 * @throws {@link CatalogError} naming the file when the text is not JSON.
 *
 * @example
 * ```ts
 * parseCheckedVariantsFile('content/checked-variants.json', '["drawer--overlay"]').data // => ['drawer--overlay']
 * ```
 */
export function parseCheckedVariantsFile(
  path: string,
  text: string,
): CheckedVariantsFile {
  try {
    const data: unknown = JSON.parse(text)
    return { path, data }
  } catch (error) {
    throw new CatalogError([
      {
        code: 'DW1005',
        file: path,
        key: '(whole file)',
        message: `is not valid JSON: ${String(error)}`,
      },
    ])
  }
}

/**
 * Parses a source file's YAML.
 *
 * @param path - The file's path from the project root.
 * @param text - The file's text.
 * @returns The source file, before any schema.
 * @throws {@link CatalogError} naming the file when the text is not YAML.
 *
 * @example
 * ```ts
 * parseSourceFile('content/sources/mdn-dialog-element.yaml', 'title: The Dialog element\n').data
 * // => { title: 'The Dialog element' }
 * ```
 */
export function parseSourceFile(path: string, text: string): SourceFile {
  try {
    const data: unknown = parseYaml(text)
    return { path, data }
  } catch (error) {
    throw new CatalogError([
      {
        code: 'DW1004',
        file: path,
        key: '(whole file)',
        message: `is not valid YAML: ${String(error)}`,
      },
    ])
  }
}

/**
 * Reads every page file and every source file under the content root, the list of checked variants there, and every
 * variant file under the variants folder, unchecked. A file of `content/sources/` that is no page is a source file,
 * whatever its name: the catalog says which of them is misplaced. A project without the list has an empty one: no
 * variant of it may be checked.
 *
 * {@link loadCatalog} builds the catalog from what it returns; the content guard test reads the raw frontmatter
 * through it.
 *
 * @param projectRoot - The project's folder.
 * @returns The page files, the source files and the variant files, each by path, and the list of checked variants.
 * @throws {@link CatalogError} naming the file when a frontmatter, a source file, a variant file or the list cannot be
 * parsed, or is a link.
 *
 * @example
 * ```ts
 * readCatalogFiles(process.cwd()).variantFiles.map((file) => file.path)
 * // => ['variants/drawer/drawer--inline.json', ...]
 * ```
 */
export function readCatalogFiles(
  projectRoot: string,
): Required<Omit<CatalogInput, 'showDrafts'>> {
  const contentRoot = join(projectRoot, CONTENT_FOLDER)
  const variantsRoot = join(projectRoot, VARIANTS_FOLDER)
  const filesOfContent = listFiles(projectRoot, CONTENT_FOLDER)
  const contentFiles = filesOfContent.filter(isPageFile).map((relativePath) => {
    const path = `${CONTENT_FOLDER}/${relativePath}`
    const text = readFileSync(join(contentRoot, relativePath), 'utf8')
    return { path, frontmatter: readFrontmatter(path, text) }
  })
  const sourceFiles = filesOfContent
    .filter(
      (relativePath) =>
        relativePath.startsWith(`${SOURCES_FOLDER}/`) &&
        !isPageFile(relativePath),
    )
    .map((relativePath) =>
      parseSourceFile(
        `${CONTENT_FOLDER}/${relativePath}`,
        readFileSync(join(contentRoot, relativePath), 'utf8'),
      ),
    )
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
      const ownCodeFile = SPECIMEN_FILES[posix.basename(relativePath, '.json')]
      const ownCodePath = join(projectRoot, SPECIMENS_FOLDER, ownCodeFile ?? '')
      return {
        ...file,
        // A variant with no specimen yet, or one whose file is gone, has no code of its own
        ownCode:
          ownCodeFile !== undefined && existsSync(ownCodePath)
            ? readFileSync(ownCodePath, 'utf8')
            : null,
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
  const checkedVariantsPath = join(projectRoot, CHECKED_VARIANTS_FILE)
  // A project that has checked no variant yet may have no list
  const checkedVariantsFile = existsSync(checkedVariantsPath)
    ? parseCheckedVariantsFile(
        CHECKED_VARIANTS_FILE,
        readFileSync(checkedVariantsPath, 'utf8'),
      )
    : { path: CHECKED_VARIANTS_FILE, data: [] }
  return { contentFiles, sourceFiles, variantFiles, checkedVariantsFile }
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
