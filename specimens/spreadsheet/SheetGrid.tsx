import type { ReactElement } from 'react'

import { SHEET_COLUMNS, SHEET_ROWS, columnLabel } from './cell-address.ts'
import {
  CLIPBOARD_PROXY_CLASS,
  GRID_CLASS,
  HEADER_CLASS,
  ROW_CLASS,
  SHEET_SCROLLER_CLASS,
  STICKY_HEADER_CLASS,
} from './class-names.ts'
import { GridCell } from './GridCell.tsx'
import { isEscapeUsed } from './sheet-keys.ts'
import type { SheetAction, SheetState } from './sheet-state.ts'
import { cellViewOf, isHeaderSelected } from './sheet-view.ts'
import { HELP_ID } from './SheetHeader.tsx'
import type { SheetGridControls } from './use-sheet-grid.ts'

/** What {@link SheetGrid} needs. */
interface SheetGridProps {
  /** The sheet's state. */
  readonly state: SheetState
  /** The element the grid's strip is: the hook finds cells in it and scrolls it. */
  readonly scrollerRef: SheetGridControls['scrollerRef']
  /** The hidden text field that the clipboard keys hand the focus to. */
  readonly clipboardProxyRef: SheetGridControls['clipboardProxyRef']
  /** The grid's handlers. */
  readonly handlers: SheetGridControls['handlers']
  /** The editor of the active cell while the edit began in the cell. */
  readonly editor: SheetGridControls['editor']
  /** Dispatches an action and gives the focus back to the active cell once it is drawn. */
  readonly act: SheetGridControls['act']
}

/** The places of the sheet's columns, in order. */
const COLUMNS = Array.from({ length: SHEET_COLUMNS }, (_, column) => column)

/** The places of the sheet's rows, in order. */
const ROWS = Array.from({ length: SHEET_ROWS }, (_, row) => row)

/** What {@link ColumnHeaders} needs. */
interface HeadersProps {
  /** The sheet's state. */
  readonly state: SheetState
  /** Dispatches an action and gives the focus back to the active cell once it is drawn. */
  readonly act: (action: SheetAction) => void
}

/**
 * The first row of the grid: the corner and the column letters. A press on a letter selects its column, a press on the
 * corner selects every cell; the keyboard does the same with Control and Space and with Control and A.
 *
 * @param props - The sheet's state and the dispatch that follows with focus.
 * @returns The header row.
 */
function ColumnHeaders({ state, act }: HeadersProps): ReactElement {
  return (
    <div className={ROW_CLASS} role="row">
      <div
        className={`${HEADER_CLASS} ${STICKY_HEADER_CLASS}`}
        onClick={() => {
          act({ type: 'select-all' })
        }}
        role="columnheader"
      >
        <span className="sr-only">All cells</span>
      </div>
      {COLUMNS.map((column) => (
        <div
          className={HEADER_CLASS}
          data-selected={
            isHeaderSelected(state, 'column', column) ? '' : undefined
          }
          key={column}
          onClick={() => {
            act({ type: 'select-column', column })
          }}
          role="columnheader"
        >
          {columnLabel(column)}
        </div>
      ))}
    </div>
  )
}

/**
 * The grid of the specimen: a scroller with a `grid` inside it, a header row of column letters and a row for each row
 * of the sheet, each with its number and its cells. It follows the WAI-ARIA grid pattern: the roles `grid`, `row`,
 * `columnheader`, `rowheader` and `gridcell`, one Tab stop (the active cell) with the arrow keys inside, and
 * `aria-selected` on each selected cell. The scroller marks itself open for the stage's frame while an Escape has
 * something to put away.
 *
 * The specimen draws it under the formula bar.
 *
 * @param props - The sheet's state and what {@link useSheetGrid} gives the grid.
 * @returns The grid.
 *
 * @example
 * ```tsx
 * <SheetGrid act={act} editor={editor} handlers={handlers} scrollerRef={scrollerRef} state={state} />
 * ```
 */
export function SheetGrid({
  state,
  scrollerRef,
  clipboardProxyRef,
  handlers,
  editor,
  act,
}: SheetGridProps): ReactElement {
  return (
    <div
      className={SHEET_SCROLLER_CLASS}
      data-open={isEscapeUsed(state) ? '' : undefined}
      data-range-mode={state.isRangeMode ? '' : undefined}
      data-specimen-overlay=""
      ref={scrollerRef}
      // The grid scrolls sideways on a phone, and Firefox makes a box that scrolls a Tab stop of its own before the grid
      // in it: the grid is the stop (#1102)
      tabIndex={-1}
      {...handlers}
    >
      <div
        aria-describedby={HELP_ID}
        aria-label="Quarterly budget"
        aria-multiselectable="true"
        className={GRID_CLASS}
        role="grid"
      >
        <ColumnHeaders act={act} state={state} />
        {ROWS.map((row) => (
          <div className={ROW_CLASS} key={row} role="row">
            <div
              className={`${HEADER_CLASS} ${STICKY_HEADER_CLASS}`}
              data-selected={
                isHeaderSelected(state, 'row', row) ? '' : undefined
              }
              onClick={() => {
                act({ type: 'select-row', row })
              }}
              role="rowheader"
            >
              {row + 1}
            </div>
            {COLUMNS.map((column) => {
              const view = cellViewOf(state, { row, column })
              return (
                <GridCell
                  key={view.address}
                  {...view}
                  editor={view.isActive ? editor : undefined}
                />
              )
            })}
          </div>
        ))}
      </div>
      <textarea
        aria-hidden="true"
        className={CLIPBOARD_PROXY_CLASS}
        data-clipboard-proxy=""
        ref={clipboardProxyRef}
        tabIndex={-1}
      />
    </div>
  )
}
