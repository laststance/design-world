/**
 * The rules of a hide-on-scroll header, with no DOM in them: from the scroll offsets the page reports and from what the
 * header holds (focus, an open menu), they decide whether the header is on screen and which of its named states it is
 * in. The specimen's hook feeds the reducer and its components only draw the answer.
 */

/** How far from the top, in px, the page still counts as at the top: the header never leaves there. */
export const TOP_ZONE_PX = 4

/**
 * How far down the page must be scrolled, in px, before the header may leave: the height of the header and a little
 * more, so that it never slides away while the content under it is still the first screen.
 */
const HIDE_AFTER_PX = 72

/** How many px the page must travel down in one run before the header leaves; a smaller scroll is a nudge. */
const DOWN_TOLERANCE_PX = 10

/** How many px the page must travel up in one run before the header returns; a smaller scroll is a bounce. */
const UP_TOLERANCE_PX = 10

/** How long the header takes to slide, in ms: the duration of the transition in `class-names.ts`. */
export const SLIDE_MS = 200

/** The way the page last moved: not at all yet, down, or up. */
export type ScrollDirection = 'none' | 'down' | 'up'

/** One of the header's named states, which the page and its key say in words. */
type HeaderPhase =
  | 'at-top'
  | 'shown'
  | 'hiding'
  | 'hidden'
  | 'returning'
  | 'pinned-by-focus'
  | 'pinned-by-menu'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<HeaderPhase, string>> = {
  'at-top': 'At the top',
  shown: 'Shown',
  hiding: 'Hiding',
  hidden: 'Hidden',
  returning: 'Returning',
  'pinned-by-focus': 'Pinned by focus',
  'pinned-by-menu': 'Pinned by a menu',
}

/** Everything the header's rules know. */
export interface HeaderState {
  /** The page's scroll offset in px, kept between 0 and the end of the page. */
  readonly scrollTop: number
  /** The way the page moved last. */
  readonly direction: ScrollDirection
  /** How many px the page has travelled in {@link HeaderState.direction} without turning round. */
  readonly travelPx: number
  /** Whether the scroll alone wants the header on screen: it left on the way down and has not returned. */
  readonly wantsShown: boolean
  /** Whether focus is on a control inside the header. */
  readonly isFocusInside: boolean
  /** Whether a menu opened from the header is open. */
  readonly isMenuOpen: boolean
  /** Whether the person asked their system for less motion: the header then moves at once. */
  readonly isMotionReduced: boolean
  /** Whether the header is on its way in or out, which lasts {@link SLIDE_MS}. */
  readonly isSliding: boolean
  /** How many slides have started, so that a slide that begins during another restarts the wait for its end. */
  readonly slideCount: number
}

/** What can happen to the header. */
export type HeaderAction =
  | { readonly type: 'scroll'; readonly top: number; readonly maxTop: number }
  | { readonly type: 'focus'; readonly isInside: boolean }
  | { readonly type: 'menu'; readonly isOpen: boolean }
  | { readonly type: 'motion'; readonly isReduced: boolean }
  | { readonly type: 'slid' }

/**
 * Builds the state the page starts in: scrolled to the top, nothing held, the header shown.
 *
 * The specimen's reducer starts from it.
 *
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialHeaderState(false).scrollTop // => 0
 * ```
 */
export function initialHeaderState(isMotionReduced: boolean): HeaderState {
  return {
    scrollTop: 0,
    direction: 'none',
    travelPx: 0,
    wantsShown: true,
    isFocusInside: false,
    isMenuOpen: false,
    isMotionReduced,
    isSliding: false,
    slideCount: 0,
  }
}

/**
 * Tells whether the header is on screen: held by focus or by an open menu, at the top of the page, or wanted by the
 * scroll.
 *
 * {@link headerReducer} compares it before and after each action to know when a slide starts, and {@link phaseOf} and
 * the header's own markup read it.
 *
 * @param state - The header's state.
 * @returns Whether the header is, or is sliding to be, on screen.
 *
 * @example
 * ```ts
 * isHeaderVisible({ ...initialHeaderState(false), scrollTop: 400, wantsShown: false }) // => false
 * ```
 */
export function isHeaderVisible(state: HeaderState): boolean {
  return (
    state.isMenuOpen ||
    state.isFocusInside ||
    state.scrollTop <= TOP_ZONE_PX ||
    state.wantsShown
  )
}

/**
 * Names the state the header is in. A menu that is open and then focus inside the header outrank the top of the page,
 * because they say why the header stays when the scroll would send it away.
 *
 * The status panel and the header's own marker read it on every render.
 *
 * @param state - The header's state.
 * @returns One of the seven named states.
 *
 * @example
 * ```ts
 * phaseOf({ ...initialHeaderState(false), scrollTop: 400, wantsShown: false }) // => 'hidden'
 * ```
 */
