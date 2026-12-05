/**
 * What the menu bar reads of the reader's input: whether a key hands the reader over to the neighbour menu, who opened a
 * menu (the keys or the pointer, which decides whether its highlight draws an outline), and which item of a menu takes
 * the focus. It reads the DOM and holds no React, so that a test reads it without a screen.
 */

import type { LitBy } from './menu-bar-model.ts'

/**
 * Tells whether a key is the Left or the Right arrow: the keys that move from one menu of a bar to its neighbour. The Down
 * and Up arrows open a menu from its word, which Base UI already answers with the first item.
 *
 * Each menu of the bar asks it of every key pressed inside it.
 *
 * @param key - The `key` of a keyboard event.
 * @returns Whether it is `ArrowLeft` or `ArrowRight`.
 *
 * @example
 * ```ts
 * isSideArrow('ArrowRight') // => true
 * isSideArrow('ArrowDown') // => false
 * ```
 */
export function isSideArrow(key: string): boolean {
  return key === 'ArrowRight' || key === 'ArrowLeft'
}

/**
 * Tells who opened a menu from the event Base UI reports for it: a press, a touch or the pointer over the word opens it
 * for the pointer, and everything else (a key, Enter or Space on the word, which is a click that counts no press, the
 * focus that an arrow moved to the neighbour word) opens it for the keys.
 *
 * Each menu of the bar asks it when it opens, to start its highlight in the right look.
 *
 * @param event - The event that opened the menu; none when it has none.
 * @returns `pointer` for a press, a touch or a pointer movement, else `keys`.
 *
 * @example
 * ```ts
 * litByOpening(new PointerEvent('pointerdown')) // => 'pointer'
 * litByOpening(new KeyboardEvent('keydown', { key: 'ArrowDown' })) // => 'keys'
 * ```
 */
export function litByOpening(event: Event | undefined): LitBy {
  // A click that counts no press is the keyboard's Enter or Space
  if (
    event instanceof MouseEvent &&
    event.type === 'click' &&
    event.detail === 0
  ) {
    return 'keys'
  }
  // A press, a touch or a pointer over the word opens the menu for the pointer
  if (
    event !== undefined &&
    /^(?:pointer|mouse|touch|click)/u.test(event.type)
  ) {
    return 'pointer'
  }
  return 'keys'
}

/**
 * Finds the first item of a menu that can be used: the one that Down and Enter on the menu's word light, since Base UI
 * skips an item that is switched off when it opens a menu. A Left or a Right arrow that moves to a neighbour menu lights
 * the same one.
 *
 * The popup of each menu asks for it after an arrow opened it.
 *
 * @param menu - The menu's popup, or none before it is on the page.
 * @returns The first `menuitem`, `menuitemcheckbox` or `menuitemradio` that is not switched off; none when the menu has no
 * such item or is not on the page.
 *
 * @example
 * ```ts
 * firstEnabledItem(popup)?.textContent // => 'Cut'
 * ```
 */
export function firstEnabledItem(menu: ParentNode | null): HTMLElement | null {
  return (
    menu?.querySelector<HTMLElement>(
      '[role^="menuitem"]:not([aria-disabled="true"])',
    ) ?? null
  )
}
