import { useState } from 'react'
import type { MouseEvent, PointerEvent, RefObject } from 'react'

import { shareOfBox } from './color-model.ts'

/** The handlers a track takes so that a pointer can drag its thumb. */
interface TrackHandlers {
  readonly onMouseDown: (event: MouseEvent<HTMLElement>) => void
  readonly onPointerCancel: () => void
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerUp: () => void
}

/**
 * Lets a mouse, a finger or a pen drag a thumb along a track: a press puts the thumb under the pointer and gives it the
 * keyboard, and the thumb follows until the pointer is let go, even when it leaves the track.
 *
 * The pointer is captured on the track, so a drag that leaves the track keeps arriving, and a finger on a touch screen
 * moves the thumb and not the page (the track sets `touch-action: none`). The mouse's own press is cancelled, so that it
 * neither selects text nor takes the focus off the thumb.
 *
 * The saturation and brightness field and the hue strip each call it once.
 *
 * @param onShare - Called on every press and move with how far across and down the track the pointer is, from 0 to 1.
 * @param thumbRef - The thumb, which takes the focus when a press starts.
 * @returns Whether a drag is on, and the handlers for the track.
 *
 * @example
 * ```tsx
 * const { isDragging, trackHandlers } = useThumbDrag((across) => setHue(across * 360), thumbRef)
 * <div {...trackHandlers} />
 * ```
 */
export function useThumbDrag(
  onShare: (across: number, down: number) => void,
  thumbRef: RefObject<HTMLElement | null>,
): { readonly isDragging: boolean; readonly trackHandlers: TrackHandlers } {
  const [isDragging, setIsDragging] = useState(false)

  const moveTo = (event: PointerEvent<HTMLElement>): void => {
    const share = shareOfBox(
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    )
    onShare(share.across, share.down)
  }

  return {
    isDragging,
    trackHandlers: {
      onMouseDown: (event): void => {
        event.preventDefault()
      },
      onPointerCancel: (): void => {
        setIsDragging(false)
      },
      onPointerDown: (event): void => {
        // Only the main button of a mouse, or a touch or a pen, starts a drag
        if (event.button !== 0) {
          return
        }
        event.currentTarget.setPointerCapture(event.pointerId)
        thumbRef.current?.focus({ preventScroll: true })
        setIsDragging(true)
        moveTo(event)
      },
      onPointerMove: (event): void => {
        // A pointer that only passes over the track moves nothing
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
          return
        }
        moveTo(event)
      },
      onPointerUp: (): void => {
        setIsDragging(false)
      },
    },
  }
}
