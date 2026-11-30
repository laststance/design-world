import { readdirSync, readFileSync } from 'node:fs'

import { VARIANT } from '../../lib/schemas.ts'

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
 * Reads one line of a file's frontmatter.
 *
 * @param text - The file's text.
 * @param key - The key of the line.
 * @returns The value as written, or an empty string.
 */
function frontmatterLine(text: string, key: string): string {
  return (
    new RegExp(`^${key}: (?<value>.*)$`, 'mu').exec(text)?.groups?.value ?? ''
  )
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
    .filter((path) => path.endsWith('.mdx') && !path.endsWith('index.mdx'))
    .toSorted()
    .map((path) => {
      const text = readFileSync(new URL(path, ATLAS_ROOT), 'utf8')
      return {
        area: path.split('/')[0] ?? '',
        address: `/atlas/${path.replace('.mdx', '')}`,
        title: frontmatterLine(text, 'title'),
        definition: frontmatterLine(text, 'description'),
        isPublished: frontmatterLine(text, 'draft') === 'false',
      }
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
