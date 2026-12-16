import type { ReactElement } from 'react'

import { STATUS_ID } from './CellEditor.tsx'
import { STATUS_ERROR_CLASS, STATUS_PANEL_CLASS } from './class-names.ts'

/** The id of the sentence that tells how to use the grid, which the grid is described by. */
export const HELP_ID = 'data-grid-help'

/** The id of the sentence that says why the pin waits, which the switch "Pin first column" is described by. */
export const PIN_REASON_ID = 'data-grid-pin-reason'

/** The id of the selection count, which "Clear selection" is described by while no row is selected. */
export const SELECTION_ID = 'data-grid-selection'

/** What {@link GridHeading} draws. */
interface GridHeadingProps {
  /** The name of the grid's state: Idle, Editing, Cell error, Resizing, Loading or Empty. */
  readonly phaseName: string
  /** The sentence the live region says: what the last action did. */
  readonly message: string
  /** Whether the sentence says that a value was refused, which makes it rose. */
  readonly isRefusal: boolean
  /** How many rows are selected, in words. */
  readonly selection: string
  /** Why the pin waits, where a column is too wide to stand beside the first one; `null` where the pin holds. */
  readonly pinReason: string | null
}

/**
 * The top of the specimen: the grid's title, the sentence that says how to use it (the grid names it as its
 * description), and a status panel with the name of the grid's state, the count of the selected rows, and the live region
 * that says each action in words. The panel keeps room for a long sentence, so that one that wraps never moves the
 * grid under a pointer that is dragging a handle.
 *
 * The specimen draws it above the toolbar.
 *
 * @param props - The state's name, the sentence, whether it is a refusal, the selection count and why the pin waits.
 * @returns The heading and the status panel.
 *
 * @example
 * ```tsx
 * <GridHeading isRefusal={false} message="Ready." phaseName="Idle" pinReason={null} selection="No rows selected." />
 * ```
 */
export function GridHeading({
  phaseName,
  message,
  isRefusal,
  selection,
  pinReason,
}: GridHeadingProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Stockroom records
        </h1>
        <p
          data-specimen-intro
          className="text-sm text-neutral-300"
          id={HELP_ID}
        >
          Move between cells with the arrow keys. Press Enter or F2 to edit a
          cell, Enter to save and Escape to cancel. Press a column header to
          sort it, and drag the edge of a header to resize its column.
        </p>
      </header>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-grid-phase="">
            {phaseName}
          </strong>
          {' · '}
          <span data-selection-count="" id={SELECTION_ID}>
            {selection}
          </span>
          {/* A pin that waits says why beside the count, in room the panel already holds, so the grid does not move */}
          {pinReason === null ? null : (
            <>
              {' · '}
              <span id={PIN_REASON_ID}>{pinReason}</span>
            </>
          )}
        </p>
        <p
          className={`mt-1 text-sm ${isRefusal ? STATUS_ERROR_CLASS : 'text-neutral-100'}`}
          id={STATUS_ID}
          role="status"
        >
          {message}
        </p>
      </div>
    </>
  )
}
