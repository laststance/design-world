import { handFocus } from '../shared/hand-focus.ts'

/**
 * Puts keyboard focus on the signed-in panel of a form. A press of Sign in that works replaces the form with the panel,
 * and the button that held focus is gone, so focus goes to the panel, whose heading says what happened.
 *
 * The specimen calls it right after it has drawn the page with the new state; when the press did not sign the form in
 * there is no panel, and focus stays on the button. The focus scrolls nothing: the panel starts where the form started,
 * above the window's middle where the pressed button stood, and the browser's scroll to it moved the cards 356 to 411px
 * under the pointer (`DESIGN.md`, "A press holds in every state of its specimen"; #657).
 *
 * @param root - The element that holds the three forms.
 * @param form - The form that was submitted.
 *
 * @example
 * ```ts
 * focusSignedIn(root, 'code') // the signed-in panel of the code form has focus
 * ```
 */
export function focusSignedIn(root: ParentNode | null, form: string): void {
  handFocus(root?.querySelector<HTMLElement>(`[data-signed-in="${form}"]`), {
    preventScroll: true,
  })
}

/**
 * Puts keyboard focus on a field's input. After Start again the panel that held focus is gone and the form is back, so
 * focus goes to the form's first field.
 *
 * @param root - The element that holds the three forms.
 * @param fieldId - The id of the input to focus, which is the field's id.
 *
 * @example
 * ```ts
 * focusField(root, 'allowed-email') // the email input of the second form has focus
 * ```
 */
export function focusField(root: ParentNode | null, fieldId: string): void {
  root?.querySelector<HTMLElement>(`[id="${fieldId}"]`)?.focus()
}