export function phaseOf(state: HeaderState): HeaderPhase {
  // A menu in the header holds it first
  if (state.isMenuOpen) {
    return 'pinned-by-menu'
  }
  // Then focus on a control of it
  if (state.isFocusInside) {
    return 'pinned-by-focus'
  }
  const isVisible = isHeaderVisible(state)
  // A slide on its way is named by where it goes
  if (state.isSliding) {
    return isVisible ? 'returning' : 'hiding'
  }
  // At the top of the page the header is in its place, whatever it did before
  if (state.scrollTop <= TOP_ZONE_PX) {
    return 'at-top'
  }
  return isVisible ? 'shown' : 'hidden'
}

/**
 * Decides whether the scroll wants the header on screen after a move. The top of the page always does; a run of
 * scrolling down past the first screen sends it away, and a run of scrolling up brings it back at once, wherever the
 * page stands. Anything shorter than a tolerance leaves the decision as it was.
 *
 * {@link headerReducer} calls it for each scroll offset it takes.
 *
 * @param wasShown - What the scroll wanted before the move.
 * @param direction - The way the page just moved.
 * @param travelPx - How far it has gone that way without turning round.
 * @param top - The offset it moved to.
 * @returns Whether the scroll wants the header on screen.
 *
 * @example
 * ```ts
 * wantsShownAfter(true, 'down', 40, 300) // => false
 * wantsShownAfter(false, 'up', 12, 300) // => true
 * ```
 */
export function wantsShownAfter(
  wasShown: boolean,
  direction: ScrollDirection,
  travelPx: number,
  top: number,
): boolean {
  // The top of the page always has the header
  if (top <= TOP_ZONE_PX) {
    return true
  }
  // A real run down, past the first screen, sends it away
  if (
    direction === 'down' &&
    travelPx >= DOWN_TOLERANCE_PX &&
    top > HIDE_AFTER_PX
  ) {
    return false
  }
  // A real run up brings it back from anywhere
  if (direction === 'up' && travelPx >= UP_TOLERANCE_PX) {
    return true
  }
  return wasShown
}

/**
 * Takes a new scroll offset: keeps it on the page (a rubber band past either end is no scroll), works out the way and
 * the run of the move, and lets {@link wantsShownAfter} decide.
 *
 * @param state - The state before the move.
 * @param top - The offset the browser reports.
 * @param maxTop - The last offset the page can reach.
 * @returns The state after the move, the same object when the page did not move.
 */
function scrolledTo(
  state: HeaderState,
  top: number,
  maxTop: number,
): HeaderState {
  const clamped = Math.min(Math.max(top, 0), Math.max(maxTop, 0))
  const distance = clamped - state.scrollTop
  // A repeated event, or a bounce past the end that clamps to where it was, moves nothing
  if (distance === 0) {
    return state
  }
  const direction: ScrollDirection = distance > 0 ? 'down' : 'up'
  const travelPx =
    direction === state.direction
      ? state.travelPx + Math.abs(distance)
      : Math.abs(distance)
  return {
    ...state,
    scrollTop: clamped,
    direction,
    travelPx,
    wantsShown: wantsShownAfter(state.wantsShown, direction, travelPx, clamped),
  }
}

/**
 * Applies one action, without the slide: the new facts and nothing about whether the header moves.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 */
function applied(state: HeaderState, action: HeaderAction): HeaderState {
  // One case for each thing that can happen to the header
  switch (action.type) {
    case 'scroll':
      return scrolledTo(state, action.top, action.maxTop)
    case 'focus':
      return { ...state, isFocusInside: action.isInside }
    case 'menu':
      return { ...state, isMenuOpen: action.isOpen }
    case 'motion':
      return { ...state, isMotionReduced: action.isReduced }
    case 'slid':
      return { ...state, isSliding: false }
  }
}

/**
 * The header's reducer: applies the action, and starts a slide when the header goes on or off screen, unless the person
 * asked for less motion, in which case it moves at once and never slides.
 *
 * The specimen's hook runs it with every scroll, focus change, menu change and end of a slide.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * headerReducer(initialHeaderState(false), { type: 'scroll', top: 300, maxTop: 900 }).wantsShown // => false
 * ```
 */
export function headerReducer(
  state: HeaderState,
  action: HeaderAction,
): HeaderState {
  const after = applied(state, action)
  // A change of what is on screen starts a slide, unless motion is reduced
  if (isHeaderVisible(state) !== isHeaderVisible(after)) {
    return {
      ...after,
      isSliding: !after.isMotionReduced,
      slideCount: after.slideCount + 1,
    }
  }
  // A person who asks for less motion in the middle of a slide ends it
  if (after.isMotionReduced && after.isSliding) {
    return { ...after, isSliding: false }
  }
  return after
}
