import type { ReactElement } from 'react'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size and the colour it takes from the text (`currentColor`). */
  readonly className?: string
}

/** The attributes every icon of this file shares: a stroke drawn in the text's colour, hidden from assistive technology. */
const STROKE_ICON = {
  'aria-hidden': true,
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  strokeWidth: '2',
  viewBox: '0 0 24 24',
} as const

/**
 * A dash drawn for this site: it stands in the check box that is mixed (some, not all, of the packs are ticked). It is
 * drawn, not typed as a character, so that no machine face decides how wide it is.
 *
 * The check boxes of the list and of its key draw it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <DashIcon className="size-3.5" />
 * ```
 */
export function DashIcon({ className = 'size-3.5' }: IconProps): ReactElement {
  return (
    <svg {...STROKE_ICON} className={className} strokeWidth="3">
      <path d="M6 12h12" />
    </svg>
  )
}

/**
 * A cross drawn for this site: it clears the selection, or takes one pack out of it. The button that holds it has a name.
 *
 * The toolbar swap, the floating bar, the sticky header, the smart select and the inspector draw it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CrossIcon className="size-4" />
 * ```
 */
export function CrossIcon({ className = 'size-4' }: IconProps): ReactElement {
  return (
    <svg {...STROKE_ICON} className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/**
 * A copy mark drawn for this site: two sheets, one behind the other. It stands for Copy to… where the row has no room for
 * the words, and the button that holds it keeps the words as its name.
 *
 * The sticky header draws it on a phone.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CopyIcon className="size-5" />
 * ```
 */
export function CopyIcon({ className = 'size-5' }: IconProps): ReactElement {
  return (
    <svg {...STROKE_ICON} className={className}>
      <rect height="12" rx="2" width="12" x="9" y="9" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </svg>
  )
}

/**
 * A bin drawn for this site: it stands for Delete where the row has no room for the words, and the button that holds it
 * keeps the words, with the count, as its name.
 *
 * The sticky header draws it on a phone.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <TrashIcon className="size-5" />
 * ```
 */
export function TrashIcon({ className = 'size-5' }: IconProps): ReactElement {
  return (
    <svg {...STROKE_ICON} className={className}>
      <path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  )
}
