/** One part of a decision page as its contents list it: the id its heading has, and the heading's words. */
interface PageSection {
  readonly id: string
  /**
   * The heading's words as HTML text: without its tags, with the character references it was written with, so that a
   * page writes them out as they are.
   */
  readonly titleHtml: string
}

/** A second-level heading of a rendered article that has an id, with what it holds. */
const SECOND_LEVEL_HEADING =
  /<h2\b[^>]*\bid="(?<id>[^"]+)"[^>]*>(?<content>[\s\S]*?)<\/h2>/gu

/** A tag: a heading's words are read without the link and the emphasis around them. */
const TAG = /<[^>]+>/gu

/** The parts every decision page ends with, after its article, in their order. */
const CLOSING_SECTIONS: readonly PageSection[] = [
  { id: 'read', titleHtml: 'Read' },
  { id: 'used-for', titleHtml: 'Used for' },
  { id: 'check', titleHtml: 'Check' },
]

/**
 * Lists the sections of a rendered article: its second-level headings, by the ids Blume gave them. The page reads
 * them from the article as it was rendered, so that a link of the contents never names an id the article does not
 * have.
 *
 * {@link decisionContents} calls it with the article a decision page renders.
 *
 * @param articleHtml - The article's HTML.
 * @returns The sections, in the article's order; a heading without an id is none.
 *
 * @example
 * ```ts
 * articleSectionsOf('<h2 id="over-the-page"><a href="#over-the-page">Over the page</a></h2><p>…</p>')
 * // => [{ id: 'over-the-page', titleHtml: 'Over the page' }]
 * ```
 */
export function articleSectionsOf(articleHtml: string): PageSection[] {
  return [...articleHtml.matchAll(SECOND_LEVEL_HEADING)].map(({ groups }) => ({
    id: groups?.id ?? '',
    titleHtml: (groups?.content ?? '').replace(TAG, '').trim(),
  }))
}

/**
 * Lists what the contents of a decision page link: the sections of its article, then the parts every decision ends
 * with (Read, Used for, Check).
 *
 * `DecisionPage.astro` calls it with the article it rendered.
 *
 * @param articleHtml - The article's HTML.
 * @returns The page's sections, in reading order.
 *
 * @example
 * ```ts
 * decisionContents('<p>No heading.</p>').map((section) => section.id) // => ['read', 'used-for', 'check']
 * ```
 */
export function decisionContents(articleHtml: string): PageSection[] {
  return [...articleSectionsOf(articleHtml), ...CLOSING_SECTIONS]
}
