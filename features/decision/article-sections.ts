import type { ArticleLayout } from './article-layouts.ts'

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
 * with (Read, Used for). The checks stand once, on the first screen.
 *
 * `DecisionPage.astro` calls it with the article it rendered.
 *
 * @param articleHtml - The article's HTML.
 * @returns The page's sections, in reading order.
 *
 * @example
 * ```ts
 * decisionContents('<p>No heading.</p>').map((section) => section.id) // => ['read', 'used-for']
 * ```
 */
export function decisionContents(articleHtml: string): PageSection[] {
  return [...articleSectionsOf(articleHtml), ...CLOSING_SECTIONS]
}

/**
 * Folds each second-level section of a rendered article under its heading: the section, from its heading to the next
 * one or the end, becomes a native disclosure (`<details>`), closed, whose `<summary>` holds the heading. The heading
 * keeps its id and its words and loses Blume's link to itself, which would be a control inside the summary's control.
 * What comes before the first heading stays open, as the article's opening words.
 *
 * {@link readingOf} calls it for the folded layout of a page decision.
 *
 * @param articleHtml - The article's HTML.
 * @returns The article with its sections folded; the same HTML when it has no second-level heading with an id.
 *
 * @example
 * ```ts
 * foldedSectionsOf('<p>Intro.</p><h2 id="a"><a href="#a">A</a></h2><p>Text.</p>')
 * // => '<p>Intro.</p><details class="decision-fold"><summary><h2 id="a">A</h2></summary><p>Text.</p></details>'
 * ```
 */
export function foldedSectionsOf(articleHtml: string): string {
  const headings = [...articleHtml.matchAll(SECOND_LEVEL_HEADING)]
  const firstHeading = headings[0]
  // An article with no heading to fold under stays as it is
  if (firstHeading === undefined) {
    return articleHtml
  }
  const folds = headings.map((heading, index) => {
    const bodyStart = heading.index + heading[0].length
    const bodyEnd = headings[index + 1]?.index ?? articleHtml.length
    const titleHtml = (heading.groups?.content ?? '').replace(TAG, '').trim()
    return `<details class="decision-fold"><summary><h2 id="${heading.groups?.id ?? ''}">${titleHtml}</h2></summary>${articleHtml.slice(bodyStart, bodyEnd)}</details>`
  })
  return `${articleHtml.slice(0, firstHeading.index)}${folds.join('')}`
}

/** What the reading part of a decision page shows: the article, and the contents beside it (none when it has none). */
interface Reading {
  readonly articleHtml: string
  readonly contents: readonly PageSection[]
}

/** How each layout sets the reading part from the article Blume rendered. */
const READINGS: Readonly<
  Record<ArticleLayout, (articleHtml: string) => Reading>
> = {
  'contents-beside': (articleHtml) => ({
    articleHtml,
    contents: decisionContents(articleHtml),
  }),
  'sections-folded': (articleHtml) => ({
    articleHtml: foldedSectionsOf(articleHtml),
    contents: [],
  }),
}

/**
 * Sets the reading part of a decision page in its layout: the article as Blume rendered it with the contents beside it,
 * or the article with its sections folded and no contents.
 *
 * `DecisionPage.astro` calls it with the layout its view names and the article it rendered.
 *
 * @param layout - How the page sets its article.
 * @param articleHtml - The article's HTML.
 * @returns The article to show, and the contents' links (none for the folded layout).
 *
 * @example
 * ```ts
 * readingOf('sections-folded', '<p>No heading.</p>') // => { articleHtml: '<p>No heading.</p>', contents: [] }
 * ```
 */
export function readingOf(layout: ArticleLayout, articleHtml: string): Reading {
  return READINGS[layout](articleHtml)
}
