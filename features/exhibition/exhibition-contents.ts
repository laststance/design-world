import { articleSectionsOf } from '../decision/article-sections.ts'

/** One pill of an exhibition's row of sections: the id its heading has, and the heading's words. */
interface ExhibitionSection {
  readonly id: string
  readonly titleHtml: string
}

/** The parts every exhibition page ends with, after its article, in their order. */
const CLOSING_SECTIONS: readonly ExhibitionSection[] = [
  { id: 'in-the-atlas', titleHtml: 'In the Atlas' },
  { id: 'read', titleHtml: 'Read' },
]

/**
 * Lists what the row of pills at the head of an exhibition's page links: the sections of its article, then the parts
 * every exhibition ends with (In the Atlas, Read). The page reads the sections from the article as it was rendered, so
 * that a pill never names an id the article does not have.
 *
 * `ExhibitionPage.astro` calls it with the article it rendered.
 *
 * @param articleHtml - The article's HTML.
 * @returns The page's sections, in reading order.
 *
 * @example
 * ```ts
 * exhibitionContents('<h2 id="layers">Layers</h2>').map((section) => section.id) // => ['layers', 'in-the-atlas', 'read']
 * ```
 */
export function exhibitionContents(articleHtml: string): ExhibitionSection[] {
  return [...articleSectionsOf(articleHtml), ...CLOSING_SECTIONS]
}
