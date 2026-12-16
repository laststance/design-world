import { countWords } from '../../lib/count-words.ts'

import type { Query } from './filter-form.ts'
import type { Post } from './posts.ts'

/** A piece of a post's text: its words, and whether the search found them. */
interface Segment {
  /** The words of the piece. */
  readonly text: string
  /** Whether the search matched them, which the page marks. */
  readonly isMatch: boolean
}

/** A character that makes a Latin word longer: a match must not start or end inside one. Japanese has no such edge. */
const WORD_CHARACTER = '[\\p{Script=Latin}\\p{N}_]'

/**
 * Builds the pattern that finds a word or a phrase as a whole: not inside a longer Latin word, spaces of a phrase
 * standing for any run of spaces. Japanese text has no spaces to break at, so a Japanese word matches where it stands.
 *
 * @param term - A word or a phrase.
 * @returns The pattern's source, for the flags `iu`.
 *
 * @example
 * ```ts
 * new RegExp(termPattern('focus ring'), 'iu').test('The Focus  Ring is on') // => true
 * ```
 */
function termPattern(term: string): string {
  const escaped = term.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)
  return `(?<!${WORD_CHARACTER})${escaped.replaceAll(' ', String.raw`\s+`)}(?!${WORD_CHARACTER})`
}

/**
 * Tells whether a post's text holds a word or a phrase, whatever the letter case.
 *
 * @param post - A post.
 * @param term - A word or a phrase.
 * @returns Whether the text holds it as a whole.
 */
function holds(post: Post, term: string): boolean {
  return new RegExp(termPattern(term), 'iu').test(post.text)
}

/**
 * Tells whether two names are the same account or tag, whatever the letter case.
 *
 * @param left - A name.
 * @param right - Another.
 * @returns Whether they are one.
 */
function sameName(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase()
}

/**
 * Tells whether a post's text satisfies the query's words: all of them, the phrase, one of the others, none of the
 * left-out words.
 *
 * @param post - A post.
 * @param query - A query.
 * @returns Whether the words are satisfied.
 */
function matchesWords(post: Post, query: Query): boolean {
  return (
    query.all.every((word) => holds(post, word)) &&
    (query.phrase === '' || holds(post, query.phrase)) &&
    (query.any.length === 0 || query.any.some((word) => holds(post, word))) &&
    query.none.every((word) => !holds(post, word))
  )
}

/**
 * Tells whether a post satisfies the query's tags, language and accounts.
 *
 * @param post - A post.
 * @param query - A query.
 * @returns Whether they are satisfied.
 */
function matchesPeopleAndTags(post: Post, query: Query): boolean {
  return (
    query.tags.every((tag) => post.tags.some((own) => sameName(own, tag))) &&
    (query.language === '' || post.language === query.language) &&
    (query.from === '' || sameName(post.author, query.from)) &&
    (query.to === '' ||
      (post.replyTo !== null && sameName(post.replyTo, query.to))) &&
    (query.mentioning === '' ||
      post.mentions.some((own) => sameName(own, query.mentioning)))
  )
}

/**
 * Tells whether a post satisfies the query's minimum counts and its days, both ends counted in.
 *
 * @param post - A post.
 * @param query - A query.
 * @returns Whether they are satisfied.
 */
function matchesCountsAndDays(post: Post, query: Query): boolean {
  return (
    post.replies >= (query.minReplies ?? 0) &&
    post.likes >= (query.minLikes ?? 0) &&
    post.shares >= (query.minShares ?? 0) &&
    // The ISO form of a day sorts as the days do, so a text comparison orders them
    (query.since === '' || post.day >= query.since) &&
    (query.until === '' || post.day <= query.until)
  )
}

/**
 * Runs a query against the board: the posts that satisfy every part of it, newest first.
 *
 * The specimen calls it once a search has settled. An empty query matches every post, but the page does not search
 * for one.
 *
 * @param posts - The board.
 * @param query - The query.
 * @returns The matching posts, the newest day first and, on one day, by id.
 *
 * @example
 * ```ts
 * searchPosts(POSTS, { ...EMPTY_QUERY, from: 'ana', since: '2026-10-01' }).map((post) => post.id) // => ['p03']
 * ```
 */
