import type { ReactElement } from 'react'

import {
  COLLAPSED_LABEL_CLASS,
  COLLAPSED_PILL_CLASS,
  COUNT_BADGE_CLASS,
  DOT_BADGE_CLASS,
  EXPANDED_LABEL_CLASS,
  EXPANDED_PILL_CLASS,
  FAB_CLASS,
  FAB_WIDTH_CLASS,
  INDICATOR_REAL_CLASS,
  INDICATOR_SELECTED_CLASS,
  ITEM_BUTTON_CLASS,
  MENU_BUTTON_CLASS,
  ROW_COUNT_BADGE_CLASS,
  ROW_DOT_BADGE_CLASS,
  SELECTED_LABEL_CLASS,
} from './class-names.ts'
import { RailIcon } from './rail-icons.tsx'
import { badgeWords } from './rail-model.ts'
import type { Badge, Destination } from './rail-model.ts'

/** The id of the list of destinations, which the menu button says it controls. */
export const DESTINATION_LIST_ID = 'rail-destinations'

/** What {@link BadgeMark} draws. */
interface BadgeMarkProps {
  /** The badge to draw. */
  readonly badge: Badge
  /** Whether the badge stands in an expanded item's row and not on a collapsed item's icon. */
  readonly isInRow: boolean
}

/**
 * The visible mark of a badge: a count or a dot. It is hidden from assistive technology, because the item carries the
 * same fact in words ({@link badgeWords}).
 *
 * {@link RailItemFace} draws it on every item that has a badge.
 *
 * @param props - The badge and where it stands.
 * @returns The mark, or nothing for no badge.
 *
 * @example
 * ```tsx
 * <BadgeMark badge={{ kind: 'count', count: 3 }} isInRow={false} />
 * ```
 */
