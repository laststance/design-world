/** A state that a static specimen holds in a hidden popover, which a `<button popovertarget>` opens and closes. */
const HELD_STATE = '[popover="manual"]'

/**
 * Closes the states that a form of a static specimen holds in popovers when the form is reset, so that one Restore
 * brings back every item its crosses took away.
 *
 * A control drawn as a button is a `<button popovertarget>` that opens a hidden `popover="manual"` element, which the
 * markup reads through `:has()`: it answers a press, a tap, Enter and Space, where the label of a hidden check box took
 * no Enter (`DESIGN.md`, "A static specimen that must answer a press with no script"; #1039). A button opens or closes
 * one popover, and a form's `type="reset"` resets only its fields, so a Restore under three removable tags, or the
 * Post comment and Cancel that clear the lines a review picked, would bring nothing back. A static specimen has no
 * script, so the host gives every form of its markup this rule: the reset closes each state popover inside the form
 * with the form's fields.
 *
 * The static specimen's component ({@link staticSpecimen}) connects it to the block that holds the markup, once the
 * block is on the page.
 *
 * @param root - The block that holds the specimen's markup.
 * @returns A function that disconnects the rule.
 *
 * @example
 * ```ts
 * const release = closeStatesOnReset(block)
 * // <form><button popovertarget="gone-1">…</button><div id="gone-1" popover="manual"></div><button type="reset">Restore</button></form>
 * // a press on Restore closes #gone-1
 * release()
 * ```
 */
export function closeStatesOnReset(root: HTMLElement): () => void {
  const onReset = (event: Event): void => {
    const form = event.target
    // Only a form of the markup holds states to bring back
    if (!(form instanceof HTMLFormElement)) {
      return
    }
    // Each state the form holds closes with its fields; a state that is closed already stays closed
    for (const state of form.querySelectorAll<HTMLElement>(HELD_STATE)) {
      state.hidePopover()
    }
  }
  root.addEventListener('reset', onReset)
  return (): void => {
    root.removeEventListener('reset', onReset)
  }
}
