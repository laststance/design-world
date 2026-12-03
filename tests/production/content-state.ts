import { readdirSync, readFileSync } from 'node:fs'

import { parse } from 'yaml'

import { entryPlaceOf, frontmatterOf } from '../../lib/page-source.ts'
import { SOURCE_FILE, TERM_PAGE, VARIANT } from '../../lib/schemas.ts'
import type { Source, SourceUse } from '../../lib/schemas.ts'

import { asSearched } from './built-files.ts'

/** The folder of the entries, one folder per area. */
const ATLAS_ROOT = new URL('../../content/atlas/', import.meta.url)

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

/** Some entries and variants: what a build leaves out, or what it publishes. */
interface ContentSet {
  readonly entries: readonly EntryState[]
  readonly variants: readonly VariantState[]
}

/**
 * Lists the prose of some entries and variants: an entry's definition and its own Prompt, a variant's Prompt and the
 * reason it was kept.
 *
 * @param set - The entries and the variants.
 * @returns Their prose, entries first.
 */
function proseOf({ entries, variants }: ContentSet): string[] {
  return [
    ...entries.flatMap(({ definition, prompt }) => [definition, prompt]),
    ...variants.flatMap(({ prompt, keptBecause }) => [prompt, keptBecause]),
  ]
}

/**
 * Lists every text that readers get of some entries and variants once they are published: all of an entry's
 * frontmatter, and what a variant's file and row give.
 *
 * @param set - The entries and the variants.
 * @returns Their texts, entries first.
 */
function readerTextsOf({ entries, variants }: ContentSet): string[] {
  return [
    ...entries.flatMap(({ readerTexts }) => readerTexts),
    ...variants.flatMap(({ readerTexts }) => readerTexts),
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
