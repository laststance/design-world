import { useRef, useState } from 'react'
import type { HTMLAttributes, RefObject } from 'react'

/** The handlers a flyout puts on the element that holds both its trigger and its panel. */
type FlyoutHandlers = Pick<
  HTMLAttributes<HTMLDivElement>,
  'onBlur' | 'onKeyDown' | 'onPointerEnter' | 'onPointerLeave'
>

/** What {@link useFlyout} hands back. */
interface Flyout {
  /** Whether the panel is open. */
  readonly isOpen: boolean
  /** Opens or closes the panel; the trigger's press calls it. */
  readonly setIsOpen: (
    isOpen: boolean | ((wasOpen: boolean) => boolean),
  ) => void
  /** Goes on the trigger button, so that Escape can hand the focus back to it. */
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  /** Goes on the element around the trigger and the panel. */
  readonly handlers: FlyoutHandlers
}

/**
 * Keeps the state of a small panel that opens from a button: it opens under the mouse pointer (a finger opens it with a
 * press, which the trigger handles), closes when the pointer or the keyboard focus leaves the element that holds the
 * button and the panel, and closes on Escape, which gives the focus back to the button.
 *
 * The notch island and the overflow fold of the menu bar extra entry use it for their opened panels.
 *
 * @returns The panel's state, the ref for its trigger and the handlers for the element around both.
 *
 * @example
 * ```tsx
 * const flyout = useFlyout()
 * return <div {...flyout.handlers}><button ref={flyout.triggerRef} /></div>
 * ```
 */
export function useFlyout(): Flyout {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const handlers: FlyoutHandlers = {
    onBlur: (event) => {
      // The focus went to something outside the element that holds the trigger and the panel
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setIsOpen(false)
      }
    },
    onKeyDown: (event) => {
      // Escape closes the panel and gives the focus back to the button that opened it
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    },
    onPointerEnter: (event) => {
      // A mouse opens it by hovering
      if (event.pointerType === 'mouse') {
        setIsOpen(true)
      }
    },
    onPointerLeave: (event) => {
      // A mouse closes it by leaving
      if (event.pointerType === 'mouse') {
        setIsOpen(false)
      }
    },
  }
  return { isOpen, setIsOpen, triggerRef, handlers }
}
