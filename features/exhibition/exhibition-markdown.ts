import type { ComponentMarkdownContext } from 'blume'

import {
  absoluteAddress,
  entriesOfExhibition,
  exhibitionTitled,
  loadCatalog,
} from '../../lib/catalog.ts'
import type { Catalog, Exhibition } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { EXHIBITION_KIND_LABELS } from '../../lib/schemas.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import { NOTHING_PUBLISHED } from '../indexes/index-lists.ts'

import { exhibitionsIndexView, publishedLabel } from './exhibition-view.ts'
import type { ExhibitionTile } from './exhibition-view.ts'

/**
 * Finds the exhibition a serializer writes for. Blume hands a serializer the page's frontmatter, not its file, so the
 * exhibition is found by its title, which the catalog keeps unique among exhibitions.
 *
 * @param catalog - The catalog.
 * @param title - The page's title, from the frontmatter Blume hands over.
 * @param tag - The tag the serializer is for, for the message.
 * @returns The exhibition.
 * @throws When the page's title is no exhibition's: the tag belongs in an exhibition's file only.
 */
function exhibitionOfPage(
  catalog: Catalog,
  title: unknown,
  tag: string,
): Exhibition {
  const exhibition =
    typeof title === 'string' ? exhibitionTitled(catalog, title) : undefined
  // The tag belongs on an exhibition's page only; anywhere else the copy would be wrong
  if (!exhibition) {
    throw new Error(
      `<${tag}> is on a page titled ${JSON.stringify(title)}, which is no exhibition. It belongs in the files under content/exhibitions/ with type: exhibition.`,
    )
  }
  return exhibition
}

/**
 * Writes an exhibition as Markdown for the page's copy: the exhibition in one sentence, its kind and day, the article
 * as it is written (its pieces converted), the entries of the Atlas it touches with the way to each, and the sources
 * with what to look for in each.
 *
 * {@link exhibitionPageMarkdown} calls it while Blume writes an exhibition's Markdown copy.
 *
 * @param catalog - The catalog.
 * @param exhibition - The exhibition.
 * @param article - The exhibition's article as Markdown, its components converted.
 * @param siteUrl - The site's base address; without one the addresses stay root-relative.
 * @returns The Markdown, without the page's title.
 *
 * @example
 * ```ts
 * exhibitionMarkdown(catalog, waiting, 'Waiting is part of every product.').split('\n')[2]
 * // => 'Kind: Motion. Published Dec 5, 2026.'
 * ```
 */
export function exhibitionMarkdown(
  catalog: Catalog,
  exhibition: Exhibition,
  article: string,
  siteUrl?: string,
): string {
  const touched = entriesOfExhibition(catalog, exhibition).map(
    (entry) =>
      `- ${markdownLink(entry.title, absoluteAddress(entry.address, siteUrl))}: ${entry.definition}`,
  )
  const sources = exhibition.read.map(
    (source) =>
      `- ${markdownLink(source.title, source.url)} (${source.publisher}, ${source.kind}). Look for: ${source.lookFor}.`,
  )
  return [
    exhibition.description,
    `Kind: ${EXHIBITION_KIND_LABELS[exhibition.kind]}. Published ${publishedLabel(exhibition.published)}.`,
    article.trim(),
    '## In the Atlas',
    touched.join('\n'),
    '## Read',
    sources.join('\n'),
  ].join('\n\n')
}

/**
 * Writes one piece as Markdown for the article's copy: its title, what it shows and what to do with it. A piece runs
 * as a script on the page, so the copy says what it shows in words.
 *
 * {@link exhibitionPieceMarkdown} calls it for each `<ExhibitionPiece />` of an exhibition.
 *
 * @param exhibition - The exhibition the piece is part of.
 * @param pieceId - The id the tag names.
 * @returns The Markdown block.
 * @throws When the exhibition has no piece with that id.
 *
 * @example
 * ```ts
 * exhibitionPieceText(waiting, 'five-ways-to-wait--five').split('\n')[0] // => '### Five ways to wait, one at a time'
 * ```
 */
export function exhibitionPieceText(
  exhibition: Exhibition,
  pieceId: string,
): string {
  const piece = exhibition.pieces.find(({ id }) => id === pieceId)
  // An article may place only the pieces its frontmatter holds
  if (!piece) {
    throw new Error(
      `<ExhibitionPiece id="${pieceId}" /> is in ${exhibition.file}, which has no piece with that id under pieces.`,
    )
  }
  return [
    `### ${piece.title}`,
    `${piece.summary} The piece runs on the page as a script.`,
    `Try: ${piece.tryThis}`,
  ].join('\n\n')
}

