import type { SpecimenState } from '../../lib/specimen-states.ts'

/** What the bar's dropdown remembers: whether its panel shows, and whether a press has pinned it open. */
export interface BarMenuState {
  /** Whether the panel of destinations shows. */
  readonly isOpen: boolean
  /**
   * Whether a press, the keyboard or the start state holds the panel open. A panel that only a hovering pointer
   * opened is not pinned, and goes when the pointer leaves it.
   */
  readonly isPinned: boolean
}

/** What happens to the dropdown, from the pointer, the keyboard or the page. */
export type BarMenuEvent =
  /** A mouse or a pen came onto the trigger or the panel. */
  | 'hover-enter'
  /** The mouse or the pen left both the trigger and the panel (after a short grace). */
  | 'hover-leave'
  /** The trigger was pressed: a click, a tap, Enter or Space. */
  | 'press'
  /** Escape, with the focus inside the dropdown. */
  | 'escape'
  /** A press landed somewhere else on the page. */
  | 'outside-press'
  /** The focus moved out of the trigger and the panel together. */
  | 'focus-left'
  /** A destination in the panel was chosen. */
  | 'choose'
  /** The page scrolled, which leaves the panel over content that the reader has moved on from. */
  | 'scroll'

/**
 * How far the page has scrolled before the bar counts as having content under it: the bar then takes a denser ground
 * and a brighter edge, so that text over a bright picture keeps its contrast.
 */
const SCROLLED_AFTER_PX = 8

/**
 * How far the page may scroll under an open dropdown before it goes: a browser that brings a control into view moves
 * the page by a few px, and that is no reader moving on.
 */
const SCROLLED_AWAY_AFTER_PX = 8

/** How long a hovering pointer may be off the trigger and the panel (crossing the gap between them) before the panel goes. */
export const LEAVE_GRACE_MS = 140

/**
 * Gives the state the dropdown starts in. The still state `open` starts with the panel showing and pinned, so that a
 * pointer that is nowhere near it does not take it away.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The dropdown's first state.
 *
 * @example
 * ```ts
 * initialBarMenuState('open') // => { isOpen: true, isPinned: true }
 * ```
 */
export function initialBarMenuState(initialState: SpecimenState): BarMenuState {
  const isOpen = initialState === 'open'
  return { isOpen, isPinned: isOpen }
}

/**
 * Moves the dropdown on one event. A hovering pointer opens it without pinning it and its leaving closes it; a press
 * pins it (and a press on a pinned one closes it), so that a reader who hovered and then clicked is not shut out of
 * what they were reading; every way out (Escape, a press elsewhere, the focus leaving, a choice) closes it.
 *
 * The bar's component calls it for each event of its trigger and panel.
 *
 * @param state - The state before the event.
 * @param event - What happened.
 * @returns The state after the event; the same object when nothing changes.
 *
 * @example
 * ```ts
 * nextBarMenuState({ isOpen: false, isPinned: false }, 'hover-enter') // => { isOpen: true, isPinned: false }
 * nextBarMenuState({ isOpen: true, isPinned: false }, 'press') // => { isOpen: true, isPinned: true }
 * ```
 */
export function nextBarMenuState(
  state: BarMenuState,
  event: BarMenuEvent,
): BarMenuState {
  // Hovering opens a closed panel and leaves an open one as it is, pinned or not
  if (event === 'hover-enter') {
    return state.isOpen ? state : { isOpen: true, isPinned: false }
  }
  // Leaving closes only a panel that the pointer alone opened
  if (event === 'hover-leave') {
    return state.isOpen && !state.isPinned
      ? { isOpen: false, isPinned: false }
      : state
  }
  // A press pins a panel, and a press on a pinned panel closes it
  if (event === 'press') {
    return state.isOpen && state.isPinned
      ? { isOpen: false, isPinned: false }
      : { isOpen: true, isPinned: true }
  }
  // Every other event is a way out
  return state.isOpen ? { isOpen: false, isPinned: false } : state
}

/**
 * Tells whether the page has scrolled far enough for content to lie under the bar.
 *
 * The bar's component calls it on every scroll of the page.
 *
 * @param scrollY - How far the page has scrolled, in px.
 * @returns Whether it is past {@link SCROLLED_AFTER_PX}.
 *
 * @example
 * ```ts
 * isScrolled(0) // => false
 * isScrolled(120) // => true
 * ```
 */
export function isScrolled(scrollY: number): boolean {
  return scrollY > SCROLLED_AFTER_PX
}

/**
 * Tells whether the page has scrolled far enough from where it stood when the dropdown opened for the panel to be over
 * content that the reader has left.
 *
 * The dropdown calls it on every scroll while it is open.
 *
 * @param topWhenOpened - How far the page had scrolled when the panel opened, in px.
 * @param topNow - How far it has scrolled now, in px.
 * @returns Whether the page moved more than {@link SCROLLED_AWAY_AFTER_PX}, either way.
 *
 * @example
 * ```ts
 * hasScrolledAway(0, 3) // => false
 * hasScrolledAway(0, 300) // => true
 * hasScrolledAway(300, 120) // => true
 * ```
 */
export function hasScrolledAway(
  topWhenOpened: number,
  topNow: number,
): boolean {
  return Math.abs(topNow - topWhenOpened) > SCROLLED_AWAY_AFTER_PX
}
