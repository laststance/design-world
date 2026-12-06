import type { ReactElement } from 'react'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/** What {@link SpinnerIcon} takes: the classes of every icon, and whether the ring is held still. */
interface SpinnerIconProps extends IconProps {
  /** Whether the ring is held still, as a state key's sample is: it runs no animation. */
  readonly isStill?: boolean
}

/**
 * A circle with a cross: the mark in front of an error message. It is hidden from assistive technology, because the
 * message's own words ("Error: …") already say what it is.
 *
 * The form, character counter and inline edit specimens draw it in front of every error line.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ErrorIcon className="size-4" />
 * ```
 */
export function ErrorIcon({ className = 'size-4' }: IconProps): ReactElement {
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
      <path d="M7 7l6 6M13 7l-6 6" />
    </svg>
  )
}

/**
 * A ring with a gap that turns while something is sent. Under reduced motion it stays still: the words beside it
 * ("Sending…") carry the state. A key's sample of the working look holds it still too (`isStill`), because a state
 * key's samples run no animation that never ends.
 *
 * The form and inline edit specimens draw it in a button or a row while a save is on its way.
 *
 * @param props - The classes of the icon, and whether to hold it still.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <SpinnerIcon className="size-4" />
 * ```
 */
export function SpinnerIcon({
  className = 'size-4',
  isStill = false,
}: SpinnerIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      // A sample held still in a key never turns; the live spinner turns for a reader who welcomes motion
      className={isStill ? className : `${className} motion-safe:animate-spin`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="3"
      viewBox="0 0 24 24"
    >
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  )
}
