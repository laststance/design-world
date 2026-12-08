import {
  absoluteAddress,
  entriesOfExhibition,
  exhibitionAtAddress,
  shownExhibitions,
} from '../../lib/catalog.ts'
import type { Catalog, Exhibition, ExhibitionPiece } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { EXHIBITION_KIND_LABELS } from '../../lib/schemas.ts'
import type { ExhibitionArtId } from '../../lib/schemas.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'

/** The heading of the exhibitions' index: the page's one headline. */
export const EXHIBITIONS_HEADING = 'Exhibitions'

/**
 * The sentence under the index's heading, and the description of the index's content file
 * (`content/exhibitions/index.mdx`), which says the same to a search engine and to an agent.
 */
export const EXHIBITIONS_INTRO =
  'Long pages with live pieces: each takes one part of interface design apart, so that you can turn it, play it and compare it with a mouse, a keyboard or a finger.'

/** How many tiles stand beside the lead tile on the index, before the grid of the rest begins. */
const SIDE_TILES = 2

/** How many other exhibitions the foot of an exhibition's page offers. */
const KEEP_LOOKING_TILES = 3

/** One exhibition as a tile shows it: the drawing, the title, and one line of meta. */
export interface ExhibitionTile {
  readonly id: string
  readonly title: string
  /** The exhibition's page. */
  readonly address: string
  readonly art: ExhibitionArtId
  /** "Materials", the kind the tile's meta line names. */
  readonly kindLabel: string
  /** "Dec 5, 2026". */
  readonly publishedLabel: string
  /** "3 pieces". */
  readonly pieceCount: string
}

/** What the index of the exhibitions shows: one lead tile, a few beside it, and the rest in a grid. */
interface ExhibitionsIndexView {
  /** The newest exhibition; `undefined` while there is none. */
  readonly lead: ExhibitionTile | undefined
  /** The next exhibitions, standing beside the lead. */
  readonly side: readonly ExhibitionTile[]
  /** Every other exhibition, in the grid under them. */
  readonly rest: readonly ExhibitionTile[]
}

/** One entry of the Atlas an exhibition touches, as its page lists it. */
interface TouchedEntry {
  readonly id: string
  readonly title: string
  /** The entry's page, from the catalog. */
  readonly address: string
  /** The entry's one-sentence definition. */
  readonly definition: string
}

/** Everything an exhibition's page shows around its article, worked out before it renders. */
interface ExhibitionPageView {
  readonly exhibition: Exhibition
  readonly kindLabel: string
  readonly publishedLabel: string
  /** How much there is to see and read, each in words ("3 pieces"). */
  readonly facts: readonly string[]
  /** The day and the facts in one line, between dots: "Dec 5, 2026 · 3 pieces · 5 entries · 6 sources". */
  readonly factsLine: string
  /** The entries of the Atlas the exhibition touches, each linked through the catalog. */
  readonly touchedEntries: readonly TouchedEntry[]
  /** "2 entries". */
  readonly touchedCount: string
  /** The sources, as a Read section. */
  readonly sourceSection: SourceSection
  /** The other exhibitions the foot of the page offers; none while this is the only one. */
  readonly keepLooking: readonly ExhibitionTile[]
  /** Where "Report a problem" leads: a new issue with this page's address filled in. */
  readonly reportProblemAddress: string
}

/** What one piece shows in the article: its words, and where it stands among the exhibition's pieces. */
interface ExhibitionPieceView {
  readonly piece: ExhibitionPiece
  /** The anchor the piece answers to: its id. */
  readonly anchor: string
  /** "Piece 2 of 3". */
  readonly position: string
}

/**
 * Writes a published day the way a tile's meta line reads it.
 *
 * @param published - The day, `YYYY-MM-DD`.
 * @returns The day in words, such as `Dec 5, 2026`; always read in UTC, so that no time zone moves the day.
 *
 * @example
 * ```ts
 * publishedLabel('2026-12-05') // => 'Dec 5, 2026'
 * ```
 */
