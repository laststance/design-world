import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  COLUMN_WIDTH_CLASS,
  HEADER_CELL_CLASS,
  SORT_ARROW_CLASS,
  SORT_BUTTON_CLASS,
  SORT_LABEL_CLASS,
} from './class-names.ts'
import type { AriaSort, ColumnId } from './table-model.ts'

/**
 * The arrow of a sort button. Each of the three sorts has a shape of its own, not a colour: an upward triangle for
 * ascending, a downward one for descending, and two small chevrons for a column that can be sorted and is not.
 *
 * @param props - The sort of the column.
 * @returns The arrow.
 *
 * @example
 * ```tsx
 * <SortArrow sort="ascending" />
 * ```
 */
function SortArrow({ sort }: { readonly sort: AriaSort }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={SORT_ARROW_CLASS}
      data-arrow={sort}
      fill="currentColor"
      viewBox="0 0 16 16"
    >
      {sort === 'ascending' ? <path d="M8 3 13 11H3z" /> : null}
      {sort === 'descending' ? <path d="M8 13 3 5h10z" /> : null}
      {sort === 'none' ? (
        <path
          d="M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
      ) : null}
    </svg>
  )
}

/**
 * The words of a sort button with the arrow after them, in one line that never wraps. The arrow stands in the line of
 * the words, so its place follows the width of the words and no machine's own way of drawing letters can put it
 * somewhere else than the specimen's look says.
 *
 * {@link SortHeader} puts it in each header's button, and the key under the table in its sort samples.
 *
 * @param props - The word and the sort of the column.
 * @returns The label with its arrow.
 *
 * @example
 * ```tsx
 * <SortLabel label="Size" sort="descending" />
 * ```
 */
export function SortLabel({
  label,
  sort,
}: {
  readonly label: string
  readonly sort: AriaSort
}): ReactElement {
  return (
    <span className={SORT_LABEL_CLASS}>
      {label}
      <SortArrow sort={sort} />
    </span>
  )
}

/** What {@link SortHeader} draws. */
interface SortHeaderProps {
  readonly column: ColumnId
  /** The word on the header. */
  readonly label: string
  /** Where the column's cells align, which the header follows. */
  readonly align: 'left' | 'right'
  /** What `aria-sort` says of the column. */
  readonly sort: AriaSort
  /** Called when a press, a tap, Enter or Space is pressed on the header's button. */
  readonly onSort: (column: ColumnId) => void
}

/**
 * A sortable header cell: a `th` that holds `aria-sort`, with a button that carries the column's name and its arrow, as
 * the ARIA Authoring Practices sortable table does. One press goes to the next of ascending, descending and none.
 *
 * {@link TableHead} draws one for each column.
 *
 * @param props - The column, its word, its alignment, its sort and the handler.
 * @returns The header cell.
 *
 * @example
 * ```tsx
 * <SortHeader align="right" column="size" label="Size" onSort={() => {}} sort="none" />
 * ```
 */
export function SortHeader({
  column,
  label,
  align,
  sort,
  onSort,
}: SortHeaderProps): ReactElement {
  return (
    <th
      aria-sort={sort}
      className={`${HEADER_CELL_CLASS} ${COLUMN_WIDTH_CLASS[column]}`}
      scope="col"
    >
      <Button
        className={`${SORT_BUTTON_CLASS} ${align === 'right' ? 'justify-end' : ''}`}
        data-column={column}
        data-sort={sort}
        onClick={() => {
          onSort(column)
        }}
      >
        <SortLabel label={label} sort={sort} />
      </Button>
    </th>
  )
}
