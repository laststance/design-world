import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { hasMoreBelow } from './frame-scroll.ts'
import type { FrameInnerScroller } from './frame-scroll.ts'

/**
 * Reads the frame's own `main` scroller when the specimen runs inside an app screen whose document fits the window.
 *
 * @param frameDocument - The frame's document.
 * @param frameWindow - The frame's window, used to read computed `overflow-y`.
 * @returns The `main` element's sizes, its `overflow-y` and whether it stands in an `inert` part, or `null` when the
 * frame has no `main`.
 */
function readInnerScroller(
  frameDocument: Document,
  frameWindow: Window,
): {
  readonly element: HTMLElement
  readonly scroller: FrameInnerScroller
} | null {
  const main = frameDocument.querySelector?.('main') ?? null
  // A frame without a `main` scrolls only as its document
  if (main === null) {
    return null
  }
  const overflowY = frameWindow.getComputedStyle?.(main).overflowY ?? 'visible'
  return {
    element: main,
    scroller: {
      scrollTop: main.scrollTop,
      clientHeight: main.clientHeight,
      scrollHeight: main.scrollHeight,
      overflowY,
      // A modal drawer or dialog makes the app screen around `main` inert while it is open; the root's own `inert` is the
      // stage's hold on a page the reader has not entered, which entering lifts, so it is no modal
      isInert: (main.closest?.('body [inert]') ?? null) !== null,
    },
  }
}

/**
 * Hears every `inert` attribute that is set or taken off in the frame's document: a modal drawer or dialog that opens or
 * shuts makes its app screen inert or takes that away, and changes no size, so no other observer of {@link useMoreBelow}
 * hears it. The frame's own `MutationObserver` watches it, since the frame is of the same origin.
 *
 * @param frameDocument - The frame's document.
 * @param read - What runs on each change: the read of whether more lies below.
 * @returns The function that stops hearing the changes.
 */
function followInertChanges(
  frameDocument: Document,
  read: () => void,
): () => void {
  const FrameMutationObserver = frameDocument.defaultView?.MutationObserver
  // A document with no window of its own has nothing to hear
  if (FrameMutationObserver === undefined) {
    return () => undefined
  }
  const inertChanges = new FrameMutationObserver(read)
  inertChanges.observe(frameDocument.documentElement, {
    attributes: true,
    attributeFilter: ['inert'],
    subtree: true,
  })
  return (): void => {
    inertChanges.disconnect()
  }
}

/**
 * Follows whether the specimen running in the stage's frame has more below what the view shows, so that the view can
 * fade at its lower edge ({@link hasMoreBelow}).
 *
 * The stage calls it while it renders. The frame is the site's own and of the same origin (`DESIGN.md`, "Specimens"),
 * so its document and its app screen's `main` scroller are read directly: once the frame is ready, their sizes and
 * scrolls are followed, and so is every `inert` attribute that a modal drawer or dialog sets or takes off as it opens and
 * shuts, and the answer changes state only when it flips, never on every scroll event. Before the frame
 * is ready, while it is gone, or for a specimen that is no document of ours (the browser would refuse the read), there
 * is no more below.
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
      const inner = readInnerScroller(frameDocument, frameWindow)
      const next = hasMoreBelow(
        frameDocument.documentElement,
        inner?.scroller ?? null,
      )
      // A read that says what the last one said is no change
      if (next !== lastRead.current) {
        lastRead.current = next
        setHasMore(next)
      }
    }
    read()
    frameWindow.addEventListener('scroll', read, { passive: true })
    // Scroll events on an app screen's `main` do not bubble to `window`: capturing them on the document catches every scroller
    frameDocument.addEventListener?.('scroll', read, {
      capture: true,
      passive: true,
    })
    // The document grows or shrinks with the state the specimen is in: the height of its body (or of the children of an
    // app screen's fixed-height `main`) is what changes. The page's own observer sees an element of a frame of the same
    // origin (measured in Chromium, Firefox and WebKit)
    const observer = new ResizeObserver(read)
    observer.observe(frameDocument.documentElement)
    observer.observe(frameDocument.body)
    const stopFollowingInert = followInertChanges(frameDocument, read)
    const inner = readInnerScroller(frameDocument, frameWindow)
    let mutations: MutationObserver | null = null
    // Inside an app screen `main` stays the height of the window, so its children's height changes are what grow its scrollHeight
    if (inner !== null) {
      observer.observe(inner.element)
      // Observe each child already inside `main`
      for (const child of Array.from(inner.element.children ?? [])) {
        observer.observe(child)
      }
      // Watch for sections added to `main` after hydration (disclosures, dialogs, panels)
      if (
        typeof MutationObserver === 'function' &&
        inner.element instanceof Node
      ) {
        mutations = new MutationObserver(() => {
          // Observe any newly mounted direct children of `main`
          for (const child of Array.from(inner.element.children ?? [])) {
            observer.observe(child)
          }
          read()
        })
        mutations.observe(inner.element, { childList: true })
      }
    }
    return (): void => {
      frameWindow.removeEventListener('scroll', read)
      frameDocument.removeEventListener?.('scroll', read, { capture: true })
      observer.disconnect()
      stopFollowingInert()
      mutations?.disconnect()
    }
  }, [frameRef, isReady, address])
  return isReady && hasMore
}
