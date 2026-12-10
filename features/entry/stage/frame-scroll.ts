/**
 * One pixel's worth of room: a scroll position is a fraction of a px on a screen with a device pixel ratio of 2 or 3, so
 * "at the end" is within this of the end, not exactly at it.
 */
const SCROLL_POSITION_TOLERANCE_PX = 1

/** The sizes of a document or scroller that the specimen's frame holds, as the browser reports them. */
interface FrameDocumentSizes {
  /** How far the document is scrolled from its top. */
  readonly scrollTop: number
  /** The height of the window the document is shown in. */
  readonly clientHeight: number
  /** The height of the whole document. */
  readonly scrollHeight: number
}

/** The window-high scroller of an app screen (its `main`), which scrolls inside itself when the document fits. */
export interface FrameInnerScroller extends FrameDocumentSizes {
  /** Its computed `overflow-y`: only `auto` or `scroll` lets a reader scroll it. */
  readonly overflowY: string
  /** Whether it stands in an `inert` part: a modal drawer or dialog holds the app screen back, and nobody scrolls it. */
  readonly isInert: boolean
}

/**
 * Says whether a box has more below what its window shows: its content is taller than its window and not scrolled to
 * its end.
 *
 * @param sizes - The box's scroll position, window height and content height.
 * @returns Whether part of the box's content lies below its window.
 */
function hasMoreInBox(sizes: FrameDocumentSizes): boolean {
  return (
    sizes.scrollTop + sizes.clientHeight <
    sizes.scrollHeight - SCROLL_POSITION_TOLERANCE_PX
  )
}

/**
 * Says whether a box is taller than its own window, so that a reader can scroll it.
 *
 * @param sizes - The box's window height and content height.
 * @returns Whether the content overflows the box downwards.
 */
function isTallerThanWindow(
  sizes: Pick<FrameDocumentSizes, 'clientHeight' | 'scrollHeight'>,
): boolean {
  return sizes.scrollHeight > sizes.clientHeight + SCROLL_POSITION_TOLERANCE_PX
}

/**
 * Says whether the running specimen has more below what the stage's view shows, which the view's fade at its lower edge
 * marks.
 *
 * The stage calls it for the frame's document once the specimen is ready, and again whenever the document or its inner
 * scroller is resized or scrolled. Where the document itself fits its window (an app screen whose root is `100dvh`
 * tall), it reads the app screen's own scrolling `main` instead, so that an app screen whose content continues past the
 * stage's foot shows the same fade and hint as a taller document. A specimen that fits its window, one scrolled to its
 * end, and an app screen that a modal drawer or dialog makes inert have no more below: the fade marks only what a
 * reader can scroll to, and over a dialog it washed out the dialog's last buttons.
 *
 * @param document - The sizes of the document in the frame.
 * @param innerScroller - The sizes and `overflow-y` of the frame's `main`, when one stands inside it.
 * @returns Whether part of the specimen lies below the window.
 *
 * @example
 * ```ts
 * hasMoreBelow({ scrollTop: 0, clientHeight: 576, scrollHeight: 4417 }) // => true
 * hasMoreBelow({ scrollTop: 3841, clientHeight: 576, scrollHeight: 4417 }) // => false
 * hasMoreBelow({ scrollTop: 0, clientHeight: 576, scrollHeight: 576 }, { scrollTop: 0, clientHeight: 576, scrollHeight: 1477, overflowY: 'auto', isInert: false }) // => true
 * hasMoreBelow({ scrollTop: 0, clientHeight: 576, scrollHeight: 576 }, { scrollTop: 0, clientHeight: 576, scrollHeight: 1477, overflowY: 'auto', isInert: true }) // => false
 * ```
 */
export function hasMoreBelow(
  document: FrameDocumentSizes,
  innerScroller: FrameInnerScroller | null = null,
): boolean {
  // A document that scrolls on its own decides the fade directly
  if (isTallerThanWindow(document)) {
    return hasMoreInBox(document)
  }
  // An app screen holds the document at the window's height and scrolls inside its own `main`, unless a modal holds it back
  if (
    innerScroller !== null &&
    !innerScroller.isInert &&
    /auto|scroll/u.test(innerScroller.overflowY)
  ) {
    return hasMoreInBox(innerScroller)
  }
  return false
}
