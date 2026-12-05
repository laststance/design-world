import type { HTMLAttributes, ReactElement } from 'react'

import {
  ACTION_SECONDARY_CLASS,
  SELECTED_TAG_CLASS,
  TILE_BASE_CLASS,
  TILE_KIND_CLASS,
  TILE_LOOK_CLASS,
  TILE_TEXT_CLASS,
} from './class-names.ts'
import { posterBackground } from './tv-data.ts'
import type { TvTile } from './tv-data.ts'

/** The look a tile is in: a key of {@link TILE_LOOK_CLASS}. */
export type TileLook = keyof typeof TILE_LOOK_CLASS

/** What {@link TileFace} draws. */
interface TileFaceProps extends HTMLAttributes<HTMLDivElement> {
  /** The tile to draw. */
  readonly tile: TvTile
  /** The look to draw it in. */
  readonly look: TileLook
  /** The classes of the small tag a selected tile wears: the screen's own by default, a sample's smaller one in the key. */
  readonly tagClass?: string
}

/**
 * One tile of the screen, in a look: a word of the top bar, an action button or a poster, with the ring, the lift or the
 * dashes that its look gives it. The live screen and the samples of the state key draw this same face, and the live screen
 * places it with `style` and marks it with the grid cell's attributes.
 *
 * @param props - The tile, the look, the tag's classes, and the attributes the caller puts on the tile's box.
 * @returns The tile's box.
 *
 * @example
 * ```tsx
 * <TileFace look="focused" tile={tileOf('continue-1')} />
 * ```
 */
export function TileFace({
  tile,
  look,
  tagClass = SELECTED_TAG_CLASS,
  className = '',
  style,
  ...rest
}: TileFaceProps): ReactElement {
  const isSelected = look === 'selected'
  const isPrimaryAction = tile.kind === 'action' && tile.id === 'hero-0'
  // The quieter action has its own paint, whole, so that two backgrounds never compete
  const kindClass =
    tile.kind === 'action' && !isPrimaryAction
      ? ACTION_SECONDARY_CLASS
      : TILE_KIND_CLASS[tile.kind]
  return (
    <div
      {...rest}
      className={`${TILE_BASE_CLASS} ${TILE_LOOK_CLASS[look]} ${kindClass} ${className}`}
      style={{
        ...style,
        background:
          tile.kind === 'poster' ? posterBackground(tile.hue) : undefined,
      }}
    >
      {/* A selected tile says so in a word, so that the ring's colour is never the only sign */}
      {isSelected ? <span className={tagClass}>Selected</span> : null}
      {tile.kind === 'poster' ? (
        <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      ) : null}
      <span className={`relative ${TILE_TEXT_CLASS[tile.kind]}`}>
        {tile.title}
      </span>
    </div>
  )
}
