import { revealKeyboardFocus } from './focus-reveal.ts'
import { handFocus } from './shared/hand-focus.ts'

/**
 * A popover that closes on its own: on Escape, on a press outside it, and on a pick. A `manual` popover only holds a
 * state that its button toggles (a static specimen's Stop, never drawn), and closes on nothing else.
 */
const CLOSING_POPOVER = '[popover]:not([popover="manual"])'

/** What a press lands on when the reader chooses a control of the page: the focus that control takes is the reader's. */
const CHOSEN_CONTROL =
  'a[href], button, input, select, textarea, summary, label, [tabindex]:not([tabindex="-1"]), [contenteditable]'

/** A popover that is a view of its own over the window while it is open: a dialog or an alert (`DESIGN.md`, a dialog). */
const DIALOG_POPOVER = '[popover]:is([role="dialog"], [role="alertdialog"])'

/** What a Tab stops at inside a dialog: a control that is not off, and an element that asks for a stop. */
const TAB_STOP =
  'a[href], button:not(:disabled), input:not(:disabled, [type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])'

/** An area that takes the focus only for a press on its empty space (a scrolling area), and takes no press of its own. */
const PRESS_ONLY_FOCUS =
  '[tabindex="-1"]:not(a[href], button, input, select, textarea, summary)'

/**
 * Tells whether a `toggle` event says that its popover has closed. The event of a popover is a `ToggleEvent`; the field
 * is read by name, so that a document without the class (a test's) answers the same.
 *
 * @param event - A `toggle` event.
 * @returns Whether the popover's new state is closed.
 */
function isClosing(event: Event): boolean {
  return 'newState' in event && event.newState === 'closed'
}

/**
 * Finds the button that opens a popover: the one the reader opened it with when the page saw that press, else the
 * first button of the page outside the popover that names it in `popovertarget`.
 *
 * @param popover - The popover.
 * @param openedBy - The button each popover was last opened with.
 * @returns The button, or `null` when no button opens the popover.
 */
function buttonOf(
  popover: HTMLElement,
  openedBy: WeakMap<HTMLElement, HTMLButtonElement>,
): HTMLButtonElement | null {
  const remembered = openedBy.get(popover)
  // The button the reader pressed is the one the focus goes back to
  if (remembered?.isConnected === true) {
    return remembered
  }
  return (
    Array.from(
      popover.ownerDocument.querySelectorAll<HTMLButtonElement>(
        'button[popovertarget]',
      ),
    ).find(
      (button) =>
        button.popoverTargetElement === popover && !popover.contains(button),
    ) ?? null
  )
}

/**
 * Tells whether the focus has fallen out of the page's controls: it stands on the page body, on nothing, on an area
 * that a press on its empty space focused, or inside the popover that has just closed, where nothing takes a key any
 * more.
 *
 * @param focused - The document's focused element.
 * @param popover - The popover that has closed.
 * @returns Whether the focus has nowhere to stand.
 */
function isFocusLost(focused: Element | null, popover: HTMLElement): boolean {
  return (
    focused === null ||
    focused === popover.ownerDocument.body ||
    focused.matches(PRESS_ONLY_FOCUS) ||
    popover.contains(focused)
  )
}

/**
 * Gives a popover of a static specimen the focus rule of every popup (`DESIGN.md`, "A popup that a press outside closes
 * gives the focus back to its button, unless the press chose a control"): when it closes, the focus goes back to its
 * button, with the keyboard's ring in the window after a key and no ring after a press ({@link handFocus}).
 *
 * It exists because the browser leaves the focus where the closing found it. A press outside a popover (the HUD panel's
 * settings card, a press on its note) dismisses it and leaves the focus on the page body, and so does a press that a
 * browser does not focus (a button in Safari); an Escape gives the focus back to the button without scrolling, so a
 * keyboard reader who had walked into a tall card lost the ring below the window (issues #573 and #574). A press that
 * chose another control (a label, a field, a button) keeps that control's focus, a focus that the browser gave back
 * already is only brought into view, and a popover that only holds a state and is never drawn (`display: none` while
 * open) is no popup: its close moves no focus.
 *
 * Called by the specimen host once the specimen has mounted (the way {@link revealFocusedElements} is), and undone when
 * the host unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listeners away.
 *
 * @example
 * ```ts
 * const disconnect = returnFocusFromPopovers(window)
 * ```
 */
