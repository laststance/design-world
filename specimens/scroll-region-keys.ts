/** How far one arrow press scrolls a sideways scrolling region, in pixels. */
const KEY_SCROLL_STEP_PX = 48

/**
 * Computes the horizontal scroll offset for a key press inside a region that scrolls sideways.
 *
 * @param key - The pressed key name (`ArrowRight`, `ArrowLeft`, `Home`, or `End`).
 * @param current - The region's current `scrollLeft` in pixels.
 * @param maxLeft - The furthest `scrollLeft` the region can reach in pixels.
 * @returns The new `scrollLeft`, or `null` when the key is not one that scrolls sideways.
 */
function nextScrollLeft(
  key: string,
  current: number,
  maxLeft: number,
): number | null {
  // Map horizontal region navigation keys to clamped pixel targets
  switch (key) {
    case 'ArrowRight':
      return Math.min(maxLeft, current + KEY_SCROLL_STEP_PX)
    case 'ArrowLeft':
      return Math.max(0, current - KEY_SCROLL_STEP_PX)
    case 'Home':
      return 0
    case 'End':
      return maxLeft
    default:
      return null
  }
}

/**
 * Finds the sideways scrolling `role="region"` target for a plain key press, if one has focus.
 *
 * @param view - The specimen window whose styles are read.
 * @param event - The key press arriving on the document.
 * @returns The focused scrolling region, or `null` when the key belongs to something else.
 */
function scrollRegionTarget(
  view: Window,
  event: KeyboardEvent,
): HTMLElement | null {
  const { target } = event
  // Skip events already claimed, modified presses, and non-element targets
  if (
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    !(target instanceof HTMLElement)
  ) {
    return null
  }
  // Only focusable `role="region"` containers handle container-level sideways key scrolling
  if (target.getAttribute('role') !== 'region') {
    return null
  }
  const isHorizontalScroller = /auto|scroll/u.test(
    view.getComputedStyle(target).overflowX,
  )
  const hasOverflow = target.scrollWidth > target.clientWidth + 1
  return isHorizontalScroller && hasOverflow ? target : null
}

/**
 * Enables `ArrowLeft`, `ArrowRight`, `Home`, and `End` horizontal scrolling on a focused `role="region"` with
 * sideways overflow across all engines (WebKit leaves `scrollLeft` at `0` for native arrow presses on focusable regions).
 *
 * Wired into {@link SpecimenHost}'s `FrameBridge` so static HTML specimens can honour "Tab to it and use the arrow keys"
 * without inline `<script>` elements (`specimen-files.test.ts`).
 *
 * @param view - The specimen page's window.
 * @returns Disconnects the `keydown` listener when the specimen host unmounts.
 *
 * @example
 * ```ts
 * const disconnect = scrollRegionsByKey(window)
 * disconnect()
 * ```
 */
export function scrollRegionsByKey(view: Window): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    const region = scrollRegionTarget(view, event)
    // Keys outside a sideways scrolling region keep their default behaviour
    if (region === null) {
      return
    }
    const next = nextScrollLeft(
      event.key,
      region.scrollLeft,
      region.scrollWidth - region.clientWidth,
    )
    // Only horizontal navigation keys move scrollLeft and suppress outer page scrolling
    if (next === null) {
      return
    }
    event.preventDefault()
    region.scrollLeft = next
  }
  view.document.addEventListener('keydown', onKeyDown)
  return (): void => {
    view.document.removeEventListener('keydown', onKeyDown)
  }
}
