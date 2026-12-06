/**
 * How far a tab is kept from the edge of its track, in px: the room that a step takes at an end of the track
 * (`--space-56` in `entry-page.css`: the step's 4px inset, its width up to 48px, and 4px clear of it), so that a tab that
 * is brought into view is not left under the step or its scrim.
 */
const TAB_REVEAL_MARGIN_PX = 56

/**
 * One pixel's worth of room: a scroll position is a fraction of a px on a screen with a device pixel ratio of 2 or 3,
 * so "at the end" is within this of the end, not exactly at it.
 */
const SCROLL_POSITION_TOLERANCE_PX = 1

/** How many px a wheel of lines (Firefox's notch) moves: the height of a line of the page's text, near enough. */
const WHEEL_LINE_PX = 16

/** The sizes of a track of tabs that scrolls sideways, as the browser reports them. */
interface TabTrackSizes {
  /** How far the track is scrolled from its start. */
  readonly scrollLeft: number
  /** The width of the track's box without its scrollbar. */
  readonly clientWidth: number
  /** The width of everything in the track. */
  readonly scrollWidth: number
}

/** One tab's place in the track: its left edge from the start of the track's content, and its width. */
export interface TabBox {
  readonly left: number
  readonly width: number
}

/** How many tabs lie out of sight on each side of a track, which the steps at its ends say. */
export interface TabsOutOfSight {
  readonly before: number
  readonly after: number
}

/** The two ends of a track of tabs, where a step stands. */
export type TabSide = 'before' | 'after'

/** Which of the two steps of a track stand over its ends now. */
type ShownSteps = Readonly<Record<TabSide, boolean>>

/** What takes the focus of a step that has just gone: the selected tab, or the step at the other end of the track. */
type FocusHandOver = 'selected-tab' | 'other-step'

/** What a wheel reports of one notch or one flick of a trackpad. */
interface WheelMove {
  readonly deltaX: number
  readonly deltaY: number
  /** `0` px, `1` lines, `2` pages: the unit of the two deltas (`WheelEvent.deltaMode`). */
  readonly deltaMode: number
}

/**
 * Counts the tabs that lie out of sight on each side of a track of tabs, which the steps at its ends show and name.
 *
 * The stage's tab list calls it whenever the track scrolls or changes size. A tab is out of sight when the track's
 * edge cuts it or lies past it; a side that holds one has a step standing over its end, which hides the tabs under it
 * too, so those count as well. A track whose tabs all fit has none on either side.
 *
 * @param track - The track's scroll position and width.
 * @param tabs - Every tab's place, in order.
 * @returns How many tabs are out of sight before the first one in view and after the last one.
 *
 * @example
 * ```ts
 * const tabs = [{ left: 4, width: 120 }, { left: 126, width: 120 }, { left: 248, width: 120 }, { left: 370, width: 120 }]
 * tabsOutOfSight({ scrollLeft: 0, clientWidth: 342 }, tabs) // => { before: 0, after: 2 }
 * tabsOutOfSight({ scrollLeft: 150, clientWidth: 342 }, tabs) // => { before: 2, after: 0 }
 * ```
 */
export function tabsOutOfSight(
  track: Pick<TabTrackSizes, 'scrollLeft' | 'clientWidth'>,
  tabs: readonly TabBox[],
): TabsOutOfSight {
  const viewLeft = track.scrollLeft
  const viewRight = track.scrollLeft + track.clientWidth
  // A tab cut by an edge, or past it, says that the side holds more: a step stands over that end
  const isCutBefore = tabs.some(
    (tab) => tab.left < viewLeft - SCROLL_POSITION_TOLERANCE_PX,
  )
  const isCutAfter = tabs.some(
    (tab) => tab.left + tab.width > viewRight + SCROLL_POSITION_TOLERANCE_PX,
  )
  // Where a step stands, it hides what is under it
  const clearLeft = viewLeft + (isCutBefore ? TAB_REVEAL_MARGIN_PX : 0)
  const clearRight = viewRight - (isCutAfter ? TAB_REVEAL_MARGIN_PX : 0)
  return {
    before: tabs.filter(
      (tab) => tab.left < clearLeft - SCROLL_POSITION_TOLERANCE_PX,
    ).length,
    after: tabs.filter(
      (tab) => tab.left + tab.width > clearRight + SCROLL_POSITION_TOLERANCE_PX,
    ).length,
  }
}