export function returnFocusFromPopovers(view: Window): () => void {
  const openedBy = new WeakMap<HTMLElement, HTMLButtonElement>()
  // The control the reader's last press landed on, if it landed on one; a key press is no press of the pointer
  let pressedControl: Element | null = null
  const notePress = (event: PointerEvent): void => {
    pressedControl =
      event.target instanceof Element
        ? event.target.closest(CHOSEN_CONTROL)
        : null
  }
  const noteKey = (): void => {
    pressedControl = null
  }
  const noteOpener = (event: MouseEvent): void => {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('button[popovertarget]')
        : null
    const popover = button?.popoverTargetElement
    // A click on a button outside a popover that toggles it (a press, Enter or Space) names the button of that popover; a
    // pick inside it that closes it (Done) is no button the focus can go back to
    if (button && popover instanceof HTMLElement && !popover.contains(button)) {
      openedBy.set(popover, button)
    }
  }
  // The popovers that only hold a state and are never drawn (a Dock item's, a Change button's): no popup the focus left
  const undrawn = new WeakSet<HTMLElement>()
  const answerToggle = (event: Event): void => {
    const popover = event.target
    // Only a popover that closes on its own hands the focus on
    if (
      !(popover instanceof HTMLElement) ||
      !popover.matches(CLOSING_POPOVER)
    ) {
      return
    }
    // As it opens, nothing happens but a note of a popover that the page draws as nothing
    if (!isClosing(event)) {
      // A state holder is `display: none` even while it is open
      if (view.getComputedStyle(popover).display === 'none') {
        undrawn.add(popover)
      }
      return
    }
    // A state that closes leaves the focus where the reader's press put it
    if (undrawn.has(popover)) {
      return
    }
    const button = buttonOf(popover, openedBy)
    // A popover with no button has nowhere to give the focus
    if (button === null) {
      return
    }
    const hasChosenControl =
      pressedControl !== null &&
      pressedControl !== button &&
      !popover.contains(pressedControl)
    // The focus that fell to the page body goes back to the button, unless the press chose another control
    if (
      isFocusLost(view.document.activeElement, popover) &&
      !hasChosenControl
    ) {
      handFocus(button, { preventScroll: true })
    }
    // A keyboard's focus on the button shows its ring in the window
    if (view.document.activeElement === button) {
      revealKeyboardFocus(button)
    }
  }
  view.document.addEventListener('pointerdown', notePress, true)
  view.document.addEventListener('keydown', noteKey, true)
  view.document.addEventListener('click', noteOpener, true)
  // A popover's toggle does not bubble, so the document listens while it travels down
  view.document.addEventListener('toggle', answerToggle, true)
  return (): void => {
    view.document.removeEventListener('pointerdown', notePress, true)
    view.document.removeEventListener('keydown', noteKey, true)
    view.document.removeEventListener('click', noteOpener, true)
    view.document.removeEventListener('toggle', answerToggle, true)
  }
}

/**
 * Keeps Tab inside a static specimen's popover that is a dialog while it is open: from its last stop Tab goes to its
 * first, and from its first Shift+Tab goes to its last, so that a dialog of one control keeps the focus on it.
 *
 * It exists because a popover has no focus trap of its own: the browser sends Tab on from a popover's last control to the
 * control after its button, under the dim, and the masonry layout's larger view of a picture stayed open while the
 * focus ring stood faint on the next picture behind it (issue #671, `pr607-dr-103`). A static specimen has no script, so
 * the host keeps every such dialog's Tab, as a modal dialog keeps it.
 *
 * Called by the specimen host once the specimen has mounted, beside {@link returnFocusFromPopovers}, and undone when the
 * host unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listener away.
 *
 * @example
 * ```ts
 * const disconnect = keepTabInOpenDialogs(window)
 * ```
 */
export function keepTabInOpenDialogs(view: Window): () => void {
  const answerTab = (event: KeyboardEvent): void => {
    const focused = view.document.activeElement
    const dialog = focused?.closest<HTMLElement>(DIALOG_POPOVER)
    // Only a Tab from inside a dialog that is open is kept
    if (event.key !== 'Tab' || !dialog?.matches(':popover-open')) {
      return
    }
    const stops = Array.from(
      dialog.querySelectorAll<HTMLElement>(TAB_STOP),
    ).filter((stop) => stop.getClientRects().length > 0)
    const leavingEnd = event.shiftKey ? stops.at(0) : stops.at(-1)
    const otherEnd = event.shiftKey ? stops.at(-1) : stops.at(0)
    // A Tab that would leave the dialog from one of its ends goes round to the other end instead
    if (otherEnd && focused === leavingEnd) {
      event.preventDefault()
      otherEnd.focus()
    }
  }
  view.document.addEventListener('keydown', answerTab, true)
  return (): void => {
    view.document.removeEventListener('keydown', answerTab, true)
  }
}
