/**
 * Tells whether a press is one a browser answers by its label's own activation: the main button and no modifier key.
 *
 * @param event - The press.
 * @returns Whether the label will hand the press to its control.
 */
function isPlainPress(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/**
 * Finds the choice that a press on a label hands its activation to: the check box or radio the label is for, when the
 * press landed on the label and not on the choice itself.
 *
 * @param event - The press.
 * @returns The choice, or `null` for a press that no label hands on, or that landed on the choice itself.
 */
function choiceOfLabelPress(event: MouseEvent): HTMLInputElement | null {
  const target = event.target
  const control =
    target instanceof Element
      ? (target.closest('label')?.control ?? null)
      : null
  return control instanceof HTMLInputElement &&
    control !== target &&
    (control.type === 'checkbox' || control.type === 'radio') &&
    !control.disabled
    ? control
    : null
}

/**
 * Keeps a press on a label that draws a check box or a radio from scrolling the page.
 *
 * It exists because a static specimen draws many of its choices as labels over a hidden input (a chip, a pill, a row, a
 * block of an article: `.sp input.vh`, which fills its label), and a label hands a press to its input by focusing it,
 * and a browser scrolls a focused element that lies inside its scroller's 64px of scroll padding (`SpecimenDocument.astro`)
 * until it lies outside it: a chip pressed 20px above the window's foot went 318 to 380px up from under the pointer, and
 * a block of an article whose input fills it went up 47 to 193px (issue #657). The press focuses the input first, with no
 * scroll, so that the label's own focus finds it focused and scrolls nothing; the choice still changes, by the label's
 * own activation. A focus by the keyboard is no press: the Tab key still brings a choice into view.
 *
 * Called by the specimen host once the specimen has mounted (the way `holdFragmentLinks` is), and undone when the host
 * unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listener away.
 *
 * @example
 * ```ts
 * const release = holdLabelPresses(window)
 * release()
 * ```
 */
export function holdLabelPresses(view: Window): () => void {
  const hold = (event: MouseEvent): void => {
    const choice = isPlainPress(event) ? choiceOfLabelPress(event) : null
    // A press that no label hands to a choice, or on a choice that has the focus already, is the browser's alone
    if (choice === null || view.document.activeElement === choice) {
      return
    }
    choice.focus({ preventScroll: true })
  }
  // Captured, so that the focus is taken before the label's activation, which follows the press's last listener
  view.document.addEventListener('click', hold, true)
  return (): void => {
    view.document.removeEventListener('click', hold, true)
  }
}
