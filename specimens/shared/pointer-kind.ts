/**
 * Tells whether a pointer can rest on an element: a mouse or a pen can, a finger cannot. A finger's "enter" comes with
 * its tap and its "leave" a moment after the lift, so counting it would start (or hold) something for the length of a
 * tap and no longer.
 *
 * The Rotating words headline (which a resting pointer holds still) and the Text scramble's Decode control (which a
 * hover starts) call it with the `pointerType` of a pointer event.
 *
 * @param pointerType - The `pointerType` of a pointer event: `mouse`, `pen` or `touch`.
 * @returns Whether the pointer can hover.
 *
 * @example
 * ```ts
 * canHover('mouse') // => true
 * canHover('touch') // => false
 * ```
 */
export function canHover(pointerType: string): boolean {
  return pointerType === 'mouse' || pointerType === 'pen'
}

/**
 * Tells whether the focus on an element came from the keyboard (the browser's `:focus-visible`), as opposed to a mouse
 * press or a tap, which focus a button too. A press has its own effect, so only the keyboard's arrival counts as a
 * reader moving through the controls.
 *
 * The Rotating words block (which keyboard focus holds still) and the Text scramble's Decode control (which keyboard
 * focus starts) call it with the element that has just taken the focus.
 *
 * @param element - The element that has just taken the focus.
 * @returns Whether the browser draws a focus ring on it.
 *
 * @example
 * ```ts
 * isKeyboardFocus(document.activeElement ?? document.body)
 * ```
 */
export function isKeyboardFocus(element: Element): boolean {
  return element.matches(':focus-visible')
}
