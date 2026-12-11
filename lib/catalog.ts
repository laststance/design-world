import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
} from 'node:fs'
import { join, relative, sep } from 'node:path'

import matter from 'blume/core/frontmatter.ts'
import type { z } from 'zod'

import { isOneOffBlumeCommand, withOwnProgramPath } from './blume-command.ts'
import { describeProblems, problemsFromIssues } from './content-problems.ts'
import type { ContentProblem } from './content-problems.ts'
import { isPageFile } from './page-files.ts'
import { pageWritingProblems, variantWritingProblems } from './page-words.ts'
import {
  AREA_IDS,
  AREA_LABELS,
  DECISION_PAGE,
  ENTRY_ID,
  GALLERIES_PAGE,
  PICK_PAGE,
  EXHIBITION_PAGE,
  SYSTEM_PAGE,
  TERM_PAGE,
  VARIANT,
} from './schemas.ts'
import type {
  AreaId,
  ExhibitionArtId,
  ExhibitionKindId,
  ExhibitionPieceData,
  GalleryData,
  JapaneseName,
  PickFindInData,
  SiteKindId,
  Source,
  VariantData,
} from './schemas.ts'
import { deriveSearchKeywords } from './search-keywords.ts'
import { ABOUT_PAGES } from './site.ts'

/** The folder Blume reads pages from (`content.root` in blume.config.ts). */
export const CONTENT_FOLDER = 'content'

/** The folder that holds one JSON file per variant, in a folder per entry. */
const VARIANTS_FOLDER = 'variants'

/** The folder that holds the specimens, each variant's own among them, relative to the project root. */
export const SPECIMENS_FOLDER = 'specimens'

/** The end of the name of a static specimen: a fragment of markup that needs no logic. */
const STATIC_SPECIMEN_EXTENSION = '.html'

/** The address of the Atlas, the one section that holds entries so far. */
export const ATLAS_ADDRESS = '/atlas'

/** The Atlas's folder under the content root. */
const ATLAS_FOLDER = 'atlas'

/** Where an entry's file lives: `content/atlas/<area>/<entry-id>.mdx` (or `.md`). */
const ENTRY_FILE = /^content\/atlas\/(?<area>[^/]+)\/(?<id>[^/]+)\.mdx?$/u

/** The folder of the content that holds the decisions, and the start of their addresses. */
const DECISIONS_FOLDER = 'decisions'

/** The address of the Decisions index: the page that lists every decision, newest first. */
export const DECISIONS_ADDRESS = `/${DECISIONS_FOLDER}` as const

/** The address of the Variants index: the page that lists every variant as a tile, newest first. */
export const VARIANTS_ADDRESS = '/variants'

/** The address of the variants JSON index: every shown variant as data for an agent. */
export const VARIANTS_DATA_ADDRESS = `${VARIANTS_ADDRESS}.json` as const

/** The address of the A to Z index: the page that lists every entry by name, with its other names as pointers. */
export const A_TO_Z_ADDRESS = `${ATLAS_ADDRESS}/a-z` as const

/** A decision's own file: `content/decisions/<slug>.mdx`, the file named after the decision's id. */
const DECISION_FILE = /^content\/decisions\/(?<id>[^/]+)\.mdx?$/u

/** The folder of the content that holds the Galleries page and the picks, and the start of their addresses. */
const GALLERIES_FOLDER = 'galleries'

/** The address of the Galleries page, the landing page of the section. */
const GALLERIES_ADDRESS = `/${GALLERIES_FOLDER}`

/** The folder of the picks under the galleries' folder, and the start of their addresses. */
const PICKS_FOLDER = 'picks'

/** The Galleries page's own file: `content/galleries/index.mdx`, which holds the galleries in its frontmatter. */
const GALLERIES_FILE = /^content\/galleries\/index\.mdx?$/u

/** A pick's own file: `content/galleries/picks/<slug>.mdx`, the file named after the pick's id. */
const PICK_FILE = /^content\/galleries\/picks\/(?<id>[^/]+)\.mdx?$/u

/** The folder of the content that holds the exhibitions, and the start of their addresses. */
const EXHIBITIONS_FOLDER = 'exhibitions'

/** The address of the exhibitions' index, the landing page of the Exhibitions section. */
export const EXHIBITIONS_ADDRESS = `/${EXHIBITIONS_FOLDER}`

/** An exhibition's own file: `content/exhibitions/<slug>.mdx`, the file named after the exhibition's id. */
const EXHIBITION_FILE = /^content\/exhibitions\/(?<id>[^/]+)\.mdx?$/u

/** The folder of the pieces' specimens under `specimens/`: a piece's `specimen` path starts with it. */
const EXHIBITION_SPECIMENS_FOLDER = 'exhibitions'

/** The folder of the content that holds the systems, and the start of their addresses. */
const SYSTEMS_FOLDER = 'systems'

/** The address of the systems' index page, the section's landing page. */
const SYSTEMS_ADDRESS = `/${SYSTEMS_FOLDER}`

/** A system's own file: `content/systems/<slug>.mdx`, the file named after the system's id. */
const SYSTEM_FILE = /^content\/systems\/(?<id>[^/]+)\.mdx?$/u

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
  /** The text below the frontmatter, which the writing rules read; none for a file given without one. */
  readonly body?: string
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
   * Whether the file the variant names as its specimen is there, under `specimens/`. The files on disk always say
   * ({@link readCatalogFiles}); a catalog built from plain objects that does not say is not judged by it.
   */
  readonly hasSpecimen?: boolean
}

/** What {@link buildCatalog} builds from: every page file and every variant file. */
interface CatalogInput {
  readonly contentFiles: readonly ContentFile[]
  readonly variantFiles: readonly VariantFile[]
  /**
   * The files under `specimens/exhibitions/` that are there, as paths under `specimens/` (`exhibitions/easing/Curves.tsx`).
   * The files on disk always say ({@link readCatalogFiles}); a catalog built from plain objects that does not say is
   * not judged by it.
   */
  readonly exhibitionSpecimens?: readonly string[]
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
  /**
   * The other names as the file writes them, a spelling of the title among them ("Menus" of Menu), which stays a search
   * keyword and which no page shows ({@link alsoCalled}).
   */
  readonly otherNames: readonly string[]
  /**
   * The kinds or values of the thing that its sources name ("Multiply" of Blend mode); none where the file names none.
   * Left out by the plain objects of a test that has no use for them.
   */
  readonly kinds?: readonly string[]
  /** The names that Japanese pages write for it, each with the page that holds it; none where there is none. */
  readonly namesJa: readonly JapaneseName[]
  readonly describedAs: readonly string[]
  /** The same plain phrases in Japanese. */
  readonly describedAsJa: readonly string[]
  readonly notTheSameAs: readonly NotTheSameAs[]
  /** Where the thing is usually used and the job it does there: 2 to 4 sentences. */
  readonly usedFor: string
  readonly checks: readonly string[]
  readonly read: readonly Source[]
  readonly see: readonly Source[]
  /** The kinds of site the pattern is for; none while its page names none. */
  readonly siteKinds?: readonly SiteKindId[]
  /** What the thing runs on; none where its page does not say (the same everywhere). */
  readonly platform?: 'any' | 'web' | 'desktop' | 'mobile' | 'terminal'
  /** How often a person meets the thing: 1 on most sites and apps, 2 common, 3 special; none where its page does not say. */
  readonly tier?: 1 | 2 | 3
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
  /** The day it was published (`YYYY-MM-DD`). */
  readonly date: string
  /** The one property being decided. */
  readonly question: string
  /** The variants compared, in the order the page shows them. */
  readonly variants: readonly ComparedVariant[]
  readonly read: readonly Source[]
  readonly checks: readonly string[]
}

/** One live demonstration of an exhibition, as its frontmatter names it. */
export type ExhibitionPiece = ExhibitionPieceData

/** One exhibition, read and checked: an article with live pieces that touches some entries of the Atlas. */
export interface Exhibition {
  /** The exhibition's id: its file name, its slug. */
  readonly id: string
  /** The root-relative address of the exhibition's page. */
  readonly address: `/${string}`
  /** The path of the exhibition's file from the project root. */
  readonly file: string
  readonly title: string
  /** The exhibition in one sentence (its frontmatter `description`). */
  readonly description: string
  readonly kind: ExhibitionKindId
  /** The day it was published, `YYYY-MM-DD`. */
  readonly published: string
  /** The drawing of its tile on the index. */
  readonly art: ExhibitionArtId
  /** The live pieces, in the order the article places them. */
  readonly pieces: readonly ExhibitionPiece[]
  /** The ids of the entries of the Atlas it touches. */
  readonly entries: readonly string[]
  readonly read: readonly Source[]
}

/** A name and what it means in the site's own words: one principle or one token family of a system. */
interface NamedIdea {
  /** The name, as the system's documents write it. */
  readonly name: string
  readonly says: string
}

/** A name a system's documents give one of their own parts, with the page that holds it. */
interface PageName {
  readonly name: string
  readonly url: string
}

