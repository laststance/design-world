/**
 * Says whether any part of an element lies outside the window.
 *
 * @param box - The element's box, from `getBoundingClientRect()`.
 * @param view - The window the element stands in.
 * @returns Whether the box reaches past an edge of the window.
 */
function reachesPastTheWindow(box: DOMRect, view: Window): boolean {
  return (
    box.left < 0 ||
    box.top < 0 ||
    box.right > view.innerWidth ||
    box.bottom > view.innerHeight
  )
}

/**
 * Brings an element that the Tab key has taken the focus to wholly into the window when a part of it lies outside, so
 * that the focus mark of a stop is never cut off by the edge of the window.
 *
 * It exists because browsers disagree about when the focus scrolls: Firefox leaves a control where it is when any of it
 * shows inside the padded scroller, and Chromium and WebKit when about a third of it does, so a region or a node at the
 * edge of a phone's window kept its ring half out of sight. A control that lies wholly inside is left alone, so the
 * browser's own scrolling is untouched wherever it was enough.
 *
 * Called by {@link revealFocusedElements} for each element that the Tab key reaches, and by {@link revealKeyboardFocus}
 * for a control that a script gave the keyboard's focus.
 *
 * @param element - The element that has taken the focus.
 * @param view - The window it stands in.
 * @returns Nothing; the element's scrollers and the page scroll just far enough to show it, as far as it can fit.
 */
function revealFocusedElement(element: Element, view: Window): void {
  // An element wholly inside the window is already what the reader sees
  if (!reachesPastTheWindow(element.getBoundingClientRect(), view)) {
    return
  }
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/**
 * Brings a control that a script gave the keyboard's focus wholly into the window, as the Tab key's stops are: a
 * control that takes the focus after an answer given by the keyboard (the button that brings a cookie notice back, in
 * the footer far under the notice that was answered) shows its ring where the reader looks. A focus that a mouse or a
 * finger set going draws no ring (`:focus-visible` does not match), and the page stays where the reader left it.
 *
 * {@link revealFocusedElements} leaves such a focus alone, since it follows the Tab key only; the control's own `focus`
 * handler calls this (the "Cookie settings" button of the cookie specimens).
 *
 * @param element - The element that has just taken the focus.
 * @returns Nothing; the element's scrollers and the page scroll just far enough to show it, when the focus is the
 * keyboard's and a part of it lies outside the window.
 *
 * @example
 * ```tsx
 * <button onFocus={(event) => { revealKeyboardFocus(event.currentTarget) }} type="button">Cookie settings</button>
 * ```
 */
export function revealKeyboardFocus(element: Element): void {
  const view = element.ownerDocument.defaultView
  // A focus with no ring is a mouse's or a finger's, and a document with no window has nothing to scroll
  if (view === null || !element.matches(':focus-visible')) {
    return
  }
  revealFocusedElement(element, view)
}

/**
 * Connects a specimen's document to {@link revealFocusedElement}: every element that the Tab key (or Shift and Tab)
 * takes the focus to is brought into the window when a part of it lies outside.
 *
 * Only the Tab key counts. A focus that moves for another reason (the first control of a specimen at its start, a press,
 * the item of a menu that opens) is no stop of the keyboard's walk, and a popup takes the focus before its place is
 * worked out, so the page must not scroll to where it stands at that moment. Only the element that still holds the focus
 * counts too: Base UI's focus guard, which the Tab key reaches at the edge of a popup, hands the focus on inside its own
 * focus event, and is no stop.
 *
 * Called by the specimen host once the specimen has mounted, and undone when the host unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listeners away.
 *
 * @example
 * ```ts
 * const disconnect = revealFocusedElements(window)
 * ```
 */
export function revealFocusedElements(view: Window): () => void {
  // The focus that a Tab key moves lands between its key down and its key up
  let isTabDown = false
  const noteKeyDown = (event: KeyboardEvent): void => {
    isTabDown = event.key === 'Tab'
  }
  const noteKeyUp = (): void => {
    isTabDown = false
  }
  const reveal = (event: FocusEvent): void => {
    // Only an element can be brought into view, only the Tab key's stops are the keyboard's walk, and only the element
    // that still holds the focus: a popup's focus guard that the Tab lands on hands the focus on inside its own focus
    // event, and bringing the guard in afterwards scrolled the page away from the stop it handed the focus to (#492)
    if (
      isTabDown &&
      event.target instanceof Element &&
      event.target === view.document.activeElement
    ) {
      revealFocusedElement(event.target, view)
    }
  }
  view.document.addEventListener('keydown', noteKeyDown, true)
  view.document.addEventListener('keyup', noteKeyUp, true)
  view.document.addEventListener('focusin', reveal)
  return (): void => {
    view.document.removeEventListener('keydown', noteKeyDown, true)
    view.document.removeEventListener('keyup', noteKeyUp, true)
    view.document.removeEventListener('focusin', reveal)
  }
}
