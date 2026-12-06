import type { ReactElement } from 'react'

import { ROOM_CLASS } from './undo-class-names.ts'
import { WORKSPACE_COUNT } from './undo-model.ts'

/** What {@link UndoRooms} draws. */
interface UndoRoomsProps {
  /** How many rows the list holds now: the rooms stand where the rows that are not here would. */
  readonly count: number
  /** The sentence of an empty list; it stands in the first room, where a row would. */
  readonly emptyWords: string
}

/**
 * The rooms that stand after the rows of a list: one dashed box for each workspace that is not in this list, as high as
 * a row. Every workspace is in the list or in the trash, so a list and the trash together always hold the same number of
 * rows and rooms, and a move between them (a press of Move to trash, Put back or Restore) leaves everything under them
 * where it was (`DESIGN.md`, "A press moves nothing under the pointer"). An empty list says so in its first room, in
 * words that a screen reader reads; the other rooms are pictures.
 *
 * {@link UndoLinks} draws one after the rows of the list and one after those of the trash.
 *
 * @param props - How many rows the list has, and what an empty list says.
 * @returns The rooms, as the items of the list that holds the rows.
 *
 * @example
 * ```tsx
 * <ul><UndoRooms count={3} emptyWords="The trash is empty." /></ul>
 * ```
 */
export function UndoRooms({ count, emptyWords }: UndoRoomsProps): ReactElement {
  // One room for each place that no row takes
  const rooms = Array.from(
    { length: WORKSPACE_COUNT - count },
    (_, position) => position,
  )
  return (
    <>
      {rooms.map((position) => {
        // Only the first room of an empty list speaks: it is the list's own sentence
        const speaks = count === 0 && position === 0
        return (
          <li
            aria-hidden={speaks ? undefined : true}
            className={ROOM_CLASS}
            key={position}
          >
            {speaks ? emptyWords : null}
          </li>
        )
      })}
    </>
  )
}
