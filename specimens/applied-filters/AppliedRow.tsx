import type { ReactElement } from 'react'

import {
  APPLIED_ROW_CLASS,
  CHIP_CLASS,
  CHIP_CROSS_CLASS,
  CHIP_LIST_CLASS,
  CLEAR_ALL_CLASS,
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
 * separate Clear all button at the end, set apart so that it cannot be hit while aiming at the last chip. The row keeps
 * the height of a chip while it is empty, so that the results do not slide up when the last chip goes.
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
  return (
    <div className={APPLIED_ROW_CLASS}>
      {chips.length === 0 ? (
        <p className={NO_FILTERS_CLASS}>No filters applied.</p>
      ) : (
        <>
          <ul aria-label="Applied filters" className={CHIP_LIST_CLASS}>
            {chips.map((chip) => (
              <li key={chip.id}>
                <button
                  aria-label={chip.removeName}
                  className={CHIP_CLASS}
                  data-focus-id={chip.id}
                  onClick={() => {
                    onRemove(chip)
                  }}
                  type="button"
                >
                  {chip.filter.value}
                  <span aria-hidden="true" className={CHIP_CROSS_CLASS}>
                    ×
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button className={CLEAR_ALL_CLASS} onClick={onClear} type="button">
            Clear all
          </button>
        </>
      )}
    </div>
  )
}
