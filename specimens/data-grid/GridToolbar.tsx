import { useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'

import {
  COLUMNS_PANEL_CLASS,
  COLUMN_CHOICE_CLASS,
  FILTER_CLASS,
  TOGGLE_BUTTON_CLASS,
  TOOLBAR_CLASS,
} from './class-names.ts'
import { COLUMNS } from './columns.ts'
import type { ColumnId } from './columns.ts'
import {
  beginLoading,
  setFilter,
  setFirstPinned,
  toggleColumn,
} from './grid-layout.ts'
import { selectAllRows } from './grid-selection.ts'
import type { GridUpdate } from './grid-state.ts'

/** The id of the list of columns, which the Columns button controls. */
const COLUMNS_PANEL_ID = 'data-grid-columns'

/** The id of the sentence that says why the pin cannot be pressed, which the switch is described by. */
const PIN_REASON_ID = 'data-grid-pin-reason'

/** The id of the sentence that says why the last shown column cannot be hidden, which its check box is described by. */
const LAST_COLUMN_REASON_ID = 'data-grid-last-column-reason'

/** What {@link GridToolbar} draws. */
interface GridToolbarProps {
  /**
   * Whether the grid has room to pin its first column: it has none only where a column the reader widened is too wide to
   * stand whole beside it, and the switch then waits and says why.
   */
  readonly canPin: boolean
  /** What the filter field holds. */
  readonly filter: string
  /** Whether the first column is pinned. */
  readonly isFirstPinned: boolean
  /** The columns that are hidden. */
  readonly hidden: readonly ColumnId[]
  /** How many rows are selected. */
  readonly selectedCount: number
  /** Hands the grid a change. */
  readonly update: (update: GridUpdate) => void
}

/**
 * The row of controls above the grid: the filter field, the Columns list that hides and shows columns, the switch that
 * pins the first column, the Reload button that shows the loading state, and the button that clears the selection.
 *
 * The specimen draws it between the heading and the grid. Escape closes the Columns list and gives its button the
 * focus back; the list marks itself as an open overlay while it is open, so that the stage does not take that Escape as
 * "leave the specimen".
 *
 * @param props - Whether the grid has room to pin, the filter, the pin, the hidden columns, the count of the selection and
 * how to hand the grid a change.
 * @returns The toolbar and, when it is open, the list of columns.
 *
 * @example
 * ```tsx
 * <GridToolbar canPin filter="" hidden={[]} isFirstPinned selectedCount={0} update={update} />
 * ```
 */
export function GridToolbar({
  canPin,
  filter,
  isFirstPinned,
  hidden,
  selectedCount,
  update,
}: GridToolbarProps): ReactElement {
  const [isListOpen, setListOpen] = useState(false)
  const listButton = useRef<HTMLButtonElement>(null)
  const shownCount = COLUMNS.length - hidden.length

  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Only an Escape that is meant for the page closes the list: one that ends an input method's composition does not
    if (!isEscapeOfPage(event.nativeEvent) || !isListOpen) {
      return
    }
    event.preventDefault()
    setListOpen(false)
    listButton.current?.focus()
  }

  return (
    <div
      className="flex flex-col gap-2"
      data-open={isListOpen ? '' : undefined}
      data-specimen-overlay=""
      onKeyDown={closeOnEscape}
    >
      <div className={TOOLBAR_CLASS}>
        <input
          aria-label="Filter records"
          className={FILTER_CLASS}
          onChange={(event): void => {
            const { value } = event.currentTarget
            update((state) => setFilter(state, value))
          }}
          placeholder="Filter records"
          type="search"
          value={filter}
        />
        <button
          aria-controls={COLUMNS_PANEL_ID}
          aria-expanded={isListOpen}
          className={TOGGLE_BUTTON_CLASS}
          onClick={(): void => {
            setListOpen((isOpen) => !isOpen)
          }}
          ref={listButton}
          type="button"
        >
          Columns ({shownCount} of {COLUMNS.length})
        </button>
        {/* Where a column is too wide to stand whole beside a pinned first column, the switch keeps the reader's choice,
            waits, and the sentence under the row says why */}
        <button
          aria-describedby={canPin ? undefined : PIN_REASON_ID}
          aria-pressed={isFirstPinned}
          className={TOGGLE_BUTTON_CLASS}
          disabled={!canPin}
          onClick={(): void => {
            update((state) => setFirstPinned(state, !state.isFirstPinned))
          }}
          type="button"
        >
          Pin first column
        </button>
        <button
          className={TOGGLE_BUTTON_CLASS}
          onClick={(): void => {
            update(beginLoading)
          }}
          type="button"
        >
          Reload
        </button>
        <button
          className={TOGGLE_BUTTON_CLASS}
          disabled={selectedCount === 0}
          onClick={(): void => {
            update((state) => selectAllRows(state, false))
          }}
          type="button"
        >
          Clear selection
        </button>
      </div>
      {/* A switch that cannot be pressed says why in words, where the reader sees it */}
      {canPin ? null : (
        <p className="text-sm text-neutral-300" id={PIN_REASON_ID}>
          The first column scrolls with the rest here: a column is too wide to
          stand whole beside it.
        </p>
      )}
      {isListOpen ? (
        <fieldset className={COLUMNS_PANEL_CLASS} id={COLUMNS_PANEL_ID}>
          <legend className="px-1 text-xs text-neutral-300">
            Show columns
          </legend>
          {COLUMNS.map((column) => {
            const isShown = !hidden.includes(column.id)
            const isLastShown = isShown && shownCount === 1
            return (
              <label className={COLUMN_CHOICE_CLASS} key={column.id}>
                <input
                  aria-describedby={
                    isLastShown ? LAST_COLUMN_REASON_ID : undefined
                  }
                  checked={isShown}
                  className="size-5 accent-white"
                  disabled={isLastShown}
                  onChange={(): void => {
                    update((state) => toggleColumn(state, column.id))
                  }}
                  type="checkbox"
                />
                {column.title}
              </label>
            )
          })}
          {/* The last shown column's check box cannot be pressed, and the list says why */}
          {shownCount === 1 ? (
            <p
              className="px-2 text-sm text-neutral-300 sm:col-span-2 lg:col-span-4"
              id={LAST_COLUMN_REASON_ID}
            >
              At least one column stays shown.
            </p>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  )
}
