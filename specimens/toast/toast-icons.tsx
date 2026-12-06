import type { ReactElement } from 'react'

/**
 * An exclamation mark drawn for this site: a stroke and a dot. It is the corner mark of a warning toast, and it is hidden
 * from assistive technology, because the toast's own words say what happened.
 *
 * The outlined toast draws it; the check and the cross of the other two kinds come from the shared icons.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ExclamationIcon className="size-5" />
 * ```
 */
export function ExclamationIcon({
  className = 'size-5',
}: {
  readonly className?: string
}): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="3"
      viewBox="0 0 24 24"
    >
      <path d="M12 5v9" />
      <path d="M12 19.5v.01" />
    </svg>
  )
}
