import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

import { hasMoreBelow } from './frame-scroll.ts'
import type { FrameInnerScroller } from './frame-scroll.ts'
import { isFootHeldByPinnedLayer } from './pinned-layer.ts'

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
 * The height of the view's fade at its lower edge, in the page's pixels: `--space-64`, the height of `.stage-view::after`
 * in `entry-page.css`, which `tests/site/stage-more-below.spec.ts` reads.
 */
const FADE_HEIGHT_PX = 64

/**
 * Says how high the view's fade is in the frame's own pixels: the frame is drawn scaled in a stage narrower than its
 * window (never under 0.85), so that the fade covers more of the frame's window than its 64px.
 *
 * @param frame - The stage's frame.
 * @param frameWindow - The frame's window.
 * @returns The fade's height in the frame's pixels: 64 where the frame is drawn at its own size, or is not drawn.
 */
function fadeHeightInTheFrame(
  frame: HTMLIFrameElement,
  frameWindow: Window,
): number {
  const drawnHeight = frame.getBoundingClientRect().height
  const windowHeight = frameWindow.innerHeight
  // A frame with no box, or a window with no height, is read at its own size
  if (!(drawnHeight > 0 && windowHeight > 0)) {
    return FADE_HEIGHT_PX
  }
  return FADE_HEIGHT_PX / (drawnHeight / windowHeight)
}

/**
 * Hears every change in the frame's document that can open, shut or move a layer, and so change no size the other
 * observers of {@link useMoreBelow} watch: an element added or taken away (a sheet or a menu that a portal mounts, a
 * notice that goes), an attribute set or taken off (a modal's `inert`, a layer's `data-open`, `open` or `hidden`, a
 * class), a popover or a `<details>` that opens or shuts (`toggle`, which reaches the document on its way down to the
 * element), the address's fragment that a link changes (`hashchange`: a panel shown by `:target`), and the end of a
 * transition or an animation that moved a layer into the window's foot or out of it. A change of `style` alone is not
 * heard: a script that moves a part on every frame sets it, and a layer it shows or hides ends in another attribute or
 * a transition. The ends of transitions and animations come many to a frame (each property of each row of a list that
 * changes its colours), so they ask for one read at the next frame, which the page draws after them all. An element added
 * or taken away asks for that read too, and until it a change of `style` alone is heard as well: a layer that a portal
 * mounts is placed by its own script a moment later, by its `style` alone (Base UI's positioner, in the same task), so
 * that the read of the mount found it where it was not yet, and the fade stood over the open menu until another attribute
 * changed (#775: two frames on the Linux runner's WebKit).
 *
 * @param frameDocument - The frame's document.
 * @param frameWindow - The frame's window.
 * @param onChange - What runs on each change: the read of whether more lies below.
 * @returns The function that stops hearing the changes.
 */
function followLayerChanges(
  frameDocument: Document,
  frameWindow: Window,
  onChange: () => void,
): () => void {
  const FrameMutationObserver = frameDocument.defaultView?.MutationObserver
  // A document with no window of its own has nothing to hear
  if (FrameMutationObserver === undefined) {
    return () => undefined
  }
  // The read asked for at the next frame, while one is asked for
  let endsRead: number | null = null
  // Whether an element was added or taken away since the last frame: its script places it by its style until then
  let isLayerPlacing = false
  const readAtTheNextFrame = (): void => {
    // One read at the next frame answers every change that comes before it
    if (endsRead !== null) {
      return
    }
    endsRead = frameWindow.requestAnimationFrame(() => {
      endsRead = null
      isLayerPlacing = false
      onChange()
    })
  }
  const changes = new FrameMutationObserver((records) => {
    // A change of `style` alone is a part that moves on every frame, and no layer opens or shuts with it: except while a
    // layer mounted since the last frame is placed by its script, before the page draws it there
    if (
      !isLayerPlacing &&
      records.every((record) => record.attributeName === 'style')
    ) {
      return
    }
    onChange()
    // A layer mounted or taken away is placed after this, by its style alone: it is heard until the next frame and read
    // there again
    if (records.some((record) => record.type === 'childList')) {
      isLayerPlacing = true
      readAtTheNextFrame()
    }
  })
  changes.observe(frameDocument.documentElement, {
    attributes: true,
    childList: true,
    subtree: true,
  })
  const listeners = new AbortController()
  // Each event that changes a layer and no attribute: it reaches the document on its way down to the element
  frameDocument.addEventListener('toggle', onChange, {
    capture: true,
    signal: listeners.signal,
  })
  // Each end of a motion, which come many to a frame
  for (const type of ['transitionend', 'animationend']) {
    frameDocument.addEventListener(type, readAtTheNextFrame, {
      capture: true,
      signal: listeners.signal,
    })
  }
  frameWindow.addEventListener('hashchange', onChange, {
    signal: listeners.signal,
  })
  return (): void => {
    changes.disconnect()
    listeners.abort()
    // A read still asked for has nothing left to read
    if (endsRead !== null) {
      frameWindow.cancelAnimationFrame(endsRead)
    }
  }
}

