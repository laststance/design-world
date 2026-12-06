/**
 * Tells whether a key press is the keyboard's way to ask for the context menu: the Menu key, or Shift+F10.
 *
 * The icon's key handler asks it for every key that is pressed on a home screen icon.
 *
 * @param press - The key and whether Shift is held.
 * @returns Whether the key opens the quick actions.
 *
 * @example
 * ```ts
 * isQuickActionKey({ key: 'F10', shiftKey: true }) // => true
 * isQuickActionKey({ key: 'Enter', shiftKey: false }) // => false
 * ```
 */
export function isQuickActionKey(press: {
  readonly key: string
  readonly shiftKey: boolean
}): boolean {
  return press.key === 'ContextMenu' || (press.key === 'F10' && press.shiftKey)
}

/**
 * Asks for the context menu of an element the way a browser does when a person presses the Menu key or Shift+F10: it
 * dispatches a `contextmenu` event on the element, at the middle of its box, or at the place it is given (the point a
 * mouse or a finger pressed, where a press stands in for a right click). Browsers on Windows and Linux do this on their
 * own for the two keys, and macOS has no such key, so the specimen does it for every platform and the same menu opens.
 *
 * The icon's key handler calls it after {@link isQuickActionKey} says yes, the specimen calls it on the first icon to
 * start with the menu open, and the context menu specimen calls it for a press on a row.
 *
 * @param element - The element the menu is for, which must be on the page.
 * @param at - Where the menu starts, in the units of a pointer event's `clientX` and `clientY`; the middle of the element by default.
 * @returns Nothing; the page's own `contextmenu` handlers (Base UI's context menu trigger) take it from there.
 *
 * @example
 * ```ts
 * requestContextMenu(iconButton)
 * requestContextMenu(row, { x: 120, y: 48 })
 * ```
 */
export function requestContextMenu(
  element: Element,
  at?: { readonly x: number; readonly y: number },
): void {
  const box = element.getBoundingClientRect()
  element.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: at?.x ?? box.left + box.width / 2,
      clientY: at?.y ?? box.top + box.height / 2,
    }),
  )
}
