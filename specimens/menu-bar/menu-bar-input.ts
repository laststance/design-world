/**
 * What the menu bar reads of the reader's input: whether a key hands the reader over to the neighbour menu, which word
 * that is, and who opened a menu (the keys or the pointer, which decides whether its highlight draws an outline). It
 * reads the DOM and holds no React, so that a test reads it without a screen.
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
 * Finds the word of the bar that comes after the one whose menu is open, or before it, wrapping at the ends: the word a
 * Right or a Left arrow hands the reader over to. The word's own press opens its menu on the first usable item and closes
 * the open one, exactly as Enter does, which every browser answers alike (the arrow keys alone, left to Base UI, leave
 * Firefox's focus on the bar's word with no menu open after a mouse press).
 *
 * The popup of each menu asks it when a Left or a Right arrow is pressed inside it.
 *
 * @param bar - The menu bar, or none before it is on the page.
 * @param step - `1` for the next word (Right), `-1` for the one before (Left).
 * @returns The neighbour's word, a `menuitem` button that has a menu; none when no menu of the bar is open.
 *
 * @example
 * ```ts
 * neighbourWord(bar, 1)?.textContent // => 'Edit' while File is open
 * neighbourWord(bar, -1)?.textContent // => 'View' while File is open
 * ```
 */
export function neighbourWord(
  bar: ParentNode | null,
  step: 1 | -1,
): HTMLElement | null {
  const words = [
    ...(bar?.querySelectorAll<HTMLElement>(
      '[role="menuitem"][aria-haspopup]',
    ) ?? []),
  ]
  const openIndex = words.findIndex(
    (word) => word.getAttribute('aria-expanded') === 'true',
  )
  // With no menu open there is no neighbour to hand over to
  if (openIndex === -1) {
    return null
  }
  return words[(openIndex + step + words.length) % words.length] ?? null
}
