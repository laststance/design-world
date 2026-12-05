import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * Measures how wide an element is drawn, and measures again whenever its size changes. The stage uses it to know how many
 * in-between boxes its lane has room for.
 *
 * The first measure is made in the commit, before the browser paints, so the first picture already holds the right boxes.
 * An element with no width (not laid out yet, or not shown) says nothing, so its width stays `null` until it has one.
 *
 * The stage calls it on every render with the ref of its lane.
 *
 * @param ref - The ref of the element to measure.
 * @returns The element's width in pixels, or `null` until it has one.
 *
 * @example
 * ```tsx
 * const laneRef = useRef<HTMLDivElement>(null)
 * const laneWidthPx = useElementWidth(laneRef)
 * ```
 */
export function useElementWidth(
  ref: RefObject<HTMLElement | null>,
): number | null {
  const [widthPx, setWidthPx] = useState<number | null>(null)
  useLayoutEffect(() => {
    const element = ref.current
    // Nothing is drawn yet, so there is nothing to measure
    if (element === null) {
      return undefined
    }
    const measure = (): void => {
      // A width of 0 is an element that is not laid out or not shown: it tells nothing
      setWidthPx(element.clientWidth > 0 ? element.clientWidth : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return (): void => {
      observer.disconnect()
    }
  }, [ref])
  return widthPx
}
