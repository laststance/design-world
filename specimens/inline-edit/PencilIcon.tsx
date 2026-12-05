import type { ReactElement } from 'react'

import { PENCIL_CLASS } from './class-names.ts'

/**
 * A pencil drawn for this site: it tells the reader that the text beside it can be edited. It is hidden from
 * assistive technology, because the button's own words and the hint line say it.
 *
 * The read view of {@link InlineEditRow} draws it at its end, and the state key draws it on each pinned read view.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <PencilIcon />
 * ```
 */
export function PencilIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={PENCIL_CLASS}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  )
}