/**
 * Follows whether the specimen running in the stage's frame has more below what the view shows, so that the view can
 * fade at its lower edge ({@link hasMoreBelow}).
 *
 * The stage calls it while it renders. The frame is the site's own and of the same origin (`DESIGN.md`, "Specimens"),
 * so its document and its app screen's `main` scroller are read directly: once the frame is ready, their sizes and
 * scrolls are followed, and so is every change that opens, shuts or moves a layer (a modal's `inert`, a sheet that a
 * portal mounts, a popover, a panel shown by `:target`), and the answer changes state only when it flips, never on every
 * scroll event; a flip that a scroll, a size or a layer brings is rendered at once, in the frame it is read in. A layer
 * pinned to the window's foot with a line or a control under the fade holds it off
 * ({@link isFootHeldByPinnedLayer}): the fade marks only what a reader can scroll to. Before the frame is ready, while
 * it is gone, or for a specimen that is no document of ours (the browser would refuse the read), there is no more
 * below.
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
    if (!isReady || !frame || !frameDocument || !frameWindow) {
      setHasMore(false)
      return undefined
    }
    const read = (): void => {
      const inner = readInnerScroller(frameDocument, frameWindow)
      // More lies below while the page scrolls on, unless a layer pinned to the window's foot stands under the fade
      const next =
        hasMoreBelow(frameDocument.documentElement, inner?.scroller ?? null) &&
        !isFootHeldByPinnedLayer(
          frameDocument,
          frameWindow,
          fadeHeightInTheFrame(frame, frameWindow),
        )
      // A read that says what the last one said is no change
      if (next !== lastRead.current) {
        lastRead.current = next
        setHasMore(next)
      }
    }
    // A read that a scroll, a size or a change of a layer asks for is drawn in the frame it is made in: the stage renders
    // at once, so that the fade never stands over a layer the frame already draws in the window's foot for a frame or two
    // more while the render waits for its turn (#775)
    const readNow = (): void => {
      flushSync(read)
    }
    read()
    frameWindow.addEventListener('scroll', readNow, { passive: true })
    // Scroll events on an app screen's `main` do not bubble to `window`: capturing them on the document catches every scroller
    frameDocument.addEventListener?.('scroll', readNow, {
      capture: true,
      passive: true,
    })
    // The document grows or shrinks with the state the specimen is in: the height of its body (or of the children of an
    // app screen's fixed-height `main`) is what changes. The page's own observer sees an element of a frame of the same
    // origin (measured in Chromium, Firefox and WebKit)
    const observer = new ResizeObserver(readNow)
    observer.observe(frameDocument.documentElement)
    observer.observe(frameDocument.body)
    const inner = readInnerScroller(frameDocument, frameWindow)
    const observeMainChildren = (): void => {
      // Inside an app screen `main` stays the height of the window, so its children's height changes are what grow its scrollHeight
      for (const child of Array.from(inner?.element.children ?? [])) {
        observer.observe(child)
      }
    }
    // An app screen's `main` is followed as the document is
    if (inner !== null) {
      observer.observe(inner.element)
    }
    observeMainChildren()
    const stopFollowingLayers = followLayerChanges(
      frameDocument,
      frameWindow,
      () => {
        // A section added to `main` after hydration (a disclosure, a dialog, a panel) is followed as the ones before it
        observeMainChildren()
        readNow()
      },
    )
    return (): void => {
      frameWindow.removeEventListener('scroll', readNow)
      frameDocument.removeEventListener?.('scroll', readNow, { capture: true })
      observer.disconnect()
      stopFollowingLayers()
    }
  }, [frameRef, isReady, address])
  return isReady && hasMore
}
