import type { ReactElement } from 'react'

/** What {@link TickIcon} draws. */
interface TickIconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * A circle with a tick: the mark in front of a line that says a value is fixed. It is hidden from assistive technology,
 * because the line's own words ("Fixed: …") already say what it is.
 *
 * The browser validation specimen draws it in its live card and in its key.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <TickIcon className="size-4" />
 * ```
 */
export function TickIcon({
  className = 'size-4',
}: TickIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 20 20"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="M6.5 10.4l2.4 2.4 4.6-4.8" />
    </svg>
  )
}
