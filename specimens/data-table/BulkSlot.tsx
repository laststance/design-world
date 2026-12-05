import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  BULK_BAR_CLASS,
  BULK_SLOT_CLASS,
  BUTTON_CLASS,
  SUMMARY_CLASS,
} from './class-names.ts'

/** What {@link BulkSlot} draws. */
interface BulkSlotProps {
  /** How many rows are selected, on every page. */
  readonly count: number
  /** Called when "Publish" is pressed. */
  readonly onPublish: () => void
  /** Called when "Clear" is pressed. */
  readonly onClear: () => void
}

/**
 * The slot of the bulk actions under the toolbar. While no row is selected it holds a hint, and while rows are selected
 * the bar of actions stands in its place: how many rows are selected, "Publish" and "Clear". The slot keeps one height
 * either way, so that the table never moves under a pointer when the first row is ticked.
 *
 * The specimen draws it between the toolbar and the table.
 *
 * @param props - The selected count and the handlers.
 * @returns The slot.
 *
 * @example
 * ```tsx
 * <BulkSlot count={3} onClear={() => {}} onPublish={() => {}} />
 * ```
 */
export function BulkSlot({
  count,
  onPublish,
  onClear,
}: BulkSlotProps): ReactElement {
  return (
    <div className={BULK_SLOT_CLASS}>
      {count === 0 ? (
        <p className={`${SUMMARY_CLASS} text-neutral-300`}>
          Select rows to see the bulk actions.
        </p>
      ) : (
        <div
          aria-label="Bulk actions"
          className={BULK_BAR_CLASS}
          data-bulk-bar=""
          role="group"
        >
          <span
            className="text-sm font-medium text-neutral-50"
            data-selected-count=""
          >
            {count} selected
          </span>
          <Button
            aria-label="Publish selected files"
            className={BUTTON_CLASS}
            onClick={onPublish}
          >
            Publish
          </Button>
          <Button
            aria-label="Clear selection"
            className={BUTTON_CLASS}
            onClick={onClear}
          >
            Clear
          </Button>
        </div>
      )}
    </div>
  )
}
