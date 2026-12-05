import type { ReactElement } from 'react'

/**
 * A small chevron that points to the right: it tells that a menu item opens a submenu beside the menu. It is hidden from
 * assistive technology, because the item's `aria-haspopup` and `aria-expanded` say it in words.
 *
 * The Menu specimen draws it on its two submenu items and in the samples of its state key.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ChevronRightIcon />
 * ```
 */
export function ChevronRightIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="ms-auto size-3.5 shrink-0 text-neutral-400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}
