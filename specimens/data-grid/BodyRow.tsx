import { memo } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { displayOf } from './cell-values.ts'
import { CellEditor } from './CellEditor.tsx'
import {
  BOX_CLASS,
  CELL_CLASS,
  CELL_CODE_CLASS,
  CELL_END_CLASS,
  CELL_PADDING_CLASS,
  CELL_TEXT_CLASS,
  FLOWING_CLASS,
  PINNED_CELL_CLASS,
  PINNED_EDGE_CLASS,
  ROW_CLASS,
  ROW_PLACE_CLASS,
} from './class-names.ts'
import { ROW_HEIGHT_PX, SELECT_WIDTH_PX, ariaColumnIndex } from './columns.ts'
import type { ColumnDefinition, ColumnId, GridColumnId } from './columns.ts'
import { pinnedLeft } from './grid-geometry.ts'
import { clickRowBox } from './grid-selection.ts'
import type { Editing, GridUpdate } from './grid-state.ts'
import type { GridRecord } from './records.ts'
import { SelectBox } from './SelectBox.tsx'

/** What {@link BodyRow} draws. */
interface BodyRowProps {
  readonly record: GridRecord
  /** The record's 0-based place among the records shown, which says where the row stands and its `aria-rowindex`. */
  readonly rowIndex: number
  readonly isSelected: boolean
  /** The cell of this row that is the grid's Tab stop, or `null` when the Tab stop is in another row. */
  readonly tabColumn: GridColumnId | null
  /** The edit in progress in this row, or `null`. */
  readonly editing: Editing | null
  /** The shown data columns, left to right. */
  readonly columns: readonly ColumnDefinition[]
  readonly widths: Readonly<Record<ColumnId, number>>
  /** The width of the whole row. */
  readonly totalWidthPx: number
  readonly isFirstPinned: boolean
  /** Hands the grid a change. */
  readonly update: (update: GridUpdate) => void
}

/** What {@link DataCell} draws. */
interface DataCellProps {
  readonly record: GridRecord
  readonly column: ColumnDefinition
  readonly widthPx: number
  /** Where the cell sticks when its column is pinned, or `null`. */
  readonly left: number | null
  readonly isTabStop: boolean
  readonly editing: Editing | null
  readonly update: (update: GridUpdate) => void
}

/**
 * Gives the words a cell shows in place of its editor: the value, with a small drawn box beside In stock.
 *
 * @param record - The record.
 * @param column - The cell's column.
 * @returns The cell's content.
 */
function CellWords({
  record,
  column,
}: {
  readonly record: GridRecord
  readonly column: ColumnDefinition
}): ReactElement {
  const words = displayOf(record, column.id)
  // A check box shows its state in a box and in words, so that colour is never alone
  if (column.editor === 'checkbox') {
    return (
      <span className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={BOX_CLASS}
          data-checked={record.inStock ? '' : undefined}
        >
          {record.inStock ? <CheckIcon className="size-3.5" /> : null}
        </span>
        <span>{words}</span>
      </span>
    )
  }
  return (
    <span className={column.id === 'sku' ? CELL_CODE_CLASS : CELL_TEXT_CLASS}>
      {words}
    </span>
  )
}

/**
 * One data cell of a record: its words, or its editor while it is being edited. The cell is a cell of the grid: the arrow
 * keys reach it, it is the Tab stop when the focus rests on it, and a column with no editor marks it read-only.
 *
 * @param props - The record, the column, the width, where it sticks, whether it is the Tab stop and the edit.
 * @returns The cell.
 */
function DataCell({
  record,
  column,
  widthPx,
  left,
  isTabStop,
  editing,
  update,
}: DataCellProps): ReactElement {
  const isEditing = editing?.columnId === column.id
  const style: CSSProperties = left === null ? {} : { left }
  return (
    <div
      aria-colindex={ariaColumnIndex(column.id)}
      aria-readonly={column.editor === null ? true : undefined}
      className={`${CELL_CLASS} ${left === null ? FLOWING_CLASS : `${PINNED_CELL_CLASS} ${PINNED_EDGE_CLASS}`} ${column.align === 'end' ? CELL_END_CLASS : ''} ${isEditing ? '' : CELL_PADDING_CLASS}`}
      data-cell=""
      data-column-id={column.id}
      data-invalid={isEditing && editing.error !== null ? '' : undefined}
      data-row-id={record.id}
      role={column.id === 'item' ? 'rowheader' : 'gridcell'}
      style={{ ...style, width: widthPx }}
      tabIndex={isTabStop ? 0 : -1}
    >
      {isEditing ? (
        <CellEditor
          column={column}
          editing={editing}
          itemName={record.item}
          update={update}
        />
      ) : (
        <CellWords column={column} record={record} />
      )}
    </div>
  )
}

/**
 * The cell with a record's selection check box, the first of its row. The box and the cell are one target.
 *
 * @param props - The record, whether the cell is the Tab stop and how to hand the grid a change.
 * @returns The cell.
 */
function SelectCell({
  record,
  isSelected,
  isTabStop,
  isLastPinned,
  update,
}: {
  readonly record: GridRecord
  readonly isSelected: boolean
  readonly isTabStop: boolean
  /** Whether the selection cell is the last pinned one, which gives it the brighter right edge. */
  readonly isLastPinned: boolean
  readonly update: (update: GridUpdate) => void
}): ReactElement {
  return (
    <div
      aria-colindex={1}
      className={`${CELL_CLASS} ${PINNED_CELL_CLASS} ${isLastPinned ? PINNED_EDGE_CLASS : ''} justify-center`}
      data-cell=""
      data-column-id="select"
      data-row-id={record.id}
      role="gridcell"
      style={{ left: 0, width: SELECT_WIDTH_PX }}
      tabIndex={isTabStop ? 0 : -1}
    >
      <SelectBox
        isChecked={isSelected}
        label={`Select ${record.item}`}
        onToggle={(isRange): void => {
          update((state) => clickRowBox(state, record.id, isRange))
        }}
      />
    </div>
  )
}

/**
 * One row of a record: the selection cell and a cell for each shown column. It stands at its place from the top by
 * `top`, since the grid draws only the rows near the screen.
 *
 * @param props - The record, its place, whether it is selected, its Tab stop, its edit and the columns.
 * @returns The row.
 */
function BodyRowView({
  record,
  rowIndex,
  isSelected,
  tabColumn,
  editing,
  columns,
  widths,
  totalWidthPx,
  isFirstPinned,
  update,
}: BodyRowProps): ReactElement {
  const firstShown = columns[0]
  return (
    <div
      aria-rowindex={rowIndex + 2}
      aria-selected={isSelected}
      className={`${ROW_CLASS} ${ROW_PLACE_CLASS}`}
      data-row-id={record.id}
      role="row"
      style={{ top: rowIndex * ROW_HEIGHT_PX, width: totalWidthPx }}
    >
      <SelectCell
        isLastPinned={!isFirstPinned}
        isSelected={isSelected}
        isTabStop={tabColumn === 'select'}
        record={record}
        update={update}
      />
      {columns.map((column) => (
        <DataCell
          column={column}
          editing={editing}
          isTabStop={tabColumn === column.id}
          key={column.id}
          left={pinnedLeft(column.id, firstShown?.id, isFirstPinned)}
          record={record}
          update={update}
          widthPx={widths[column.id]}
        />
      ))}
    </div>
  )
}

/**
 * One row of a record, drawn again only when something of its own changes: a scroll or a key that moves the focus in
 * another row leaves it as it is, which keeps the grid smooth with its two hundred and forty rows.
 */
export const BodyRow = memo(BodyRowView)
