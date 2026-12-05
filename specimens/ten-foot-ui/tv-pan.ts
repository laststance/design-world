import { SCREEN_WIDTH } from './tv-data.ts'

/**
 * How far past a tile the window must still show, in units: the gap between two posters, which holds the focus ring and the
 * lift (the ring is half a unit, and the tile grows by a twentieth of its width on each side).
 */
const PAN_MARGIN_UNITS = 3

/** What {@link panTargetFor} needs to know about the box to bring into view and the window it is brought into. */
export interface PanView {
  /** The left edge of the box on the screen, in units, with the row's scroll already taken off. */
  readonly leftUnits: number
  /** The width of the box, in units. */
  readonly widthUnits: number
  /** The width of the window the frame scrolls in, in px. */
  readonly windowPx: number
  /** The width of the whole frame, in px. */
  readonly framePx: number
  /** How far the window is scrolled now, in px. */
  readonly scrollPx: number
}

/**
 * Works out how far the window of the TV screen must be scrolled to show a box (the focused tile, or the whole screen when a
 * tile is opened): where it is when the box and its margin already lie inside the window, else the scroll that centres the
 * box, kept inside what the frame can scroll.
 *
 * It takes the box from the model's units, not from where the browser has drawn it: a tile's `left` eases over 150ms, so a
 * measured box would be where the tile was a moment ago. The hook {@link usePanToFocus} calls it after the focus moves.
 *
 * @param view - The box in units and the window and frame in px.
 * @returns The scroll in px, from 0 to the frame's width less the window's. A window as wide as the frame gives 0.
 *
 * @example
 * ```ts
 * panTargetFor({ leftUnits: 100, widthUnits: 32, windowPx: 360, framePx: 960, scrollPx: 0 }) // => 400
 * panTargetFor({ leftUnits: 40, widthUnits: 32, windowPx: 360, framePx: 960, scrollPx: 100 }) // => 100
 * ```
 */
export function panTargetFor(view: PanView): number {
  const furthest = Math.max(0, view.framePx - view.windowPx)
  // A window as wide as the frame has nothing to scroll
  if (furthest === 0) {
    return 0
  }
  const pxPerUnit = view.framePx / SCREEN_WIDTH
  const left = (view.leftUnits - PAN_MARGIN_UNITS) * pxPerUnit
  const right =
    (view.leftUnits + view.widthUnits + PAN_MARGIN_UNITS) * pxPerUnit
  const keptInsideRange = (scroll: number): number =>
    Math.min(furthest, Math.max(0, scroll))
  // A box that lies inside the window with its margin stays where it is: the screen does not move on every key
  if (left >= view.scrollPx && right <= view.scrollPx + view.windowPx) {
    return keptInsideRange(view.scrollPx)
  }
  // A box outside the window, or a box wider than it, is centred
  return keptInsideRange((left + right) / 2 - view.windowPx / 2)
}
