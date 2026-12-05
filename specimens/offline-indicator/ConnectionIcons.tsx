import type { ReactElement } from 'react'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/** What {@link RetryIcon} takes besides the classes. */
interface RetryIconProps extends IconProps {
  /** Whether the icon turns where motion is welcome; a sample that is a picture holds it still. */
  readonly isTurning?: boolean
}

/**
 * Four rising bars crossed by a slash: the sign of a connection that is cut. Drawn for this site and hidden from
 * assistive technology, because the word beside it ("Disconnected") says it.
 *
 * The reconnect overlay draws it in its disconnected phase.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <NoSignalIcon className="size-10" />
 * ```
 */
export function NoSignalIcon({
  className = 'size-10',
}: IconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path d="M5 20v-3M10 20v-6M15 20v-9M20 20V5" />
      <path d="m3 3 18 18" />
    </svg>
  )
}

/**
 * Two arrows that chase each other round a circle: the sign of a try on its way. It turns only where motion is
 * welcome; otherwise it stands still, and the word beside it ("Connecting…") carries the state.
 *
 * The reconnect overlay draws it in its connecting phase.
 *
 * @param props - The classes of the icon and whether it turns.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <RetryIcon className="size-10" />
 * ```
 */
export function RetryIcon({
  className = 'size-10',
  isTurning = true,
}: RetryIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={
        isTurning ? `${className} motion-safe:animate-spin` : className
      }
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path d="M19.5 11a7.5 7.5 0 0 0-13-4.5L5 8" />
      <path d="M5 3.5V8h4.5" />
      <path d="M4.5 13a7.5 7.5 0 0 0 13 4.5L19 16" />
      <path d="M19 20.5V16h-4.5" />
    </svg>
  )
}
