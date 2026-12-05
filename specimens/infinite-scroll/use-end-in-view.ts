import { useEffect, useEffectEvent } from 'react'
import type { RefObject } from 'react'

/** How far below the scroller's bottom edge the end counts as coming into view, in pixels. */
const END_MARGIN_PX = 64

/**
 * Calls the callback when the sentinel at the end of a list comes into view inside its scroller. It is how a list loads
 * its next batch by itself; the visible Load more button stays as the keyboard's way and the fallback where no observer
 * exists.
 *
 * While the end is not to be watched (a load is on its way, nothing is left to load, or the reader switched it off) no
 * observer watches. When it is to be watched again a new observer starts and reports at once, so a batch that still leaves the end in view
 * loads the next one. Where `IntersectionObserver` does not exist, the hook does nothing.
 *
 * The infinite list calls it on every draw.
 *
 * @param scrollerRef - The scrolling box the list stands in: the observer's root.
 * @param sentinelRef - The empty element at the end of the list.
 * @param isActive - Whether the end should be watched.
 * @param onEndInView - Called each time the end comes into view while active.
 *
 * @example
 * ```tsx
 * useEndInView(scrollerRef, sentinelRef, state.isAutoLoad, () => dispatch({ type: 'load', source: 'view' }))
 * ```
 */
export function useEndInView(
  scrollerRef: RefObject<HTMLElement | null>,
  sentinelRef: RefObject<HTMLElement | null>,
  isActive: boolean,
  onEndInView: () => void,
): void {
  // The latest callback without restarting the observer at every draw
  const reportEnd = useEffectEvent(onEndInView)
  useEffect(() => {
    const sentinel = sentinelRef.current
    // Nothing watches while inactive, or where the browser has no observer
    if (
      !isActive ||
      sentinel === null ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        // Any entry that shows the sentinel inside the scroller is the end coming into view
        if (entries.some((entry) => entry.isIntersecting)) {
          reportEnd()
        }
      },
      {
        root: scrollerRef.current,
        rootMargin: `0px 0px ${END_MARGIN_PX}px 0px`,
      },
    )
    observer.observe(sentinel)
    return (): void => {
      observer.disconnect()
    }
  }, [isActive, scrollerRef, sentinelRef])
}