export function publishedLabel(published: string): string {
  return new Date(`${published}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Joins a count and its unit with a no-break space (`3\u00a0pieces`) so a narrow tile's meta line never leaves the
 * figure at the end of one line and the unit on the next.
 *
 * @param count - The number to format.
 * @param singular - The unit when `count` is 1.
 * @param plural - The unit for every other count.
 * @returns The count and unit separated by `\u00a0`.
 */
function countWithUnit(
  count: number,
  singular: string,
  plural: string,
): string {
  return countWords(count, singular, plural).replace(' ', '\u00a0')
}

/**
 * Works out one tile of an exhibition: what the index and the foot of an exhibition's page show of it.
 *
 * @param exhibition - The exhibition.
 * @returns The tile.
 *
 * @example
 * ```ts
 * exhibitionTile(waiting).pieceCount // => '2\u00a0pieces'
 * ```
 */
export function exhibitionTile(exhibition: Exhibition): ExhibitionTile {
  return {
    id: exhibition.id,
    title: exhibition.title,
    address: exhibition.address,
    art: exhibition.art,
    kindLabel: EXHIBITION_KIND_LABELS[exhibition.kind],
    publishedLabel: publishedLabel(exhibition.published),
    pieceCount: countWithUnit(exhibition.pieces.length, 'piece', 'pieces'),
  }
}

/**
 * Works out the index of the exhibitions: the newest exhibition as the lead, the next ones beside it, and the rest in
 * a grid, so that the index links only exhibitions the site holds.
 *
 * `ExhibitionsIndex.astro` calls it while the page renders, and the index's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The lead, the tiles beside it and the grid; all empty while the site holds no exhibition.
 *
 * @example
 * ```ts
 * exhibitionsIndexView(catalog).lead?.title // => 'Liquid Glass, taken apart layer by layer'
 * ```
 */
export function exhibitionsIndexView(catalog: Catalog): ExhibitionsIndexView {
  const [lead, ...others] = shownExhibitions(catalog).map(exhibitionTile)
  return {
    lead,
    side: others.slice(0, SIDE_TILES),
    rest: others.slice(SIDE_TILES),
  }
}

/**
 * Works out what an exhibition's page shows around its article: its kind and day, how much there is to see and
 * read, the entries of the Atlas it touches (each linked through the catalog), the sources, the other exhibitions and
 * the issue link.
 *
 * `ExhibitionPage.astro` calls it with the page's own address while the page renders.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page the tag is on.
 * @param siteUrl - The site's base address, or `null` while it has none; the issue then names the page's path.
 * @returns The page's view.
 * @throws When the page is no exhibition's: the tag belongs in an exhibition's file only.
 *
 * @example
 * ```ts
 * exhibitionPageView(catalog, '/exhibitions/five-ways-to-wait', null).facts
 * // => ['2 pieces', '5 entries', '6 sources']
 * ```
 */
export function exhibitionPageView(
  catalog: Catalog,
  pageAddress: string,
  siteUrl: string | null,
): ExhibitionPageView {
  const exhibition = exhibitionAtAddress(catalog, pageAddress)
  // The tag belongs on an exhibition's page only
  if (!exhibition) {
    throw new Error(
      `<ExhibitionPage> is on ${pageAddress}, which is no exhibition's page. It belongs in the files under content/exhibitions/ with type: exhibition.`,
    )
  }
  const touchedEntries = entriesOfExhibition(catalog, exhibition).map(
    (entry) => ({
      id: entry.id,
      title: entry.title,
      address: entry.address,
      definition: entry.definition,
    }),
  )
  const sourceCount = countWords(exhibition.read.length, 'source', 'sources')
  const facts = [
    countWithUnit(exhibition.pieces.length, 'piece', 'pieces'),
    countWithUnit(touchedEntries.length, 'entry', 'entries'),
    countWithUnit(exhibition.read.length, 'source', 'sources'),
  ]
  return {
    exhibition,
    kindLabel: EXHIBITION_KIND_LABELS[exhibition.kind],
    publishedLabel: publishedLabel(exhibition.published),
    facts,
    factsLine: [publishedLabel(exhibition.published), ...facts].join(' · '),
    touchedEntries,
    touchedCount: countWords(touchedEntries.length, 'entry', 'entries'),
    sourceSection: {
      heading: 'Read',
      id: 'read',
      count: sourceCount,
      rows: exhibition.read,
    },
    keepLooking: shownExhibitions(catalog)
      .filter(({ id }) => id !== exhibition.id)
      .slice(0, KEEP_LOOKING_TILES)
      .map(exhibitionTile),
    reportProblemAddress: reportProblemAddress({
      title: exhibition.title,
      address: absoluteAddress(exhibition.address, siteUrl),
    }),
  }
}

/**
 * Works out what one piece shows where the article places it: the piece, the anchor its id gives, and its place among
 * the exhibition's pieces.
 *
 * `ExhibitionPiece.astro` and the page's wrapper that adds the running piece call it with the page's own address and
 * the id the article's tag names.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page the tag is on.
 * @param pieceId - The id the tag names.
 * @returns The piece's view.
 * @throws When the page is no exhibition's, or the exhibition has no piece with that id: the article names a piece
 * its frontmatter does not hold.
 *
 * @example
 * ```ts
 * exhibitionPieceView(catalog, '/exhibitions/five-ways-to-wait', 'five-ways-to-wait--five').position
 * // => 'Piece 1 of 2'
 * ```
 */
export function exhibitionPieceView(
  catalog: Catalog,
  pageAddress: string,
  pieceId: string,
): ExhibitionPieceView {
  const exhibition = exhibitionAtAddress(catalog, pageAddress)
  // The tag belongs on an exhibition's page only
  if (!exhibition) {
    throw new Error(
      `<ExhibitionPiece> is on ${pageAddress}, which is no exhibition's page. It belongs in the body of a file under content/exhibitions/ with type: exhibition.`,
    )
  }
  const index = exhibition.pieces.findIndex(({ id }) => id === pieceId)
  const piece = exhibition.pieces[index]
  // An article may place only the pieces its frontmatter holds
  if (piece === undefined) {
    throw new Error(
      `<ExhibitionPiece id="${pieceId}" /> is in ${exhibition.file}, which has no piece with that id under pieces.`,
    )
  }
  return {
    piece,
    anchor: piece.id,
    position: `Piece ${index + 1} of ${exhibition.pieces.length}`,
  }
}
