import type { ReactElement } from 'react'

/** What {@link RefreshIcon} draws. */
interface RefreshIconProps {
  /** Its classes: its size and colour, and how it turns. */
  readonly className: string
  /** A turn in degrees, for the indicator that turns with the pull; none by default. */
  readonly turn?: number
}

/**
 * The refresh mark: a ring that is nearly closed, with an arrow at its open end, drawn on a 24 grid at a stroke of 2. It
 * is a picture beside words that say the same, so it is hidden from assistive technology.
 *
 * Drawn by the Refresh button, by the indicator above the list, and by the key's samples.
 *
 * @param props - Its classes and its turn.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <RefreshIcon className="size-5" />
 * ```
 */
export function RefreshIcon({
  className,
  turn = 0,
}: RefreshIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      style={
        turn === 0 ? undefined : { transform: `rotate(${String(turn)}deg)` }
      }
      viewBox="0 0 24 24"
    >
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5v4h-4" />
    </svg>
  )
}