/** One design system, read and checked: what it is, its principles and tokens, and the official pages to read. */
export interface System {
  /** The system's id: its file name. */
  readonly id: string
  /** The root-relative address of the system's page. */
  readonly address: `/${string}`
  /** The path of the system's file from the project root. */
  readonly file: string
  /** The system's name (its frontmatter `title`). */
  readonly title: string
  /** What the system is, in one sentence (its frontmatter `description`). */
  readonly description: string
  /** Who publishes the system. */
  readonly maker: string
  /** What the system is and covers, in the site's own words. */
  readonly whatItIs: string
  /** Whom the system serves, in the site's own words. */
  readonly servesWhom: string
  readonly principles: readonly NamedIdea[]
  readonly tokens: readonly NamedIdea[]
  /** The id of the inventory source that lists the system's own names for parts of an interface; none without one. */
  readonly inventorySource?: string
  /** Names the system gives its own parts, for a system the inventory has no source of. */
  readonly names: readonly PageName[]
  /** What the page could not source; none when every part is sourced. */
  readonly limits?: string
  /** The official pages to read. */
  readonly read: readonly Source[]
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

/** One gallery on the Galleries page, read and checked: a link to it and the site's own words about it. */
export type Gallery = GalleryData

/** One place a pick sends the reader to, read and checked: the gallery it is on, and what to look at there. */
export interface PickPlace extends PickFindInData {
  /** The name of the gallery the address is on. */
  readonly galleryName: string
}

/** One thing to look for in a kind of screen: a few words that name it, and what to see. */
interface LookFor {
  readonly title: string
  readonly text: string
}

/** One pick, read and checked: a kind of screen, what to look for in it, where to find examples and its parts. */
export interface GalleryPick {
  /** The pick's id: its file name. */
  readonly id: string
  /** The root-relative address of the pick's page. */
  readonly address: `/${string}`
  /** The path of the pick's file from the project root. */
  readonly file: string
  /** The kind of screen the pick is about (its frontmatter `title`). */
  readonly title: string
  /** The pick in one sentence (its frontmatter `description`). */
  readonly description: string
  readonly lookFor: readonly LookFor[]
  /** The places that hold examples, each with the name of its gallery. */
  readonly findIn: readonly PickPlace[]
  /** The names of the parts the screen is made of, as the page's file gives them. */
  readonly parts: readonly string[]
}

/** One non-entry page of the site, read from its content file: its address, title and description. */
export interface SitePage {
  /** The root-relative address of the page, the same route Blume gives the file (`/` for the home page). */
  readonly address: `/${string}`
  /** The path of the page's file from the project root. */
  readonly file: string
  /** The page's title (its frontmatter `title`). */
  readonly title: string
  /** The page's one-sentence description (its frontmatter `description`), or empty when the file sets none. */
  readonly description: string
}

/** Everything the site publishes about entries, variants, decisions, galleries and picks: what is written is published. */
export interface Catalog {
  /** Every entry, by title. */
  readonly entries: readonly Entry[]
  /** Every variant, by entry and then title. */
  readonly variants: readonly Variant[]
  /** Every decision, by title. */
  readonly decisions: readonly Decision[]
  /** Every gallery, in the order the Galleries page lists them. */
  readonly galleries: readonly Gallery[]
  /** Every pick, by title. */
  readonly picks: readonly GalleryPick[]
  /** Every exhibition, newest first and then by title. */
  readonly exhibitions: readonly Exhibition[]
  /** Every system, by title. */
  readonly systems: readonly System[]
  /** Every non-entry content page, by address (including empty indexes; {@link shownPages} keeps only published ones). */
  readonly pages: readonly SitePage[]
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

/** An area of the Atlas with at least one entry. */
interface LiveArea {
  readonly id: AreaId
  readonly label: string
  readonly address: `/${string}`
  readonly entryCount: number
}

/** A near entry as a page shows it: its name, the difference, and the address of its page. */
export interface NearEntry {
  readonly title: string
  readonly difference: string
  readonly address: `/${string}`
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
 * Builds the address of a later layout of a page decision: the decision's page set in the layout of one of the variants
 * it compares, under the decision's own address. The first layout is the decision's own page ({@link decisionAddress}).
 *
 * The page decisions' table (`features/decision/article-layouts.ts`) calls it for each layout after the first, which
 * the route `pages/decisions/[slug]/[variant].astro` serves.
 *
 * @param id - The decision's id: its file name.
 * @param variantId - The id of the variant whose layout the page is set in.
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * decisionLayoutAddress('contents-beside-or-sections-folded', 'accordion--help-list')
 * // => '/decisions/contents-beside-or-sections-folded/accordion--help-list'
 * ```
 */
export function decisionLayoutAddress(
  id: string,
  variantId: string,
): `/${string}` {
  return `${decisionAddress(id)}/${variantId}`
}

/**
 * Builds the address of the Galleries page, the landing page of the Galleries section.
 *
 * The catalog's {@link isLive} and the lists that link to the section read it.
 *
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * galleriesAddress() // => '/galleries'
 * ```
 */
export function galleriesAddress(): `/${string}` {
  return GALLERIES_ADDRESS
}

/**
 * Builds the address of a pick's page, the same route Blume gives its file under `content/galleries/picks/`.
 *
 * The catalog calls it for every pick it reads.
 *
 * @param id - The pick's id: its file name.
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * pickAddress('onboarding-flows') // => '/galleries/picks/onboarding-flows'
 * ```
 */
export function pickAddress(id: string): `/${string}` {
  return `${GALLERIES_ADDRESS}/${PICKS_FOLDER}/${id}`
}

/**
 * Builds the address of an exhibition's page, the same route Blume gives its file under `content/exhibitions/`.
 *
 * The catalog calls it for every exhibition it reads.
 *
 * @param id - The exhibition's id: its file name.
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * exhibitionAddress('five-ways-to-wait') // => '/exhibitions/five-ways-to-wait'
 * ```
 */
export function exhibitionAddress(id: string): `/${string}` {
  return `${EXHIBITIONS_ADDRESS}/${id}`
}

/**
 * Builds the address of a system's page, the same route Blume gives its file under `content/systems/`.
 *
 * The catalog calls it for every system it reads.
 *
 * @param id - The system's id: its file name.
 * @returns The root-relative address, without a trailing slash.
 *
 * @example
 * ```ts
 * systemAddress('material-design') // => '/systems/material-design'
 * ```
 */
export function systemAddress(id: string): `/${string}` {
  return `/${SYSTEMS_FOLDER}/${id}`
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
 * The still route writes the file there for each variant that has a still; the stage's picture points at it.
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
 * Builds the address of a variant's JSON file, the variant as data for an agent: what its entry is used for, its
 * entry's checks and its addresses.
 *
 * The JSON route writes the file there for each variant; the entry's Markdown copy links it.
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
  return `${VARIANTS_ADDRESS}/${variantId}.json`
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
 * Gives the path of a variant's specimen file from the project root: under `specimens/`, as the variant names it.
 *
 * The catalog's reader looks there, and the registry of the specimen host loads the file from there.
 *
 * @param variant - The variant (the file it names is enough).
 * @returns The path, such as `specimens/drawer/Overlay.tsx`.
 *
 * @example
 * ```ts
 * specimenFile({ specimen: 'drawer/Overlay.tsx' }) // => 'specimens/drawer/Overlay.tsx'
 * ```
 */
export function specimenFile(variant: Pick<VariantData, 'specimen'>): string {
  return `${SPECIMENS_FOLDER}/${variant.specimen}`
}

/**
 * Gives the path of the file that runs an exhibition's piece, from the project root.
 *
 * The registry of the piece host calls it for each piece.
 *
 * @param piece - The piece (the file it names is enough).
 * @returns The path, such as `specimens/exhibitions/easing/Curves.tsx`.
 *
 * @example
 * ```ts
 * specimenFileOfPiece({ specimen: 'exhibitions/easing/Curves.tsx' }) // => 'specimens/exhibitions/easing/Curves.tsx'
 * ```
 */
export function specimenFileOfPiece(
  piece: Pick<ExhibitionPieceData, 'specimen'>,
): string {
  return `${SPECIMENS_FOLDER}/${piece.specimen}`
}

/**
 * Says whether a variant's specimen is a static one: a fragment of markup (`.html`) that needs no logic, where a
 * React component (`.tsx`) runs with behaviour.
 *
 * The registry of the specimen host asks it for each variant, to load the file as text or as a component.
 *
 * @param variant - The variant (the file it names is enough).
 * @returns Whether the file is a fragment of markup.
 *
 * @example
 * ```ts
 * isStaticSpecimen({ specimen: 'badge/dot.html' }) // => true
 * isStaticSpecimen({ specimen: 'drawer/Overlay.tsx' }) // => false
 * ```
 */
export function isStaticSpecimen(
  variant: Pick<VariantData, 'specimen'>,
): boolean {
  return variant.specimen.endsWith(STATIC_SPECIMEN_EXTENSION)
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
  pageKind:
    | 'an entry'
    | 'a decision'
    | 'the Galleries page'
    | 'a pick'
    | 'an exhibition'
    | 'a system',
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
 * Reads one entry: checks where its file is and parses its frontmatter with the entry schema.
 *
 * @param file - A page file whose frontmatter has `type: term`.
 * @param problems - Where problems are collected.
 * @returns The entry, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readEntry(
  file: ContentFile,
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
  const keywords = deriveSearchKeywords(
    [...page.otherNames, ...page.kinds],
    page.describedAs,
    page.describedAsJa,
    page.namesJa.map(({ name }) => name),
  )
  // Blume indexes search.keywords, which have to follow otherNames, kinds, namesJa, describedAs and describedAsJa
  if (JSON.stringify(page.search.keywords) !== JSON.stringify(keywords)) {
    problems.push({
      code: 'DW1204',
      file: file.path,
      key: 'search.keywords',
      message: `must be ${JSON.stringify(keywords)}, the words derived from otherNames, kinds, namesJa, describedAs and describedAsJa: run \`pnpm keywords:fix\`, which writes them.`,
    })
  }
  return {
    id,
    area: page.area,
    address: entryAddress(page.area, id),
    file: file.path,
    title: page.title,
    definition: page.description,
    otherNames: page.otherNames,
    kinds: page.kinds,
    namesJa: page.namesJa,
    describedAs: page.describedAs,
    describedAsJa: page.describedAsJa,
    notTheSameAs: page.notTheSameAs,
    usedFor: page.usedFor,
    checks: page.checks,
    read: page.read,
    see: page.see,
    siteKinds: page.siteKinds,
    platform: page.platform,
    tier: page.tier,
  }
}

/**
 * Reads one decision: checks where its file is and parses its frontmatter with the decision schema. Whether its
 * variants exist is looked at once the variants are read ({@link checkDecisions}).
 *
 * @param file - A page file whose frontmatter has `type: decision`.
 * @param problems - Where problems are collected.
 * @returns The decision, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readDecision(
  file: ContentFile,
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
    date: page.date,
    question: page.question,
    variants: page.variants,
    read: page.read,
    checks: page.checks,
  }
}

/**
 * Reads one exhibition: checks where its file is and parses its frontmatter with the exhibition schema. Whether the
 * entries it names exist, and its pieces' ids and files, are looked at once everything is read
 * ({@link checkExhibitions}).
 *
 * @param file - A page file whose frontmatter has `type: exhibition`.
 * @param problems - Where problems are collected.
 * @returns The exhibition, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readExhibition(
  file: ContentFile,
  problems: ContentProblem[],
): Exhibition | undefined {
  const id = EXHIBITION_FILE.exec(file.path)?.groups?.id ?? ''
  const isPlacedRight = id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of an exhibition comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      code: 'DW1901',
      file: file.path,
      key: 'type',
      message:
        "a page with type: exhibition lives at content/exhibitions/<slug>.mdx, its file name the exhibition's id: lowercase words joined by single hyphens.",
    })
  }
  const page = parsePage(EXHIBITION_PAGE, file, problems)
  // A misplaced file or a failed schema is reported by now, and no exhibition is built from either
  if (!isPlacedRight || page === undefined) {
    return undefined
  }
  checkNoSlug(file, 'an exhibition', problems)
  return {
    id,
    address: exhibitionAddress(id),
    file: file.path,
    title: page.title,
    description: page.description,
    kind: page.kind,
    published: page.published,
    art: page.art,
    pieces: page.pieces,
    entries: page.entries,
    read: page.read,
  }
}

/**
 * Judges the entries an exhibition names: each exists, and the exhibition names it once.
 *
 * @param exhibition - The exhibition.
 * @param entryIds - The ids of every entry.
 * @param problems - Where problems are collected.
 */
function checkExhibitionEntries(
  exhibition: Exhibition,
  entryIds: ReadonlySet<string>,
  problems: ContentProblem[],
): void {
  // Each line of the list is judged on its own, and a problem names its place in the list
  for (const [index, entryId] of exhibition.entries.entries()) {
    const key = `entries[${index}]`
    // An exhibition links the entries it touches, so each is one that exists
    if (!entryIds.has(entryId)) {
      problems.push({
        code: 'DW1904',
        file: exhibition.file,
        key,
        message: `no entry "${entryId}" exists: an entry id is the name of its file under content/atlas/<area>/.`,
      })
    } else if (exhibition.entries.indexOf(entryId) !== index) {
      // Only an entry that came before counts as the first
      problems.push({
        code: 'DW1904',
        file: exhibition.file,
        key,
        message: `is "${entryId}" again: an exhibition names each entry once.`,
      })
    }
  }
}

/**
 * Judges the pieces of an exhibition: each id carries the exhibition and no other piece of the site has it, and each
 * specimen file is there.
 *
 * @param exhibition - The exhibition.
 * @param fileByPieceId - The file of the exhibition that first named each piece id; this call adds its own.
 * @param specimenFiles - The files under `specimens/exhibitions/` that are there, or `undefined` where the caller does
 * not say, in which case no file is judged.
 * @param problems - Where problems are collected.
 */
function checkExhibitionPieces(
  exhibition: Exhibition,
  fileByPieceId: Map<string, string>,
  specimenFiles: ReadonlySet<string> | undefined,
  problems: ContentProblem[],
): void {
  // Each piece is judged on its own, and a problem names its place in the list
  for (const [index, piece] of exhibition.pieces.entries()) {
    const key = `pieces[${index}]`
    const fileWithPiece = fileByPieceId.get(piece.id)
    // A piece id carries its exhibition, so that no two exhibitions can claim one
    if (!piece.id.startsWith(`${exhibition.id}--`)) {
      problems.push({
        code: 'DW1905',
        file: exhibition.file,
        key: `${key}.id`,
        message: `is "${piece.id}", but its exhibition is "${exhibition.id}": a piece id is the exhibition id, two hyphens and a slug.`,
      })
    } else if (fileWithPiece !== undefined) {
      problems.push({
        code: 'DW1905',
        file: exhibition.file,
        key: `${key}.id`,
        message: `"${piece.id}" is also the id of a piece of ${fileWithPiece}; piece ids are unique.`,
      })
    }
    fileByPieceId.set(piece.id, exhibition.file)
    // Without the list of files on disk the specimen is not judged
    if (specimenFiles !== undefined && !specimenFiles.has(piece.specimen)) {
      problems.push({
        code: 'DW1906',
        file: exhibition.file,
        key: `${key}.specimen`,
        message: `names "${piece.specimen}", but no such file is under ${SPECIMENS_FOLDER}/: write the file, or correct the path.`,
      })
    }
  }
}

/**
 * Reports what is wrong across the exhibitions: two that share a title, which the Markdown copy cannot tell apart; an
 * entry that does not exist or is named twice; a piece id that is wrong or taken; a piece whose file is not there.
 *
 * @param exhibitions - Every exhibition read.
 * @param entryIds - The ids of every entry.
 * @param specimenFiles - The files under `specimens/exhibitions/` that are there, or `undefined` where the caller does
 * not say (a catalog of plain objects), in which case no piece's file is judged.
 * @param problems - Where problems are collected.
 */
function checkExhibitions(
  exhibitions: readonly Exhibition[],
  entryIds: ReadonlySet<string>,
  specimenFiles: ReadonlySet<string> | undefined,
  problems: ContentProblem[],
): void {
  const fileByTitle = new Map<string, string>()
  const fileByPieceId = new Map<string, string>()
  // Each exhibition is looked at in turn, so that a problem names its file and its place in its lists
  for (const exhibition of exhibitions) {
    const fileWithTitle = fileByTitle.get(exhibition.title)
    // The first exhibition with a title keeps it; every later one that repeats it is reported
    if (fileWithTitle === undefined) {
      fileByTitle.set(exhibition.title, exhibition.file)
    } else {
      problems.push({
        code: 'DW1903',
        file: exhibition.file,
        key: 'title',
        message: `"${exhibition.title}" is also the title of ${fileWithTitle}; exhibition titles are unique.`,
      })
    }
    checkExhibitionEntries(exhibition, entryIds, problems)
    checkExhibitionPieces(exhibition, fileByPieceId, specimenFiles, problems)
  }
}

/**
 * Reads one system: checks where its file is and parses its frontmatter with the system schema.
 *
 * @param file - A page file whose frontmatter has `type: system`.
 * @param problems - Where problems are collected.
 * @returns The system, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readSystem(
  file: ContentFile,
  problems: ContentProblem[],
): System | undefined {
  const id = SYSTEM_FILE.exec(file.path)?.groups?.id ?? ''
  const isPlacedRight = id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of a system comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      code: 'DW1701',
      file: file.path,
      key: 'type',
      message:
        "a page with type: system lives at content/systems/<slug>.mdx, its file name the system's id: lowercase words joined by single hyphens.",
    })
  }
  const page = parsePage(SYSTEM_PAGE, file, problems)
  // A misplaced file or a failed schema is reported by now, and no system is built from either
  if (!isPlacedRight || page === undefined) {
    return undefined
  }
  checkNoSlug(file, 'a system', problems)
  return {
    id,
    address: systemAddress(id),
    file: file.path,
    title: page.title,
    description: page.description,
    maker: page.maker,
    whatItIs: page.whatItIs,
    servesWhom: page.servesWhom,
    principles: page.principles,
    tokens: page.tokens,
    inventorySource: page.inventorySource,
    names: page.names,
    limits: page.limits,
    read: page.read,
  }
}

/**
 * Judges one line of a decision's list of variants: the variant exists, and the decision names it once.
 *
 * @param decision - The decision the line is part of.
 * @param compared - The line: a variant's id, and when to choose it.
 * @param index - The line's place in the list, which a problem names.
 * @param variants - Every variant.
 * @returns The line's problem, or `undefined` when it has none.
 */
function comparedVariantProblem(
  decision: Decision,
  compared: ComparedVariant,
  index: number,
  variants: readonly Variant[],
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
  return isNamedBefore
    ? {
        code: 'DW1603',
        file: decision.file,
        key,
        message: `is "${compared.id}" again: a decision compares each variant once.`,
      }
    : undefined
}

/**
 * Reports, for each decision, a variant it names that does not exist or that it names twice.
 *
 * @param decisions - Every decision read.
 * @param variants - Every variant read.
 * @param problems - Where problems are collected.
 */
function checkDecisions(
  decisions: readonly Decision[],
  variants: readonly Variant[],
  problems: ContentProblem[],
): void {
  // Each decision's variants are looked at in their order, so that a problem names its place in the list
  for (const decision of decisions) {
    problems.push(
      ...decision.variants.flatMap(
        (compared, index) =>
          comparedVariantProblem(decision, compared, index, variants) ?? [],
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
 * Reports a system whose title another system has: the Markdown copy of a system's page finds its system by the
 * title, as an entry's and a decision's do.
 *
 * @param systems - Every system read.
 * @param problems - Where problems are collected.
 */
function checkSystemTitles(
  systems: readonly System[],
  problems: ContentProblem[],
): void {
  const fileByTitle = new Map<string, string>()
  // The first system with a title keeps it; every later one that repeats it is reported
  for (const system of systems) {
    const fileWithTitle = fileByTitle.get(system.title)
    // A title is taken once
    if (fileWithTitle === undefined) {
      fileByTitle.set(system.title, system.file)
    } else {
      problems.push({
        code: 'DW1703',
        file: system.file,
        key: 'title',
        message: `"${system.title}" is also the title of ${fileWithTitle}; system titles are unique.`,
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
 * Gives the forms a name is compared by when a name must lead to one entry: the name trimmed, in lower case and without
 * its accents (the A to Z index sorts "Résumé" and "Resume" as one name), and the same without the `s` of an English
 * plural, so that "Placeholders" and "Placeholder" count as one name, as they stand side by side in the index.
 *
 * {@link checkNames} calls it for every title, other name and kind, and {@link spellingForms} for a name and its title.
 *
 * @param name - A title, an other name or a kind.
 * @returns One or two forms.
 *
 * @example
 * ```ts
 * nameForms('Placeholders') // => ['placeholders', 'placeholder']
 * nameForms('Focus ring') // => ['focus ring']
 * nameForms('Résumé') // => ['resume']
 * ```
 */
function nameForms(name: string): string[] {
  const lower = name
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .trim()
    .toLowerCase()
  const singular = lower.replace(/(?<=[a-z])(?<!s)s$/u, '')
  // A name that is no plural has one form
  return singular === lower ? [lower] : [lower, singular]
}

/**
 * Gives the forms a name is compared by when it may be only a spelling of a title: the forms of {@link nameForms} with
 * no spaces, hyphens or underscores, so that "Tool tip", "Menubar", "accent-color" and "Menus" are the titles Tooltip,
 * Menu bar, Accent color and Menu written another way.
 *
 * {@link alsoCalled} calls it for an entry's title and for each of its other names, and {@link entriesByForm} for every
 * name the rules of names compare.
 *
 * @param name - A title or an other name.
 * @returns One or two forms.
 *
 * @example
 * ```ts
 * spellingForms('Tool tip') // => ['tooltip']
 * spellingForms('accessibilityTraits') // => ['accessibilitytraits', 'accessibilitytrait']
 * ```
 */
function spellingForms(name: string): string[] {
  return nameForms(name).map((form) => form.replaceAll(/[\s_-]+/gu, ''))
}

/**
 * Gives the other names a page shows under "Also called": the entry's other names without those that are only its title
 * written another way (its plural, other spaces or hyphens, other letters: "Menus" of Menu, "Tool tip" of Tooltip), and
 * without those that are only an other name shown before them written another way ("Textbox" after "Text box",
 * "Dropdown list" after "Drop-down list", "Landmark" after "Landmarks"). Neither says anything new to a reader, so both
 * stay search keywords alone (issues #534 and #810).
 *
 * The entry page ({@link entryPageView}), its Markdown copy, which the search shows in its preview, and the A to Z index
 * call it.
 *
 * @param entry - The entry, or its title and other names.
 * @returns The other names to show, in the file's order, each the first of its spellings; none where every other name
 * is a spelling of the title.
 *
 * @example
 * ```ts
 * alsoCalled({ title: 'Text input', otherNames: ['Text field', 'Text box', 'Textbox'] }) // => ['Text field', 'Text box']
 * ```
 */
export function alsoCalled(
  entry: Pick<Entry, 'title' | 'otherNames'>,
): string[] {
  const shownForms = new Set(spellingForms(entry.title))
  return entry.otherNames.filter((otherName) => {
    const forms = spellingForms(otherName)
    // A spelling of the title or of a name shown before it says nothing new
    if (forms.some((form) => shownForms.has(form))) {
      return false
    }
    // The name is shown, and its spellings are known from here on
    for (const form of forms) {
      shownForms.add(form)
    }
    return true
  })
}

/** A name of an entry besides its title, with the place it stands in the entry's file. */
interface NamePlace {
  readonly entry: Entry
  readonly key: 'otherNames' | 'kinds'
  readonly index: number
  readonly name: string
}

/**
 * Lists the names an entry holds besides its title: its other names, then its kinds, each with its place.
 *
 * {@link checkNames} calls it for every entry.
 *
 * @param entry - The entry.
 * @returns The places, in the file's order.
 */
function namePlacesOf(entry: Entry): NamePlace[] {
  return [
    ...entry.otherNames.map((name, index) => ({
      entry,
      key: 'otherNames' as const,
      index,
      name,
    })),
    ...(entry.kinds ?? []).map((name, index) => ({
      entry,
      key: 'kinds' as const,
      index,
      name,
    })),
  ]
}

/**
 * Reports a name that would lead a reader to two entries, in any letters, spaces or hyphens or as its plural
 * ({@link spellingForms}): the A to Z index lists every
 * title, every other name and every kind, so one name in two places names two things. An other name that is another
 * entry's title is `DW1209` (the audit of version 1 found "Navigation bar", "Focus ring", "Floating toolbar" and
 * "Placeholder" twice each, issue #533), a name that two entries hold as an other name or a kind is `DW1210` ("Label" of
 * Form label and of Tag, issue #556), and a kind that is another entry's title is `DW1211`.
 *
 * @param entries - Every entry.
 * @param problems - Where problems are collected.
 */
function checkNames(
  entries: readonly Entry[],
  problems: ContentProblem[],
): void {
  const titled = entriesByForm(entries.map((entry) => [entry.title, entry]))
  const places = entries.flatMap(namePlacesOf)
  const held = entriesByForm(places.map((place) => [place.name, place.entry]))
  // Every other name and kind of every entry is looked up among the titles and among the other entries' names
  for (const place of places) {
    const where = `${place.key}[${place.index}]`
    const titleOwner = otherEntryHolding(titled, place)
    // A name that is another entry's title leads to that entry: an other name is DW1209, a kind DW1211
    if (titleOwner !== undefined) {
      problems.push({
        code: place.key === 'otherNames' ? 'DW1209' : 'DW1211',
        file: place.entry.file,
        key: where,
        message: `"${place.name}" is the name of the entry ${titleOwner.title} (${titleOwner.file}): a name leads to one entry, so remove it here, or name that entry under notTheSameAs.`,
      })
    }
    const sharer = otherEntryHolding(held, place)
    // A name another entry also holds leads to both
    if (sharer !== undefined) {
      problems.push({
        code: 'DW1210',
        file: place.entry.file,
        key: where,
        message: `"${place.name}" is also an other name or a kind of the entry ${sharer.title} (${sharer.file}): a name leads to one entry, so keep it on the entry whose sources call the thing by it, remove it from the other, and name that entry under notTheSameAs where readers confuse the two.`,
      })
    }
  }
}

/**
 * Indexes names by the forms they are compared by ({@link spellingForms}, so that "Tool tip" is the name Tooltip): each
 * form leads to every entry that holds a name of that form, each entry once, in the order of the names.
 *
 * {@link checkNames} calls it once for the titles and once for the other names and kinds.
 *
 * @param named - Each name with the entry that holds it.
 * @returns The entries of each form.
 */
function entriesByForm(
  named: readonly (readonly [string, Entry])[],
): Map<string, Entry[]> {
  const byForm = new Map<string, Entry[]>()
  // Each form of each name points to every entry that holds it
  for (const [name, entry] of named) {
    // A name and its singular both lead to the entry, whatever its spaces and hyphens
    for (const form of spellingForms(name)) {
      const holders = byForm.get(form) ?? []
      byForm.set(form, holders.includes(entry) ? holders : [...holders, entry])
    }
  }
  return byForm
}

/**
 * Finds another entry than the one that holds a name, which a name of the same form leads to as well.
 *
 * {@link checkNames} calls it for each other name and kind, among the titles and among the other entries' names.
 *
 * @param byForm - The entries of each form ({@link entriesByForm}).
 * @param place - The name and the entry that holds it.
 * @returns The first other entry, or nothing when the name leads to its own entry alone.
 */
function otherEntryHolding(
  byForm: ReadonlyMap<string, readonly Entry[]>,
  place: NamePlace,
): Entry | undefined {
  return spellingForms(place.name)
    .flatMap((form) => byForm.get(form) ?? [])
    .find((holder) => holder.id !== place.entry.id)
}

/**
 * Gives the site an address is on, so that two addresses of one gallery compare equal whether or not they write
 * `www.`.
 *
 * {@link readPick} calls it for each address of a pick and for the gallery that address names, and the Galleries page
 * shows it under each gallery's name.
 *
 * @param address - A full web address, which the schemas have already checked.
 * @returns The address's host without a leading `www.`.
 *
 * @example
 * ```ts
 * siteOf('https://www.example.com/a/b') // => 'example.com'
 * ```
 */
export function siteOf(address: string): string {
  return new URL(address).hostname.replace(/^www\./u, '')
}

/**
 * Reads the galleries of the Galleries page: checks where its file is, parses its frontmatter with the galleries
 * schema, and checks that no two galleries share an id or a name.
 *
 * @param file - A page file whose frontmatter has `type: galleries`.
 * @param problems - Where problems are collected.
 * @returns The galleries in the order the page lists them; none when the file is misplaced or fails the schema.
 */
function readGalleries(
  file: ContentFile,
  problems: ContentProblem[],
): Gallery[] {
  // The galleries stand on one page, whose address the section's landing page has
  if (!GALLERIES_FILE.test(file.path)) {
    problems.push({
      code: 'DW1802',
      file: file.path,
      key: 'type',
      message:
        'a page with type: galleries lives at content/galleries/index.mdx: it is the one page that lists the galleries.',
    })
    return []
  }
  const page = parsePage(GALLERIES_PAGE, file, problems)
  // A failed schema is reported by now, and no gallery is built from it
  if (page === undefined) {
    return []
  }
  checkNoSlug(file, 'the Galleries page', problems)
  const idsSeen = new Set<string>()
  const namesSeen = new Set<string>()
  // Each gallery is looked at in its place, so that a problem names the line to change
  for (const [index, gallery] of page.galleries.entries()) {
    // A pick names a gallery by its id, so an id is taken once
    if (idsSeen.has(gallery.id)) {
      problems.push({
        code: 'DW1803',
        file: file.path,
        key: `galleries[${index}].id`,
        message: `is "${gallery.id}" again: give each gallery an id of its own.`,
      })
    }
    // The page shows each gallery by its name, whatever the case of its letters
    if (namesSeen.has(gallery.name.toLowerCase())) {
      problems.push({
        code: 'DW1803',
        file: file.path,
        key: `galleries[${index}].name`,
        message: `is "${gallery.name}" again: give each gallery a name of its own.`,
      })
    }
    idsSeen.add(gallery.id)
    namesSeen.add(gallery.name.toLowerCase())
  }
  return page.galleries
}

/**
 * Reads one pick: checks where its file is, parses its frontmatter with the pick schema, and checks that each place it
 * sends the reader to is on the site of a gallery that exists, once.
 *
 * @param file - A page file whose frontmatter has `type: pick`.
 * @param galleries - Every gallery of the Galleries page.
 * @param problems - Where problems are collected.
 * @returns The pick, or `undefined` when its file is misplaced or its frontmatter fails the schema.
 */
function readPick(
  file: ContentFile,
  galleries: readonly Gallery[],
  problems: ContentProblem[],
): GalleryPick | undefined {
  const id = PICK_FILE.exec(file.path)?.groups?.id ?? ''
  const isPlacedRight = id !== 'index' && ENTRY_ID.safeParse(id).success
  // The address of a pick comes from its file, so a misplaced or misnamed file has none
  if (!isPlacedRight) {
    problems.push({
      code: 'DW1801',
      file: file.path,
      key: 'type',
      message:
        "a page with type: pick lives at content/galleries/picks/<slug>.mdx, its file name the pick's id: lowercase words joined by single hyphens.",
    })
  }
  const page = parsePage(PICK_PAGE, file, problems)
  // A misplaced file or a failed schema is reported by now, and no pick is built from either
  if (!isPlacedRight || page === undefined) {
    return undefined
  }
  checkNoSlug(file, 'a pick', problems)
  const addressesSeen = new Set<string>()
  const findIn = page.findIn.map((place, index): PickPlace => {
    const key = `findIn[${index}]`
    const gallery = galleries.find(
      (candidate) => candidate.id === place.gallery,
    )
    // A place is found in a gallery of the Galleries page
    if (gallery === undefined) {
      problems.push({
        code: 'DW1804',
        file: file.path,
        key: `${key}.gallery`,
        message: `no gallery "${place.gallery}" exists: a gallery id is the id of a line under galleries in content/galleries/index.mdx.`,
      })
    } else if (siteOf(place.url) !== siteOf(gallery.url)) {
      // The pick sends the reader to the gallery or its own pages, not to another site
      problems.push({
        code: 'DW1805',
        file: file.path,
        key: `${key}.url`,
        message: `is on ${siteOf(place.url)}, but the gallery "${gallery.id}" is on ${siteOf(gallery.url)}: give an address of that gallery, or name the gallery the address is on.`,
      })
    }
    // Each address is given once, so that the page does not list one place twice
    if (addressesSeen.has(place.url)) {
      problems.push({
        code: 'DW1808',
        file: file.path,
        key: `${key}.url`,
        message: `is ${place.url} again: list each address once.`,
      })
    }
    addressesSeen.add(place.url)
    return { ...place, galleryName: gallery?.name ?? place.gallery }
  })
  return {
    id,
    address: pickAddress(id),
    file: file.path,
    title: page.title,
    description: page.description,
    lookFor: page.lookFor,
    findIn,
    parts: page.parts,
  }
}

/**
 * Reports a pick whose title another pick has: the Markdown copy of a pick's page finds its pick by the title, as an
 * entry's and a decision's do.
 *
 * @param picks - Every pick read.
 * @param problems - Where problems are collected.
 */
function checkPickTitles(
  picks: readonly GalleryPick[],
  problems: ContentProblem[],
): void {
  const fileByTitle = new Map<string, string>()
  // The first pick with a title keeps it; every later one that repeats it is reported
  for (const pick of picks) {
    const fileWithTitle = fileByTitle.get(pick.title)
    // A title is taken once
    if (fileWithTitle === undefined) {
      fileByTitle.set(pick.title, pick.file)
    } else {
      problems.push({
        code: 'DW1806',
        file: pick.file,
        key: 'title',
        message: `"${pick.title}" is also the title of ${fileWithTitle}; pick titles are unique.`,
      })
    }
  }
}

/**
 * Reads one variant: checks where its file is, parses it with the variant schema, and checks that its entry and its
 * specimen file exist.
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
  // A variant runs from the file it names: without the file its page would run nothing
  if (file.hasSpecimen === false) {
    problems.push({
      code: 'DW1308',
      file: file.path,
      key: 'specimen',
      message: `is "${variant.specimen}", and ${specimenFile(variant)} does not exist: write the specimen there, or name the file that holds it.`,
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
 * Reports an index page that is missing although entries make the site link to it: the Atlas's own, and the one of
 * each area that holds an entry. An index that lists nothing is left out of the build by itself
 * ({@link unpublishedIndexPages}).
 *
 * @param entries - Every entry.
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
    // The site links to the index of each such folder, so it has to exist
    if (page === undefined) {
      problems.push({
        code: 'DW1401',
        file: `${folder}/index.mdx`,
        key: '(whole file)',
        message:
          'is missing, and the site links to it because its folder holds an entry: copy the index page of another area.',
      })
    }
  }
}

/**
 * Reports the missing index page of the exhibitions: the top bar links to `/exhibitions` while the site holds an
 * exhibition, and that page is the folder's index.
 *
 * @param exhibitions - Every exhibition.
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 */
function checkExhibitionsIndex(
  exhibitions: readonly Exhibition[],
  contentFiles: readonly ContentFile[],
  problems: ContentProblem[],
): void {
  const folder = `${CONTENT_FOLDER}/${EXHIBITIONS_FOLDER}`
  const hasIndex = contentFiles.some(
    ({ path }) =>
      path === `${folder}/index.mdx` || path === `${folder}/index.md`,
  )
  // The site links to the index of the exhibitions as soon as it holds one, so it has to exist
  if (exhibitions.length > 0 && !hasIndex) {
    problems.push({
      code: 'DW1907',
      file: `${folder}/index.mdx`,
      key: '(whole file)',
      message:
        'is missing, and the site links to it because the exhibitions are published: copy the index page of the exhibitions and keep its body, <ExhibitionsIndex />.',
    })
  }
}

/** Where the index pages are: the home page's, the Atlas's, A to Z, each area's, the decisions', the variants' and the exhibitions'. */
const INDEX_FILE =
  /^content\/(?:index|atlas\/index|atlas\/a-z|atlas\/(?<area>[^/]+)\/index|decisions\/index|variants|exhibitions\/index)\.mdx?$/u

/** A page in the exhibitions' folder that is not the folder's index. */
const EXHIBITIONS_PAGE = /^content\/exhibitions\/(?!index\.mdx?$)/u

/** A page in the decisions' folder that is not the folder's index. */
const DECISIONS_PAGE = /^content\/decisions\/(?!index\.mdx?$)/u

/** A page in the galleries' folder, the Galleries page itself and the picks among them. */
const GALLERIES_FOLDER_PAGE = /^content\/galleries\//u

/** A page in the systems' folder that is not the folder's index. */
const SYSTEMS_PAGE = /^content\/systems\/(?!index\.mdx?$)/u

/**
 * Reports a page whose keys nothing checks, and a page that hides itself: in the Atlas one that is no entry (it lacks
 * `type: term`, which a file just begun can), in the decisions' folder one that is no decision, and anywhere a page
 * that says `draft: true`. What is written is published, and Blume would leave such a page out of the site without a
 * word.
 *
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 */
function checkEveryPage(
  contentFiles: readonly ContentFile[],
  problems: ContentProblem[],
): void {
  // Every page file is looked at: any of them may hide itself, or sit where its keys go unchecked
  for (const { path, frontmatter } of contentFiles) {
    // Blume leaves a draft out of the build, and the site would link to a page that is not there
    if (frontmatter.draft === true) {
      problems.push({
        code: 'DW1405',
        file: path,
        key: 'draft',
        message:
          'is true, which hides the page: what is written is published. Remove draft, or take the page out of content/ until it is ready.',
      })
    }
    const index = INDEX_FILE.exec(path)
    const isKnownIndex =
      index !== null &&
      (index.groups?.area === undefined || isAreaId(index.groups.area))
    const hasChecksOfItsOwn =
      frontmatter.type === 'term' ||
      frontmatter.type === 'decision' ||
      frontmatter.type === 'galleries' ||
      frontmatter.type === 'pick' ||
      frontmatter.type === 'exhibition' ||
      frontmatter.type === 'system'
    // The index pages, and the entries, the decisions, the Galleries page, the picks, the exhibitions and the systems,
    // which have checks of their own
    if (isKnownIndex || hasChecksOfItsOwn) {
      continue
    }
    // A page in the Atlas's folder is an entry, one in the decisions' a decision, and one in the galleries' a
    // Galleries page or a pick
    if (path.startsWith(`${CONTENT_FOLDER}/${ATLAS_FOLDER}/`)) {
      problems.push({
        code: 'DW1403',
        file: path,
        key: 'type',
        message:
          'is missing: a page in the Atlas is an entry, and only type: term has its keys checked. Without it the page would be published unchecked.',
      })
    } else if (DECISIONS_PAGE.test(path)) {
      problems.push({
        code: 'DW1605',
        file: path,
        key: 'type',
        message:
          "is missing: a page in the decisions' folder is a decision, and only type: decision has its keys checked.",
      })
    } else if (GALLERIES_FOLDER_PAGE.test(path)) {
      problems.push({
        code: 'DW1807',
        file: path,
        key: 'type',
        message:
          "is missing: a page in the galleries' folder is the Galleries page (type: galleries) or a pick (type: pick), and only those have their keys checked.",
      })
    } else if (EXHIBITIONS_PAGE.test(path)) {
      problems.push({
        code: 'DW1902',
        file: path,
        key: 'type',
        message:
          "is missing: a page in the exhibitions' folder is an exhibition, and only type: exhibition has its keys checked.",
      })
    } else if (SYSTEMS_PAGE.test(path)) {
      problems.push({
        code: 'DW1702',
        file: path,
        key: 'type',
        message:
          "is missing: a page in the systems' folder is a system, and only type: system has its keys checked.",
      })
    }
  }
}

/**
 * Reads the Galleries page's galleries and every pick, the galleries first since a pick's places name them.
 *
 * {@link buildCatalog} calls it with every page file.
 *
 * @param contentFiles - Every page file.
 * @param problems - Where problems are collected.
 * @returns The galleries in the order the page lists them, and the picks by title; a file that failed to read has
 * its problems reported already and builds nothing.
 */
function readGalleriesAndPicks(
  contentFiles: readonly ContentFile[],
  problems: ContentProblem[],
): { galleries: Gallery[]; picks: GalleryPick[] } {
  const galleries = contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'galleries')
    .flatMap((file) => readGalleries(file, problems))
  const picks = contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'pick')
    .flatMap((file) => readPick(file, galleries, problems) ?? [])
  checkPickTitles(picks, problems)
  return {
    galleries,
    picks: picks.toSorted((first, second) =>
      first.title.localeCompare(second.title, 'en'),
    ),
  }
}

/**
 * Holds every page and every variant to the writing rules of the site's own words: a title in sentence case
 * (`DW3101`), the straight marks of quotation (`DW3102`) and British spelling in the site's own sentences (`DW3103`).
 * `DESIGN.md` ("The site's words") gives each rule with the reason it is the one.
 *
 * {@link buildCatalog} calls it with every page file and every variant file, whether or not a schema read them.
 *
 * @param input - The page files and the variant files.
 * @param problems - Where problems are collected.
 */
function checkWriting(input: CatalogInput, problems: ContentProblem[]): void {
  // Every page file is read, since any page may hold words
  for (const { path, frontmatter, body } of input.contentFiles) {
    problems.push(...pageWritingProblems(path, frontmatter, body))
  }
  // Every variant file is read, since a variant holds the words of its title, its credit and its reason
  for (const { path, data } of input.variantFiles) {
    problems.push(...variantWritingProblems(path, data))
  }
}

/** Prefix and suffix stripped when turning a content file's path into its site address. */
const CONTENT_PREFIX = new RegExp(`^${CONTENT_FOLDER}/`, 'u')
const PAGE_EXTENSION = /\.mdx?$/u
const TRAILING_INDEX = /\/index$/u

/**
 * Turns a content file's path into the root-relative address Blume gives it (`/` for `content/index.mdx`).
 *
 * @param filePath - The file's path from the project root (`content/...`).
 * @returns The root-relative address, without a trailing slash (except `/`).
 */
function contentFileAddress(filePath: string): `/${string}` {
  const stem = filePath.replace(CONTENT_PREFIX, '').replace(PAGE_EXTENSION, '')
  // The site's root file sits at `/`
  if (stem === 'index') {
    return '/'
  }
  return `/${stem.replace(TRAILING_INDEX, '')}`
}

/**
 * Reads every non-entry page file into a {@link SitePage} (address, title and description), sorted by address.
 *
 * {@link buildCatalog} calls it so the meaning layer can embed non-entry pages through the catalog alone.
 *
 * @param contentFiles - Every page file.
 * @returns The non-entry pages with a string title, by address.
 */
function readSitePages(contentFiles: readonly ContentFile[]): SitePage[] {
  return contentFiles
    .filter(({ frontmatter }) => frontmatter.type !== 'term')
    .flatMap((file) => {
      const { title, description } = file.frontmatter
      // A page without a string title cannot be described by its title
      if (typeof title !== 'string') {
        return []
      }
      return [
        {
          address: contentFileAddress(file.path),
          file: file.path,
          title,
          description: typeof description === 'string' ? description : '',
        },
      ]
    })
    .toSorted((first, second) =>
      first.address.localeCompare(second.address, 'en'),
    )
}

/**
 * Builds the catalog from files already read, checking every entry, variant, decision, gallery and pick and the
 * references between them.
 *
 * {@link loadCatalog} calls it with the files on disk; tests call it with plain objects. It is the one place that
 * turns content into entries, variants, decisions, galleries and picks.
 *
 * @param input - The page files and the variant files.
 * @returns The catalog: every entry by title, every variant by entry and title, every decision by title, every
 * gallery in the page's order, every pick by title and every exhibition newest first.
 * @throws {@link CatalogError} listing every problem (file, key and code) when any file is wrong: a misplaced or invalid
 * entry, variant or decision, a page that hides itself or whose keys nothing checks, a `notTheSameAs`, a variant's
 * `entry` or `specimen` or a decision's variant that names nothing, keywords that differ from the derived ones, a
 * repeated id, title or position, a name that leads to two entries, a pick that names a gallery that is not
 * there or an address off its gallery's site, or an index page that is missing.
 *
 * @example
 * ```ts
 * const catalog = buildCatalog({ contentFiles, variantFiles })
 * catalog.entries.map((entry) => entry.address) // => ['/atlas/components/drawer', '/atlas/components/modal']
 * ```
 */
export function buildCatalog(input: CatalogInput): Catalog {
  const problems: ContentProblem[] = []
  // Only pages with type: term are entries, and only those with type: decision are decisions; checkEveryPage looks at
  // the others. A file that failed to read has its problems reported already and builds nothing
  const entries = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'term')
    .flatMap((file) => readEntry(file, problems) ?? [])
  const decisions = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'decision')
    .flatMap((file) => readDecision(file, problems) ?? [])
  const { galleries, picks } = readGalleriesAndPicks(
    input.contentFiles,
    problems,
  )
  const exhibitions = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'exhibition')
    .flatMap((file) => readExhibition(file, problems) ?? [])
  const systems = input.contentFiles
    .filter(({ frontmatter }) => frontmatter.type === 'system')
    .flatMap((file) => readSystem(file, problems) ?? [])
  checkUniqueness(entries, problems)
  checkNearEntries(entries, problems)
  checkNames(entries, problems)
  checkDecisionTitles(decisions, problems)
  checkSystemTitles(systems, problems)

  checkEveryPage(input.contentFiles, problems)
  checkIndexPages(entries, input.contentFiles, problems)
  checkExhibitionsIndex(exhibitions, input.contentFiles, problems)

  const entryIds = new Set(entries.map((entry) => entry.id))
  checkExhibitions(
    exhibitions,
    entryIds,
    input.exhibitionSpecimens === undefined
      ? undefined
      : new Set(input.exhibitionSpecimens),
    problems,
  )
  // Each variant file is read on its own, so that one build reports every file that is wrong
  const variants = input.variantFiles.flatMap(
    (file) => readVariant(file, entryIds, problems) ?? [],
  )
  checkPositions(variants, problems)
  checkDecisions(decisions, variants, problems)
  checkWriting(input, problems)

  // One build reports every problem at once
  if (problems.length > 0) {
    throw new CatalogError(problems)
  }
  return {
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
    galleries,
    picks,
    exhibitions: exhibitions.toSorted(
      (first, second) =>
        second.published.localeCompare(first.published, 'en') ||
        first.title.localeCompare(second.title, 'en'),
    ),
    systems: systems.toSorted((first, second) =>
      first.title.localeCompare(second.title, 'en'),
    ),
    pages: readSitePages(input.contentFiles),
  }
}

/**
 * Lists the entries the site shows, optionally in one area, for the index lists and the live areas: every entry
 * written, since what is written is published.
 *
 * @param catalog - The catalog.
 * @param area - Only this area's entries, when given.
 * @returns The entries, by title.
 *
 * @example
 * ```ts
 * shownEntries(catalog, 'components').map((entry) => entry.title) // => ['Drawer', 'Modal']
 * ```
 */
export function shownEntries(catalog: Catalog, area?: AreaId): Entry[] {
  return catalog.entries.filter(
    (entry) => area === undefined || entry.area === area,
  )
}

/**
 * Puts an entry's variants in their order: those with a `position` first, by it; then, where positions do not say, the
 * entry's own variants (`origin: original`) before the finds and the trials, each group by title. An entry opens on the
 * thing it is, never on a find or a trial that a title happens to sort first (the review of round 3, `pr242-dr-102`:
 * Menu bar extra opened on "Icon ring", a tried idea, and Toast on "Outlined toast with a corner badge", a find).
 *
 * @param variants - The entry's variants, by title.
 * @returns The same variants, reordered.
 */
function orderVariants(variants: readonly Variant[]): Variant[] {
  // A variant without a position follows every one that has one
  const place = (variant: Variant): number =>
    variant.position ?? Number.MAX_SAFE_INTEGER
  // Among the variants whose positions do not tell them apart, what the site made for the entry comes first
  const kind = (variant: Variant): number =>
    variant.origin === 'original' ? 0 : 1
  return variants.toSorted(
    (first, second) =>
      place(first) - place(second) || kind(first) - kind(second),
  )
}

/**
 * Lists the variants of an entry, by their `position`, then the entry's own before finds and trials, then by title, so
 * the first is the one the stage opens on.
 *
 * The entry page's first screen and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns The entry's variants, in their order.
 *
 * @example
 * ```ts
 * shownVariantsOf(catalog, drawer).map((variant) => variant.id)
 * // => ['drawer--overlay', 'drawer--push', 'drawer--inline']
 * ```
 */
export function shownVariantsOf(catalog: Catalog, entry: Entry): Variant[] {
  return orderVariants(
    catalog.variants.filter((variant) => variant.entry === entry.id),
  )
}

/**
 * Lists every variant, entry by entry (by title) and in each entry's order: each gets a specimen page and a JSON file,
 * and a still where it has one.
 *
 * The specimen route, the JSON route and the still route list their pages from it; the still script and the guard
 * tests walk it.
 *
 * @param catalog - The catalog.
 * @returns The variants with the entry each belongs to.
 *
 * @example
 * ```ts
 * shownVariants(catalog).map(({ variant }) => variant.id)
 * // => ['drawer--overlay', 'drawer--push', 'drawer--inline', 'modal--confirm']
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
 * Compares two days so that the later one comes first.
 *
 * @param first - The first item's day (`YYYY-MM-DD`).
 * @param second - The second item's day.
 * @returns A negative number when `first` is the later, a positive number when `second` is, and 0 for one day.
 */
function compareNewestFirst(first: string, second: string): number {
  // Days of one form sort as text, the later one last: this turns that round
  if (first === second) {
    return 0
  }
  return first < second ? 1 : -1
}

/**
 * Lists every variant, the newest first: by the day each was added, and within one day as {@link shownVariants} has
 * them (entry by title, then the entry's own order). Every variant names its day: the schema refuses a file without.
 *
 * The Variants index calls it.
 *
 * @param catalog - The catalog.
 * @returns The variants with the entry each belongs to.
 *
 * @example
 * ```ts
 * variantsNewestFirst(catalog).map(({ variant }) => variant.id)
 * // => ['file-upload--drop-and-paste', 'drawer--overlay', 'drawer--push']
 * ```
 */
export function variantsNewestFirst(
  catalog: Catalog,
): { readonly entry: Entry; readonly variant: Variant }[] {
  // The sort is stable, so the variants of one day keep their order
  return shownVariants(catalog).toSorted((first, second) =>
    compareNewestFirst(first.variant.added, second.variant.added),
  )
}

/**
 * How each section, and each page of a section, that is no area says whether it holds anything published: its address
 * and the question it asks of the catalog. {@link isLive} answers from it, so a new section is one line here.
 */
const PLACE_HOLDS_SOMETHING: ReadonlyMap<
  string,
  (catalog: Catalog) => boolean
> = new Map([
  // The Atlas holds something while one of its areas does
  [
    ATLAS_ADDRESS,
    (catalog) => AREA_IDS.some((area) => isLive(catalog, areaAddress(area))),
  ],
  // The A to Z index lists entries, so it holds something while the Atlas has an entry
  [A_TO_Z_ADDRESS, (catalog) => shownEntries(catalog).length > 0],
  // The Decisions index lists decisions
  [DECISIONS_ADDRESS, (catalog) => shownDecisions(catalog).length > 0],
  // The Variants index lists variants
  [VARIANTS_ADDRESS, (catalog) => catalog.variants.length > 0],
  // The Galleries page lists the galleries
  [GALLERIES_ADDRESS, (catalog) => catalog.galleries.length > 0],
  // The pages of the About section are written by hand, so they stand in every build
  ...ABOUT_PAGES.map((page): [string, (catalog: Catalog) => boolean] => [
    page.path,
    () => true,
  ]),
  // The Exhibitions are live while the site holds an exhibition
  [EXHIBITIONS_ADDRESS, (catalog) => catalog.exhibitions.length > 0],
  // The Systems index lists systems
  [SYSTEMS_ADDRESS, (catalog) => catalog.systems.length > 0],
])

/**
 * Says whether a section, a page of a section or an area of the site is live: whether a reader who opens it finds
 * anything there. It is the one judge of that, so that no navigation list, chip or list of links leads to an empty
 * place. An area is live while it holds an entry; any other place is live while what it lists is published
 * ({@link PLACE_HOLDS_SOMETHING}): the Atlas while one of its areas is, the A to Z index while an entry is, the
 * Decisions index while a decision is, the Variants index while a variant is, the Systems index while a system is,
 * the Galleries while its page lists a gallery, and the pages of the About section ({@link ABOUT_PAGES}) always. A
 * section that has no landing page yet is not live.
 *
 * {@link liveAreas} and {@link unpublishedIndexPages} ask it for the areas, and the top bar and the menu for the
 * sections ({@link liveSectionLinks}).
 *
 * @param catalog - The catalog.
 * @param address - The root-relative address of a section's landing page or of an area's index, with no slash at
 *   its end.
 * @returns
 * - `true` for an area with an entry, and for a section or a page of one whose list holds something
 * - `false` for any section that has no landing page, for an empty area or list, and for an address that is none of
 *   these
 *
 * @example
 * ```ts
 * isLive(catalog, '/atlas/components') // => true
 * isLive(catalog, '/atlas') // => true
 * isLive(catalog, '/decisions') // => true, while a decision is written
 * isLive(catalog, '/galleries') // => true, while the Galleries page lists a gallery
 * isLive(catalog, '/systems') // => true, while a system is written
 * isLive(catalogWithoutEntries, '/atlas') // => false
 * ```
 */
export function isLive(catalog: Catalog, address: string): boolean {
  const holdsSomething = PLACE_HOLDS_SOMETHING.get(address)
  // A section or a page of one asks what it lists
  if (holdsSomething !== undefined) {
    return holdsSomething(catalog)
  }
  const areaAtAddress = AREA_IDS.find((area) => areaAddress(area) === address)
  // An area is live while it holds an entry; any other address is no place that can be live
  return (
    areaAtAddress !== undefined &&
    shownEntries(catalog, areaAtAddress).length > 0
  )
}

/**
 * Lists the areas with at least one entry, so that lists link to no empty area.
 *
 * The home page and the Atlas index call it; {@link isLive} says which areas they are.
 *
 * @param catalog - The catalog.
 * @returns The live areas in the Atlas's order, each with its address and its number of entries.
 *
 * @example
 * ```ts
 * liveAreas(catalog)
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
 * Lists the index pages a build must leave out because they would list nothing: an area's index without an entry,
 * the Atlas's index without a live area, and the exhibitions' index without an exhibition. `blume.config.ts` hands them to Blume as `content.exclude`, so that no
 * page, sidebar row, search result or `llms.txt` line leads to an empty area.
 *
 * @param catalog - The catalog.
 * @returns Globs relative to the content root, such as `atlas/layout/index.{md,mdx}`.
 *
 * @example
 * ```ts
 * unpublishedIndexPages(catalogWithoutEntries)
 * // => ['atlas/index.{md,mdx}', 'atlas/components/index.{md,mdx}', 'atlas/patterns/index.{md,mdx}', ...]
 * ```
 */
export function unpublishedIndexPages(catalog: Catalog): string[] {
  const emptyAreaPages = AREA_IDS.filter(
    (area) => !isLive(catalog, areaAddress(area)),
  ).map((area) => `${ATLAS_FOLDER}/${area}/index.{md,mdx}`)
  // The exhibitions' index goes when the site holds no exhibition
  const withExhibitions = isLive(catalog, EXHIBITIONS_ADDRESS)
    ? emptyAreaPages
    : [...emptyAreaPages, `${EXHIBITIONS_FOLDER}/index.{md,mdx}`]
  // The Atlas's own index and its A to Z index go too when no area is live
  const withAtlas = isLive(catalog, ATLAS_ADDRESS)
    ? withExhibitions
    : [
        `${ATLAS_FOLDER}/index.{md,mdx}`,
        `${ATLAS_FOLDER}/a-z.{md,mdx}`,
        ...withExhibitions,
      ]
  // The systems' index goes when no system is published
  const withSystems = isLive(catalog, SYSTEMS_ADDRESS)
    ? withAtlas
    : [...withAtlas, `${SYSTEMS_FOLDER}/index.{md,mdx}`]
  // The decisions' index goes when no decision is published
  const withDecisions = isLive(catalog, DECISIONS_ADDRESS)
    ? withSystems
    : [...withSystems, `${DECISIONS_FOLDER}/index.{md,mdx}`]
  // The variants' index goes when no variant is published
  return isLive(catalog, VARIANTS_ADDRESS)
    ? withDecisions
    : [...withDecisions, `${VARIANTS_FOLDER}.{md,mdx}`]
}

/**
 * Lists the published pages of the site that are not entries: every non-entry content page except the empty index
 * pages that {@link unpublishedIndexPages} leaves out of a build.
 *
 * The meaning layer's build step (`features/search-meaning/meaning-file.ts`) reads it so every published non-entry
 * page receives meaning vectors alongside the entries.
 *
 * @param catalog - The catalog.
 * @returns The published non-entry pages, by address.
 *
 * @example
 * ```ts
 * shownPages(catalog).some((page) => page.address === '/about') // => true
 * ```
 */
export function shownPages(catalog: Catalog): SitePage[] {
  return catalog.pages.filter((page) => {
    // An index controlled by isLive is excluded from the build while its section or area holds nothing
    if (
      PLACE_HOLDS_SOMETHING.has(page.address) ||
      AREA_IDS.some((area) => areaAddress(area) === page.address)
    ) {
      return isLive(catalog, page.address)
    }
    return true
  })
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
 * Lists the decisions the site shows: every decision written.
 *
 * The decision route calls it for the pages to build.
 *
 * @param catalog - The catalog.
 * @returns The decisions, by title.
 *
 * @example
 * ```ts
 * shownDecisions(catalog).map((decision) => decision.id) // => ['drawer-over-or-beside']
 * ```
 */
export function shownDecisions(catalog: Catalog): Decision[] {
  return [...catalog.decisions]
}

/**
 * Lists the decisions, the newest first: by the day each was published, and within one day by title. Every decision
 * names its day: the schema refuses a decision without.
 *
 * The Decisions index calls it.
 *
 * @param catalog - The catalog.
 * @returns The decisions.
 *
 * @example
 * ```ts
 * decisionsNewestFirst(catalog).map((decision) => decision.id) // => ['drawer-over-or-beside']
 * ```
 */
export function decisionsNewestFirst(catalog: Catalog): Decision[] {
  // The sort is stable, so the decisions of one day keep their order by title
  return shownDecisions(catalog).toSorted((first, second) =>
    compareNewestFirst(first.date, second.date),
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
 * Lists the exhibitions the site shows: every exhibition written, newest first.
 *
 * The exhibition route, the index of the exhibitions and the lists that link them call it.
 *
 * @param catalog - The catalog.
 * @returns The exhibitions, newest first and then by title.
 *
 * @example
 * ```ts
 * shownExhibitions(catalog).map((exhibition) => exhibition.id) // => ['five-ways-to-wait']
 * ```
 */
export function shownExhibitions(catalog: Catalog): Exhibition[] {
  return [...catalog.exhibitions]
}

/**
 * Finds the exhibition whose page is at an address, ignoring a trailing slash, a query and a fragment.
 *
 * The exhibition page calls it with its own address.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address.
 * @returns The exhibition, or `undefined` when no exhibition's page is there.
 *
 * @example
 * ```ts
 * exhibitionAtAddress(catalog, '/exhibitions/five-ways-to-wait/')?.id // => 'five-ways-to-wait'
 * ```
 */
export function exhibitionAtAddress(
  catalog: Catalog,
  address: string,
): Exhibition | undefined {
  const path = pagePathOf(address)
  return catalog.exhibitions.find((exhibition) => exhibition.address === path)
}

/**
 * Finds the exhibition with a title. Titles are unique (the catalog refuses repeats), and a title is what the Markdown
 * copy has to go by: Blume hands a serializer the page's frontmatter, not its file.
 *
 * @param catalog - The catalog.
 * @param title - An exhibition's title.
 * @returns The exhibition, or `undefined` when none has that title.
 *
 * @example
 * ```ts
 * exhibitionTitled(catalog, 'Five ways to wait')?.id // => 'five-ways-to-wait'
 * ```
 */
export function exhibitionTitled(
  catalog: Catalog,
  title: string,
): Exhibition | undefined {
  return catalog.exhibitions.find((exhibition) => exhibition.title === title)
}

/**
 * Lists the entries of the Atlas an exhibition touches, in the order the exhibition names them, so that its page
 * links each through the catalog and never by an address written out.
 *
 * @param catalog - The catalog.
 * @param exhibition - The exhibition.
 * @returns The entries; the catalog refuses an id that names none, so none is skipped in a built catalog.
 *
 * @example
 * ```ts
 * entriesOfExhibition(catalog, glass).map((entry) => entry.address) // => ['/atlas/effects/backdrop-blur']
 * ```
 */
export function entriesOfExhibition(
  catalog: Catalog,
  exhibition: Exhibition,
): Entry[] {
  return exhibition.entries.flatMap((id) => entryById(catalog, id) ?? [])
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
 * Lists the galleries the site shows: every gallery the Galleries page lists, in the page's order.
 *
 * The Galleries page's list and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @returns The galleries.
 *
 * @example
 * ```ts
 * shownGalleries(catalog).map((gallery) => gallery.name) // => ['mui-storybook', 'Mobbin']
 * ```
 */
export function shownGalleries(catalog: Catalog): Gallery[] {
  return [...catalog.galleries]
}

/**
 * Lists the picks the site shows: every pick written.
 *
 * The Galleries page's list of picks and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @returns The picks, by title.
 *
 * @example
 * ```ts
 * shownPicks(catalog).map((pick) => pick.id) // => ['bento-layouts-on-a-phone', 'command-palettes']
 * ```
 */
export function shownPicks(catalog: Catalog): GalleryPick[] {
  return [...catalog.picks]
}

/**
 * Finds the pick whose page is at an address, ignoring a trailing slash, a query and a fragment.
 *
 * The pick page calls it with its own address.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address.
 * @returns The pick, or `undefined` when no pick's page is there.
 *
 * @example
 * ```ts
 * pickAtAddress(catalog, '/galleries/picks/onboarding-flows/')?.title // => 'Onboarding flows'
 * ```
 */
export function pickAtAddress(
  catalog: Catalog,
  address: string,
): GalleryPick | undefined {
  const path = pagePathOf(address)
  return catalog.picks.find((pick) => pick.address === path)
}

/**
 * Finds a pick by its title, which the catalog keeps unique among picks.
 *
 * The Markdown copy of a pick's page calls it: a serializer gets the page's frontmatter only.
 *
 * @param catalog - The catalog.
 * @param title - A page's title.
 * @returns The pick, or `undefined` when no pick has that title.
 *
 * @example
 * ```ts
 * pickTitled(catalog, 'Onboarding flows')?.id // => 'onboarding-flows'
 * ```
 */
export function pickTitled(
  catalog: Catalog,
  title: string,
): GalleryPick | undefined {
  return catalog.picks.find((pick) => pick.title === title)
}

/**
 * Finds the entries of the Atlas that carry the names of a pick's parts, each entry once, in the order the pick names
 * its parts: the entries are found through the catalog ({@link entriesNamed}), never listed by hand. A name no entry
 * carries (yet) leaves nothing, so that no list leads to an entry that is not published.
 *
 * The pick page and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param pick - The pick.
 * @returns The entries.
 *
 * @example
 * ```ts
 * partsOf(catalog, pick).map((entry) => entry.title) // => ['Table', 'Pagination']
 * ```
 */
export function partsOf(catalog: Catalog, pick: GalleryPick): Entry[] {
  const byId = new Map(
    pick.parts.flatMap((name) =>
      entriesNamed(catalog, name).map((entry): [string, Entry] => [
        entry.id,
        entry,
      ]),
    ),
  )
  return [...byId.values()]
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
 * Gives the entries whose variants a decision compares, each once, in the order their first variant comes in the
 * decision.
 *
 * The decision page's Used for section and the decision's Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param decision - A decision.
 * @returns The entries.
 *
 * @example
 * ```ts
 * comparedEntriesOf(catalog, decision).map(({ id }) => id) // => ['drawer']
 * ```
 */
export function comparedEntriesOf(
  catalog: Catalog,
  decision: Decision,
): Entry[] {
  const byId = new Map(
    comparedVariantsOf(catalog, decision).map(({ entry }) => [entry.id, entry]),
  )
  return [...byId.values()]
}

/**
 * Lists the systems the site shows: every system written.
 *
 * The system route and the systems' index call it.
 *
 * @param catalog - The catalog.
 * @returns The systems, by title.
 *
 * @example
 * ```ts
 * shownSystems(catalog).map((system) => system.id) // => ['material-design', 'primer']
 * ```
 */
export function shownSystems(catalog: Catalog): System[] {
  return [...catalog.systems]
}

/**
 * Finds the system whose page is at an address, ignoring a trailing slash, a query and a fragment.
 *
 * The system page calls it with its own address.
 *
 * @param catalog - The catalog.
 * @param address - A root-relative address.
 * @returns The system, or `undefined` when no system's page is there.
 *
 * @example
 * ```ts
 * systemAtAddress(catalog, '/systems/primer/#read')?.id // => 'primer'
 * ```
 */
export function systemAtAddress(
  catalog: Catalog,
  address: string,
): System | undefined {
  const path = pagePathOf(address)
  return catalog.systems.find((system) => system.address === path)
}

/**
 * Finds a system by its title, which the catalog keeps unique among systems.
 *
 * The Markdown copy of a system's page calls it: a serializer gets the page's frontmatter only.
 *
 * @param catalog - The catalog.
 * @param title - A page's title.
 * @returns The system, or `undefined` when no system has that title.
 *
 * @example
 * ```ts
 * systemTitled(catalog, 'Primer')?.id // => 'primer'
 * ```
 */
export function systemTitled(
  catalog: Catalog,
  title: string,
): System | undefined {
  return catalog.systems.find((system) => system.title === title)
}

/**
 * Finds the entry with an id: ids are what a variant, a near entry and a decision's variant refer to.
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
 * Finds the entries a name leads to: those titled so, and those that go by it as another name or name it as one of their
 * kinds, whatever the case of the letters and the spaces around the name. A reader, or an agent, who knows a pattern by
 * another of its names, or by the name of its kind, finds the entry through it.
 *
 * @param catalog - The catalog.
 * @param name - A title, another name or a kind.
 * @returns The entries that carry the name, by title; none for a name no entry carries.
 *
 * @example
 * ```ts
 * entriesNamed(catalog, 'Side panel').map((entry) => entry.id) // => ['drawer']
 * ```
 */
export function entriesNamed(catalog: Catalog, name: string): Entry[] {
  const wanted = name.trim().toLowerCase()
  return shownEntries(catalog).filter((entry) =>
    [entry.title, ...entry.otherNames, ...(entry.kinds ?? [])].some(
      (carried) => carried.trim().toLowerCase() === wanted,
    ),
  )
}

/**
 * Lists what leads to an entry: the entries that name it as a near entry, and the decisions that compare one of its
 * variants.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns The entries that name it under `notTheSameAs`, and the decisions that compare a variant of it.
 *
 * @example
 * ```ts
 * backlinksOf(catalog, drawer).decisions.map((decision) => decision.id) // => ['drawer-over-or-beside']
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
    decisions: catalog.decisions.filter((decision) =>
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
 * Lists an entry's near entries as a page shows them, each with the address of its page.
 *
 * The entry page and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @returns Each near entry's title, difference and address.
 *
 * @example
 * ```ts
 * nearEntries(catalog, drawer)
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
        address: nearEntry.address,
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
 * Reads a page's frontmatter and the text below it with Blume's own parser, so that the catalog sees the values Blume
 * validates.
 *
 * @param path - The file's path from the project root, for the error.
 * @param text - The file's text.
 * @returns The frontmatter, before any schema, and the body.
 * @throws {@link CatalogError} naming the file when the YAML cannot be parsed.
 *
 * @example
 * ```ts
 * readPage('content/index.mdx', '---\ntitle: Home\n---\nWelcome.\n') // => { frontmatter: { title: 'Home' }, body: 'Welcome.\n' }
 * ```
 */
export function readPage(
  path: string,
  text: string,
): { frontmatter: Record<string, unknown>; body: string } {
  try {
    const { data, content } = matter(text)
    return { frontmatter: data, body: content }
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
  return readPage(path, text).frontmatter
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
 * Says whether the file a variant names as its specimen is there, from the variant's JSON as read, before any schema.
 *
 * @param specimenPaths - Every file present under `specimens/`, relative to that folder.
 * @param data - The variant file's JSON value.
 * @returns Whether the file is under `specimens/`; `false` too for a variant that names none, which the schema reports.
 */
function hasSpecimenFile(
  specimenPaths: ReadonlySet<string>,
  data: unknown,
): boolean {
  const specimen =
    typeof data === 'object' && data !== null && 'specimen' in data
      ? data.specimen
      : undefined
  return typeof specimen === 'string' && specimenPaths.has(specimen)
}

/**
 * Reads every page file under the content root and every variant file under the variants folder, unchecked, with
 * what is beside each variant's file: its stills, its accessibility tree, and whether its specimen file is there.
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
export function readCatalogFiles(projectRoot: string): CatalogInput {
  const contentRoot = join(projectRoot, CONTENT_FOLDER)
  const variantsRoot = join(projectRoot, VARIANTS_FOLDER)
  const contentFiles = listFiles(projectRoot, CONTENT_FOLDER)
    .filter(isPageFile)
    .map((relativePath) => {
      const path = `${CONTENT_FOLDER}/${relativePath}`
      const text = readFileSync(join(contentRoot, relativePath), 'utf8')
      return { path, ...readPage(path, text) }
    })
  // One directory walk of variants/ answers every still and accessibility-tree presence check without per-file stat calls
  const allVariantFolderFiles = listFiles(projectRoot, VARIANTS_FOLDER)
  const variantFolderPaths = new Set(
    allVariantFolderFiles.map(
      (relativePath) => `${VARIANTS_FOLDER}/${relativePath}`,
    ),
  )
  // One directory walk of specimens/ answers both variant specimen checks and the exhibition piece list
  const allSpecimenFiles = listFiles(projectRoot, SPECIMENS_FOLDER)
  const specimenPaths = new Set(allSpecimenFiles)
  const variantFiles = allVariantFolderFiles
    .filter((relativePath) => relativePath.endsWith('.json'))
    .map((relativePath) => {
      const file = parseVariantFile(
        `${VARIANTS_FOLDER}/${relativePath}`,
        readFileSync(join(variantsRoot, relativePath), 'utf8'),
      )
      const treeRelativePath = accessibilityTreeFile({ file: file.path })
      return {
        ...file,
        hasSpecimen: hasSpecimenFile(specimenPaths, file.data),
        hasStill: variantFolderPaths.has(stillFile({ file: file.path })),
        hasNarrowStill: variantFolderPaths.has(
          stillFile({ file: file.path }, 'narrow'),
        ),
        // A variant whose tree is not recorded has none
        accessibilityTree: variantFolderPaths.has(treeRelativePath)
          ? readFileSync(join(projectRoot, treeRelativePath), 'utf8')
          : null,
      }
    })
  const exhibitionPrefix = `${EXHIBITION_SPECIMENS_FOLDER}/`
  // The pieces' specimens, as paths under specimens/: a piece names its file there
  const exhibitionSpecimens = allSpecimenFiles.filter((path) =>
    path.startsWith(exhibitionPrefix),
  )
  return { contentFiles, variantFiles, exhibitionSpecimens }
}

/**
 * Throws a {@link CatalogError} reporting a symbolic link (`DW1001`) at a relative project path.
 *
 * @param relativePath - The symlink's path from the project root.
 * @returns Never returns; always throws.
 */
function failOnLink(relativePath: string): never {
  throw new CatalogError([
    {
      code: 'DW1001',
      file: relativePath,
      key: '(whole file)',
      message: 'is a link: put the file itself there.',
    },
  ])
}

/**
 * Verifies that every parent folder on the way to a project file is a real directory and not a symbolic link.
 *
 * @param projectRoot - The project's folder.
 * @param relativePath - The file's forward-slash path from the project root.
 * @throws {@link CatalogError} (`DW1001`) if any parent folder is a symbolic link.
 */
function assertNoLinkOnPath(projectRoot: string, relativePath: string): void {
  const parts = relativePath.split('/').slice(0, -1)
  let current = ''
  // Walk top-down so no folder is inspected through a link above it
  for (const part of parts) {
    current = current === '' ? part : `${current}/${part}`
    const stats = lstatSync(join(projectRoot, current), {
      throwIfNoEntry: false,
    })
    // A link in the parent chain could redirect reads outside the checkout
    if (stats?.isSymbolicLink()) {
      failOnLink(current)
    }
  }
}

/**
 * Opens a project file without following a symbolic link at the final path component, rejecting links with `DW1001`.
 *
 * @param projectRoot - The project's folder.
 * @param relativePath - The file's forward-slash path from the project root.
 * @returns An open read-only file descriptor for the regular file.
 * @throws {@link CatalogError} (`DW1001`) if the path or any parent folder is a symbolic link.
 */
function openFileWithoutFollowingLinks(
  projectRoot: string,
  relativePath: string,
): number {
  assertNoLinkOnPath(projectRoot, relativePath)
  const fullPath = join(projectRoot, relativePath)
  const noFollow = constants.O_NOFOLLOW ?? 0
  // On platforms without O_NOFOLLOW, reject a symlink explicitly before opening
  if (
    noFollow === 0 &&
    lstatSync(fullPath, { throwIfNoEntry: false })?.isSymbolicLink()
  ) {
    failOnLink(relativePath)
  }
  try {
    return openSync(fullPath, constants.O_RDONLY | noFollow)
  } catch (error) {
    // POSIX open with O_NOFOLLOW throws ELOOP when the target was swapped for a link
    if (error instanceof Error && 'code' in error && error.code === 'ELOOP') {
      failOnLink(relativePath)
    }
    throw error
  }
}

/**
 * Reads the bytes of a variant's still, which the still route copies into a build's output. Opens the file with
 * `O_NOFOLLOW` after checking each parent folder so a link swapped in after discovery can never be followed.
 *
 * The still route calls it for each still a variant has ({@link Variant.hasStill},
 * {@link Variant.hasNarrowStill}).
 *
 * @param projectRoot - The project's folder.
 * @param variant - The variant (its file is enough).
 * @param size - Which of its stills; the one at the variant's own window unless given.
 * @returns The PNG file's bytes.
 * @throws {@link CatalogError} (`DW1001`) when the still or a parent folder is a link, or when the still is missing.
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
  const relativePath = stillFile(variant, size)
  const descriptor = openFileWithoutFollowingLinks(projectRoot, relativePath)
  try {
    // Refuse non-regular files (directories, FIFOs, devices) even after opening without following links
    if (!fstatSync(descriptor).isFile()) {
      throw new Error(`${relativePath} is not a regular file.`)
    }
    return readFileSync(descriptor)
  } finally {
    closeSync(descriptor)
  }
}

/** The catalogs a command that ends has read, by the project's folder. */
const readCatalogs = new Map<string, Catalog>()

/**
 * Reads the content from disk and builds the catalog: the one way any part of the site reads entries and variants.
 *
 * `blume.config.ts` calls it when Blume loads the configuration (for the pages to leave out and the Markdown
 * copies), and the site's components call it while a page renders, several times a page: a command of Blume's that
 * ends (a build, a check) reads the content once, the dev server and every other program each time. Blume runs every
 * command from the project's folder, so the working directory is the project root.
 *
 * @param options - Where the project is and which command line runs; the working directory and `process.argv`
 * unless given.
 * @returns The catalog.
 * @throws {@link CatalogError} listing every problem with its file and key, which fails the build.
 *
 * @example
 * ```ts
 * const catalog = loadCatalog()
 * liveAreas(catalog).map((area) => area.label) // => ['Components']
 * ```
 */
export function loadCatalog(
  options: {
    readonly projectRoot?: string
    readonly argv?: readonly string[]
  } = {},
): Catalog {
  const {
    projectRoot = process.cwd(),
    argv = withOwnProgramPath(process.argv),
  } = options
  const read = readCatalogs.get(projectRoot)
  // The content cannot change under a command that ends
  if (read !== undefined && isOneOffBlumeCommand(argv)) {
    return read
  }
  const catalog = buildCatalog(readCatalogFiles(projectRoot))
  readCatalogs.set(projectRoot, catalog)
  return catalog
}
