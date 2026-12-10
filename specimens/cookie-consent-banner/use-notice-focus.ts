import { useEffect, useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

/** What {@link useNoticeFocus} needs to find the two places the focus moves between. */
interface NoticeFocusPlaces {
  /** Whether a layer of the notice shows: its first layer, or its dialog of choices. */
  readonly isShown: boolean
  /**
   * The slot that holds a first layer that is a card or a bar, where its first control is found when the layer comes
   * back. A first layer that is a dialog stands in no slot: Base UI focuses the dialog's first control itself.
   */
  readonly slotRef: RefObject<HTMLElement | null>
  /** The footer's "Cookie settings" button, where the focus goes once no layer shows. */
  readonly settingsRef: RefObject<HTMLButtonElement | null>
}

/**
 * Hands the keyboard focus from one control to the other as the notice goes and comes, so that it never falls to the
 * page's `body`. An answer that takes the last layer away (or the dialog of choices closed with nothing behind it) takes
 * the control that held the focus out of the page, and the focus goes to the control that brings the notice back
 * ("Cookie settings"); when "Cookie settings" brings a card or a bar back, the focus goes to the layer's first control,
 * the one the stage focuses when a reader enters the specimen (`data-specimen-start`).
 *
 * Each move says whose the focus is (`focusVisible`), from the reader's last input in the document: a key draws the
 * ring, a pointer's press (a mouse, a finger, a pen) draws none. The browser's own guess copies the ring of the control
 * that held the focus, so in Chromium and Firefox a tap on an answer that already had the focus with its ring (the
 * modal's Decline on arrival) gave "Cookie settings" a ring. The move to "Cookie settings" asks for no scroll, since a
 * reader who answered stays where they are; "Cookie settings" brings itself into view when the focus it takes is the
 * keyboard's ({@link revealKeyboardFocus}), so that a keyboard reader who answered at the top of the page finds the
 * ring in the window. The move to the layer's first control scrolls: the card stands in the page above the footer, and
 * a reader who pressed "Cookie settings" lower down must find the control that has the focus in view.
 *
 * It runs in a layout effect, in the commit that changes `isShown`, so that the move is made before the browser has
 * made the layer inert and before it paints: a layer that goes under reduced motion is taken out of the page in that
 * same commit, and the focus would already be on the `body` a frame later. A dialog that fades out keeps the focus no
 * longer: its `finalFocus` gives nothing back where the notice ends.
 *
 * {@link ConsentPage} calls it once for every variant.
 *
 * @param places - Whether a layer shows, the slot of a card or a bar, and the "Cookie settings" button.
 *
 * @example
 * ```tsx
 * useNoticeFocus({ isShown: state.layer !== 'none', slotRef, settingsRef: consent.settingsRef })
 * ```
 */
export function useNoticeFocus({
  isShown,
  slotRef,
  settingsRef,
}: NoticeFocusPlaces): void {
  const wasShownRef = useRef(isShown)
  // Whether the reader's last input was a pointer's press and not a key: the input that gave the answer
  const wasPointerRef = useRef(false)
  useEffect(() => {
    const noteKey = (): void => {
      wasPointerRef.current = false
    }
    const notePointer = (): void => {
      wasPointerRef.current = true
    }
    // Heard in the capture phase, before any control's own handler answers the notice
    document.addEventListener('keydown', noteKey, true)
    document.addEventListener('pointerdown', notePointer, true)
    return (): void => {
      document.removeEventListener('keydown', noteKey, true)
      document.removeEventListener('pointerdown', notePointer, true)
    }
  }, [])
  useLayoutEffect(() => {
    const wasShown = wasShownRef.current
    wasShownRef.current = isShown
    // The first draw, or a draw for another reason: the notice neither went nor came
    if (wasShown === isShown) {
      return
    }
    const focusVisible = !wasPointerRef.current
    // The notice came back: a card's or a bar's first control takes the focus, as on arrival, scrolled into view
    if (isShown) {
      slotRef.current
        ?.querySelector<HTMLElement>('[data-specimen-start]')
        ?.focus({ focusVisible })
      return
    }
    // The notice went: the control that brings it back takes the focus, and shows itself to a keyboard reader
    settingsRef.current?.focus({ preventScroll: true, focusVisible })
  }, [isShown, slotRef, settingsRef])
}
