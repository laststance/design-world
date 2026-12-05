import type { ReactElement } from 'react'

import { CHECK_HEADER_CELL_CLASS } from './class-names.ts'
import { SortHeader } from './SortHeader.tsx'
import { ariaSortOf, COLUMNS } from './table-model.ts'
import type { ColumnId, PageSelection, TableState } from './table-model.ts'
import { TableCheckbox } from './TableCheckbox.tsx'

/** What {@link TableHead} draws. */
interface TableHeadProps {
  readonly state: Pick<TableState, 'sort'>
  /** What the header checkbox shows for the page on the screen. */
  readonly pageSelection: PageSelection
  /** Whether the page has a row the header checkbox can select. */
  readonly canSelectPage: boolean
  /** Called when a header's button is pressed. */
  readonly onSort: (column: ColumnId) => void
  /** Called when the header checkbox is ticked or unticked. */
  readonly onTogglePage: () => void
}

/**
 * The head of the table: the "select all" checkbox over the rows of the page, and a sort button on each column.
 *
 * The specimen draws it once, above the rows.
 *
 * @param props - The sort, what the header checkbox shows, and the handlers.
 * @returns The table's `thead`.
 *
 * @example
 * ```tsx
 * <TableHead canSelectPage onSort={() => {}} onTogglePage={() => {}} pageSelection="none" state={{ sort: null }} />
 * ```
 */
export function TableHead({
  state,
  pageSelection,
  canSelectPage,
  onSort,
  onTogglePage,
}: TableHeadProps): ReactElement {
  return (
    <thead>
      <tr>
        <th className={CHECK_HEADER_CELL_CLASS} scope="col">
          <span className="sr-only">Select</span>
          <TableCheckbox
            checked={pageSelection === 'all'}
            disabled={!canSelectPage}
            indeterminate={pageSelection === 'some'}
            label="Select all files on this page"
            onToggle={onTogglePage}
          />
        </th>
        {COLUMNS.map((column) => (
          <SortHeader
            align={column.align}
            column={column.id}
            key={column.id}
            label={column.label}
            onSort={onSort}
            sort={ariaSortOf(state, column.id)}
          />
        ))}
      </tr>
    </thead>
  )
}
