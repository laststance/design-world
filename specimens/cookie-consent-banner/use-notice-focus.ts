import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

import { handFocus } from '../shared/hand-focus.ts'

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
 * Each move says whose the focus is ({@link handFocus}), from the reader's last input in the document: a key draws the
 * ring, a pointer's press (a mouse, a finger, a pen) draws none. The browser's own guess copies the ring of the control
 * that held the focus, so in Chromium and Firefox a tap on an answer that already had the focus with its ring (the
 * modal's Decline on arrival) gave "Cookie settings" a ring. The move to "Cookie settings" asks for no scroll, since a
 * reader who answered stays where they are; "Cookie settings" brings itself into view when the focus it takes is the
 * keyboard's ({@link revealKeyboardFocus}), so that a keyboard reader who answered at the top of the page finds the
 * ring in the window. The move to the layer's first control asks for no scroll either: a card or a bar comes back
 * docked at the window's foot, wherever the reader is, so the control that takes the focus is in view, and the page
 * stays still under the "Cookie settings" just pressed (pr742-dr-105).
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
  useLayoutEffect(() => {
    const wasShown = wasShownRef.current
    wasShownRef.current = isShown
    // The first draw, or a draw for another reason: the notice neither went nor came
    if (wasShown === isShown) {
      return
    }
    // The notice came back docked at the window's foot: its first control takes the focus, as on arrival, where it is
    if (isShown) {
      handFocus(
        slotRef.current?.querySelector<HTMLElement>('[data-specimen-start]'),
        { preventScroll: true },
      )
      return
    }
    // The notice went: the control that brings it back takes the focus, and shows itself to a keyboard reader
    handFocus(settingsRef.current, { preventScroll: true })
  }, [isShown, slotRef, settingsRef])
}
