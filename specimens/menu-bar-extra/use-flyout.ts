import { useEffect, useRef, useState } from 'react'
import type { HTMLAttributes, RefObject } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'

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
  /** Goes on the element around the trigger and the panel, so that a tap or click outside closes it. */
  readonly containerRef: RefObject<HTMLDivElement | null>
  /** Goes on the trigger button, so that Escape can hand the focus back to it. */
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  /** Goes on the element around the trigger and the panel. */
  readonly handlers: FlyoutHandlers
}

/**
 * Keeps the state of a small panel that opens from a button: it opens under the mouse pointer (a finger opens it with a
 * press, which the trigger handles), closes when the pointer or the keyboard focus leaves the element that holds the
 * button and the panel, closes on a tap or click outside it, and closes on Escape wherever the focus sits (Safari does
 * not focus a button on a mouse press), giving the focus back to the button.
 *
 * The panel is not taken out of the page when `isOpen` is false: the layouts keep it there and mark it closed
 * (`data-closed`, with {@link POPUP_MOTION_CLASS}), so that it can fade out before it goes.
 *
 * The notch island and the overflow fold of the menu bar extra entry use it for their opened panels.
 *
 * @returns The panel's state, the press handler, the container and trigger refs, and the handlers for the element around both.
 *
 * @example
 * ```tsx
 * const flyout = useFlyout()
 * return <div ref={flyout.containerRef} {...flyout.handlers}><button onClick={flyout.onTriggerPress} ref={flyout.triggerRef} /></div>
 * ```
 */
export function useFlyout(): Flyout {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Whether the panel was opened by the pointer resting on the trigger, and has not been pressed since
  const isOpenedByHoverRef = useRef(false)

  // While open, a tap or click outside closes the flyout (touch screens send no blur or mouse leave), and Escape closes it
  // even when focus did not move into the flyout (Safari leaves focus off a button after a mouse press)
  useEffect(() => {
    // Nothing to dismiss while closed
    if (!isOpen) {
      return undefined
    }
    const listener = new AbortController()
    document.addEventListener(
      'pointerdown',
      (event) => {
        // A tap or click outside the container holding the trigger and panel dismisses the flyout
        if (
          event.target instanceof Node &&
          !containerRef.current?.contains(event.target)
        ) {
          isOpenedByHoverRef.current = false
          setIsOpen(false)
        }
      },
      { capture: true, signal: listener.signal },
    )
    document.addEventListener(
      'keydown',
      (event) => {
        // Capture-phase Escape takes precedence over the desk's own Escape, which closes a screen panel on the next press
        if (isEscapeOfPage(event)) {
          isOpenedByHoverRef.current = false
          setIsOpen(false)
          triggerRef.current?.focus()
          event.preventDefault()
          event.stopPropagation()
        }
      },
      { capture: true, signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [isOpen])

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
      if (isEscapeOfPage(event.nativeEvent) && isOpen) {
        isOpenedByHoverRef.current = false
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
  return { isOpen, onTriggerPress, containerRef, triggerRef, handlers }
}
