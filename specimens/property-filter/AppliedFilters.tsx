import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  ACTION_BASE_CLASS,
  ACTION_CLASS,
  CHIP_CLASS,
  CHIP_CROSS_CLASS,
  CHIP_REMOVE_CLASS,
  CHIP_WORDS_CLASS,
  CHIPS_CLASS,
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
  return (
    <section aria-labelledby="applied-heading" className="flex flex-col gap-2">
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
          onClick={onClear}
        >
          Clear all
        </Button>
      </div>
      {chips.length === 0 ? (
        <p className="text-sm text-neutral-300">No filter is applied yet.</p>
      ) : (
        <ul className={CHIPS_CLASS}>
          {chips.map((chip, index) => (
            <li className={CHIP_CLASS} data-chip={chip.id} key={chip.id}>
              <span className={CHIP_WORDS_CLASS}>{chip.label}</span>
              <Button
                {...{ [CHIP_REMOVE_ATTRIBUTE]: '' }}
                aria-label={`Remove ${chip.label}`}
                className={CHIP_REMOVE_CLASS}
                onClick={() => {
                  onRemove(chip, index)
                }}
              >
                <Cross />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
