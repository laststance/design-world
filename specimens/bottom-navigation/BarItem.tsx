import type { ReactElement } from 'react'

import { badgeWords } from './bar-model.ts'
import type { Badge, Destination } from './bar-model.ts'
import {
  BADGE_COUNT_CLASS,
  BADGE_DOT_CLASS,
  ITEM_BASE_CLASS,
  ITEM_CURRENT_CLASS,
  ITEM_LIVE_CLASS,
  ITEM_REST_CLASS,
  PILL_CLASS,
  PILL_CURRENT_CLASS,
  PILL_REST_CLASS,
} from './class-names.ts'

/** What {@link BarItemFace} draws. */
interface BarItemFaceProps {
  /** The destination the item leads to. */
  readonly destination: Destination
  /** The badge on the icon. */
  readonly badge: Badge
  /** Whether the item is the current one: its pill is solid. */
  readonly isCurrent: boolean
  /** Classes added to the pill, which a pinned sample uses to hold a hover on. */
  readonly pillClassName?: string
}

/**
 * The inside of an item: the icon on its pill, the badge with its hidden words, and the label. The real item
 * ({@link BarItem}) and the pinned samples of the key both draw it, so that a sample is never a different drawing.
 *
 * @param props - The destination, the badge, whether it is current and the pill's extra classes.
 * @returns The icon, the badge and the label, for the item that holds them.
 *
 * @example
 * ```tsx
 * <BarItemFace badge={{ kind: 'dot' }} destination={DESTINATIONS.files} isCurrent={false} />
 * ```
 */
export function BarItemFace({
  destination,
  badge,
  isCurrent,
  pillClassName = '',
}: BarItemFaceProps): ReactElement {
  const pillLook = isCurrent ? PILL_CURRENT_CLASS : PILL_REST_CLASS
  return (
    <>
      <span className={`${PILL_CLASS} ${pillLook} ${pillClassName}`.trim()}>
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height="22"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={destination.strokeWidth}
          viewBox="0 0 24 24"
          width="22"
        >
          <path d={destination.iconPath} />
        </svg>
        {/* A count shows its number, a dot shows nothing: both say the same fact in hidden words */}
        {badge.kind === 'count' ? (
          <span className={BADGE_COUNT_CLASS}>
            {badge.count}
            <span className="sr-only">{badgeWords(badge)}</span>
          </span>
        ) : null}
        {badge.kind === 'dot' ? (
          <span className={BADGE_DOT_CLASS}>
            <span className="sr-only">{badgeWords(badge)}</span>
          </span>
        ) : null}
      </span>
      <span>{destination.label}</span>
    </>
  )
}

/** What {@link BarItem} draws. */
interface BarItemProps {
  /** The destination the item leads to. */
  readonly destination: Destination
  /** The badge on the icon. */
  readonly badge: Badge
  /** Whether the item is the current one: it says `aria-current="page"`. */
  readonly isCurrent: boolean
  /** What happens when the item is pressed, by mouse, finger or the Enter key. */
  readonly onPress: () => void
}

/**
 * One item of a bottom bar: a link that says `aria-current="page"` while it is the current one. A press, a tap or the
 * Enter key moves the current mark to it and goes nowhere, since the screen it leads to is a drawing.
 *
 * {@link PhoneBar} draws one for each destination of its bar.
 *
 * @param props - The destination, the badge, whether it is current and the press handler.
 * @returns The list item with its link.
 *
 * @example
 * ```tsx
 * <BarItem badge={{ kind: 'none' }} destination={DESTINATIONS.tasks} isCurrent onPress={() => undefined} />
 * ```
 */
export function BarItem({
  destination,
  badge,
  isCurrent,
  onPress,
}: BarItemProps): ReactElement {
  return (
    <li className="grid">
      <a
        aria-current={isCurrent ? 'page' : undefined}
        className={`${ITEM_BASE_CLASS} ${isCurrent ? ITEM_CURRENT_CLASS : ITEM_REST_CLASS} ${ITEM_LIVE_CLASS}`}
        href="#"
        onClick={(event) => {
          // The link leads to a drawing, so the page stays where it is
          event.preventDefault()
          onPress()
        }}
      >
        <BarItemFace
          badge={badge}
          destination={destination}
          isCurrent={isCurrent}
        />
      </a>
    </li>
  )
}
