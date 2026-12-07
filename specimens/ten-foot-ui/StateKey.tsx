import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_BOX_CLASS,
  SAMPLE_SELECTED_TAG_CLASS,
  SAMPLE_WALL_CLASS,
} from './class-names.ts'
import { TileFace } from './TileFace.tsx'
import type { TileLook } from './TileFace.tsx'
import { tileOf } from './tv-data.ts'

/** The size of one unit of a sample, in px: the smallest word of a tile (2.2 units) stays at 13 px, and a poster still fits the key's cell. */
const SAMPLE_UNIT_PX = 6

/** What {@link SampleTile} draws. */
interface SampleTileProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly sample: string
  /** The tile to draw. */
  readonly tileId: string
  /** The look to pin. */
  readonly look: TileLook
  /** Whether a wall is drawn beside the tile, the edge of the row. */
  readonly hasWall?: boolean
  /** A short word under the tile in page text, which says what the sample is. */
  readonly note?: string
}

/**
 * A tile pinned in one look, for the state key: the same face as the live tile in the same `em` units, on a box whose font
 * is a few pixels, so the ring and the lift are the share of the tile that they are on the screen. It is a picture, so it
 * holds nothing that takes focus.
 *
 * @param props - The sample's name, tile, look and extras.
 * @returns The sample.
 */
function SampleTile({
  sample,
  tileId,
  look,
  hasWall = false,
  note,
}: SampleTileProps): ReactElement {
  const tile = tileOf(tileId)
  return (
    <div data-sample={sample}>
      <div
        className={SAMPLE_BOX_CLASS}
        style={{
          fontSize: `${String(SAMPLE_UNIT_PX)}px`,
          width: `${String(tile.width)}em`,
          height: `${String(tile.height)}em`,
          margin: '1.2em 0 1.6em',
        }}
      >
        <TileFace
          look={look}
          style={{ position: 'relative', width: '100%', height: '100%' }}
          tagClass={SAMPLE_SELECTED_TAG_CLASS}
          tile={tile}
        />
        {hasWall ? <span className={SAMPLE_WALL_CLASS} /> : null}
      </div>
      {note === undefined ? null : (
        <p className="text-xs text-neutral-300">{note}</p>
      )}
    </div>
  )
}

/** The seven states of the TV, each with a sample and a sentence. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A tile with no focus: flat, in its row, with no ring. Only one tile of the screen has the focus at a time.',
    sample: <SampleTile look="rest" sample="rest" tileId="continue-2" />,
  },
  {
    id: 'moved',
    name: 'Focus moved',
    description:
      "The tile that an arrow reached takes a big white ring and a lift. The ring is the reader's place, so it is large and never off.",
    sample: <SampleTile look="focused" sample="moved" tileId="continue-2" />,
  },
  {
    id: 'pressed',
    name: 'Pressed',
    description:
      'OK is held down: the lifted tile sinks back and darkens, with an amber ring. Letting go selects it.',
    sample: <SampleTile look="pressed" sample="pressed" tileId="continue-2" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'OK was let go: the tile is tagged Selected in words and its own screen opens over the home screen.',
    sample: (
      <SampleTile look="selected" sample="selected" tileId="continue-2" />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled tile',
    description:
      'A tile that is not out yet is dashed and dim. The remote still reaches it, and OK says why nothing opens.',
    sample: (
      <SampleTile look="focused-disabled" sample="disabled" tileId="fresh-7" />
    ),
  },
  {
    id: 'edge',
    name: 'At an edge',
    description:
      'Nothing lies that way, so the focus stays, the ring nudges once toward the edge, and the page says so in words.',
    sample: (
      <SampleTile hasWall look="focused" sample="edge" tileId="fresh-6" />
    ),
  },
  {
    id: 'back',
    name: 'Back',
    description:
      'Back closes a selected tile, or takes the focus to Home and scrolls the rows to their start. On Home it would leave the app.',
    sample: (
      <SampleTile
        look="focused"
        note="Back from deep in a row"
        sample="back"
        tileId="nav-0"
      />
    ),
  },
]

/**
 * The key of the TV's seven states, each pinned and named under the live screen.
 *
 * The remote variant draws it once, at the bottom. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The seven states of the screen, held still and named at the same scale as the screen. The screen above is the live one."
      states={NAMED_STATES}
    />
  )
})