function BadgeMark({ badge, isInRow }: BadgeMarkProps): ReactElement | null {
  // No badge draws nothing
  if (badge.kind === 'none') {
    return null
  }
  // A count shows its number
  if (badge.kind === 'count') {
    return (
      <span
        aria-hidden="true"
        className={isInRow ? ROW_COUNT_BADGE_CLASS : COUNT_BADGE_CLASS}
      >
        {badge.count}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={isInRow ? ROW_DOT_BADGE_CLASS : DOT_BADGE_CLASS}
    />
  )
}

/** What {@link RailItemFace} draws. */
interface RailItemFaceProps {
  /** The destination the item is of. */
  readonly destination: Destination
  /** Whether the rail is expanded: the label stands beside the icon, in a pill that spans the row. */
  readonly isExpanded: boolean
  /** Whether this is the current destination: its label is bold. */
  readonly isSelected: boolean
  /** The classes that give the indicator its look: the real item's, or a pinned sample's. */
  readonly indicatorClass: string
}

/**
 * What stands inside a destination's button: the icon in its indicator, the label and the badge. The collapsed rail
 * puts the label under the icon, and the indicator is a pill behind the icon alone; the expanded rail puts the label
 * beside the icon, and the indicator is the whole row.
 *
 * The real item and the pinned samples of the state key both draw it, so that a sample cannot drift from the item.
 *
 * @param props - The destination, the rail's form, whether it is current and the indicator's classes.
 * @returns The face.
 *
 * @example
 * ```tsx
 * <RailItemFace destination={DESTINATIONS[0]} indicatorClass="bg-white/10" isExpanded={false} isSelected={false} />
 * ```
 */
export function RailItemFace({
  destination,
  isExpanded,
  isSelected,
  indicatorClass,
}: RailItemFaceProps): ReactElement {
  const labelWeight = isSelected ? SELECTED_LABEL_CLASS : ''
  // The expanded rail puts the label beside the icon in one pill
  if (isExpanded) {
    return (
      <span className={`${EXPANDED_PILL_CLASS} ${indicatorClass}`}>
        <RailIcon name={destination.id} />
        <span className={`${EXPANDED_LABEL_CLASS} ${labelWeight}`}>
          {destination.label}
        </span>
        <BadgeMark badge={destination.badge} isInRow />
      </span>
    )
  }
  return (
    <span className="flex w-full flex-col items-center gap-1 py-1">
      <span className={`${COLLAPSED_PILL_CLASS} ${indicatorClass}`}>
        <RailIcon name={destination.id} />
        <BadgeMark badge={destination.badge} isInRow={false} />
      </span>
      <span className={`${COLLAPSED_LABEL_CLASS} ${labelWeight}`}>
        {destination.label}
      </span>
    </span>
  )
}

/** What {@link RailItem} needs. */
interface RailItemProps {
  /** The destination the item leads to. */
  readonly destination: Destination
  /** Whether the item is the current destination. */
  readonly isSelected: boolean
  /** Whether the rail is expanded. */
  readonly isExpanded: boolean
  /** Called when the item is pressed, with the mouse, a finger, Enter or Space. */
  readonly onPress: () => void
}

/**
 * One destination of the rail: a button that says `aria-current="page"` while it is the current one, and
 * `aria-disabled` while it is off (it still takes the focus, so that a keyboard reader can learn why it is off). A
 * badge's meaning follows the label in hidden words.
 *
 * The specimen draws one for each destination.
 *
 * @param props - The destination, whether it is current, the rail's form and the handler.
 * @returns The list item with its button.
 *
 * @example
 * ```tsx
 * <RailItem destination={DESTINATIONS[1]} isExpanded={false} isSelected={false} onPress={openCalendar} />
 * ```
 */
export function RailItem({
  destination,
  isSelected,
  isExpanded,
  onPress,
}: RailItemProps): ReactElement {
  const words = badgeWords(destination.badge)
  return (
    <li>
      <button
        aria-current={isSelected ? 'page' : undefined}
        aria-disabled={destination.isDisabled ? true : undefined}
        className={ITEM_BUTTON_CLASS}
        onClick={onPress}
        type="button"
      >
        <RailItemFace
          destination={destination}
          indicatorClass={
            isSelected ? INDICATOR_SELECTED_CLASS : INDICATOR_REAL_CLASS
          }
          isExpanded={isExpanded}
          isSelected={isSelected}
        />
        {words === null ? null : <span className="sr-only">{words}</span>}
      </button>
    </li>
  )
}

/** What {@link MenuButton} needs. */
interface MenuButtonProps {
  /** Whether the rail is expanded. */
  readonly isExpanded: boolean
  /** Called when the button is pressed. */
  readonly onPress: () => void
}

/**
 * The menu button of the rail's top slot: it swaps the labels between under the icons and beside them. It keeps one
 * name, "Menu", and says the rail's form with `aria-expanded`, so a screen reader hears the change and not a new name.
 * It is the control that takes the focus when the stage lets the reader into the frame.
 *
 * @param props - Whether the rail is expanded and the handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <MenuButton isExpanded={false} onPress={toggleRail} />
 * ```
 */
export function MenuButton({
  isExpanded,
  onPress,
}: MenuButtonProps): ReactElement {
  return (
    <button
      aria-controls={DESTINATION_LIST_ID}
      aria-expanded={isExpanded}
      aria-label="Menu"
      className={`${MENU_BUTTON_CLASS} ${isExpanded ? 'self-start' : ''}`}
      data-specimen-start=""
      onClick={onPress}
      type="button"
    >
      <RailIcon name="menu" />
    </button>
  )
}

/** What {@link ComposeButton} needs. */
interface ComposeButtonProps {
  /** Whether the rail is expanded: the button then shows its label and spans the rail. */
  readonly isExpanded: boolean
  /** Called when the button is pressed. */
  readonly onPress: () => void
}

/**
 * The floating action button of the rail's top slot: the screen's one main action. Collapsed it is an icon in a square;
 * expanded it is as wide as the rail and shows its word. Its name is "Compose" in both forms.
 *
 * @param props - Whether the rail is expanded and the handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ComposeButton isExpanded onPress={compose} />
 * ```
 */
export function ComposeButton({
  isExpanded,
  onPress,
}: ComposeButtonProps): ReactElement {
  return (
    <button
      className={`${FAB_CLASS} ${isExpanded ? FAB_WIDTH_CLASS.expanded : FAB_WIDTH_CLASS.collapsed}`}
      onClick={onPress}
      type="button"
    >
      <RailIcon name="compose" />
      <span className={isExpanded ? 'text-sm font-semibold' : 'sr-only'}>
        Compose
      </span>
    </button>
  )
}
