import { handFocus } from '../shared/hand-focus.ts'

/**
 * Gives a dialog of the notice its first focus, on its start control (`data-specimen-start`), and says whose it is.
 *
 * Base UI focuses a dialog's first control without saying whose the focus is, so in Chromium a click or a tap on
 * "Cookie settings" brought the modal back with Decline in the keyboard's ring, and the preference dialog with its close
 * ringed (`pr601-mi-102`, #655). Passed as the popup's `initialFocus`, which Base UI calls once the dialog is in the page.
 *
 * @param popup - The dialog's popup, or `null` before it is drawn.
 * @returns `false` once it has moved the focus (Base UI then moves nothing), `true` for Base UI's own first control
 *   when the popup holds no start control.
 *
 * @example
 * ```tsx
 * <Dialog.Popup initialFocus={() => focusDialogStart(popupRef.current)} ref={popupRef} />
 * ```
 */
export function focusDialogStart(popup: HTMLElement | null): boolean {
  const start = popup?.querySelector<HTMLElement>('[data-specimen-start]')
  // No start control in it: Base UI's first control
  if (start === null || start === undefined) {
    return true
  }
  handFocus(start)
  return false
}

/**
 * Gives the focus back to the button that opened the dialog of choices (`data-opens-choices`: Customise, Manage
 * cookies, Customise settings, More options) once the dialog has closed over a first layer that stays.
 *
 * Base UI gives it back to the control that held the focus before the dialog opened, and Safari focuses no pressed
 * button: in WebKit a click or a tap on Customise left the focus where it was, so closing the dialog put it on the
 * notice's first link, "Read the cookie policy" (`pr601-mi-103`, #680). The move waits a microtask, as Base UI's own
 * does, so that the first layer is no longer inert under the dialog, and, as Base UI's own does, leaves a focus that a
 * press put on another control where it is. Passed as the popup's `finalFocus`.
 *
 * @param page - The specimen's document, which holds one notice.
 * @returns `false` once the move is on its way (Base UI then moves nothing itself), `true` for Base UI's own return
 *   when the page holds no such button.
 *
 * @example
 * ```tsx
 * <Dialog.Popup finalFocus={() => focusChoicesOpener(document)} />
 * ```
 */
export function focusChoicesOpener(page: Document): boolean {
  const opener = page.querySelector<HTMLElement>('[data-opens-choices]')
  // No button opened it: Base UI's own return
  if (opener === null) {
    return true
  }
  queueMicrotask(() => {
    const focused = page.activeElement
    // A press that chose another control keeps its focus: the opener takes it only from the closing dialog or the body
    if (
      focused !== null &&
      focused !== page.body &&
      focused.closest('[role="dialog"]') === null
    ) {
      return
    }
    handFocus(opener, { preventScroll: true })
  })
  return false
}
