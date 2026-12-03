import { readdirSync, readFileSync } from 'node:fs'

import { parse } from 'yaml'

import { entryPlaceOf, frontmatterOf } from '../../lib/page-source.ts'
import {
  DECISION_PAGE,
  SOURCE_FILE,
  TERM_PAGE,
  VARIANT,
} from '../../lib/schemas.ts'
import type { Source, SourceUse } from '../../lib/schemas.ts'

import { asSearched } from './built-files.ts'

/** The folder of the entries, one folder per area. */
const ATLAS_ROOT = new URL('../../content/atlas/', import.meta.url)

/** The folder of the decisions, one file each. */
const DECISIONS_ROOT = new URL('../../content/decisions/', import.meta.url)

/** A decision's file, by its name: the decision's id and the page format. */
const DECISION_FILE = /^(?<id>[^/]+)\.mdx?$/u

/** What follows a page's frontmatter: everything after its second line of dashes. */
const PAGE_BODY = /^---\r?\n[\s\S]*?\r?\n---\r?\n(?<body>[\s\S]*)$/u

/** A line of an article that is no sentence to read: a tag, a heading, a row of a table, or nothing. */
const NO_PROSE_LINE = /^(?:\s*$|<|#|\|)/u

/** The folder of the variants, one folder per entry. */
const VARIANTS_ROOT = new URL('../../variants/', import.meta.url)

/** The folder of the sources, one file each, which the entries that use a source share. */
const SOURCES_ROOT = new URL('../../content/sources/', import.meta.url)

/** One entry as its file describes it. */
interface EntryState {
  readonly area: string
  /** The address of the entry's page. */
  readonly address: string
  readonly title: string
  readonly definition: string
  /** The entry's own Prompt, which its page and its Markdown copy carry. */
  readonly prompt: string
  /** The sources to read, with where each stands with the owner. */
  readonly sources: readonly Source[]
  readonly isPublished: boolean
  /**
   * Every text of its frontmatter (its checks too) and of the sources it names, which its Markdown copy gives readers
   * whole: of a source its title, address, publisher and kind with what to look for, never the id the file names it by.
   */
  readonly readerTexts: readonly string[]
}

/** One decision as its file describes it. */
interface DecisionState {
  /** The address of the decision's page. */
  readonly address: string
  readonly isPublished: boolean
  /** The decision in one sentence, its question, when to choose each variant, and the paragraphs of its article. */
  readonly prose: readonly string[]
  /** Every text of its frontmatter and of the sources it names, with its article, which its page gives readers. */
  readonly readerTexts: readonly string[]
}

/** One variant as its file describes it. */
interface VariantState {
  readonly id: string
  readonly prompt: string
  readonly keptBecause: string
  /** Whether it has a still for a phone's stage: every variant but a mobile one. */
  readonly hasNarrowStill: boolean
  /** Whether the production build shows it: its entry is published and the owner has checked it. */
  readonly isShown: boolean
  /** The texts its JSON file and its row on the entry page give readers once it is shown. */
  readonly readerTexts: readonly string[]
}

/**
 * Lists every text in a value read from a content file, however deep it stands: each string among the values of its
 * keys and lists, in order.
 *
 * @param value - A value of a frontmatter.
 * @returns Its texts.
 */
function textsIn(value: unknown): string[] {
  // A text is itself
  if (typeof value === 'string') {
    return [value]
  }
  // A list or a set of keys holds its texts in its values; a number or a yes or no holds none
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(textsIn)
    : []
}

/**
 * Joins each use of a source with the source's own file, as the catalog does for a page, read here from the files
 * themselves.
 *
 * @param uses - The uses of a list of an entry's frontmatter.
 * @returns Each source as a reader gets it: its file's title, address, publisher and kind, with what to look for and
 * the day the owner last saw it.
 */
function sourcesOf(uses: readonly SourceUse[]): Source[] {
  return uses.map(({ source, ...use }) => ({
    ...SOURCE_FILE.parse(
      parse(readFileSync(new URL(`${source}.yaml`, SOURCES_ROOT), 'utf8')),
    ),
    ...use,
  }))
}

/**
 * Reads what the content says is published: every entry, and whether its own file says `draft: false`. It reads the
 * files by itself, apart from the catalog and from Blume, so that it can say what their build must hold.
 *
 * The production tests compare the build with it, and so stay right when the owner publishes an entry.
 *
 * @returns The entries, by path.
 *
 * @example
 * ```ts
 * entryStates().map(({ address, isPublished }) => [address, isPublished]) // => [['/atlas/components/drawer', false], …]
 * ```
 */
export function entryStates(): EntryState[] {
  return readdirSync(ATLAS_ROOT, { recursive: true, encoding: 'utf8' })
    .toSorted()
    .flatMap((path) => {
      const place = entryPlaceOf(`content/atlas/${path}`)
      // An index page, or a folder
      if (place === null) {
        return []
      }
      const frontmatter = frontmatterOf(
        path,
        readFileSync(new URL(path, ATLAS_ROOT), 'utf8'),
      )
      const { title, description, prompt, read, see, draft } =
        TERM_PAGE.parse(frontmatter)
      const sources = sourcesOf(read)
      return [
        {
          ...place,
          title,
          definition: description,
          prompt,
          sources,
          isPublished: draft === false,
          readerTexts: textsIn({
            ...frontmatter,
            read: sources,
            see: sourcesOf(see),
          }),
        },
      ]
    })
}

/**
 * Reads what the variants' files say is shown: the checked variants of published entries.
 *
 * The production tests compare the build with it.
 *
 * @returns The variants, by path.
 *
 * @example
 * ```ts
 * variantStates().filter(({ isShown }) => isShown) // => [] while every entry is a draft
 * ```
 */
export function variantStates(): VariantState[] {
  const published = new Set(
    entryStates()
      .filter(({ isPublished }) => isPublished)
      .map(({ address }) => address.split('/').at(-1)),
  )
  return readdirSync(VARIANTS_ROOT, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.json'))
    .toSorted()
    .map((path) => {
      const variant = VARIANT.parse(
        JSON.parse(readFileSync(new URL(path, VARIANTS_ROOT), 'utf8')),
      )
      return {
        id: variant.id,
        prompt: variant.prompt,
        keptBecause: variant.keptBecause,
        hasNarrowStill: variant.platform !== 'mobile',
        isShown: variant.status === 'checked' && published.has(variant.entry),
        // What its JSON file names of it (its entry's checks come with the entry), and its row shows
        readerTexts: [
          variant.id,
          variant.entry,
          variant.title,
          variant.origin,
          variant.credit,
          variant.keptBecause,
          variant.prompt,
          variant.platform,
        ],
      }
    })
}

/**
 * Gives the paragraphs of a page's article: the lines of its body that are sentences to read, each run of them joined
 * as one paragraph. A tag, a heading and a row of a table are left out.
 *
 * @param pageText - The page file's whole text.
 * @returns The paragraphs, in order.
 */
function paragraphsOf(pageText: string): string[] {
  const body = PAGE_BODY.exec(pageText)?.groups?.body ?? ''
  return body
    .split(/\r?\n/u)
    .reduce<string[][]>(
      (paragraphs, line) =>
        // A line that is no prose ends the paragraph before it
        NO_PROSE_LINE.test(line)
          ? [...paragraphs, []]
          : [...paragraphs.slice(0, -1), [...(paragraphs.at(-1) ?? []), line]],
      [[]],
    )
    .filter((lines) => lines.length > 0)
    .map((lines) => lines.join(' '))
}

/**
 * Reads what the content says of each decision: whether its own file says `draft: false`, and every sentence of it. It
 * reads the files by itself, apart from the catalog and from Blume, so that it can say what their build must hold.
 *
 * The production tests compare the build with it, and so stay right when the owner publishes a decision.
 *
 * @returns The decisions, by path.
 *
 * @example
 * ```ts
 * decisionStates().map(({ address, isPublished }) => [address, isPublished])
 * // => [['/decisions/drawer-over-or-beside', false]]
 * ```
 */
export function decisionStates(): DecisionState[] {
  return readdirSync(DECISIONS_ROOT, { encoding: 'utf8' })
    .toSorted()
    .flatMap((file) => {
      const id = DECISION_FILE.exec(file)?.groups?.id
      // A folder, or a file that is no page
      if (id === undefined) {
        return []
      }
      const pageText = readFileSync(new URL(file, DECISIONS_ROOT), 'utf8')
      const frontmatter = frontmatterOf(file, pageText)
      const { description, question, variants, read, draft } =
        DECISION_PAGE.parse(frontmatter)
      const article = paragraphsOf(pageText)
      return [
        {
          address: `/decisions/${id}`,
          isPublished: draft === false,
          prose: [
            description,
            question,
            ...variants.map(({ chooseWhen }) => chooseWhen),
            ...article,
          ],
          readerTexts: [
            ...textsIn({ ...frontmatter, read: sourcesOf(read) }),
            ...article,
          ],
        },
      ]
    })
}

/** Some entries, variants and decisions: what a build leaves out, or what it publishes. */
interface ContentSet {
  readonly entries: readonly EntryState[]
  readonly variants: readonly VariantState[]
  /** The decisions; none unless given. */
  readonly decisions?: readonly DecisionState[]
}

/**
 * Lists the prose of some entries, variants and decisions: an entry's definition and its own Prompt, a variant's
 * Prompt and the reason it was kept, and a decision's sentence, question, conditions and article.
 *
 * @param set - The entries, the variants and the decisions.
 * @returns Their prose, entries first.
 */
function proseOf({ entries, variants, decisions = [] }: ContentSet): string[] {
  return [
    ...entries.flatMap(({ definition, prompt }) => [definition, prompt]),
    ...variants.flatMap(({ prompt, keptBecause }) => [prompt, keptBecause]),
    ...decisions.flatMap(({ prose }) => prose),
  ]
}

/**
 * Lists every text that readers get of some entries and variants once they are published: all of an entry's
 * frontmatter, and what a variant's file and row give.
 *
 * @param set - The entries and the variants.
 * @returns Their texts, entries first.
 */
function readerTextsOf({
  entries,
  variants,
  decisions = [],
}: ContentSet): string[] {
  return [
    ...entries.flatMap(({ readerTexts }) => readerTexts),
    ...variants.flatMap(({ readerTexts }) => readerTexts),
    ...decisions.flatMap(({ readerTexts }) => readerTexts),
  ]
}

/** Where one sentence ends and the next begins: the space after a full stop, a question mark or an exclamation mark. */
const SENTENCE_END = /(?<=[.!?])\s+/u

/**
 * Splits prose into its sentences, so that each is looked for on its own: a build that carries one sentence of a
 * draft, and nothing else of it, leaks that sentence.
 *
 * @param prose - A definition, a Prompt or a reason.
 * @returns Its sentences, in order.
 */
function sentencesOf(prose: string): string[] {
  return prose
    .split(SENTENCE_END)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== '')
}

/**
 * Picks the sentences that only drafts have, each on its own: a sentence that a published entry or a shown variant
 * also gives readers, in any text of theirs ({@link readerTextsOf}: an entry's checks and sources too), is then no
 * draft's, and a build that publishes it leaks nothing. A published text holds a sentence as the search finds it, on
 * one line whatever the case of its letters ({@link asSearched}), so that what the search would find of a published
 * text is never taken for a draft's.
 *
 * The production tests look for each of them in the production build and in the sample of a partly published site.
 *
 * @param drafts - What the build leaves out.
 * @param published - What the build publishes.
 * @returns Each sentence of the drafts' prose that nothing published gives readers, once.
 *
 * @example
 * ```ts
 * draftOnlyProse({ entries: [], variants: [push] }, { entries: [], variants: [overlay] })
 * // => [push.keptBecause] when Push and Overlay share their Prompt
 * draftOnlyProse({ entries: [], variants: [push] }, { entries: [drawer], variants: [] })
 * // => no 'Escape closes the drawer.' when Push's Prompt has the sentence and Drawer has it as a check
 * draftOnlyProse({ entries: [modal], variants: [] }, { entries: [], variants: [] })
 * // => [modal.definition, 'Ask for the confirmation in a modal dialog centred on the screen.', 'Make the page …']
 * ```
 */
export function draftOnlyProse(
  drafts: ContentSet,
  published: ContentSet,
): string[] {
  const publishedTexts = readerTextsOf(published).map(asSearched)
  return [...new Set(proseOf(drafts).flatMap(sentencesOf))].filter(
    (sentence) =>
      !publishedTexts.some((text) => text.includes(asSearched(sentence))),
  )
}
