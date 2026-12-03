/** What of a key press the tab list reads. */
type TabKeyPress = Pick<
  KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat'
>

/**
 * Works out which tab a key alone moves a tab list to.
 *
 * @param key - The key's `KeyboardEvent.key`.
 * @param currentIndex - The index of the tab the key was pressed on.
 * @param tabCount - How many tabs there are.
 * @returns The index of the tab to select, or `null` when the key moves nothing.
 */
function tabIndexOfKey(
  key: string,
  currentIndex: number,
  tabCount: number,
): number | null {
  // Only the four keys of a tab list move it: Right and Left step round the list, Home and End go to its ends
  switch (key) {
    case 'ArrowRight':
      return (currentIndex + 1) % tabCount
    case 'ArrowLeft':
      return (currentIndex - 1 + tabCount) % tabCount
    case 'Home':
      return 0
    case 'End':
      return tabCount - 1
    default:
      return null
  }
}

/**
 * Works out which tab a key press moves the stage's variant switch to, as a tab list in a row does: Right and Left move
 * to the next or the previous tab and wrap around, Home and End move to the first and the last. A key held down moves
 * once: each variant loads a specimen, and a browser takes only so many changes of the address in a time. Any other key
 * moves nothing (Down and Up scroll the page), and neither does a key pressed with a modifier, which is the browser's
 * (Alt and Left is Back).
 *
 * The stage's tab list calls it on every key pressed on a tab.
 *
 * @param press - The key press.
 * @param currentIndex - The index of the tab the key was pressed on.
 * @param tabCount - How many tabs there are.
 * @returns The index of the tab to select (the same one while a key is held), or `null` when the press is not the
 * tab list's.
 *
 * @example
 * ```ts
 * tabIndexAfterKey(new KeyboardEvent('keydown', { key: 'ArrowRight' }), 2, 3) // => 0
 * tabIndexAfterKey(new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true }), 2, 3) // => 2
 * tabIndexAfterKey(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true }), 1, 3) // => null
 * ```
 */
export function tabIndexAfterKey(
  press: TabKeyPress,
  currentIndex: number,
  tabCount: number,
): number | null {
  const isBrowsers =
    press.altKey || press.ctrlKey || press.metaKey || press.shiftKey
  const nextIndex = tabIndexOfKey(press.key, currentIndex, tabCount)
  // A shortcut of the browser, or a key that moves no tab list
  if (isBrowsers || nextIndex === null) {
    return null
  }
  return press.repeat ? currentIndex : nextIndex
}
