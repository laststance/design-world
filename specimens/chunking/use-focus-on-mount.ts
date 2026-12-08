import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

/**
 * Hands the keyboard focus to an element when it appears, so that a control that leaves the page (Show the code, Check,
 * Next trial) never leaves the focus behind on nothing: the control the person needs next takes it.
 *
 * Each phase of the trial panel is mounted on its own when the phase starts, and calls this for its main control. The very
 * first render of the page passes `false`, so that opening the page does not steal the focus from the browser.
 *
 * @param isEnabled - Whether the element takes the focus when it mounts.
 * @returns The ref to put on the element that takes the focus.
 *
 * @example
 * ```tsx
 * const buttonRef = useFocusOnMount<HTMLButtonElement>(true)
 * return <button ref={buttonRef} type="button">Hide now</button>
 * ```
 */
export function useFocusOnMount<ElementType extends HTMLElement>(
  isEnabled: boolean,
): RefObject<ElementType | null> {
  const elementRef = useRef<ElementType>(null)
  useEffect(() => {
    // The page's first render leaves the focus where the browser put it; preventScroll keeps buttons still
    if (isEnabled) {
      elementRef.current?.focus({ preventScroll: true })
    }
  }, [isEnabled])
  return elementRef
}
