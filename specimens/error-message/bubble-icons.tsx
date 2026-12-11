import type { ReactElement } from 'react'

/** What {@link TickIcon} and {@link InfoIcon} draw. */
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

/**
 * A circle with an "i": the mark in front of the hint under the box, drawn as the tick and the error's cross are, so
 * that the hint, the error that takes its place and the fixed line are one shape of line. It is hidden from assistive
 * technology, because the hint's words say what it is.
 *
 * The browser validation specimen draws it in its live card and in its key.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <InfoIcon className="size-4" />
 * ```
 */
export function InfoIcon({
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
      <path d="M10 9v4.5M10 6.5v.01" />
    </svg>
  )
}
