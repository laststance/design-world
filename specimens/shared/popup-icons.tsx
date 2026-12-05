import type { ReactElement } from 'react'

/** The four ways an {@link ArrowIcon} points. */
export type ArrowDirection = 'up' | 'down' | 'left' | 'right'

/** What every icon of this file takes. */
interface IconProps {
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * A check mark drawn for this site: a line of two strokes. It marks a ticked menu item and a selected chip, and it is
 * hidden from assistive technology, because the control's own state (`aria-checked`, `aria-pressed`) says it in words.
 *
 * The dropdown menu and the chip specimens draw it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CheckIcon className="size-4" />
 * ```
 */
export function CheckIcon({ className = 'size-4' }: IconProps): ReactElement {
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
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

/**
 * A small chevron that points down: it tells that a button opens something below it. It is hidden from assistive
 * technology, because the button's `aria-expanded` and its menu say what opens.
 *
 * The dropdown menu and the pull-down button specimens draw it on their buttons.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ChevronDownIcon className="size-3.5" />
 * ```
 */
export function ChevronDownIcon({
  className = 'size-3.5',
}: IconProps): ReactElement {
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
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

/**
 * A small chevron that points right: it tells that an item has a next level behind it. It is hidden from assistive
 * technology, because the item's own words say it.
 *
 * It is drawn, not typed as a character, because a character that the page's face lacks is drawn in the machine's own
 * face, whose width differs from one machine to the next and moves what stands beside it.
 *
 * The cascader draws it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <NextLevelIcon className="size-3.5" />
 * ```
 */
export function NextLevelIcon({
  className = 'size-3.5',
}: IconProps): ReactElement {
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
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

/**
 * A small chevron that points left: it tells that a button goes back a level. It is hidden from assistive technology,
 * because the button's own words say it.
 *
 * It is drawn, not typed as a character, for the reason {@link NextLevelIcon} gives.
 *
 * The cascader draws it.
 *
 * @param props - The classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <PreviousLevelIcon className="size-3.5" />
 * ```
 */
export function PreviousLevelIcon({
  className = 'size-3.5',
}: IconProps): ReactElement {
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
      <path d="m15 6-6 6 6 6" />
    </svg>
  )
}

/**
 * An arrow that points up, down, left or right: it tells the way a page moves, what comes next or which way a card
 * turns. It is hidden from assistive technology, because the words beside it say it.
 *
 * It is drawn, not typed as a character, for the reason {@link NextLevelIcon} gives.
 *
 * The hide-on-scroll header, the odometer and the 3D tilt's Face buttons draw it.
 *
 * @param props - The way the arrow points and the classes of the icon.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ArrowIcon className="size-4" direction="down" />
 * ```
 */
export function ArrowIcon({
  direction,
  className = 'size-4',
}: IconProps & { readonly direction: ArrowDirection }): ReactElement {
  const turn = { up: -90, down: 90, left: 180, right: 0 }[direction]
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
      <g transform={`rotate(${String(turn)} 12 12)`}>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </g>
    </svg>
  )
}
