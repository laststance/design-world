import { createHash } from 'node:crypto'

/** The keys of a variant's file that are no part of what the owner reviewed: what the review writes, and the order. */
const KEYS_OUTSIDE_A_REVIEW = ['status', 'reviewHash', 'position']

/**
 * Hashes a list of texts as one: each is written as JSON first, so that no two lists run together into the same text.
 *
 * @param parts - The texts, in order.
 * @returns The SHA-256 of the list, 64 characters of 0-9 and a-f.
 */
function hashOf(parts: readonly string[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}

/**
 * Gives the hash of what the owner's review of a link vouches for: the source's address and what to look for there.
 * A source's title, publisher or kind corrected later leaves it as it was.
 *
 * The review helper records it beside the day it writes; the catalog compares it with the use as it stands, and a use
 * that no longer matches counts as not seen.
 *
 * @param use - The source's address and what this use looks for.
 * @returns The hash, 64 characters of 0-9 and a-f.
 *
 * @example
 * ```ts
 * useReviewHash({ url: 'https://example.org/a', lookFor: 'the table' }) === useReviewHash({ url: 'https://example.org/a', lookFor: 'the table' }) // => true
 * ```
 */
export function useReviewHash(use: {
  readonly url: string
  readonly lookFor: string
}): string {
  return hashOf([use.url, use.lookFor])
}

/**
 * Gives the hash of what the owner's review of a variant vouches for: its own text (every key of its file but the
 * status, the hash itself and its position among the entry's variants) and the code of its own specimen. What its
 * specimen shares with others (the fake application, the sample data) is no part of it.
 *
 * The review helper records it as it marks a variant checked; the catalog compares it with the variant as it stands,
 * and a variant that no longer matches counts as a draft.
 *
 * @param variant - The variant file's JSON value (its keys and values), and the text of its specimen's own file, empty
 * for a variant that has none.
 * @returns The hash, 64 characters of 0-9 and a-f.
 *
 * @example
 * ```ts
 * variantReviewHash({ data: { id: 'drawer--push', prompt: 'Open …' }, code: 'export default function Push() {}' })
 * // => 'a3…' (64 characters)
 * ```
 */
export function variantReviewHash(variant: {
  readonly data: unknown
  readonly code: string
}): string {
  // A file that holds no keys and values has no text of its own (its schema refuses it elsewhere)
  const ownKeys =
    typeof variant.data === 'object' && variant.data !== null
      ? Object.entries(variant.data)
      : []
  const ownText = ownKeys
    .filter(([key]) => !KEYS_OUTSIDE_A_REVIEW.includes(key))
    .toSorted(([first], [second]) => first.localeCompare(second, 'en'))
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
  return hashOf([...ownText, variant.code])
}
