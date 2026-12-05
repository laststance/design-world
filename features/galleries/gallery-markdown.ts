import type { ComponentMarkdownContext } from 'blume'

import {
  absoluteAddress,
  loadCatalog,
  partsOf,
  pickTitled,
  shownGalleries,
  shownPicks,
  siteOf,
} from '../../lib/catalog.ts'
import type { Catalog, GalleryPick } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import { NOTHING_PUBLISHED } from '../indexes/index-lists.ts'

import { CHOOSE_A_PICK, OPEN_A_GALLERY } from './gallery-lists.ts'

/**
 * Writes the Galleries page's list of galleries as Markdown, as the page shows it: the words that say each link leaves
 * the site, then each gallery linked with what it holds, the site it is on, what it is good for and when to open it;
 * or the empty state alone.
 *
 * {@link galleryRowsMarkdown} calls it for the Galleries page's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @returns The words and a Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * galleryListMarkdown(catalog).split('\n')[2]
 * // => '- [Mobbin](https://mobbin.com/) (Screens and flows of shipped apps, mobbin.com). Good for: …. Open it when: ….'
 * ```
 */
export function galleryListMarkdown(catalog: Catalog): string {
  const galleries = shownGalleries(catalog)
  // A page that lists no gallery says what the page says: nothing is published yet
  if (galleries.length === 0) {
    return NOTHING_PUBLISHED
  }
  const list = galleries
    .map(
      (gallery) =>
        `- ${markdownLink(gallery.name, gallery.url)} (${gallery.kind}, ${siteOf(gallery.url)}). Good for: ${gallery.goodFor} Open it when: ${gallery.openWhen}`,
    )
    .join('\n')
  return `${OPEN_A_GALLERY}\n\n${list}`
}

/**
 * Writes the Galleries page's list of picks as Markdown, as the page shows it: the words that name the step the list
 * leads to, then each pick linked with its sentence; or the empty state alone.
 *
 * {@link pickRowsMarkdown} calls it for the Galleries page's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The words and a Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * pickListMarkdown(catalog).split('\n')[2]
 * // => '- [Bento layouts on a phone](/galleries/picks/bento-layouts-on-a-phone): Grids of tiles of different sizes, and what they become in one column.'
 * ```
 */
export function pickListMarkdown(catalog: Catalog, siteUrl?: string): string {
  const picks = shownPicks(catalog)
  // A page that holds no pick says what the page says: nothing is published yet
  if (picks.length === 0) {
    return NOTHING_PUBLISHED
  }
  const list = picks
    .map(
      (pick) =>
        `- ${markdownLink(pick.title, absoluteAddress(pick.address, siteUrl))}: ${pick.description}`,
    )
    .join('\n')
  return `${CHOOSE_A_PICK}\n\n${list}`
}

/**
 * Writes the Markdown copy of a pick page: the pick in one sentence, what to look for, where to look (each address
 * with its gallery and what to look at there) and the entries of the Atlas that carry the names of the screen's parts.
 * It holds no component tag, so an agent reads it as plain Markdown, and its addresses are absolute once the site has a
 * base address.
 *
 * {@link pickPageMarkdown} calls it for the `.md` copy Blume writes beside the page (and for `llms-full.txt` and the
 * search index); tests call it with a catalog of plain objects.
 *
 * @param catalog - The catalog.
 * @param pick - The pick.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown that replaces `<PickPage />` in the copy.
 *
 * @example
 * ```ts
 * pickMarkdown(catalog, pick).split('\n')[0] // => 'Rows and columns the reader scans, sorts, filters and acts on.'
 * ```
 */
export function pickMarkdown(
  catalog: Catalog,
  pick: GalleryPick,
  siteUrl?: string,
): string {
  const blocks: string[] = [
    pick.description,
    '## Look for',
    pick.lookFor.map((item) => `- **${item.title}.** ${item.text}`).join('\n'),
    '## Where to look',
    pick.findIn
      .map(
        (place) =>
          `- ${markdownLink(place.title, place.url)} (${place.galleryName}, Gallery). Look for: ${place.lookFor}`,
      )
      .join('\n'),
  ]
  const parts = partsOf(catalog, pick)
  // The parts appear only while an entry carries a name of them
  if (parts.length > 0) {
    blocks.push(
      '## In the Atlas',
      parts
        .map(
          (entry) =>
            `- ${markdownLink(entry.title, absoluteAddress(entry.address, siteUrl))}: ${entry.definition}`,
        )
        .join('\n'),
    )
  }
  return blocks.join('\n\n')
}

/**
 * Blume's serializer for `<GalleryRows />`, the Galleries page's list of galleries: the list as Markdown, so that the
 * page's `.md` copy holds no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the page's
 * agent-facing Markdown.
 *
 * @returns The words and the list (see {@link galleryListMarkdown}).
 *
 * @example
 * ```ts
 * galleryRowsMarkdown().startsWith('Each link leaves this site.') // => true
 * ```
 */
export function galleryRowsMarkdown(): string {
  return galleryListMarkdown(loadCatalog())
}

/**
 * Blume's serializer for `<PickRows />`, the Galleries page's list of picks.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @returns The words and the list (see {@link pickListMarkdown}).
 *
 * @example
 * ```ts
 * pickRowsMarkdown().startsWith('Choose a kind of screen') // => true
 * ```
 */
export function pickRowsMarkdown(): string {
  return pickListMarkdown(loadCatalog(), siteUrlFrom(process.env))
}

/**
 * Blume's serializer for `<PickPage />`: it turns the tag into the pick's Markdown, so that the `.md` copy of a pick
 * page, `llms-full.txt` and the search index carry the pick instead of a component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the agent-facing
 * Markdown of each page holding the tag. Blume hands a serializer the page's frontmatter, not its file, so the pick is
 * found by its title, which no other pick has.
 *
 * @param context - What Blume hands a serializer; only the page's frontmatter is read.
 * @returns The pick's Markdown (see {@link pickMarkdown}).
 * @throws When the page's title is no pick's: the tag was put on a page that is no pick.
 *
 * @example
 * ```ts
 * pickPageMarkdown({ frontmatter: { title: 'Data tables' } }) // => 'Rows and columns the reader scans, …'
 * ```
 */
export function pickPageMarkdown(
  context: Pick<ComponentMarkdownContext, 'frontmatter'>,
): string {
  const catalog = loadCatalog()
  const { title } = context.frontmatter
  const pick =
    typeof title === 'string' ? pickTitled(catalog, title) : undefined
  // The tag belongs on pick pages only; anywhere else the copy would be wrong
  if (!pick) {
    throw new Error(
      `<PickPage /> is on a page titled ${JSON.stringify(title)}, which is no pick. It belongs in the files under content/galleries/picks/ with type: pick.`,
    )
  }
  return pickMarkdown(catalog, pick, siteUrlFrom(process.env))
}
