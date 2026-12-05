/** A box on the screen, in pixels from the top left of the same origin as the others it is compared with. */
export interface Box {
  /** The left edge. */
  readonly left: number
  /** The top edge. */
  readonly top: number
  /** The width. */
  readonly width: number
  /** The height. */
  readonly height: number
}

/** What {@link placeTip} reads. */
export interface TipPlacementInput {
  /** The term the tip belongs to. */
  readonly trigger: Box
  /** The size the tip has once its words are set. */
  readonly tip: Pick<Box, 'width' | 'height'>
  /** The area the tip must stay inside: the page's visible window. */
  readonly bounds: Box
  /** The room kept between the tip and the bounds' edges. */
  readonly gutter: number
  /** The room between the tip and its term, which the arrow fills. */
  readonly gap: number
  /** How far the arrow's centre keeps from the tip's corners, so that it never hangs off a rounded corner. */
  readonly arrowInset: number
}

/** Where the tip goes and where its arrow points. */
export interface TipPlacement {
  /** Which side of the term the tip stands on: above it, or below it when there is no room above. */
  readonly side: 'top' | 'bottom'
  /** The tip's left edge, in the same origin as the input. */
  readonly left: number
  /** The tip's top edge, in the same origin as the input. */
  readonly top: number
  /** The arrow's centre, in pixels from the tip's left edge: it follows the term as the tip shifts away from an edge. */
  readonly arrowLeft: number
}

/**
 * Keeps a number between two limits; when the limits cross (a tip wider than its room) the lower one wins, so that the
 * tip starts at the gutter and runs off the far side rather than the near one.
 *
 * @param value - The number.
 * @param lower - The least it may be.
 * @param upper - The most it may be.
 * @returns The number inside the limits.
 */
function clamp(value: number, lower: number, upper: number): number {
  return Math.max(lower, Math.min(value, upper))
}

/**
 * Places a toggletip above its term, centred on it; shifts it along the edge so that it keeps the gutter from both
 * sides, flips it below the term when there is no room above, and puts its arrow where the term is, whatever the shift.
 *
 * The toggletip specimen calls it when a tip opens and when the window changes size, with boxes it has just measured.
 *
 * @param input - The term, the tip's size, the area it must stay in, the gutter, the gap and the arrow's inset.
 * @returns The side, the tip's top left corner and the arrow's centre.
 *
 * @example
 * ```ts
 * placeTip({ trigger: { left: 10, top: 200, width: 60, height: 40 }, tip: { width: 200, height: 80 }, bounds: { left: 0, top: 0, width: 390, height: 800 }, gutter: 8, gap: 10, arrowInset: 16 })
 * // => { side: 'top', left: 8, top: 110, arrowLeft: 32 }
 * ```
 */
export function placeTip({
  trigger,
  tip,
  bounds,
  gutter,
  gap,
  arrowInset,
}: TipPlacementInput): TipPlacement {
  const triggerCentre = trigger.left + trigger.width / 2
  const left = clamp(
    triggerCentre - tip.width / 2,
    bounds.left + gutter,
    bounds.left + bounds.width - gutter - tip.width,
  )
  const topAbove = trigger.top - gap - tip.height
  // The tip goes below the term only when it would cross the top of the area above it
  const side = topAbove < bounds.top + gutter ? 'bottom' : 'top'
  return {
    side,
    left,
    top: side === 'top' ? topAbove : trigger.top + trigger.height + gap,
    arrowLeft: clamp(triggerCentre - left, arrowInset, tip.width - arrowInset),
  }
}
