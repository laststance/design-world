/**
 * One pixel's worth of room: a scroll position is a fraction of a px on a screen with a device pixel ratio of 2 or 3, so
 * "at the end" is within this of the end, not exactly at it.
 */
const SCROLL_POSITION_TOLERANCE_PX = 1

/** The sizes of a document that the specimen's frame holds, as the browser reports them. */
interface FrameDocumentSizes {
  /** How far the document is scrolled from its top. */
  readonly scrollTop: number
  /** The height of the window the document is shown in. */
  readonly clientHeight: number
  /** The height of the whole document. */
  readonly scrollHeight: number
}

/**
 * Says whether the running specimen has more below what the stage's view shows, which the view's fade at its lower edge
 * marks.
 *
 * The stage calls it for the frame's document once the specimen is ready, and again whenever the document is resized
 * or scrolled. A specimen that fits its window, and one scrolled to its end, have no more below.
 *
 * @param document - The sizes of the document in the frame.
 * @returns Whether part of the document lies below the window.
 *
 * @example
 * ```ts
 * hasMoreBelow({ scrollTop: 0, clientHeight: 576, scrollHeight: 4417 }) // => true
 * hasMoreBelow({ scrollTop: 3841, clientHeight: 576, scrollHeight: 4417 }) // => false
 * hasMoreBelow({ scrollTop: 0, clientHeight: 576, scrollHeight: 576 }) // => false
 * ```
 */
export function hasMoreBelow(document: FrameDocumentSizes): boolean {
  return (
    document.scrollTop + document.clientHeight <
    document.scrollHeight - SCROLL_POSITION_TOLERANCE_PX
  )
}