/**
 * Writes the index of the exhibitions as Markdown, newest first, each linked with its kind, its day and its
 * number of pieces; or the empty state.
 *
 * {@link exhibitionsIndexMarkdown} calls it for the index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns A Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * exhibitionsList(catalog).split('\n')[0]
 * // => '- [Liquid Glass, taken apart layer by layer](/exhibitions/liquid-glass-layer-by-layer): Materials, Dec 5, 2026, 3 pieces'
 * ```
 */
export function exhibitionsList(catalog: Catalog, siteUrl?: string): string {
  const { lead, side, rest } = exhibitionsIndexView(catalog)
  const tiles: ExhibitionTile[] =
    lead === undefined ? [] : [lead, ...side, ...rest]
  // Without an exhibition the copy says what the page says: nothing is published yet
  if (tiles.length === 0) {
    return NOTHING_PUBLISHED
  }
  return tiles
    .map(
      (tile) =>
        `- ${markdownLink(tile.title, absoluteAddress(tile.address, siteUrl))}: ${tile.kindLabel}, ${tile.publishedLabel}, ${tile.pieceCount.replace('\u00a0', ' ')}`,
    )
    .join('\n')
}

/**
 * The Markdown form of the `<ExhibitionPage>` tag: the serializer Blume calls while it writes the Markdown copy of
 * each exhibition's page.
 *
 * @param context - What Blume hands a serializer: the page's frontmatter and the article inside the tag.
 * @returns The exhibition as Markdown ({@link exhibitionMarkdown}).
 * @throws When the page's title is no exhibition's.
 *
 * @example
 * ```ts
 * exhibitionPageMarkdown({ frontmatter: { title: 'Five ways to wait' }, children: '…' })
 * // => 'Five kinds of waiting state, each one you can start …'
 * ```
 */
export function exhibitionPageMarkdown(
  context: Pick<ComponentMarkdownContext, 'children' | 'frontmatter'>,
): string {
  const catalog = loadCatalog()
  const { title } = context.frontmatter
  return exhibitionMarkdown(
    catalog,
    exhibitionOfPage(catalog, title, 'ExhibitionPage'),
    context.children,
    siteUrlFrom(process.env),
  )
}

/**
 * The Markdown form of the `<ExhibitionPiece id="…" />` tag: the piece as words, so that no copy of an exhibition holds
 * a component tag.
 *
 * @param context - What Blume hands a serializer: the page's frontmatter and the tag's props.
 * @returns The piece as Markdown ({@link exhibitionPieceText}).
 * @throws When the page is no exhibition's, or the tag's `id` names no piece of it.
 *
 * @example
 * ```ts
 * exhibitionPieceMarkdown({ frontmatter: { title: 'Five ways to wait' }, props: { id: 'five-ways-to-wait--five' } })
 * // => '### Five ways to wait, one at a time\n\n…'
 * ```
 */
export function exhibitionPieceMarkdown(
  context: Pick<ComponentMarkdownContext, 'frontmatter' | 'props'>,
): string {
  const { id } = context.props
  const { title } = context.frontmatter
  const exhibition = exhibitionOfPage(loadCatalog(), title, 'ExhibitionPiece')
  // The tag's id is data Blume read from the tag: anything but a text names no piece
  if (typeof id !== 'string') {
    throw new Error(
      `<ExhibitionPiece> in ${exhibition.file} has no id: write the id of one of its pieces as id="…".`,
    )
  }
  return exhibitionPieceText(exhibition, id)
}

/**
 * The Markdown form of the `<ExhibitionsIndex />` tag: the list of exhibitions as Markdown, so that the index's `.md`
 * copy holds no component tag.
 *
 * @returns The list (see {@link exhibitionsList}).
 *
 * @example
 * ```ts
 * exhibitionsIndexMarkdown() // => '- [Liquid Glass, taken apart layer by layer](/exhibitions/liquid-glass-layer-by-layer): …'
 * ```
 */
export function exhibitionsIndexMarkdown(): string {
  return exhibitionsList(loadCatalog(), siteUrlFrom(process.env))
}
