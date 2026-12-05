import type { ReactElement } from 'react'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * A check mark drawn for this site: a line of two strokes. It marks a ticked menu item and a selected chip, and it is
 * hidden from assistive technology, because the control's own state (`aria-checked`, `aria-pressed`) says it in words.
 *
 * The dropdown menu and the chip specimens draw it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CheckIcon className="size-4" />
 * ```
 */
export function CheckIcon({ className = 'size-4' }: IconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

/**
 * A small chevron that points down: it tells that a button opens something below it. It is hidden from assistive
 * technology, because the button's `aria-expanded` and its menu say what opens.
 *
 * The dropdown menu and the pull-down button specimens draw it on their buttons.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ChevronDownIcon className="size-3.5" />
 * ```
 */
export function ChevronDownIcon({
  className = 'size-3.5',
}: IconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}
