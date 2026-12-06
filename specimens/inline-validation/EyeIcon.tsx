import type { ReactElement } from 'react'

/** What {@link EyeIcon} draws. */
interface EyeIconProps {
  /** Whether the eye is struck through, the mark of a box that is masked and offers to show its characters. */
  readonly isStruck: boolean
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * An eye, drawn: open while the characters show, struck through while they are hidden. It is hidden from assistive
 * technology, since the button that holds it has a name of its own.
 *
 * The reveal button of the live box and the pinned boxes of the key draw it.
 *
 * @param props - Whether the eye is struck, and its classes.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <EyeIcon className="size-6" isStruck />
 * ```
 */
export function EyeIcon({
  isStruck,
  className = 'size-6',
}: EyeIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
      {/* The strike goes through the eye while the characters are hidden */}
      {isStruck ? <path d="M4 4l16 16" /> : null}
    </svg>
  )
}
