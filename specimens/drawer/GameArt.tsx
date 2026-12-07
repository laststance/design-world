import type { ReactElement } from 'react'

import { ART_BY_ID } from './edge-handle-class-names.ts'

/** What {@link GameArt} draws. */
interface GameArtProps {
  /** The game's id, which picks its colours. */
  readonly id: string
  /** The classes that size and round the picture. */
  readonly className: string
}

/**
 * A game's picture, drawn with a gradient and two shapes: a tile in the hub, the head of the drawer, the staff pick.
 * It is decoration, hidden from assistive technology, since the game's title always stands beside it.
 *
 * The hub's tiles and the drawer's head render it.
 *
 * @param props - The game's id and the classes that give it its size.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <GameArt className="aspect-square rounded-lg" id="cloud-hop" />
 * ```
 */
export function GameArt({ id, className }: GameArtProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden ${ART_BY_ID[id] ?? ''} ${className}`}
    >
      <span className="absolute -top-[12%] -right-[12%] block size-1/2 rounded-full bg-white/45" />
      {/* The shade sits 12% in from the picture's edge, so its corner is 4px: tighter than the picture's corner it lies inside of */}
      <span className="absolute bottom-[12%] left-[12%] block h-1/4 w-1/3 rounded-[4px] bg-black/25" />
    </span>
  )
}
