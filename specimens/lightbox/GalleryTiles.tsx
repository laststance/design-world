import type { ReactElement } from 'react'

import {
  CAPTION_CLASS,
  GRID_CLASS,
  TILE_CLASS,
  TONE_CLASS,
} from './gallery-class-names.ts'
import type { Picture } from './gallery-model.ts'

/** What {@link GalleryTiles} draws and calls. */
interface GalleryTilesProps {
  /** The pictures to show as tiles: all of them, or the first alone. */
  readonly pictures: readonly Picture[]
  /** How many columns the grid has; ignored for one picture, which stands alone. */
  readonly columns: keyof typeof GRID_CLASS
  /** Gives the id of the tile that holds a picture. */
  readonly tileIdOf: (index: number) => string
  /** Called with the picture's place when the reader presses its tile. */
  readonly onOpen: (index: number) => void
}

/**
 * The gallery's grid of tiles: each a drawn picture that opens the viewer when pressed, its title laid over its foot on
 * a dark band so the words stay readable on any drawing. One picture stands alone at a fixed width.
 *
 * Drawn by the gallery's main component.
 *
 * @param props - The pictures, the column count, the tile ids and the open handler.
 * @returns The list of tiles.
 *
 * @example
 * ```tsx
 * <GalleryTiles columns="4" onOpen={open} pictures={PICTURES} tileIdOf={tileIdOf} />
 * ```
 */
export function GalleryTiles({
  pictures,
  columns,
  tileIdOf,
  onOpen,
}: GalleryTilesProps): ReactElement {
  const gridClass =
    pictures.length === 1 ? 'grid max-w-xs grid-cols-1' : GRID_CLASS[columns]
  return (
    <ul aria-label="Pictures" className={gridClass}>
      {pictures.map((item) => (
        <li key={item.index}>
          <button
            aria-label={`Open ${item.title}`}
            className={`${TILE_CLASS} ${TONE_CLASS[item.tone]}`}
            data-specimen-start={item.index === 0 ? '' : undefined}
            id={tileIdOf(item.index)}
            onClick={() => {
              onOpen(item.index)
            }}
            type="button"
          >
            <span className={CAPTION_CLASS}>{item.title}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