/**
 * Chooses who takes the focus of a step that has just gone, because the row was taken to its end: the selected tab when
 * it lies whole in the track and clear of the steps that remain, else the step at the other end, which is in sight and
 * takes the reader back. The focus is thus never lost to the page and never left on a tab that nobody can see.
 *
 * The stage's tab list calls it when the step that holds the focus goes.
 *
 * @param track - The track's scroll position and width.
 * @param selectedTab - The selected tab's place in the track.
 * @param shown - Which steps stand over the track's ends now, the one that went not among them.
 * @param goneSide - The side of the step that went.
 * @returns `selected-tab`, or `other-step` when the selected tab is out of sight and the step at the other end is shown.
 *
 * @example
 * ```ts
 * const track = { scrollLeft: 1335, clientWidth: 342 }
 * focusAfterStepGone(track, { left: 4, width: 139 }, { before: true, after: false }, 'after') // => 'other-step'
 * focusAfterStepGone(track, { left: 1400, width: 139 }, { before: true, after: false }, 'after') // => 'selected-tab'
 * ```
 */
export function focusAfterStepGone(
  track: Pick<TabTrackSizes, 'scrollLeft' | 'clientWidth'>,
  selectedTab: TabBox,
  shown: ShownSteps,
  goneSide: TabSide,
): FocusHandOver {
  // Where a step stands, it hides what is under it
  const clearLeft = track.scrollLeft + (shown.before ? TAB_REVEAL_MARGIN_PX : 0)
  const clearRight =
    track.scrollLeft +
    track.clientWidth -
    (shown.after ? TAB_REVEAL_MARGIN_PX : 0)
  const isSelectedClear =
    selectedTab.left >= clearLeft - SCROLL_POSITION_TOLERANCE_PX &&
    selectedTab.left + selectedTab.width <=
      clearRight + SCROLL_POSITION_TOLERANCE_PX
  const otherSide: TabSide = goneSide === 'before' ? 'after' : 'before'
  // A tab nobody sees cannot hold a focus that is to be seen: the step at the other end is there to take it
  return !isSelectedClear && shown[otherSide] ? 'other-step' : 'selected-tab'
}

/**
 * Works out how far to scroll a track of tabs so that one tab lies whole inside it, clear of the steps.
 *
 * The stage's tab list calls it when the variant on the stage changes, so that the selected tab is in view whether it
 * was chosen by the address, a press or a key. A tab that is in view already needs no scroll.
 *
 * @param track - The track's scroll position and width.
 * @param tab - The tab's left edge from the start of the track's content, and its width.
 * @returns The scroll position that shows the tab; the current one when the tab is in view.
 *
 * @example
 * ```ts
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 300, width: 143 }) // => 157
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 4, width: 139 }) // => 0
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 150, width: 400 }) // => 94
 * ```
 */
export function scrollLeftToReveal(
  track: Pick<TabTrackSizes, 'scrollLeft' | 'clientWidth'>,
  tab: TabBox,
): number {
  const tabRight = tab.left + tab.width
  const viewLeft = track.scrollLeft + TAB_REVEAL_MARGIN_PX
  const viewRight = track.scrollLeft + track.clientWidth - TAB_REVEAL_MARGIN_PX
  const isWiderThanView =
    tab.width > track.clientWidth - 2 * TAB_REVEAL_MARGIN_PX
  // A tab before the view, or one too wide for it (a long name shows from its first word), brings its start to the margin
  if (tab.left < viewLeft || (isWiderThanView && tabRight > viewRight)) {
    return Math.max(0, tab.left - TAB_REVEAL_MARGIN_PX)
  }
  // A tab past the view brings its end to the margin
  if (tabRight > viewRight) {
    return tabRight + TAB_REVEAL_MARGIN_PX - track.clientWidth
  }
  return track.scrollLeft
}

