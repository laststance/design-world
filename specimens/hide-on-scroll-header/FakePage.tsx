import type { ReactElement } from 'react'

import type { Article, SectionName } from './articles.ts'
import {
  ARTICLE_CLASS,
  ARTICLE_SUMMARY_CLASS,
  ARTICLE_TITLE_CLASS,
  NO_ARTICLES_CLASS,
  PAGE_BODY_CLASS,
  PAGE_END_CLASS,
  PAGE_TITLE_CLASS,
} from './class-names.ts'

/** What {@link FakePage} draws. */
interface FakePageProps {
  /** The section the page shows, which is its title. */
  readonly section: SectionName
  /** The articles to list, already filtered by the search. */
  readonly articles: readonly Article[]
}

/**
 * The content of the made-up page under the header: the section's title, one card for each article and a line that says
 * where the page ends. A search that matches nothing says so in words, so that the page is never an empty box.
 *
 * The specimen draws it after the header, inside the scroll container.
 *
 * @param props - The section and the articles.
 * @returns The page's body.
 *
 * @example
 * ```tsx
 * <FakePage articles={ARTICLES} section="Front page" />
 * ```
 */
export function FakePage({ section, articles }: FakePageProps): ReactElement {
  return (
    <div className={PAGE_BODY_CLASS}>
      <h2 className={PAGE_TITLE_CLASS} data-page-title="">
        {section}
      </h2>
      {articles.length === 0 ? (
        <p className={NO_ARTICLES_CLASS}>No articles match your search.</p>
      ) : (
        articles.map((article) => (
          <article className={ARTICLE_CLASS} key={article.id}>
            <h3 className={ARTICLE_TITLE_CLASS}>{article.title}</h3>
            <p className={ARTICLE_SUMMARY_CLASS}>{article.summary}</p>
          </article>
        ))
      )}
      <p className={PAGE_END_CLASS}>End of the page</p>
    </div>
  )
}
