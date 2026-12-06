import type { ReactElement, Ref } from 'react'

import { holdFigures } from '../shared/hold-figures.ts'

import {
  CELL_CLASS,
  CELL_HEADING_CLASS,
  ICON_PLACE_CLASS,
  NOTE_CLASS,
  VALUE_CLASS,
} from './class-names.ts'
import { Icon, Track } from './Track.tsx'

/** What {@link MoveCell} draws. */
interface MoveCellProps {
  /** The cell's heading: the name of the move. */
  readonly title: string
  /** The move written in code type: what the icon does, and for how long. */
  readonly value: string
  /** The sentence under it: what the move is for. */
  readonly note: string
  /** The name the cell's icon carries as `data-icon`. */
  readonly name: string
  /** Where the icon rests when no animation runs on it. */
  readonly place: 'start' | 'end'
  /** The icon's ref, which the move is run on. */
  readonly iconRef: Ref<HTMLSpanElement>
}

/**
 * One of the two live moves: its name, a track with the icon that really moves, the move written out and a sentence about
 * it. The icon rests at the start or the end by its class and moves by the animation that the specimen runs on it.
 *
 * The specimen draws two: the icon with a wind-up, and the icon without one.
 *
 * @param props - The move's words, its icon's name, its resting place and its ref.
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <MoveCell iconRef={ref} name="plain" note="…" place="start" title="No wind-up" value="forward, then settle: 900 ms" />
 * ```
 */
export function MoveCell({
  title,
  value,
  note,
  name,
  place,
  iconRef,
}: MoveCellProps): ReactElement {
  return (
    <section className={CELL_CLASS}>
      <h2 className={CELL_HEADING_CLASS}>{title}</h2>
      <Track>
        <Icon
          iconRef={iconRef}
          name={name}
          place={place}
          placeClass={ICON_PLACE_CLASS[place]}
        />
      </Track>
      <p className={VALUE_CLASS}>{holdFigures(value)}</p>
      <p className={NOTE_CLASS}>{note}</p>
    </section>
  )
}