export function searchPosts(posts: readonly Post[], query: Query): Post[] {
  return posts
    .filter(
      (post) =>
        matchesWords(post, query) &&
        matchesPeopleAndTags(post, query) &&
        matchesCountsAndDays(post, query),
    )
    .toSorted(
      (left, right) =>
        right.day.localeCompare(left.day) || left.id.localeCompare(right.id),
    )
}

/**
 * Cuts a post's text into the pieces the search found and the pieces between them, so that the page can mark the
 * found ones. The words searched for are the all words, the phrase and the any words; the left-out words mark nothing.
 *
 * @param text - A post's text.
 * @param query - The query.
 * @returns The pieces, in order, which join back into the text.
 *
 * @example
 * ```ts
 * highlightText('The focus ring is on', { ...EMPTY_QUERY, phrase: 'focus ring' })
 * // => [{ text: 'The ', isMatch: false }, { text: 'focus ring', isMatch: true }, { text: ' is on', isMatch: false }]
 * ```
 */
export function highlightText(text: string, query: Query): Segment[] {
  const terms = [
    ...query.all,
    ...(query.phrase === '' ? [] : [query.phrase]),
    ...query.any,
  ]
  // Without a word to find, the text is one piece
  if (terms.length === 0) {
    return [{ text, isMatch: false }]
  }
  // The longest first, so that a phrase wins over a word inside it
  const pattern = terms
    .toSorted((left, right) => right.length - left.length)
    .map(termPattern)
    .join('|')
  const segments: Segment[] = []
  let end = 0
  // Each match, in the order it stands in the text
  for (const match of text.matchAll(new RegExp(pattern, 'giu'))) {
    // The words between the last match and this one
    if (match.index > end) {
      segments.push({ text: text.slice(end, match.index), isMatch: false })
    }
    segments.push({ text: match[0], isMatch: true })
    end = match.index + match[0].length
  }
  // The words after the last match
  if (end < text.length) {
    segments.push({ text: text.slice(end), isMatch: false })
  }
  return segments
}

/**
 * Counts the pieces of a text that the search found.
 *
 * @param segments - The text's pieces from {@link highlightText}.
 * @returns How many are matches.
 *
 * @example
 * ```ts
 * matchCountOf(highlightText('design design', { ...EMPTY_QUERY, all: ['design'] })) // => 2
 * ```
 */
export function matchCountOf(segments: readonly Segment[]): number {
  return segments.filter((segment) => segment.isMatch).length
}

/**
 * Writes the line under a result: its replies, likes and shares, and how many of its words the search marked, each
 * count with its noun in the singular at one (#1032: a post said "1 replies" and "1 shares").
 *
 * The result row of `SearchResults.tsx` calls it for each post it draws.
 *
 * @param post - The post's counts.
 * @param marked - How many of its words the search marked ({@link matchCountOf}).
 * @returns The counts, parted by a middle dot: the marked words last, and only when the search marked some.
 *
 * @example
 * ```ts
 * resultCountsLine({ replies: 1, likes: 18, shares: 2 }, 0) // => '1 reply · 18 likes · 2 shares'
 * resultCountsLine({ replies: 2, likes: 9, shares: 1 }, 1) // => '2 replies · 9 likes · 1 share · 1 word marked'
 * ```
 */
export function resultCountsLine(
  post: Pick<Post, 'replies' | 'likes' | 'shares'>,
  marked: number,
): string {
  const counts = [
    countWords(post.replies, 'reply', 'replies'),
    countWords(post.likes, 'like', 'likes'),
    countWords(post.shares, 'share', 'shares'),
  ]
  // A post with no marked word says nothing of marks
  return (
    marked === 0
      ? counts
      : [...counts, `${countWords(marked, 'word', 'words')} marked`]
  ).join(' · ')
}
