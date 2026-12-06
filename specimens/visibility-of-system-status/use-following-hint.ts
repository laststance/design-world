import { useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'

/** How far the hint stands to the right of and below the pointer's tip, in pixels, so that it never covers what is pointed at. */
const HINT_OFFSET_PX = { x: 14, y: 18 }

/** How much room the hint keeps from the page's border, in pixels. */
const EDGE_ROOM_PX = 8

/** What {@link useFollowingHint} gives the page it watches. */
interface FollowingHint {
  /** The ref of the hint's element, which the hook moves. */
  readonly hintRef: RefObject<HTMLSpanElement | null>
  /** Whether a mouse is over the page, so that the hint shows. */
  readonly isVisible: boolean
  /** Moves the hint after a mouse; a finger or a pen has no pointer to follow and changes nothing. */
  readonly onMove: (event: PointerEvent<HTMLElement>) => void
  /** Hides the hint when the mouse leaves the page. */
  readonly onLeave: () => void
}

/**
 * Makes a hint follow the reader's mouse over a page: it stands a little right of and below the pointer, trails it by
 * the short fade of its transition and stays inside the page. The hint's place is set on the element itself, so a move
 * of the mouse draws no React render; only its showing and hiding do.
 *
 * The take-over specimen puts the handlers on the page the assistant drives.
 *
 * @returns The hint's ref, whether it shows and the two handlers.
 *
 * @example
 * ```tsx
 * const { hintRef, isVisible, onMove, onLeave } = useFollowingHint()
 * ```
 */
export function useFollowingHint(): FollowingHint {
  const hintRef = useRef<HTMLSpanElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  return {
    hintRef,
    isVisible,
    onMove: (event): void => {
      const hint = hintRef.current
      // Only a mouse has a pointer to follow
      if (event.pointerType !== 'mouse' || hint === null) {
        return
      }
      const page = event.currentTarget.getBoundingClientRect()
      const farthestX = Math.max(
        page.width - hint.offsetWidth - EDGE_ROOM_PX,
        0,
      )
      const farthestY = Math.max(
        page.height - hint.offsetHeight - EDGE_ROOM_PX,
        0,
      )
      const x = Math.min(
        event.clientX - page.left + HINT_OFFSET_PX.x,
        farthestX,
      )
      const y = Math.min(event.clientY - page.top + HINT_OFFSET_PX.y, farthestY)
      hint.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`
      setIsVisible(true)
    },
    onLeave: (): void => {
      setIsVisible(false)
    },
  }
}
