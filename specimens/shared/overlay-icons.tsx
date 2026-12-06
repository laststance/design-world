import type { ReactElement } from 'react'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * A cross drawn for this site: two strokes. It stands on every close control of the overlays and notices (a dialog, a
 * toast, a strip), and it is hidden from assistive technology, because the control's own name ("Close") says what it
 * does.
 *
 * It is drawn, not typed as a character, because a character that the page's faces lack is drawn in the machine's own
 * face, at its own width.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CloseIcon className="size-4" />
 * ```
 */
export function CloseIcon({ className = 'size-4' }: IconProps): ReactElement {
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
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}
