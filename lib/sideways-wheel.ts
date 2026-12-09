/**
 * One pixel's worth of room: a scroll position is a fraction of a px on a screen with a device pixel ratio of 2 or 3,
 * so "at the end" is within this of the end, not exactly at it.
 */
export const SCROLL_POSITION_TOLERANCE_PX = 1

/** How many px a wheel of lines (Firefox's notch) moves: the height of a line of the page's text, near enough. */
const WHEEL_LINE_PX = 16

/** The sizes of a row that scrolls sideways, as the browser reports them. */
interface SidewaysRow {
  /** How far the row is scrolled from its start. */
  readonly scrollLeft: number
  /** The width of the row's box without its scrollbar. */
  readonly clientWidth: number
  /** The width of everything in the row. */
  readonly scrollWidth: number
}

/** What a wheel reports of one notch or one flick of a trackpad. */
interface WheelMove {
  readonly deltaX: number
  readonly deltaY: number
  /** `0` px, `1` lines, `2` pages: the unit of the two deltas (`WheelEvent.deltaMode`). */
  readonly deltaMode: number
}

/**
 * Works out where a wheel over a row that scrolls sideways takes it: a wheel that runs up and down moves the row
 * sideways, so that a mouse with no sideways wheel reaches what lies past the row's edge, for as long as the row can
 * still move that way.
 *
 * Two rows call it for every wheel over them: the stage's track of tabs (`features/entry/stage/stage-hooks.ts`) and the search dialog's row of filter chips (`components/search-chips.ts`).
 * At an end of the row, and for a wheel that runs along the row (a trackpad's swipe, which the browser moves by
 * itself), it answers `null` and the wheel is left alone, so that the page scrolls on and a reader is never held by the
 * row.
 *
 * @param row - The row's scroll position and sizes.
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
  row: SidewaysRow,
  wheel: WheelMove,
): number | null {
  const unit =
    wheel.deltaMode === 1
      ? WHEEL_LINE_PX
      : wheel.deltaMode === 2
        ? row.clientWidth
        : 1
  const deltaX = wheel.deltaX * unit
  const deltaY = wheel.deltaY * unit
  // A wheel that runs along the row moves it by itself
  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return null
  }
  const end = row.scrollWidth - row.clientWidth
  const isAtStart = row.scrollLeft <= SCROLL_POSITION_TOLERANCE_PX
  const isAtEnd = row.scrollLeft >= end - SCROLL_POSITION_TOLERANCE_PX
  // At the end it was going towards, the row has nothing more to give: the page scrolls
  if ((deltaY > 0 && isAtEnd) || (deltaY < 0 && isAtStart)) {
    return null
  }
  return Math.min(end, Math.max(0, row.scrollLeft + deltaY))
}

/**
 * Lets a wheel that runs up and down move a row that scrolls sideways, and keeps the page from moving with it while
 * the row moves: the handler of every wheel over such a row ({@link scrollLeftAfterWheel} says where it goes).
 *
 * Two rows hand it their wheels: the stage's track of tabs (`features/entry/stage/stage-hooks.ts`)
 * and the search dialog's row of filter chips (`components/search-chips.ts`), each from a listener that is not passive.
 *
 * @param row - The row that scrolls sideways.
 * @param event - The wheel over it.
 *
 * @example
 * ```ts
 * row.addEventListener('wheel', (event) => { moveRowByWheel(row, event) }, { passive: false })
 * ```
 */
export function moveRowByWheel(row: HTMLElement, event: WheelEvent): void {
  // A pinch (the browser sends it as a wheel with the control key) is the page's zoom
  if (event.ctrlKey) {
    return
  }
  const left = scrollLeftAfterWheel(row, event)
  // The row cannot move that way, or the wheel runs along it: the browser does what it does
  if (left === null) {
    return
  }
  event.preventDefault()
  row.scrollTo({ left, behavior: 'instant' })
}
