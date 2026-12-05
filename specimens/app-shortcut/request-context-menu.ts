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
 * dispatches a `contextmenu` event on the element, at the middle of its box. Browsers on Windows and Linux do this on
 * their own for the two keys, and macOS has no such key, so the icon does it for every platform and the same menu opens.
 *
 * The icon's key handler calls it after {@link isQuickActionKey} says yes, and the specimen calls it on the first icon
 * to start with the menu open.
 *
 * @param element - The element the menu is for, which must be on the page.
 * @returns Nothing; the page's own `contextmenu` handlers (Base UI's context menu trigger) take it from there.
 *
 * @example
 * ```ts
 * requestContextMenu(iconButton)
 * ```
 */
export function requestContextMenu(element: Element): void {
  const box = element.getBoundingClientRect()
  element.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
    }),
  )
}
