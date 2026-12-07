import { useRef, useState } from 'react'
import type { HTMLAttributes, RefObject } from 'react'

/** The handlers a flyout puts on the element that holds both its trigger and its panel. */
type FlyoutHandlers = Pick<
  HTMLAttributes<HTMLDivElement>,
  'onBlur' | 'onKeyDown' | 'onPointerDown' | 'onPointerEnter' | 'onPointerLeave'
>

/** What {@link useFlyout} hands back. */
interface Flyout {
  /** Whether the panel is open. */
  readonly isOpen: boolean
  /**
   * Goes on the trigger's `onClick`: a press opens a closed panel and closes an open one, except the press of a mouse that
   * has just opened it by resting on the trigger, which leaves it open (the pointer was already there, and a press that
   * closed what the hover opened would make the panel flicker under it).
   */
  readonly onTriggerPress: () => void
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
 * The panel is not taken out of the page when `isOpen` is false: the layouts keep it there and mark it closed
 * (`data-closed`, with {@link POPUP_MOTION_CLASS}), so that it can fade out before it goes.
 *
 * The notch island and the overflow fold of the menu bar extra entry use it for their opened panels.
 *
 * @returns The panel's state, the press handler and the ref for its trigger, and the handlers for the element around both.
 *
 * @example
 * ```tsx
 * const flyout = useFlyout()
 * return <div {...flyout.handlers}><button onClick={flyout.onTriggerPress} ref={flyout.triggerRef} /></div>
 * ```
 */
export function useFlyout(): Flyout {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Whether the panel was opened by the pointer resting on the trigger, and has not been pressed since
  const isOpenedByHoverRef = useRef(false)
  const onTriggerPress = (): void => {
    // The press that follows a hover-open keeps the panel open
    if (isOpenedByHoverRef.current) {
      isOpenedByHoverRef.current = false
      return
    }
    setIsOpen((wasOpen) => !wasOpen)
  }
  const handlers: FlyoutHandlers = {
    onBlur: (event) => {
      // The focus went to something outside the element that holds the trigger and the panel
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setIsOpen(false)
      }
    },
    onKeyDown: (event) => {
      // Escape closes the panel and gives the focus back to the button that opened it; the desk's own Escape, which closes
      // a panel of the screen, waits for the next press
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false)
        triggerRef.current?.focus()
        event.stopPropagation()
      }
    },
    onPointerDown: (event) => {
      // A press on the panel ends the hover-open's claim on the next press of the trigger
      if (
        event.target instanceof Node &&
        !triggerRef.current?.contains(event.target)
      ) {
        isOpenedByHoverRef.current = false
      }
    },
    onPointerEnter: (event) => {
      // A mouse opens it by hovering
      if (event.pointerType === 'mouse') {
        isOpenedByHoverRef.current = !isOpen
        setIsOpen(true)
      }
    },
    onPointerLeave: (event) => {
      // A mouse closes it by leaving
      if (event.pointerType === 'mouse') {
        isOpenedByHoverRef.current = false
        setIsOpen(false)
      }
    },
  }
  return { isOpen, onTriggerPress, triggerRef, handlers }
}
