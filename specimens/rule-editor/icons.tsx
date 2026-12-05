import type { ReactElement } from 'react'

/** What every icon takes: nothing, because each is a decoration inside a button that has its own name. */
interface IconProps {
  /** The size in pixels of the icon's square; 20 by default. */
  readonly size?: number
}

/** The attributes every icon shares: a square on a 20 by 20 grid, drawn with the text colour, hidden from assistive technology. */
const SHARED = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const

/**
 * A minus in a circle: the mark of the button that removes a row or a group.
 *
 * The row buttons and the group's own button draw it inside a named button.
 *
 * @param props - The size.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <MinusIcon />
 * ```
 */
export function MinusIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg {...SHARED} height={size} width={size}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.5 10h7" />
    </svg>
  )
}

/**
 * A plus in a circle: the mark of the button that adds a row.
 *
 * The row buttons, the group's own button and the empty list's button draw it inside a named button.
 *
 * @param props - The size.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <PlusIcon />
 * ```
 */
export function PlusIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg {...SHARED} height={size} width={size}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.5v7M6.5 10h7" />
    </svg>
  )
}

/**
 * A plus between two brackets: the mark of the button that adds a group of rows.
 *
 * The row buttons draw it inside a named button.
 *
 * @param props - The size.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <GroupIcon />
 * ```
 */
export function GroupIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg {...SHARED} height={size} width={size}>
      <path d="M6 3.5H3.5v13H6M14 3.5h2.5v13H14" />
      <path d="M10 7v6M7 10h6" />
    </svg>
  )
}

/**
 * Two small triangles, one up and one down: the mark that says a pop-up button opens a list.
 *
 * The pop-up buttons draw it at their end.
 *
 * @param props - The size.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CaretsIcon size={14} />
 * ```
 */
export function CaretsIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg {...SHARED} height={size} width={size}>
      <path d="M6.5 8L10 4.5L13.5 8M6.5 12L10 15.5L13.5 12" />
    </svg>
  )
}

/**
 * A check mark: the mark of the chosen item of a pop-up's list.
 *
 * The list's items draw it in their indicator.
 *
 * @param props - The size.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CheckIcon size={16} />
 * ```
 */
export function CheckIcon({ size = 20 }: IconProps): ReactElement {
  return (
    <svg {...SHARED} height={size} width={size}>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  )
}
