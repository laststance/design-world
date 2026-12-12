import { Button } from '@base-ui/react/button'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import { holdHeight, releaseHeight } from '../shared/hold-height.ts'
import { useHeldRooms } from '../shared/use-held-rooms.ts'

import {
  ACTION_BASE_CLASS,
  ACTION_CLASS,
  CHIP_CLASS,
  CHIP_CROSS_CLASS,
  CHIP_REMOVE_CLASS,
  CHIP_WORDS_CLASS,
  CHIPS_CLASS,
  HELD_CHIP_CLASS,
} from './class-names.ts'
import type { Chip } from './filter-form.ts'
import { CHIP_REMOVE_ATTRIBUTE } from './search-dom.ts'

/** What {@link AppliedFilters} draws. */
interface AppliedFiltersProps {
  /** The applied filters. */
  readonly chips: readonly Chip[]
  /** Whether Clear all has anything to clear: a filled field or a line with text. */
  readonly canClear: boolean
  /** Called with the chip and its place when a Remove button is pressed. */
  readonly onRemove: (chip: Chip, index: number) => void
  /** Called when Clear all is pressed. */
  readonly onClear: () => void
}

/**
 * The cross of a chip: two strokes, drawn so that the button has no picture to load.
 *
 * @returns The cross, hidden from assistive technology.
 *
 * @example
 * ```tsx
 * <Button aria-label="Remove from @ana"><Cross /></Button>
 * ```
 */
export function Cross(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={CHIP_CROSS_CLASS}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 16 16"
    >
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

/**
 * The applied filters: one chip for each term the form asks for, each with a Remove button named after it, and
 * Clear all. Clear all is disabled while there is nothing to clear.
 *
 * A pointer's removal leaves the chip's room in the list, and the list lets its rooms go when the pointer leaves it
 * (a finger's, 1.5 seconds after its last removal). The section keeps the height it had for the press until Clear all,
 * so that the list closing up moves nothing below it: the form's fields stand there, and a finger that taps one as the
 * rooms go found it 108px higher in WebKit (#914).
 *
 * The specimen draws it under the query line.
 *
 * @param props - The chips, whether Clear all is enabled and the handlers.
 * @returns The section of applied filters.
 *
 * @example
 * ```tsx
 * <AppliedFilters canClear chips={chips} onClear={clear} onRemove={remove} />
 * ```
 */
export function AppliedFilters({
  chips,
  canClear,
  onRemove,
  onClear,
}: AppliedFiltersProps): ReactElement {
  const { rooms, holdRoom, clearRooms, boxProps } = useHeldRooms()
  const sectionRef = useRef<HTMLElement>(null)
  const slots = listSlotsOf(chips, rooms)
  return (
    <section
      aria-labelledby="applied-heading"
      className="flex flex-col gap-2"
      ref={sectionRef}
      {...boxProps}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className="text-base font-semibold text-neutral-50"
          id="applied-heading"
        >
          Applied filters
        </h2>
        <Button
          className={`${ACTION_BASE_CLASS} ${ACTION_CLASS}`}
          disabled={!canClear}
          onClick={() => {
            // Clear all stands above the list, so the room the section kept goes with the rooms
            releaseHeight(sectionRef.current)
            clearRooms()
            onClear()
          }}
        >
          Clear all
        </Button>
      </div>
      {slots.length === 0 ? (
        <p className="text-sm text-neutral-300">No filter is applied yet.</p>
      ) : (
        <ul className={CHIPS_CLASS}>
          {slots.map((slot) =>
            // A room stands where a removed chip stood, at the same size, so the next chip's Remove button stays clear
            slot.type === 'room' ? (
              <li
                aria-hidden="true"
                className={HELD_CHIP_CLASS}
                data-room={slot.id}
                key={slot.id}
                style={{ height: slot.heightPx, width: slot.widthPx }}
              />
            ) : (
              <li
                className={CHIP_CLASS}
                data-chip={slot.item.id}
                key={slot.item.id}
              >
                <span className={CHIP_WORDS_CLASS}>{slot.item.label}</span>
                <Button
                  {...{ [CHIP_REMOVE_ATTRIBUTE]: '' }}
                  aria-label={`Remove ${slot.item.label}`}
                  className={CHIP_REMOVE_CLASS}
                  onClick={(event) => {
                    // A pointer press holds the chip's room, and the section its height; a keyboard press moves focus directly
                    if (event.detail > 0) {
                      holdHeight(sectionRef.current)
                      const rect = event.currentTarget
                        .closest('li')
                        ?.getBoundingClientRect()
                      holdRoom({
                        id: slot.item.id,
                        listId: 'applied',
                        index: slotIndexOf(slots, slot.item.id),
                        heightPx: rect?.height ?? 0,
                        widthPx: rect?.width ?? 0,
                      })
                    }
                    onRemove(slot.item, chips.indexOf(slot.item))
                  }}
                >
                  <Cross />
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  )
}
