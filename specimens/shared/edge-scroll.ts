/** How close to a horizontal scroller's edge a dragging pointer must come before it scrolls sideways. */
const EDGE_SCROLL_ZONE_PX = 56

/** The most a horizontal scroller moves in one frame, with the pointer at or beyond its edge. */
const EDGE_SCROLL_MAX_STEP_PX = 18

/** The horizontal edges of a scrolling container on the screen, in CSS px. */
interface HorizontalBounds {
  readonly left: number
  readonly right: number
}

/**
 * Turns a distance from an edge, inside the scroll zone, into a speed: the closer to the edge, the faster.
 *
 * @param distancePx - How far the pointer is from the edge; below 0 counts as 0.
 * @returns Pixels per frame, at least 1.
 */
function scrollSpeedAt(distancePx: number): number {
  const depthPx = EDGE_SCROLL_ZONE_PX - Math.max(distancePx, 0)
  return Math.ceil((EDGE_SCROLL_MAX_STEP_PX * depthPx) / EDGE_SCROLL_ZONE_PX)
}

/**
 * Says how far a horizontal scroller scrolls sideways for a pointer that is dragging near its edge, so that targets
 * beyond the edge can be reached on a phone where the whole board or canvas does not fit at once.
 *
 * The Kanban board's card drag and the Node graph's node and line drag ask it once per animation frame while dragging.
 *
 * @param pointerX - The pointer's horizontal place on the screen, in CSS px.
 * @param bounds - The scroller's visible left and right edges on the screen.
 * @returns Pixels to scroll this frame: negative towards the start, positive towards the end, 0 away from the edges.
 *
 * @example
 * ```ts
 * scrollStepAt(300, { left: 0, right: 400 }) // => 0
 * ```
 */
export function scrollStepAt(
  pointerX: number,
  bounds: HorizontalBounds,
): number {
  const distanceFromStart = pointerX - bounds.left
  const distanceFromEnd = bounds.right - pointerX
  // Near the start edge: the closer, the faster, and at least one pixel
  if (distanceFromStart < EDGE_SCROLL_ZONE_PX) {
    return -scrollSpeedAt(distanceFromStart)
  }
  // Near the end edge
  if (distanceFromEnd < EDGE_SCROLL_ZONE_PX) {
    return scrollSpeedAt(distanceFromEnd)
  }
  return 0
}
