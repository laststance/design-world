import { useCallback, useRef } from 'react'

/** What {@link useRovingRefs} hands back. */
interface RovingRefs {
  /** Gives the `ref` callback for the element with an id, so that the hook can move the focus to it later. */
  readonly register: (id: string) => (element: HTMLElement | null) => void
  /**
   * Moves the browser's focus to the element registered under an id; it does nothing for an id that has none. The
   * options are `focus()`'s: `preventScroll` keeps the page where it is when the element lies out of view.
   */
  readonly focusItem: (
    id: string,
    options?: { readonly preventScroll?: boolean },
  ) => void
}

/**
 * Keeps the elements of a list or a grid by id, so that a key handler can put the browser's focus on the one the state
 * now names. A composite widget has one Tab stop (`tabIndex` 0 on the active element, -1 on the rest) and moves the focus
 * itself with the arrow keys: the state says where, and this says how.
 *
 * The listbox view, the tree grid and the 10-foot touch screen call it once each.
 *
 * @returns `register` for the `ref` of each element, and `focusItem` to focus one by its id.
 *
 * @example
 * ```tsx
 * const { register, focusItem } = useRovingRefs()
 * // <div ref={register('chime')} tabIndex={-1} />, then focusItem('chime')
 * ```
 */
export function useRovingRefs(): RovingRefs {
  const elements = useRef(new Map<string, HTMLElement>())
  const register = useCallback(
    (id: string) =>
      (element: HTMLElement | null): void => {
        // An element that goes away leaves the map; one that comes joins it
        if (element === null) {
          elements.current.delete(id)
        } else {
          elements.current.set(id, element)
        }
      },
    [],
  )
  const focusItem = useCallback(
    (id: string, options?: { readonly preventScroll?: boolean }): void => {
      elements.current.get(id)?.focus(options)
    },
    [],
  )
  return { register, focusItem }
}
