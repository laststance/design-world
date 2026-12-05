import type { ReactElement } from 'react'

import {
  MARK_CLASS,
  MARKED_TAG_CLASS,
  NOTICE_CLASS,
  RESULT_CLASS,
  RESULTS_CLASS,
  RESULT_META_CLASS,
  SKELETON_CLASS,
  STILL_SKELETON_CLASS,
  TAG_CLASS,
} from './class-names.ts'
import { LANGUAGES } from './filter-fields.ts'
import type { Query } from './filter-form.ts'
import { highlightText, matchCountOf } from './match-posts.ts'
import { POSTS } from './posts.ts'
import type { Post } from './posts.ts'
import type { SearchPhase } from './search-state.ts'

/** The sentence of the results area while no filter is applied. */
const REST_TEXT = `Fill a field or edit the query line to search ${String(POSTS.length)} posts.`

/** The sentence of the results area when no post matches. */
export const NO_RESULTS_TEXT =
  'No post matches these filters. Remove a filter above, or press Clear all.'

/** What {@link LoadingRows} draws. */
interface LoadingRowsProps {
  /** Whether the bars are held still, as in the state key, and not pulsing, as while a search is on its way. */
  readonly isStill?: boolean
}

/**
 * The results area while a search is on its way: three pale bars that pulse for a reader who allows motion, and the
 * words that say what is happening. The words are not a live region: the sentence of the live region comes once the
 * search has settled.
 *
 * The specimen draws it in the results area, and the state key draws it again, held still, as the sample of loading.
 *
 * @param props - Whether the bars are held still.
 * @returns The loading state.
 *
 * @example
 * ```tsx
 * <LoadingRows isStill />
 * ```
 */
export function LoadingRows({
  isStill = false,
}: LoadingRowsProps): ReactElement {
  const barClass = isStill ? STILL_SKELETON_CLASS : SKELETON_CLASS
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-neutral-300">
        Searching {POSTS.length} posts…
      </p>
      <div aria-hidden="true" className={barClass} />
      <div aria-hidden="true" className={barClass} />
      <div aria-hidden="true" className={barClass} />
    </div>
  )
}

/**
 * The results area when nothing is applied, and when nothing matches: one dashed box with the sentence.
 *
 * @param props - The sentence.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <Notice text="No post matches these filters." />
 * ```
 */
export function Notice({ text }: { readonly text: string }): ReactElement {
  return <p className={NOTICE_CLASS}>{text}</p>
}

/** What {@link ResultItem} draws. */
interface ResultItemProps {
  /** The post. */
  readonly post: Post
  /** The query whose words are marked. */
  readonly query: Query
}

/**
 * One result: who wrote the post, when, in which language and to whom, its words with the found ones marked, its tags
 * (a tag the query asked for is marked too), its counts and how many words of it were found.
 *
 * @param props - The post and the query.
 * @returns The list item.
 */
function ResultItem({ post, query }: ResultItemProps): ReactElement {
  const segments = highlightText(post.text, query)
  const matches = matchCountOf(segments)
  const language = LANGUAGES.find(({ code }) => code === post.language)
  return (
    <li className={RESULT_CLASS} data-post-id={post.id}>
      <p className={RESULT_META_CLASS}>
        <span className="font-semibold text-neutral-100">@{post.author}</span>
        {' · '}
        <time dateTime={post.day}>{post.day}</time>
        {' · '}
        {language?.name}
        {post.replyTo === null ? null : ` · replying to @${post.replyTo}`}
        {post.mentions.length === 0
          ? null
          : ` · mentions ${post.mentions.map((name) => `@${name}`).join(', ')}`}
      </p>
      <p className="mt-1 text-sm text-neutral-50" lang={post.language}>
        {segments.map((segment, index) =>
          segment.isMatch ? (
            <mark
              className={MARK_CLASS}
              key={`${String(index)}-${segment.text}`}
            >
              {segment.text}
            </mark>
          ) : (
            segment.text
          ),
        )}
      </p>
      <p className="mt-2 flex flex-wrap gap-1">
        {post.tags.map((tag) =>
          query.tags.some((asked) => asked.toLowerCase() === tag) ? (
            <mark className={MARKED_TAG_CLASS} key={tag}>
              #{tag}
            </mark>
          ) : (
            <span className={TAG_CLASS} key={tag}>
              #{tag}
            </span>
          ),
        )}
      </p>
      <p className={`mt-2 ${RESULT_META_CLASS}`}>
        {post.replies} replies · {post.likes} likes · {post.shares} shares
        {matches === 0
          ? null
          : ` · ${String(matches)} ${matches === 1 ? 'word' : 'words'} marked`}
      </p>
    </li>
  )
}

/** What {@link SearchResults} draws. */
interface SearchResultsProps {
  /** Whether the results stand beside the form: they keep their place there and scroll on their own, so that they take the keyboard. */
  readonly isSideBySide: boolean
  /** The results area's state. */
  readonly phase: SearchPhase
  /** The posts to list. */
  readonly posts: readonly Post[]
  /** The query whose words are marked. */
  readonly query: Query
}

/**
 * The results area: a heading, and below it what the phase calls for. A rest says nothing is applied, a search on its
 * way shows the loading bars, a search that found nothing says so and what to do, and a search that found posts lists
 * them, newest first, with the found words marked. The area is `aria-busy` while it loads. Beside the form it keeps its
 * place while the form scrolls, so that a change low in the form shows its effect, and it is a stop of the keyboard
 * there, because it scrolls.
 *
 * The specimen draws it beside the form.
 *
 * @param props - The phase, the posts and the query.
 * @returns The results section.
 *
 * @example
 * ```tsx
 * <SearchResults phase="results" posts={posts} query={query} />
 * ```
 */
export function SearchResults({
  isSideBySide,
  phase,
  posts,
  query,
}: SearchResultsProps): ReactElement {
  return (
    <section
      aria-busy={phase === 'loading'}
      aria-labelledby="results-heading"
      className={RESULTS_CLASS}
      tabIndex={isSideBySide ? 0 : undefined}
    >
      <h2
        className="text-base font-semibold text-neutral-50"
        id="results-heading"
      >
        Results
      </h2>
      {phase === 'rest' ? <Notice text={REST_TEXT} /> : null}
      {phase === 'loading' ? <LoadingRows /> : null}
      {phase === 'none' ? <Notice text={NO_RESULTS_TEXT} /> : null}
      {phase === 'results' ? (
        <ol className="flex flex-col gap-3">
          {posts.map((post) => (
            <ResultItem key={post.id} post={post} query={query} />
          ))}
        </ol>
      ) : null}
    </section>
  )
}