/**
 * Works out where a press on a step takes a track of tabs: one page on, so that the first tab out of sight on that side
 * becomes the first clear tab at the other end (the step of the side it came from stands over its start).
 *
 * The stage's tab list calls it when a reader presses a step. A track that has no such tab goes to its end.
 *
 * @param track - The track's scroll position and sizes.
 * @param tabs - Every tab's place, in order.
 * @param side - The step pressed: `after` goes on to later tabs, `before` back to earlier ones.
 * @returns The scroll position to go to, never past an end of the track.
 *
 * @example
 * ```ts
 * const tabs = [{ left: 4, width: 120 }, { left: 126, width: 120 }, { left: 248, width: 120 }, { left: 370, width: 120 }]
 * scrollLeftForStep({ scrollLeft: 0, clientWidth: 342, scrollWidth: 494 }, tabs, 'after') // => 152
 * scrollLeftForStep({ scrollLeft: 152, clientWidth: 342, scrollWidth: 494 }, tabs, 'before') // => 0
 * ```
 */
export function scrollLeftForStep(
  track: TabTrackSizes,
  tabs: readonly TabBox[],
  side: TabSide,
): number {
  // Going on: the first tab that is out of sight and can be brought to the start's margin by moving on
  if (side === 'after') {
    const clearRight =
      track.scrollLeft + track.clientWidth - TAB_REVEAL_MARGIN_PX
    const next = tabs.find(
      (tab) =>
        tab.left + tab.width > clearRight + SCROLL_POSITION_TOLERANCE_PX &&
        tab.left - TAB_REVEAL_MARGIN_PX >
          track.scrollLeft + SCROLL_POSITION_TOLERANCE_PX,
    )
    const end = Math.max(0, track.scrollWidth - track.clientWidth)
    return next === undefined
      ? end
      : Math.min(end, next.left - TAB_REVEAL_MARGIN_PX)
  }
  // Going back: the last tab that is out of sight and can be brought to the end's margin by moving back
  const clearLeft = track.scrollLeft + TAB_REVEAL_MARGIN_PX
  const earlier = tabs.findLast(
    (tab) =>
      tab.left < clearLeft - SCROLL_POSITION_TOLERANCE_PX &&
      tab.left + tab.width + TAB_REVEAL_MARGIN_PX - track.clientWidth <
        track.scrollLeft - SCROLL_POSITION_TOLERANCE_PX,
  )
  return earlier === undefined
    ? 0
    : Math.max(
        0,
        earlier.left + earlier.width + TAB_REVEAL_MARGIN_PX - track.clientWidth,
      )
}

/**
 * Works out where a wheel over a track of tabs takes it: a wheel that runs up and down moves the row sideways, so that
 * a mouse with no sideways wheel reaches the tabs, for as long as the row can still move that way.
 *
 * The stage's tab list calls it for every wheel over the track. At an end of the row, and for a wheel that runs along
 * the row (a trackpad's swipe, which the browser moves by itself), it answers `null` and the wheel is left alone, so
 * that the page scrolls on and a reader is never held by the row.
 *
 * @param track - The track's scroll position and sizes.
 * @param wheel - The wheel's two deltas and their unit.
 * @returns The scroll position to go to, or `null` when the wheel is not the row's.
 *
 * @example
 * ```ts
 * scrollLeftAfterWheel({ scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }, { deltaX: 0, deltaY: 100, deltaMode: 0 }) // => 100
 * scrollLeftAfterWheel({ scrollLeft: 258, clientWidth: 342, scrollWidth: 600 }, { deltaX: 0, deltaY: 100, deltaMode: 0 }) // => null
 * ```
 */
export function scrollLeftAfterWheel(
  track: TabTrackSizes,
  wheel: WheelMove,
): number | null {
  const unit =
    wheel.deltaMode === 1
      ? WHEEL_LINE_PX
      : wheel.deltaMode === 2
        ? track.clientWidth
        : 1
  const deltaX = wheel.deltaX * unit
  const deltaY = wheel.deltaY * unit
  // A wheel that runs along the row moves it by itself
  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return null
  }
  const end = track.scrollWidth - track.clientWidth
  const isAtStart = track.scrollLeft <= SCROLL_POSITION_TOLERANCE_PX
  const isAtEnd = track.scrollLeft >= end - SCROLL_POSITION_TOLERANCE_PX
  // At the end it was going towards, the row has nothing more to give: the page scrolls
  if ((deltaY > 0 && isAtEnd) || (deltaY < 0 && isAtStart)) {
    return null
  }
  return Math.min(end, Math.max(0, track.scrollLeft + deltaY))
}
