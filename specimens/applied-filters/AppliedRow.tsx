import type { ReactElement } from 'react'

import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import { useHeldRooms } from '../shared/use-held-rooms.ts'

import {
  APPLIED_ROW_CLASS,
  CHIP_CLASS,
  CHIP_CROSS_CLASS,
  CHIP_LIST_CLASS,
  CHIP_ROOM_CLASS,
  CLEAR_ALL_CLASS,
  CLEAR_ROW_CLASS,
  NO_FILTERS_CLASS,
} from './class-names.ts'
import type { Chip } from './filters-model.ts'

/** What {@link AppliedRow} draws. */
interface AppliedRowProps {
  /** The chips, in the fixed order of the groups. */
  readonly chips: readonly Chip[]
  /** Called with a chip when the reader presses its remove button. */
  readonly onRemove: (chip: Chip) => void
  /** Called when the reader presses Clear all. */
  readonly onClear: () => void
}

/**
 * The row of applied filters, above the results: one removable chip for each filter in force, in a fixed order, and a
 * Clear all button in a row of its own under them, at their left edge, so that it is never the neighbour of the chip
 * being aimed at. The chips' row keeps the height of a chip while it is empty, so that the results stay where they are
 * when the last chip goes.
 *
 * A chip removed by a press (a mouse, a pen or a finger) leaves its room standing, empty and dashed, so that the chips
 * after it do not slide under the point that was pressed: a second press there lands on no other chip's remove button.
 * The room is let go when a mouse leaves the row, or at a finger's next press outside it, and the row keeps its height
 * until Clear all, so that the results under it stay where they are ({@link useHeldRooms}). A removal by the keyboard
 * leaves none: the focus has moved to the neighbour chip, and Enter there removes it, as the reader asked.
 *
 * The component renders it once.
 *
 * @param props - The chips and the two callbacks.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <AppliedRow chips={chipsOf(filters)} onClear={clear} onRemove={remove} />
 * ```
 */
export function AppliedRow({
  chips,
  onRemove,
  onClear,
}: AppliedRowProps): ReactElement {
  const { rooms, holdRoom, clearRooms, boxProps } = useHeldRooms()
  const slots = listSlotsOf(chips, rooms)

  return (
    <div className={APPLIED_ROW_CLASS} {...boxProps}>
      {chips.length === 0 ? (
        <p className={NO_FILTERS_CLASS}>No filters applied.</p>
      ) : (
        <>
          <ul aria-label="Applied filters" className={CHIP_LIST_CLASS}>
            {slots.map((slot) =>
              // A room stands where a removed chip stood, drawn and sized as the chip was
              slot.type === 'room' ? (
                <li
                  aria-hidden="true"
                  className={CHIP_ROOM_CLASS}
                  data-room={slot.id}
                  key={slot.id}
                  style={{ width: slot.widthPx }}
                />
              ) : (
                <li key={slot.item.id}>
                  <button
                    aria-label={slot.item.removeName}
                    className={CHIP_CLASS}
                    data-focus-id={slot.item.id}
                    onClick={(event) => {
                      // A press (detail above 0) keeps the chip's room; the keyboard (detail 0) keeps none
                      if (event.detail > 0) {
                        const rect = event.currentTarget.getBoundingClientRect()
                        holdRoom({
                          id: slot.item.id,
                          listId: 'applied',
                          index: slotIndexOf(slots, slot.item.id),
                          heightPx: rect.height,
                          widthPx: rect.width,
                        })
                      }
                      onRemove(slot.item)
                    }}
                    type="button"
                  >
                    {slot.item.filter.value}
                    <span aria-hidden="true" className={CHIP_CROSS_CLASS}>
                      ×
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
          <div className={CLEAR_ROW_CLASS}>
            <button
              className={CLEAR_ALL_CLASS}
              onClick={() => {
                clearRooms()
                onClear()
              }}
              type="button"
            >
              Clear all
            </button>
          </div>
        </>
      )}
    </div>
  )
}
