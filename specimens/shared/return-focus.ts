import type { RefObject } from 'react'

/**
 * The elements that take the focus from a press because the reader aimed at them: a link, a button, a field, a control
 * that a script made tabbable. A box with `tabindex="-1"` is not one: the focus it takes from a press on empty space is
 * where the browser's own rule puts it, not where the reader pointed.
 */
const FOCUS_TAKERS =
  'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]:not([tabindex="-1"])'

/**
 * Makes the `onOpenChangeComplete` of a popup that a press outside closes: once the popup is gone, the button that
 * opened it gets the focus back, unless the press chose another control.
 *
 * Base UI gives the focus back only from inside the popup or from the page body, and a popover never does after a press
 * outside. In the fake application the screen's scrolling area has `tabindex="-1"` ({@link AppScreen}), so a press on empty
 * space moves the focus to it, in every engine, and it stays there: the reader's place in the list is lost, and the
 * next Tab starts at the top of the screen. A press that lands on a control is another matter: the reader pointed at
 * it, and it keeps the focus. So does a control that a choice of the popup focused on purpose (the next row, after a
 * row is deleted); and a button that is gone has nothing to take the focus.
 *
 * A menu's or a popover's `onOpenChangeComplete` calls it, when the popup has finished opening or closing.
 *
 * @param trigger - The button that opens the popup.
 * @returns A function for `onOpenChangeComplete`: it does nothing when the popup has opened; once it has closed it
 * focuses the button when the focus is on the page, or on an element that takes no press of its own.
 *
 * @example
 * ```tsx
 * <Menu.Root onOpenChangeComplete={returnFocusAfterClose(triggerRef)} />
 * ```
 */
export function returnFocusAfterClose(
  trigger: RefObject<HTMLElement | null>,
): (isOpen: boolean) => void {
  return (isOpen: boolean): void => {
    const button = trigger.current
    // A popup that has opened is no business of ours, and a button that is gone has nothing to take the focus
    if (isOpen || button === null || !button.isConnected) {
      return
    }
    const active = document.activeElement
    const isFocusFree =
      active === null ||
      active === document.body ||
      !active.matches(FOCUS_TAKERS)
    // The focus is on a control that the reader pressed, or that a choice focused on purpose: it stays there
    if (!isFocusFree) {
      return
    }
    button.focus({ preventScroll: true })
  }
}
