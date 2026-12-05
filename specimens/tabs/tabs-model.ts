/** The words of one tab and of its panel. */
export interface TabItem {
  /** The tab's value, which also names its panel. */
  readonly value: string
  /** The words on the tab. */
  readonly label: string
  /** The sentence the panel shows. */
  readonly text: string
  /** Whether the tab cannot be chosen; not by default. */
  readonly isDisabled?: boolean
}

/** Ten tabs, too many for a phone: the list that scrolls sideways. One of them is disabled. */
export const HARBOUR_TABS: readonly TabItem[] = [
  {
    value: 'overview',
    label: 'Overview',
    text: 'Forty berths on six piers, one fuel dock and a walk every Saturday.',
  },
  {
    value: 'berths',
    label: 'Berths',
    text: 'Berths are given by the year. Pier 4 has the longest ones, up to ten metres.',
  },
  {
    value: 'piers',
    label: 'Piers',
    text: 'Six piers run out from the shore. Pier 4 is closed until noon on Tuesdays.',
  },
  {
    value: 'fuel',
    label: 'Fuel dock',
    text: 'The fuel dock opens at eight and closes at six. Pay at the kiosk.',
  },
  {
    value: 'insurance',
    label: 'Insurance',
    text: 'A certificate is kept on file for every boat and checked each March.',
  },
  {
    value: 'rules',
    label: 'Rules',
    text: 'Keep ropes coiled, keep walkways clear and keep the engine quiet before eight.',
  },
  {
    value: 'events',
    label: 'Events',
    text: 'The weekly walk starts at seven by the east pier. A supper follows each month.',
  },
  {
    value: 'contacts',
    label: 'Contacts',
    text: 'The office is open on weekdays. The fuel dock has its own number.',
  },
  {
    value: 'archive',
    label: 'Archive',
    text: 'Old tide tables and notices. This tab is switched off until the archive is moved.',
    isDisabled: true,
  },
  {
    value: 'settings',
    label: 'Settings',
    text: 'Choose how notices reach you: by letter, by message or not at all.',
  },
]

/** Six tabs for the vertical form, more than the list shows at once. */
export const ACCOUNT_TABS: readonly TabItem[] = [
  {
    value: 'profile',
    label: 'Profile',
    text: 'Your name, your boat and the berth you hold.',
  },
  {
    value: 'billing',
    label: 'Billing',
    text: 'Dues are paid by direct debit on the first of each month.',
  },
  {
    value: 'alerts',
    label: 'Alerts',
    text: 'A message goes out when your berth is inspected or a pier is closed.',
  },
  {
    value: 'privacy',
    label: 'Privacy',
    text: 'The berth list shows boat names only, never addresses.',
  },
  {
    value: 'guests',
    label: 'Guests',
    text: 'Guests may stay two nights at a free berth without a fee.',
  },
  {
    value: 'help',
    label: 'Help',
    text: 'Ask the office, or read the rules once more.',
  },
]

/** Three tabs that fit with room to spare: the centred form. */
export const RANGE_TABS: readonly TabItem[] = [
  { value: 'day', label: 'Day', text: 'High water at 06:40 and 19:05.' },
  {
    value: 'week',
    label: 'Week',
    text: 'A full week of tides, one row for each day.',
  },
  {
    value: 'month',
    label: 'Month',
    text: 'The month at a glance, with spring tides marked.',
  },
]

/** The span a thing takes along one axis of the screen. */
interface Span {
  /** Where it starts, in the units of the screen. */
  readonly start: number
  /** Where it ends. */
  readonly end: number
}

/** The room left between a tab brought into view and the edge of its list. */
const REVEAL_MARGIN_PX = 8

/**
 * Works out how far a scrolling tab list has to be scrolled to show one tab whole, with a little room around it.
 *
 * The list calls it when a tab takes focus, by the arrow keys, Home, End or a press, so that a focused tab is never
 * half hidden under the edge of a list that scrolls.
 *
 * @param view - The part of the list that shows, along the scrolling axis.
 * @param tab - The tab, along the same axis.
 * @param scrollOffset - How far the list is scrolled now.
 * @returns The offset to scroll to: the same offset when the tab is already whole in view, and the nearest one that
 * shows it otherwise.
 *
 * @example
 * ```ts
 * offsetToReveal({ start: 0, end: 200 }, { start: 260, end: 360 }, 0) // => 168
 * offsetToReveal({ start: 0, end: 200 }, { start: 20, end: 120 }, 40) // => 40
 * ```
 */
export function offsetToReveal(
  view: Span,
  tab: Span,
  scrollOffset: number,
): number {
  // A tab that starts before the edge of the view is brought back from the near edge
  if (tab.start < view.start + REVEAL_MARGIN_PX) {
    return scrollOffset - (view.start + REVEAL_MARGIN_PX - tab.start)
  }
  // A tab that ends after the far edge is brought in from it
  if (tab.end > view.end - REVEAL_MARGIN_PX) {
    return scrollOffset + (tab.end - (view.end - REVEAL_MARGIN_PX))
  }
  // A tab that is whole in view leaves the list where it is
  return scrollOffset
}
