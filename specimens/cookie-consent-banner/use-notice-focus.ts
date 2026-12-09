import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

/** What {@link useNoticeFocus} needs to find the two places the focus moves between. */
interface NoticeFocusPlaces {
  /** Whether the first layer is wanted: before an answer, and after "Cookie settings". */
  readonly isShown: boolean
  /** The slot that holds the first layer, where its first control is found when the layer comes back. */
  readonly slotRef: RefObject<HTMLElement | null>
  /** The footer's "Cookie settings" button, where the focus goes when the layer is answered. */
  readonly settingsRef: RefObject<HTMLButtonElement | null>
}

/**
 * Hands the keyboard focus from one control to the other as the first layer goes and comes, so that it never falls to
 * the page's `body`. A layer that is answered takes the control that held the focus out of the page, and the focus goes
 * to the control that brings the layer back ("Cookie settings"); when "Cookie settings" brings it back, the focus goes
 * to the layer's first control, the one the stage focuses when a reader enters the specimen (`data-specimen-start`).
 * The first move asks the browser for no scroll, since a mouse reader who answered stays where they are, with no ring
 * to look for; "Cookie settings" brings itself into view when the focus it takes is the keyboard's
 * ({@link revealKeyboardFocus}), so that a keyboard reader who answered at the top of the page finds the ring in the
 * window. The second move scrolls: the card stands in the page above the footer, and a reader who pressed "Cookie
 * settings" lower down must find the control that has the focus in view.
 *
 * It runs in a layout effect, in the commit that changes `isShown`, so that the move is made before the browser has
 * made the layer inert and before it paints: a layer that goes under reduced motion is taken out of the page in that
 * same commit, and the focus would already be on the `body` a frame later.
 *
 * {@link ConsentPage} calls it for a first layer that is a card or a bar. A first layer that is a dialog is Base UI's,
 * which returns the focus itself (`finalFocus`, {@link Consent.settingsRef}).
 *
 * @param places - Whether the layer is wanted, its slot and the "Cookie settings" button.
 *
 * @example
 * ```tsx
 * useNoticeFocus({ isShown, slotRef, settingsRef: consent.settingsRef })
 * ```
 */
export function useNoticeFocus({
  isShown,
  slotRef,
  settingsRef,
}: NoticeFocusPlaces): void {
  const wasShownRef = useRef(isShown)
  useLayoutEffect(() => {
    const wasShown = wasShownRef.current
    wasShownRef.current = isShown
    // The first draw, or a draw for another reason: the layer neither went nor came
    if (wasShown === isShown) {
      return
    }
    // The layer came back: its first control takes the focus, as on arrival, and the browser scrolls it into view
    if (isShown) {
      slotRef.current
        ?.querySelector<HTMLElement>('[data-specimen-start]')
        ?.focus()
      return
    }
    // The layer was answered: the control that brings it back takes the focus, and shows itself to a keyboard reader
    settingsRef.current?.focus({ preventScroll: true })
  }, [isShown, slotRef, settingsRef])
}
