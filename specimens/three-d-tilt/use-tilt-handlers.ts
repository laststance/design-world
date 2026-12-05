import { useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'

import { canHover } from '../shared/pointer-kind.ts'

import { isTiltKey } from './tilt-model.ts'
import type { TiltAction, TiltKey } from './tilt-model.ts'

/** What {@link useTiltHandlers} reports to the specimen. */
interface TiltHandlersInput {
  /** Called with the place of a pointer or a finger on the stage. */
  readonly onPoint: (action: Extract<TiltAction, { type: 'point' }>) => void
  /** Called when the pointer leaves or the finger lifts. */
  readonly onRelease: () => void
  /** Called with a key that turns the card. */
  readonly onKey: (key: TiltKey) => void
}

/** The handlers a tilt stage puts on its element. */
interface TiltHandlers {
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  readonly onPointerCancel: () => void
  readonly onPointerDown: (event: PointerEvent<HTMLDivElement>) => void
  readonly onPointerEnter: (event: PointerEvent<HTMLDivElement>) => void
  readonly onPointerLeave: (event: PointerEvent<HTMLDivElement>) => void
  readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void
  readonly onPointerUp: (event: PointerEvent<HTMLDivElement>) => void
}

/**
 * Makes the handlers of a stage that a card turns on: a mouse or a pen tilts the card by hovering, a finger by dragging
 * (the stage keeps hold of the finger until it lifts), and an arrow key by a step while the stage has the focus.
 *
 * The stage of the ferry pass card ({@link TiltCard}) and the stage of the keepsake card both spread the result on their
 * element, so that the two turn the same way and neither copies the other.
 *
 * @param input - What to report: a point, a release and a key.
 * @returns The handlers to put on the stage element.
 *
 * @example
 * ```tsx
 * const handlers = useTiltHandlers({ onPoint: dispatch, onRelease: lay, onKey: turn })
 * <div {...handlers} tabIndex={0} />
 * ```
 */
export function useTiltHandlers({
  onPoint,
  onRelease,
  onKey,
}: TiltHandlersInput): TiltHandlers {
  // A finger or a pen on the stage keeps it until it lifts
  const isHeld = useRef(false)

  /**
   * Reports where a pointer is on the stage, in the stage's own pixels.
   *
   * @param event - The pointer event.
   */
  function report(event: PointerEvent<HTMLDivElement>): void {
    const box = event.currentTarget.getBoundingClientRect()
    onPoint({
      type: 'point',
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      width: box.width,
      height: box.height,
      source: event.pointerType === 'touch' ? 'touch' : 'pointer',
    })
  }

  return {
    onKeyDown: (event): void => {
      // Every other key keeps its own job
      if (!isTiltKey(event.key)) {
        return
      }
      event.preventDefault()
      onKey(event.key)
    },
    onPointerCancel: (): void => {
      isHeld.current = false
      onRelease()
    },
    onPointerDown: (event): void => {
      // A finger cannot hover, so it holds the stage and drags
      if (!canHover(event.pointerType)) {
        isHeld.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      report(event)
    },
    onPointerEnter: (event): void => {
      // Only a pointer that can hover tilts the card by arriving
      if (canHover(event.pointerType)) {
        report(event)
      }
    },
    onPointerLeave: (event): void => {
      // A mouse leaving lays the card flat; a held finger keeps it until it lifts
      if (canHover(event.pointerType) && !isHeld.current) {
        onRelease()
      }
    },
    onPointerMove: (event): void => {
      // A pointer that hovers tilts the card as it moves, and a finger only while it is down
      if (canHover(event.pointerType) || isHeld.current) {
        report(event)
      }
    },
    onPointerUp: (event): void => {
      // Lifting a finger lays the card flat; a mouse button coming up leaves the card where the pointer is
      if (!canHover(event.pointerType)) {
        isHeld.current = false
        onRelease()
      }
    },
  }
}
