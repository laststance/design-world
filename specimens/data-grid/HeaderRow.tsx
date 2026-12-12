import type { CSSProperties, ReactElement } from 'react'

import {
  FLOWING_CLASS,
  HEADER_CELL_CLASS,
  HEADER_PLAIN_CLASS,
  PINNED_EDGE_CLASS,
  PINNED_HEADER_CLASS,
} from './class-names.ts'
import { SELECT_WIDTH_PX, ariaColumnIndex } from './columns.ts'
import type { ColumnDefinition, ColumnId, GridColumnId } from './columns.ts'
import { pinnedLeft } from './grid-geometry.ts'
import { toggleSort } from './grid-layout.ts'
import { selectAllRows } from './grid-selection.ts'
import type { SelectAllState } from './grid-selection.ts'
import type { GridUpdate, SortState } from './grid-state.ts'
import { ResizeHandle } from './ResizeHandle.tsx'
import { SelectBox } from './SelectBox.tsx'
import { SortMark } from './SortMark.tsx'

/** What {@link HeaderRow} draws. */
interface HeaderRowProps {
  /** The shown data columns, left to right. */
  readonly columns: readonly ColumnDefinition[]
  /** The width of each data column. */
  readonly widths: Readonly<Record<ColumnId, number>>
  /** The width of the whole row. */
  readonly totalWidthPx: number
  readonly sort: SortState | null
  /** The column whose handle is being dragged. */
  readonly resizing: ColumnId | null
  /** The header cell that is the grid's Tab stop, or `null` while the Tab stop is in the body. */
  readonly tabStop: GridColumnId | null
  readonly isFirstPinned: boolean
  /** What the select-all box shows. */
  readonly selectAll: SelectAllState
  /** Hands the grid a change. */
  readonly update: (update: GridUpdate) => void
}

/**
 * Gives the classes and the inline place of a header cell: a pinned one sticks beside the left edge, and the last pinned
 * one has a brighter right edge.
 *
 * @param left - Where the cell sticks, or `null` when it scrolls.
 * @param isLastPinned - Whether it is the last of the pinned cells.
 * @returns The extra classes and the `left` the cell is given.
 */
function placementOf(
  left: number | null,
  isLastPinned: boolean,
): { className: string; style: CSSProperties } {
  // A cell that scrolls stays in the flow, and one that is pinned sticks at its left
  if (left === null) {
    return { className: FLOWING_CLASS, style: {} }
  }
  return {
    className: `${PINNED_HEADER_CLASS} ${isLastPinned ? PINNED_EDGE_CLASS : ''}`,
    style: { left },
  }
}

/**
 * The header row of the grid: the select-all cell, and a cell for each shown column that sorts it when it is pressed and
 * that carries its resize handle. It sticks to the top of the scroller.
 *
 * The grid draws it above the rows. Each cell is a cell of the grid, so the arrow keys reach it, and Enter or Space on a
 * header sorts its column.
 *
 * @param props - The columns, the sort, the Tab stop, the pins and how to hand the grid a change.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <HeaderRow columns={columns} isFirstPinned selectAll="none" sort={null} tabStop="select" update={update} />
 * ```
 */
export function HeaderRow({
  columns,
  widths,
  totalWidthPx,
  sort,
  resizing,
  tabStop,
  isFirstPinned,
  selectAll,
  update,
}: HeaderRowProps): ReactElement {
  const firstShown = columns[0]
  const selectPlacement = placementOf(0, !isFirstPinned)
  return (
    <div
      aria-rowindex={1}
      className="flex"
      role="row"
      style={{ width: totalWidthPx }}
    >
      <div
        aria-colindex={1}
        aria-label="Select rows"
        className={`${HEADER_CELL_CLASS} ${HEADER_PLAIN_CLASS} ${selectPlacement.className} justify-center`}
        data-cell=""
        data-column-id="select"
        role="columnheader"
        style={{ ...selectPlacement.style, width: SELECT_WIDTH_PX }}
        tabIndex={tabStop === 'select' ? 0 : -1}
      >
        <SelectBox
          isChecked={selectAll === 'all'}
          isMixed={selectAll === 'some'}
          label="Select all rows"
          onToggle={(): void => {
            update((state) => selectAllRows(state, selectAll !== 'all'))
          }}
        />
      </div>
      {columns.map((column, place) => {
        const direction = sort?.columnId === column.id ? sort.direction : null
        const left = pinnedLeft(column.id, firstShown?.id, isFirstPinned)
        const placement = placementOf(left, true)
        return (
          <div
            aria-colindex={ariaColumnIndex(column.id)}
            aria-sort={direction ?? 'none'}
            className={`${HEADER_CELL_CLASS} ${placement.className}`}
            data-cell=""
            data-column-id={column.id}
            key={column.id}
            onClick={(): void => {
              update((state) => toggleSort(state, column.id))
            }}
            role="columnheader"
            style={{ ...placement.style, width: widths[column.id] }}
            tabIndex={tabStop === column.id ? 0 : -1}
          >
            <span className="truncate">{column.title}</span>
            {direction === null ? null : <SortMark direction={direction} />}
            <ResizeHandle
              columnId={column.id}
              isAtEnd={place === columns.length - 1}
              isResizing={resizing === column.id}
              update={update}
              widthPx={widths[column.id]}
            />
          </div>
        )
      })}
    </div>
  )
}
