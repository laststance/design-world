import type { KeyboardEvent, ReactElement } from 'react'

import {
  ARTICLE_ATTRIBUTES_CLASS,
  ARTICLE_CLASS,
  ARTICLE_SUMMARY_CLASS,
  ARTICLE_TITLE_CLASS,
} from './class-names.ts'
import type { Article } from './feed-model.ts'

/** What {@link ArticleCard} draws and reports to. */
interface ArticleCardProps {
  /** The article to draw. */
  readonly article: Article
  /** The place of the article in the feed, from 0. */
  readonly index: number
  /** What `aria-setsize` says: -1 while more can load, else how many articles there are. */
  readonly setSize: number
  /** Called when the article takes the focus. */
  readonly onFocused: (index: number) => void
  /** Called when the article gives up the focus. */
  readonly onBlurred: () => void
  /** Called for each key pressed on the article. */
  readonly onKey: (event: KeyboardEvent<HTMLElement>, index: number) => void
}

/**
 * One article of the feed: a card with a title and its first lines that takes the focus, so that Page Down and Page Up
 * can land on it and a screen reader reads it as an article. It carries its position (`aria-posinset`) and the size of
 * the feed (`aria-setsize`), and names itself by its title and describes itself by its lines. The two attributes are also
 * written under the text, so that a reader who sees the page sees what a screen reader is given.
 *
 * The specimen draws one for each loaded article, inside the element with the feed role.
 *
 * @param props - The article, its place, the size of the feed and the three handlers.
 * @returns The article.
 *
 * @example
 * ```tsx
 * <ArticleCard article={ARTICLES[0]} index={0} onBlurred={blur} onFocused={focus} onKey={key} setSize={-1} />
 * ```
 */
export function ArticleCard({
  article,
  index,
  setSize,
  onFocused,
  onBlurred,
  onKey,
}: ArticleCardProps): ReactElement {
  const position = index + 1
  return (
    <article
      aria-describedby={`${article.id}-summary`}
      aria-labelledby={`${article.id}-title`}
      aria-posinset={position}
      aria-setsize={setSize}
      className={ARTICLE_CLASS}
      id={`article-${article.id}`}
      onBlur={onBlurred}
      onFocus={() => {
        onFocused(index)
      }}
      onKeyDown={(event) => {
        onKey(event, index)
      }}
      tabIndex={0}
    >
      <h3 className={ARTICLE_TITLE_CLASS} id={`${article.id}-title`}>
        {article.title}
      </h3>
      <p className={ARTICLE_SUMMARY_CLASS} id={`${article.id}-summary`}>
        {article.summary}
      </p>
      {/* Each attribute is one token of code: a line breaks between the two and never inside one (DESIGN.md, "A code
          token stays whole on its line": "aria-setsize="" broke at its hyphen in the stage's 342px window) */}
      <p aria-hidden="true" className={ARTICLE_ATTRIBUTES_CLASS}>
        <span className="whitespace-nowrap">
          aria-posinset=&quot;{position}&quot;
        </span>{' '}
        <span className="whitespace-nowrap">
          aria-setsize=&quot;{setSize}&quot;
        </span>
      </p>
    </article>
  )
}
