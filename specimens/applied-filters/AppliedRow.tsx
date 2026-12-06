import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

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
import { rowSlots } from './filters-model.ts'
import type { Chip, HeldRooms } from './filters-model.ts'

/** What {@link AppliedRow} draws. */
interface AppliedRowProps {
  /** The chips, in the fixed order of the groups. */
  readonly chips: readonly Chip[]
  /** Called with a chip when the reader presses its remove button. */
  readonly onRemove: (chip: Chip) => void
  /** Called when the reader presses Clear all. */
  readonly onClear: () => void
}

/** How long a finger's removal keeps the room of its chip, in milliseconds: a finger has no leaving to wait for. */
const TOUCH_HOLD_MS = 1500

/** No room held. */
const NO_ROOMS: HeldRooms = {}

/**
 * The row of applied filters, above the results: one removable chip for each filter in force, in a fixed order, and a
 * Clear all button in a row of its own under them, at their left edge, so that it is never the neighbour of the chip
 * being aimed at. The chips' row keeps the height of a chip while it is empty, so that the results do not slide up when
 * the last chip goes.
 *
 * A chip removed by a press (a mouse, a pen or a finger) leaves its room standing, empty and dashed, so that the chips
 * after it do not slide under the point that was pressed: a second press there lands on no other chip's remove button.
 * The room is let go when the pointer leaves the row, or 1.5 seconds after a finger's press. A removal by the keyboard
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
  const [held, setHeld] = useState<HeldRooms>(NO_ROOMS)
  const lastPointerType = useRef('mouse')
  const hasRooms = Object.keys(held).length > 0

  // A finger never leaves "over" anything, so its rooms are let go after a pause in its presses
  useEffect(() => {
    // Rooms of a mouse wait for the pointer to leave, and a row with none has nothing to let go
    if (!hasRooms || lastPointerType.current !== 'touch') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      setHeld(NO_ROOMS)
    }, TOUCH_HOLD_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [held, hasRooms])

  return (
    <div
      className={APPLIED_ROW_CLASS}
      onPointerDown={(event) => {
        lastPointerType.current = event.pointerType
      }}
      onPointerLeave={(event) => {
        // A finger's lift is a leaving too, which the timer answers instead
        if (event.pointerType !== 'touch') {
          setHeld(NO_ROOMS)
        }
      }}
    >
      {chips.length === 0 ? (
        <p className={NO_FILTERS_CLASS}>No filters applied.</p>
      ) : (
        <>
          <ul aria-label="Applied filters" className={CHIP_LIST_CLASS}>
            {rowSlots(chips, held).map((slot) =>
              // A room stands where a removed chip stood, drawn and sized as the chip was
              slot.type === 'room' ? (
                <li
                  aria-hidden="true"
                  className={CHIP_ROOM_CLASS}
                  data-room={slot.id}
                  key={slot.id}
                  style={{ width: slot.width }}
                />
              ) : (
                <li key={slot.chip.id}>
                  <button
                    aria-label={slot.chip.removeName}
                    className={CHIP_CLASS}
                    data-focus-id={slot.chip.id}
                    onClick={(event) => {
                      // A press (detail above 0) keeps the chip's room; the keyboard (detail 0) keeps none
                      if (event.detail > 0) {
                        const width =
                          event.currentTarget.getBoundingClientRect().width
                        setHeld((rooms) => ({
                          ...rooms,
                          [slot.chip.id]: width,
                        }))
                      }
                      onRemove(slot.chip)
                    }}
                    type="button"
                  >
                    {slot.chip.filter.value}
                    <span aria-hidden="true" className={CHIP_CROSS_CLASS}>
                      ×
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
          <div className={CLEAR_ROW_CLASS}>
            <button className={CLEAR_ALL_CLASS} onClick={onClear} type="button">
              Clear all
            </button>
          </div>
        </>
      )}
    </div>
  )
}
