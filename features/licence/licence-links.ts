import { markdownLink } from '../../lib/markdown.ts'
import { REPOSITORY_URL } from '../../lib/site.ts'
import { MEANING_LICENCE_FILE_NAME } from '../search-meaning/meaning-licence.ts'

/** One link of the licence page: its words, where it leads, and the line under it. */
interface LicenceLink {
  readonly title: string
  readonly address: string
  readonly note: string
  /** Whether the link leads to a file (plain text) that the client router must not try to swap in. */
  readonly isFile?: boolean
}

/**
 * The links of the licence page: each licence in short and in full, and where to report a picture that is not the
 * site's. They stand as rows of their own under the page's text, since a link inside a sentence is no 44px target on a
 * touch screen.
 *
 * {@link licenceLinkRows} hands them to the page's list and {@link licenceLinksMarkdown} writes them for its Markdown
 * copy; `licence.test.ts` at the root keeps the licence files they name in step with them.
 */
export const LICENCE_LINKS: readonly LicenceLink[] = [
  {
    title: 'CC BY 4.0, in short',
    address: 'https://creativecommons.org/licenses/by/4.0/',
    note: 'What the licence of the text lets you do, at creativecommons.org',
  },
  {
    title: 'CC BY 4.0, in full',
    address: `${REPOSITORY_URL}/blob/main/LICENSE-CONTENT`,
    note: 'The licence of the text, as the repository holds it in LICENSE-CONTENT',
  },
  {
    title: 'MIT licence',
    address: `${REPOSITORY_URL}/blob/main/LICENSE`,
    note: 'The licence of the code, as the repository holds it in LICENSE',
  },
  {
    title: "Notices of the search's models",
    address: `/${MEANING_LICENCE_FILE_NAME}`,
    note: "The MIT notices of the models the search's two tables are cut from, and the corpus and datasets their cards name, as plain text",
    isFile: true,
  },
  {
    title: 'Report a picture that is not ours',
    address: `${REPOSITORY_URL}/issues/new`,
    note: 'A new issue on GitHub',
  },
]

/**
 * Gives the licence page's links as the rows its list lays out: each link with its line, and no name shared with the
 * title of another page, since each leads out of the site.
 *
 * `LicenceLinks.astro` calls it while the licence page renders at build time.
 *
 * @returns The rows, in the order of {@link LICENCE_LINKS}.
 *
 * @example
 * ```ts
 * licenceLinkRows()[2]
 * // => { title: 'MIT licence', address: 'https://github.com/laststance/design-world/blob/main/LICENSE',
 * //      note: 'The licence of the code, as the repository holds it in LICENSE', titleStyle: '' }
 * ```
 */
export function licenceLinkRows(): (LicenceLink & {
  readonly titleStyle: ''
})[] {
  return LICENCE_LINKS.map((link) => ({ ...link, titleStyle: '' }))
}

/**
 * Writes the licence page's links as a Markdown list, so that the page's Markdown copy carries the links and no
 * component tag.
 *
 * Blume calls it as the serializer of the {@link LicenceLinks} tag (`agents.markdownComponents` in `blume.config.ts`) for
 * `licence.md`, `llms-full.txt` and the search index.
 *
 * @returns One line for each link: `- [title](address): note`.
 *
 * @example
 * ```ts
 * licenceLinksMarkdown().split('\n')[3]
 * // => '- [Report a picture that is not ours](https://github.com/laststance/design-world/issues/new): A new issue on GitHub'
 * ```
 */
export function licenceLinksMarkdown(): string {
  return LICENCE_LINKS.map(
    (link) => `- ${markdownLink(link.title, link.address)}: ${link.note}`,
  ).join('\n')
}
