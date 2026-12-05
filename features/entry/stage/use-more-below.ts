import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { hasMoreBelow } from './frame-scroll.ts'

/**
 * Follows whether the specimen running in the stage's frame has more below what the view shows, so that the view can
 * fade at its lower edge ({@link hasMoreBelow}).
 *
 * The stage calls it while it renders. The frame is the site's own and of the same origin (`DESIGN.md`, "Specimens"),
 * so its document is read directly: once the frame is ready, its size and its scroll are followed, and the answer
 * changes state only when it flips, never on every scroll event. Before the frame is ready, while it is gone, or for
 * a specimen that is no document of ours (the browser would refuse the read), there is no more below.
 *
 * @param frameRef - The ref the stage attaches to the `<iframe>`.
 * @param isReady - Whether the frame has reported that its specimen is drawn.
 * @param address - The frame's address: a new one is a new document, and is read again.
 * @returns Whether more of the specimen lies below the view.
 *
 * @example
 * ```tsx
 * const hasMore = useMoreBelow(frameRef, frame.state.phase === 'ready', frame.address)
 * ```
 */
export function useMoreBelow(
  frameRef: RefObject<HTMLIFrameElement | null>,
  isReady: boolean,
  address: string | null,
): boolean {
  const [hasMore, setHasMore] = useState(false)
  // What the last read said, so that a read that says the same changes nothing: not even a render
  const lastRead = useRef<boolean | null>(null)
  useEffect(() => {
    lastRead.current = null
    const frame = frameRef.current
    const frameDocument = frame?.contentDocument
    const frameWindow = frame?.contentWindow
    // Nothing is known of a specimen that is not ready, or whose document the stage cannot read
    if (!isReady || !frameDocument || !frameWindow) {
      setHasMore(false)
      return undefined
    }
    const read = (): void => {
      const next = hasMoreBelow(frameDocument.documentElement)
      // A read that says what the last one said is no change
      if (next !== lastRead.current) {
        lastRead.current = next
        setHasMore(next)
      }
    }
    read()
    frameWindow.addEventListener('scroll', read, { passive: true })
    // The document grows or shrinks with the state the specimen is in: the height of its body is what changes. The
    // page's own observer sees an element of a frame of the same origin (measured in Chromium, Firefox and WebKit)
    const observer = new ResizeObserver(read)
    observer.observe(frameDocument.documentElement)
    observer.observe(frameDocument.body)
    return (): void => {
      frameWindow.removeEventListener('scroll', read)
      observer.disconnect()
    }
  }, [frameRef, isReady, address])
  return isReady && hasMore
}
