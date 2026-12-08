/**
 * The elements that take the focus from a press because the reader aimed at them: a link, a button, a field, a control
 * that a script made tabbable. A box with `tabindex="-1"` is not one: the focus it takes from a press on empty space is
 * where the browser's own rule puts it, not where the reader pointed.
 */
const FOCUS_TAKERS =
  'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]:not([tabindex="-1"])'

/**
 * Returns the focus to the button that opened a popup once the popup has closed, unless the press chose another
 * control.
 *
 * Base UI gives the focus back only from inside the popup or from the page body, and a popover never does after a press
 * outside. In the fake application the screen's scrolling area has `tabindex="-1"` ({@link AppScreen}), so a press on empty
 * space moves the focus to it, in every engine, and it stays there: the reader's place in the list is lost, and the
 * next Tab starts at the top of the screen. A press that lands on a control is another matter: the reader pointed at
 * it, and it keeps the focus. So does a control that a choice of the popup focused on purpose (the next row, after a
 * row is deleted); and a button that is gone has nothing to take the focus.
 *
 * A menu's or a popover's `onOpenChangeComplete` calls it, passing the button read from its ref when the callback runs
 * (never the ref during render, so React Compiler optimizes the component).
 *
 * @param isOpen - Whether the popup is now open; when true, nothing happens.
 * @param button - The button that opens the popup, or `null` when it is not mounted.
 *
 * @example
 * ```tsx
 * <Menu.Root
 *   onOpenChangeComplete={(open) => {
 *     returnFocusAfterClose(open, triggerRef.current)
 *   }}
 * />
 * ```
 */
export function returnFocusAfterClose(
  isOpen: boolean,
  button: HTMLElement | null,
): void {
  // A popup that has opened is no business of ours, and a button that is gone has nothing to take the focus
  if (isOpen || button === null || !button.isConnected) {
    return
  }
  const active = document.activeElement
  const isFocusFree =
    active === null || active === document.body || !active.matches(FOCUS_TAKERS)
  // The focus is on a control that the reader pressed, or that a choice focused on purpose: it stays there
  if (!isFocusFree) {
    return
  }
  button.focus({ preventScroll: true })
}
