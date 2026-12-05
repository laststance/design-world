import { useEffect, useRef } from 'react'
import type {
  Dispatch,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'

import type { Point } from './crop-geometry.ts'
import { isGrabTarget, isKeyHandled, pinchZoomOf } from './crop-model.ts'
import type { CropAction, CropState, GrabTarget } from './crop-model.ts'

/** The attribute that marks the box and each handle with what a pointer or a key on it acts on. */
export const GRAB_ATTRIBUTE = 'data-grab'

/** The handlers the stage takes. */
interface StageHandlers {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
}

/** A pointer that holds the box or a handle: where it went down, and how many frame units one pixel is. */
interface Hold {
  readonly pointerId: number
  readonly start: Point
  readonly unitsPerPixel: number
}

/** Two fingers that pinch: how far apart they went down, the zoom then, and the zoom they have given since. */
interface Pinch {
  readonly startDistance: number
  readonly startZoom: number
  zoom: number
}

/**
 * Finds what an element or one of its parents is, for the cropper: the box or a handle.
 *
 * @param target - The element an event came from.
 * @returns The box or the handle, or `null` when the event came from elsewhere on the stage.
 *
 * @example
 * ```ts
 * grabTargetOf(document.querySelector('[data-grab="nw"] span')) // => 'nw'
 * ```
 */
function grabTargetOf(target: EventTarget | null): GrabTarget | null {
  const word =
    target instanceof Element
      ? (target.closest(`[${GRAB_ATTRIBUTE}]`)?.getAttribute(GRAB_ATTRIBUTE) ??
        null)
      : null
  return isGrabTarget(word) ? word : null
}

/**
 * Measures how far apart two points are.
 *
 * @param first - A point.
 * @param second - Another point.
 * @returns The distance.
 *
 * @example
 * ```ts
 * distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 }) // => 5
 * ```
 */
function distanceBetween(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

/**
 * Lets the reader work the crop box with a pointer and with the keyboard: a mouse, a finger or a pen drags the box and
 * its handles, two fingers pinch to zoom, the arrow keys on the box and on each handle move and resize it, and Escape
 * calls a drag off.
 *
 * Pointer capture on the stage keeps a drag on the stage, so that its moves and its release arrive wherever the pointer
 * goes. Every move is told to the reducer as the distance from where the pointer went down, in the frame's units, so
 * that a pointer that goes past an edge and comes back finds the box again. The specimen calls it once and gives the
 * stage the handlers it returns.
 *
 * @param state - The cropper's state: whether a pointer is down, the frame's size and the zoom.
 * @param frameWidth - The width of the frame in its units, to turn pixels into units.
 * @param dispatch - The cropper's dispatch.
 * @returns The handlers for the stage.
 *
 * @example
 * ```tsx
 * const handlers = useCropGestures(state, frame.width, dispatch)
 * <div {...handlers} />
 * ```
 */
export function useCropGestures(
  state: CropState,
  frameWidth: number,
  dispatch: Dispatch<CropAction>,
): StageHandlers {
  const hold = useRef<Hold | null>(null)
  const pinch = useRef<Pinch | null>(null)
  const touches = useRef(new Map<number, Point>())
  const isDragging = state.gesture !== null

  // While a pointer holds the box Escape puts it back, wherever the focus is: Safari does not focus an element a mouse presses
  useEffect(() => {
    // No drag in progress: Escape is not the cropper's
    if (!isDragging) {
      return undefined
    }
    const listener = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        // Only Escape calls a drag off
        if (event.key === 'Escape') {
          hold.current = null
          dispatch({ type: 'cancel' })
        }
      },
      { signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [dispatch, isDragging])

  const beginPinch = (): void => {
    const [first, second] = [...touches.current.values()]
    // A drag that was on its way gives way to the pinch, and the box goes back
    if (hold.current !== null) {
      hold.current = null
      dispatch({ type: 'cancel' })
    }
    // Two fingers are needed, and both are on the page
    if (first !== undefined && second !== undefined) {
      pinch.current = {
        startDistance: distanceBetween(first, second),
        startZoom: state.view.zoom,
        zoom: state.view.zoom,
      }
    }
  }

  const beginHold = (
    event: ReactPointerEvent<HTMLElement>,
    target: GrabTarget,
  ): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    hold.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      unitsPerPixel: rect.width === 0 ? 1 : frameWidth / rect.width,
    }
    dispatch({ type: 'begin', target })
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>): void => {
    // A picture that is not ready has nothing to hold
    if (state.image !== 'ready') {
      return
    }
    // A finger is remembered, so that a second one makes a pinch
    if (event.pointerType === 'touch') {
      touches.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
    }
    // Two fingers on the stage are a pinch, wherever they stand
    if (touches.current.size === 2) {
      event.currentTarget.setPointerCapture(event.pointerId)
      beginPinch()
      return
    }
    const target = grabTargetOf(event.target)
    // A press elsewhere on the stage, a second pointer, or a button that is no main one holds nothing
    if (
      target === null ||
      !event.isPrimary ||
      event.button !== 0 ||
      hold.current !== null
    ) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    beginHold(event, target)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>): void => {
    // A finger that is down follows the pointer, so that the pinch measures the fingers where they are
    if (touches.current.has(event.pointerId)) {
      touches.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
    }
    const current = pinch.current
    const [first, second] = [...touches.current.values()]
    // Two fingers: the zoom follows how far apart they are
    if (current !== null && first !== undefined && second !== undefined) {
      const zoom = pinchZoomOf(
        current.startZoom,
        current.startDistance,
        distanceBetween(first, second),
      )
      // Only a new step is told to the reducer
      if (zoom !== current.zoom) {
        current.zoom = zoom
        dispatch({ type: 'zoom', percent: zoom, announce: false })
      }
      return
    }
    const held = hold.current
    // Not the pointer that holds the box
    if (held?.pointerId !== event.pointerId) {
      return
    }
    dispatch({
      type: 'drag',
      delta: {
        x: (event.clientX - held.start.x) * held.unitsPerPixel,
        y: (event.clientY - held.start.y) * held.unitsPerPixel,
      },
    })
  }

  const endPointer = (
    event: ReactPointerEvent<HTMLElement>,
    action: 'end' | 'cancel',
  ): void => {
    touches.current.delete(event.pointerId)
    const current = pinch.current
    // The pinch ends when a finger lifts: the zoom is said once, where it stopped
    if (current !== null) {
      pinch.current = null
      dispatch({ type: 'zoom', percent: current.zoom, announce: true })
      return
    }
    // Only the pointer that holds the box ends the drag
    if (hold.current?.pointerId === event.pointerId) {
      hold.current = null
      dispatch({ type: action })
    }
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    const target = grabTargetOf(event.target)
    // A key the cropper does not take stays the page's (Tab, Escape), and a pointer that holds the box keeps it
    if (target === null || isDragging || !isKeyHandled(target, event.key)) {
      return
    }
    event.preventDefault()
    dispatch({
      type: 'key',
      target,
      key: event.key,
      shift: event.shiftKey,
    })
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (event): void => {
      endPointer(event, 'end')
    },
    onPointerCancel: (event): void => {
      endPointer(event, 'cancel')
    },
    onKeyDown,
  }
}
