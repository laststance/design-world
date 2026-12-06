import type { ReactElement } from 'react'

/** What {@link ZoomIcon} draws. */
interface ZoomIconProps {
  /** Whether the magnifier carries a plus (zoom in) or a minus alone (zoom out). */
  readonly direction: 'in' | 'out'
  /** The classes of the `<svg>`: its size. */
  readonly className?: string
}

/**
 * A magnifier drawn for this site, with a plus or a minus in its glass. It stands in a button that shows no words and
 * is hidden from assistive technology, since the button's own name says what it does.
 *
 * The viewer's Zoom in and Zoom out buttons and the state key's pressed sample draw it.
 *
 * @param props - The direction and the classes.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ZoomIcon direction="in" />
 * ```
 */
export function ZoomIcon({
  direction,
  className = 'size-5',
}: ZoomIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m20 20-4.5-4.5" />
      <path d="M8 10.5h5" />
      {/* A plus has an upright stroke too; a minus has none */}
      {direction === 'in' ? <path d="M10.5 8v5" /> : null}
    </svg>
  )
}
