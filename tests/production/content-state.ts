import { readdirSync, readFileSync } from 'node:fs'

import { entryPlaceOf, frontmatterOf } from '../../lib/page-source.ts'
import { TERM_PAGE, VARIANT } from '../../lib/schemas.ts'
import type { Source } from '../../lib/schemas.ts'

/** The folder of the entries, one folder per area. */
const ATLAS_ROOT = new URL('../../content/atlas/', import.meta.url)

/** The folder of the variants, one folder per entry. */
const VARIANTS_ROOT = new URL('../../variants/', import.meta.url)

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
      const { title, description, prompt, read, draft } = TERM_PAGE.parse(
        frontmatterOf(path, readFileSync(new URL(path, ATLAS_ROOT), 'utf8')),
      )
      return [
        {
          ...place,
          title,
          definition: description,
          prompt,
          sources: read,
          isPublished: draft === false,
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
 * Picks the prose that only drafts have: a sentence that a published entry or a shown variant also carries is then
 * no draft's, and a build that publishes it leaks nothing.
 *
 * The production tests look for it in the production build and in the sample of a partly published site.
 *
 * @param drafts - What the build leaves out.
 * @param published - What the build publishes.
 * @returns Each sentence of the drafts that nothing published carries.
 *
 * @example
 * ```ts
 * draftOnlyProse({ entries: [], variants: [push] }, { entries: [], variants: [overlay] })
 * // => [push.keptBecause] when Push and Overlay share their Prompt
 * ```
 */
export function draftOnlyProse(
  drafts: ContentSet,
  published: ContentSet,
): string[] {
  const publishedProse = proseOf(published)
  return proseOf(drafts).filter(
    (prose) => !publishedProse.some((text) => text.includes(prose)),
  )
}
