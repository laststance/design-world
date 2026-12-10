import { useLayoutEffect, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { flushSync } from 'react-dom'

/** The room between a dialog and the window's top and bottom edges, in px: the `1rem` the dialog kept before. */
const WINDOW_EDGE_PX = 16

/** The room between the foot of the sample bar and the dialog's top, in px. */
const BAR_GAP_PX = 8

/**
 * Works out where the top of a dialog of the cookie notices stands: under the foot of the sample bar when the bar shows
 * in the window, and at the window's own edge when the page has scrolled the bar away.
 *
 * {@link useDialogPlace} calls it each time the bar moves or changes its size.
 *
 * @param barBottom - Where the foot of the sample bar stands in the window, in px from its top (negative once it has
 * scrolled away).
 * @returns The dialog's top, in px from the window's top.
 *
 * @example
 * ```ts
 * dialogTopUnder(74) // => 82
 * dialogTopUnder(-300) // => 16
 * ```
 */
export function dialogTopUnder(barBottom: number): number {
  return Math.max(WINDOW_EDGE_PX, Math.ceil(barBottom) + BAR_GAP_PX)
}

/**
 * Places a dialog of the cookie notices under the sample bar, the specimen's line that says what an answer costs, so
 * that the dialog leaves its words clear while it is open: the bar stands over the scrim to be read, and a dialog that
 * starts at the window's top covered its second line. The dialog keeps the room between the bar's foot and the window's
 * foot, centred in it when it is short and scrolling inside it when it is tall.
 *
 * The bar is measured when the dialog opens, and again whenever the page scrolls or the bar changes its size (its
 * lines wrap at another width, a face loads, a phone is turned). The dialog follows the bar in the frame that draws the
 * bar's new place, since the new top is committed inside the browser's own callback: a plain state set there is drawn
 * by React in a later task, after that frame (#702). Until it is measured the dialog's own classes hold it 16px from
 * the window's edges.
 *
 * The preference dialog and the modal notice call it for their popup.
 *
 * @param barRef - The sample bar.
 * @param isOpen - Whether the dialog is open.
 * @returns The popup's top and its greatest height; nothing until the bar has been measured.
 *
 * @example
 * ```tsx
 * <Dialog.Popup style={useDialogPlace(consent.barRef, isOpen)} />
 * ```
 */
export function useDialogPlace(
  barRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
): CSSProperties | undefined {
  const [top, setTop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const bar = barRef.current
    // A shut dialog keeps the place it had, so that it fades out where it stood; a page with no bar has nothing to clear
    if (!isOpen || bar === null) {
      return
    }
    const topUnderBar = (): number =>
      dialogTopUnder(bar.getBoundingClientRect().bottom)
    // React commits a layout effect's update before the browser draws the dialog
    setTop(topUnderBar())
    // The bar moved: the frame that draws it there must draw the dialog under it, so React commits the top now
    const follow = (): void => {
      flushSync(() => {
        setTop(topUnderBar())
      })
    }
    const sizes = new ResizeObserver(follow)
    sizes.observe(bar)
    // A scroll does not bubble, so the page's scrolling area is heard in the capture phase
    document.addEventListener('scroll', follow, {
      capture: true,
      passive: true,
    })
    return (): void => {
      sizes.disconnect()
      document.removeEventListener('scroll', follow, true)
    }
  }, [barRef, isOpen])
  // Before the first measure the dialog's classes place it
  if (top === null) {
    return undefined
  }
  return {
    top: `${String(top)}px`,
    maxHeight: `calc(100dvh - ${String(top + WINDOW_EDGE_PX)}px)`,
  }
}
