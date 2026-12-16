import { SCROLL_POSITION_TOLERANCE_PX } from '../../../lib/sideways-wheel.ts'

/**
 * How far a tab is kept from the edge of its track, in px: the room that a step takes at an end of the track
 * (`--space-56` in `entry-page.css`: the step's 4px inset, its width up to 48px, and 4px clear of it), so that a tab that
 * is brought into view is not left under the step or its scrim.
 */
const TAB_REVEAL_MARGIN_PX = 56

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

/**
 * How far the step at each end of a track reaches into the track from the track's edge, in px: the step's inset and its
 * own width, which the stage's tab list measures (40px under a mouse, 44px on a touch screen, wider for a number of two
 * digits).
 */
export type StepReach = Readonly<Record<TabSide, number>>

/** What a step that has no box yet reaches: the room that a tab brought into view keeps from the track's edge. */
const UNMEASURED_STEP_REACH: StepReach = {
  before: TAB_REVEAL_MARGIN_PX,
  after: TAB_REVEAL_MARGIN_PX,
}

/** What takes the focus of a step that has just gone: the selected tab, or the step at the other end of the track. */
type FocusHandOver = 'selected-tab' | 'other-step'

/**
 * Counts the tabs that lie out of sight on each side of a track of tabs, which the steps at its ends show and name.
 *
 * The stage's tab list calls it whenever the track scrolls or changes size. A tab is out of sight when the track's
 * edge cuts it or lies past it; a side that holds one has a step standing over its end, which covers the tabs under it,
 * so a tab that the step covers in part counts as well, and a tab that ends before the step's own box does not: the
 * choice cards' second tab at 390px ends 6.5px before the step and was counted, so the step said "2" where one tab was
 * out of sight (#1066). A track whose tabs all fit has none on either side.
 *
 * @param track - The track's scroll position and width.
 * @param tabs - Every tab's place, in order.
 * @param steps - How far each step reaches into the track from its edge; a step not yet laid out reaches as far as a
 * revealed tab keeps clear of it.
 * @returns How many tabs are out of sight before the first one in view and after the last one.
 *
 * @example
 * ```ts
 * const tabs = [{ left: 4, width: 146 }, { left: 152, width: 135 }, { left: 290, width: 192 }]
 * tabsOutOfSight({ scrollLeft: 0, clientWidth: 342 }, tabs, { before: 48, after: 48 }) // => { before: 0, after: 1 }
 * tabsOutOfSight({ scrollLeft: 140, clientWidth: 342 }, tabs, { before: 48, after: 48 }) // => { before: 2, after: 0 }
 * ```
 */
export function tabsOutOfSight(
  track: Pick<TabTrackSizes, 'scrollLeft' | 'clientWidth'>,
  tabs: readonly TabBox[],
  steps: StepReach = UNMEASURED_STEP_REACH,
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
  // Where a step stands, it covers what is under its own box
  const clearLeft = viewLeft + (isCutBefore ? steps.before : 0)
  const clearRight = viewRight - (isCutAfter ? steps.after : 0)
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
 * The stage's tab list calls it when a reader presses a step. A tab is out of sight by the rule of the step's number
 * ({@link tabsOutOfSight}: under the step's own box or past the edge), so that a press always brings in a tab the number
 * counts and the number falls: chosen by the room a revealed tab keeps (56px), a press on the bulk action bar's step at
 * 768px brought in a tab the step did not count, and its number said 3 before the press and 3 after it (#1066). The tab
 * brought in still stops that room from the edge. A track that has no such tab goes to its end.
 *
 * @param track - The track's scroll position and sizes.
 * @param tabs - Every tab's place, in order.
 * @param side - The step pressed: `after` goes on to later tabs, `before` back to earlier ones.
 * @param steps - How far each step reaches into the track from its edge, as {@link tabsOutOfSight} reads it; a step not
 * yet laid out reaches as far as a revealed tab keeps clear of it.
 * @returns The scroll position to go to, never past an end of the track.
 *
 * @example
 * ```ts
 * const tabs = [{ left: 4, width: 120 }, { left: 126, width: 120 }, { left: 248, width: 120 }, { left: 370, width: 120 }]
 * scrollLeftForStep({ scrollLeft: 0, clientWidth: 342, scrollWidth: 494 }, tabs, 'after') // => 152
 * scrollLeftForStep({ scrollLeft: 152, clientWidth: 342, scrollWidth: 494 }, tabs, 'before') // => 0
 * const bulkActionBar = [{ left: 207, width: 103 }, { left: 312, width: 164.6 }]
 * scrollLeftForStep({ scrollLeft: 0, clientWidth: 362, scrollWidth: 678 }, bulkActionBar, 'after', { before: 45, after: 45 }) // => 256
 * ```
 */
export function scrollLeftForStep(
  track: TabTrackSizes,
  tabs: readonly TabBox[],
  side: TabSide,
  steps: StepReach = UNMEASURED_STEP_REACH,
): number {
  // Going on: the first tab that the later step's number counts and that can be brought to the start's margin
  if (side === 'after') {
    const clearRight = track.scrollLeft + track.clientWidth - steps.after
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
  // Going back: the last tab that the earlier step's number counts and that can be brought to the end's margin
  const clearLeft = track.scrollLeft + steps.before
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
