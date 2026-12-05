import type { ReactElement } from 'react'

import type { SortDirection } from './grid-state.ts'

/** What {@link SortMark} draws. */
interface SortMarkProps {
  /** The way the column is sorted. */
  readonly direction: SortDirection
}

/**
 * The arrow in a sorted column's header: up for ascending and down for descending. It is a picture only: the header
 * carries the sort in `aria-sort`, and the live region says it in words.
 *
 * Every header of a sorted column draws it, and so do the two samples of the state key.
 *
 * @param props - The direction of the sort.
 * @returns The arrow.
 *
 * @example
 * ```tsx
 * <SortMark direction="ascending" />
 * ```
 */
export function SortMark({ direction }: SortMarkProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-3 shrink-0"
      data-sort-mark={direction}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 12 12"
    >
      {direction === 'ascending' ? (
        <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
      ) : (
        <path d="M6 2v8M2.5 6.5 6 10l3.5-3.5" />
      )}
    </svg>
  )
}
