import { flushSync } from 'react-dom'

import { handFocus } from './hand-focus.ts'

/** The controls of a group that can take the focus: every button that is not off. */
const FOCUSABLE_CONTROLS = 'button:not(:disabled)'

/**
 * Makes a change that may take the pressed button away, and hands the focus to the button that then stands in its
 * place in the group, or to the group's last button when the group got shorter.
 *
 * A button that its own press takes away would otherwise leave the focus on the page body (`DESIGN.md`, "Focus never
 * falls to the page body"), and a keyboard reader would start again from the top of the page. A set of buttons whose
 * members change with each press (the letters an on-screen key pad offers for what is open now, the suggestion chips
 * that drop the one just added) keeps the reader where they were, with the keyboard's ring only when the press was a
 * key's ({@link handFocus}). A button that stays keeps the focus it has.
 *
 * The access key's on-screen letters and the recipe chips' suggestions call it from their click handlers.
 *
 * @param pressed - The button that was pressed.
 * @param group - The element that holds the set of buttons, or `null` before it is on the page.
 * @param change - The state change of the press, which React renders at once so that the new buttons stand.
 *
 * @example
 * ```tsx
 * <button onClick={(event) => { changeAndFocusInPlace(event.currentTarget, groupRef.current, () => { dispatch(action) }) }} />
 * ```
 */
export function changeAndFocusInPlace(
  pressed: HTMLElement,
  group: HTMLElement | null,
  change: () => void,
): void {
  const place =
    group === null
      ? -1
      : [...group.querySelectorAll<HTMLElement>(FOCUSABLE_CONTROLS)].indexOf(
          pressed,
        )
  flushSync(change)
  // A button that stays keeps the focus, and a button outside the group has no place to hand it from
  if (pressed.isConnected || group === null || place === -1) {
    return
  }
  const controls = [...group.querySelectorAll<HTMLElement>(FOCUSABLE_CONTROLS)]
  // The button now in its place takes the focus, or the last one when the group is shorter than that
  const successor = controls[place] ?? controls.at(-1)
  handFocus(successor, { preventScroll: true })
}
