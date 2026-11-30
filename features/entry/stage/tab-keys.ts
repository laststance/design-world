/**
 * Works out which tab a key moves the stage's variant switch to, as a tab list does: the arrow keys move to the
 * next or the previous tab and wrap around, Home and End move to the first and the last. Any other key moves
 * nothing.
 *
 * The stage's tab list calls it on every key pressed on a tab.
 *
 * @param key - The key's `KeyboardEvent.key`.
 * @param currentIndex - The index of the tab the key was pressed on.
 * @param tabCount - How many tabs there are.
 * @returns The index of the tab to select, or `null` when the key moves nothing.
 *
 * @example
 * ```ts
 * tabIndexAfterKey('ArrowRight', 2, 3) // => 0
 * tabIndexAfterKey('Enter', 1, 3) // => null
 * ```
 */
export function tabIndexAfterKey(
  key: string,
  currentIndex: number,
  tabCount: number,
): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (currentIndex + 1) % tabCount
    case 'ArrowLeft':
    case 'ArrowUp':
      return (currentIndex - 1 + tabCount) % tabCount
    case 'Home':
      return 0
    case 'End':
      return tabCount - 1
    default:
      return null
  }
}
