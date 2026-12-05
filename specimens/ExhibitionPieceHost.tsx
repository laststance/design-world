import { Suspense } from 'react'
import type { ReactElement } from 'react'
import { PIECES } from 'virtual:design-world/piece-registry'

import { SpecimenBoundary } from './SpecimenBoundary.tsx'

/**
 * The words that stand in for a piece while its own chunk of script loads. A reader without scripts never reaches them:
 * the island's fallback, the piece's summary, stands in the stage instead (`pages/exhibitions/_PieceWithHost.astro`).
 */
const PIECE_WAITING_WORDS =
  'This piece runs as a script, which is still on its way. If nothing comes, load the page again.'

/** What the page's wrapper hands the host. */
interface ExhibitionPieceHostProps {
  /** The piece to run: its id, which the exhibition's frontmatter holds and the registry is keyed by. */
  readonly pieceId: string
}

/**
 * The one island that runs an exhibition's piece in the article: it takes the piece from the registry
 * ({@link PIECES}), which loads it as a chunk of its own, and says so in the article when the piece cannot load
 * ({@link SpecimenBoundary}). The registry is a module the build generates ({@link pieceRegistrySource}) from the
 * exhibitions' files, each piece a chunk of its own, so an exhibition's page loads its own pieces and no other's.
 *
 * An exhibition's piece does not go through {@link SpecimenHost}: a variant is one pattern's alternative, framed in a
 * document of its own on its entry's stage, and a piece is part of an article that shares the page's scrolling and
 * its Tab order, so it runs in the page itself.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` with `client:only="react"` for each `<ExhibitionPiece />` the
 * article places.
 *
 * @param props - The piece's id.
 * @returns The running piece.
 *
 * @example
 * ```astro
 * <ExhibitionPieceHost client:only="react" pieceId="five-ways-to-wait--five" />
 * ```
 */
export default function ExhibitionPieceHost({
  pieceId,
}: ExhibitionPieceHostProps): ReactElement {
  const Piece = PIECES[pieceId]
  // The page's wrapper asks only for pieces the catalog holds; this covers a registry out of step with it
  if (!Piece) {
    return <p>No piece runs under this id.</p>
  }
  return (
    <SpecimenBoundary>
      <Suspense fallback={<p>{PIECE_WAITING_WORDS}</p>}>
        <Piece />
      </Suspense>
    </SpecimenBoundary>
  )
}
