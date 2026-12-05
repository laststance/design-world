import type { PointerEvent } from 'react'

/** What a drag does at its three moments. */
interface DragSteps {
  /** Called when the pointer goes down on the element. */
  readonly onStart: (event: PointerEvent<HTMLElement>) => void
  /** Called each time the pointer moves while the element holds it. */
  readonly onMove: (event: PointerEvent<HTMLElement>) => void
  /** Called when the pointer lifts, or the browser takes it away. */
  readonly onEnd: () => void
}

/** The four pointer handlers a draggable element takes. */
interface DragHandlers {
  /** The pointer goes down: the element takes hold of it. */
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  /** The pointer moves: it counts while the element holds the pointer. */
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  /** The pointer lifts. */
  readonly onPointerUp: () => void
  /** The browser takes the pointer away, for instance to scroll. */
  readonly onPointerCancel: () => void
}

/**
 * Makes the four pointer handlers of a draggable element. The element takes hold of the pointer when it goes down (pointer
 * capture), so the drag goes on when the pointer leaves the element, a finger keeps the drag instead of scrolling, and a move
 * of a pointer that is not holding the element is not a drag.
 *
 * The timeline's scrubber and its keyframe handles call it, each with its own steps.
 *
 * @param steps - What to do when the drag starts, moves and ends.
 * @returns The handlers to spread on the element.
 *
 * @example
 * ```tsx
 * <div {...dragHandlers({ onStart, onMove, onEnd })} />
 * ```
 */
export function dragHandlers({
  onStart,
  onMove,
  onEnd,
}: DragSteps): DragHandlers {
  return {
    onPointerDown: (event): void => {
      event.currentTarget.setPointerCapture(event.pointerId)
      onStart(event)
    },
    onPointerMove: (event): void => {
      // A pointer that is only passing over the element drags nothing
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        onMove(event)
      }
    },
    onPointerUp: onEnd,
    onPointerCancel: onEnd,
  }
}
