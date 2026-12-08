import { useEffect, useRef } from 'react'
import type {
  Dispatch,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'

import { focusObject, localPointOf } from './canvas-dom.ts'
import {
  DRAG_START_DISTANCE_PX,
  objectAt,
  screenToWorld,
  wheelZoomFactor,
} from './canvas-model.ts'
import type { CanvasAction, CanvasState, Point } from './canvas-model.ts'

/** A pointer that is down on the canvas with one finger or a mouse button: what it took hold of and where it went. */
interface Press {
  readonly pointerId: number
  /** The object the press went down on, or `null` on the empty canvas. */
  readonly objectId: string | null
  /** Where the pointer went down, on the page. */
  readonly start: Point
  /** Where the pointer was at the last move that counted, on the page. */
  last: Point
  /** Whether the press has travelled far enough to be a drag or a pan. */
  isMoving: boolean
}

/** Two fingers on the canvas: how far apart they were, and the middle between them, in the viewport's pixels. */
interface Pinch {
  readonly distance: number
  readonly middle: Point
}

/** Desktop Safari's non-standard trackpad pinch event (`gesturestart`, `gesturechange`, `gestureend`). */
interface SafariGestureEvent extends Event {
  readonly scale?: number
  readonly clientX?: number
  readonly clientY?: number
}

/** The pointer handlers the canvas's viewport takes. */
interface CanvasPointerProps {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onDoubleClick: (event: ReactMouseEvent<HTMLElement>) => void
}

/** What {@link useCanvasGestures} gives back. */
interface CanvasGestures {
  /** The handlers to put on the viewport. */
  readonly pointerProps: CanvasPointerProps
  /**
   * Whether the last thing the reader did was press a key, as against a pointer: a focus that a key brought is one to
   * bring into view, and a focus that a press brought is already under the pointer.
   */
  readonly isKeyboardLast: RefObject<boolean>
}

/**
 * Measures the distance between two places.
 *
 * @param from - The first place.
 * @param to - The second place.
 * @returns The distance in pixels.
 */
function distanceBetween(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

/**
 * Finds the middle between two places.
 *
 * @param from - The first place.
 * @param to - The second place.
 * @returns The place halfway.
 */
function middleBetween(from: Point, to: Point): Point {
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
}

/**
 * Tells whether a press went down in the text field of a note, where it is the field's and no gesture of the canvas.
 *
 * @param event - The pointer press.
 * @returns Whether its target is in a text area.
 */
function isInTextField(event: ReactPointerEvent<HTMLElement>): boolean {
  return (
    event.target instanceof Element && event.target.closest('textarea') !== null
  )
}

/**
 * Turns the pointers on the canvas into the board's actions: a mouse, a finger or a pen that goes down on an object
 * drags it, one that goes down on the empty canvas pans it, and two fingers pinch it, which zooms about their middle
 * and pans with it. A Ctrl or Cmd wheel (a trackpad pinch arrives as one) zooms about the pointer.
 *
 * A press becomes a drag only after it travels a few pixels, so that a click is neither. Which object a press landed
 * on is decided by the model's hit test ({@link objectAt}) and not by what the browser calls the target, so an
 * ellipse's corner is the empty canvas. The viewport has `touch-action: none`, so that a finger drags and pans instead
 * of scrolling the page.
 *
 * The specimen calls it once and puts the handlers on the viewport.
 *
 * @param viewportRef - The viewport element.
 * @param state - The board, which the press reads the objects and the camera from.
 * @param dispatch - The board's dispatch.
 * @returns The viewport's pointer handlers and whether the last input was a key.
 *
 * @example
 * ```tsx
 * const { pointerProps } = useCanvasGestures(viewportRef, state, dispatch)
 * <div ref={viewportRef} {...pointerProps} />
 * ```
 */
export function useCanvasGestures(
  viewportRef: RefObject<HTMLElement | null>,
  state: CanvasState,
  dispatch: Dispatch<CanvasAction>,
): CanvasGestures {
  const pointers = useRef(new Map<number, Point>())
  const press = useRef<Press | null>(null)
  const pinch = useRef<Pinch | null>(null)
  const isKeyboardLast = useRef(true)

  // A turn of the wheel with Ctrl or Cmd down, or a desktop Safari trackpad pinch (`gesturestart`/`gesturechange`/`gestureend`),
  // zooms the canvas about the pointer. Both are native non-passive listeners so `preventDefault` stops the browser from zooming the page.
  useEffect(() => {
    const viewport = viewportRef.current
    // Before the viewport is on the page there is nothing to listen to
    if (viewport === null) {
      return undefined
    }
    const listener = new AbortController()
    let gestureScale: number | null = null
    viewport.addEventListener(
      'wheel',
      (event) => {
        // A wheel without the modifier scrolls the page as it always does
        if (!event.ctrlKey && !event.metaKey) {
          return
        }
        event.preventDefault()
        dispatch({
          type: 'zoom',
          factor: wheelZoomFactor(event.deltaY, event.deltaMode),
          anchor: localPointOf(viewport, {
            x: event.clientX,
            y: event.clientY,
          }),
          announce: false,
        })
      },
      { passive: false, signal: listener.signal },
    )
    viewport.addEventListener(
      'gesturestart',
      (rawEvent) => {
        const event = rawEvent as SafariGestureEvent
        event.preventDefault()
        const scale = event.scale
        gestureScale = typeof scale === 'number' && scale > 0 ? scale : 1
      },
      { passive: false, signal: listener.signal },
    )
    viewport.addEventListener(
      'gesturechange',
      (rawEvent) => {
        const event = rawEvent as SafariGestureEvent
        event.preventDefault()
        const scale = event.scale
        // Ignore malformed events without a positive scale
        if (typeof scale !== 'number' || scale <= 0) {
          return
        }
        const previousScale = gestureScale ?? 1
        gestureScale = scale
        dispatch({
          type: 'zoom',
          factor: scale / previousScale,
          anchor: localPointOf(viewport, {
            x: event.clientX ?? 0,
            y: event.clientY ?? 0,
          }),
          announce: false,
        })
      },
      { passive: false, signal: listener.signal },
    )
    viewport.addEventListener(
      'gestureend',
      (event) => {
        event.preventDefault()
        gestureScale = null
      },
      { passive: false, signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [dispatch, viewportRef])

  // Which kind of input came last, read when an object takes the focus
  useEffect(() => {
    const listener = new AbortController()
    window.addEventListener(
      'keydown',
      () => {
        isKeyboardLast.current = true
      },
      { capture: true, signal: listener.signal },
    )
    window.addEventListener(
      'pointerdown',
      () => {
        isKeyboardLast.current = false
      },
      { capture: true, signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [])

  const beginPress = (
    event: ReactPointerEvent<HTMLElement>,
    viewport: HTMLElement,
  ): void => {
    const point = { x: event.clientX, y: event.clientY }
    const hit = objectAt(
      state.objects,
      screenToWorld(state.camera, localPointOf(viewport, point)),
      state.camera.zoom,
    )
    press.current = {
      pointerId: event.pointerId,
      objectId: hit?.id ?? null,
      start: point,
      last: point,
      isMoving: false,
    }
    // A press on an object selects it and takes the focus, which Safari does not give a button that a mouse presses
    if (hit !== null) {
      dispatch({ type: 'select', id: hit.id })
      focusObject(viewport, hit.id)
      return
    }
    // A press on the empty canvas lets go of what was selected, and the canvas itself takes the focus
    if (state.selectedId !== null || state.editingId !== null) {
      dispatch({ type: 'select', id: null })
    }
    viewport.focus({ preventScroll: true })
  }

  const beginPinch = (viewport: HTMLElement): void => {
    const [first, second] = [...pointers.current.values()]
    // A second pointer cannot exist without a first, but the list's type does not know it
    if (first === undefined || second === undefined) {
      return
    }
    press.current = null
    pinch.current = {
      distance: distanceBetween(first, second),
      middle: localPointOf(viewport, middleBetween(first, second)),
    }
    // A dragged object stays where it is, and the two fingers move the camera
    if (state.gesture?.kind === 'dragging') {
      dispatch({ type: 'gesture-end' })
    }
    // Two fingers pan and zoom the camera together, which the board names Panning
    if (state.gesture?.kind !== 'panning') {
      dispatch({ type: 'gesture-start', gesture: { kind: 'panning' } })
    }
  }

  const movePinch = (viewport: HTMLElement): void => {
    const [first, second] = [...pointers.current.values()]
    const start = pinch.current
    // Fewer than two fingers, or the fingers' first place is unknown
    if (first === undefined || second === undefined || start === null) {
      return
    }
    const distance = distanceBetween(first, second)
    const middle = localPointOf(viewport, middleBetween(first, second))
    // Two fingers on one spot have no distance to scale by
    if (distance === 0 || start.distance === 0) {
      return
    }
    // The plane under the old middle follows the new one: a zoom about the old middle, then the middle's own travel
    dispatch({
      type: 'zoom',
      factor: distance / start.distance,
      anchor: start.middle,
      announce: false,
    })
    dispatch({
      type: 'pan',
      dx: middle.x - start.middle.x,
      dy: middle.y - start.middle.y,
      announce: false,
    })
    pinch.current = { distance, middle }
  }

  const moveOnePointer = (event: ReactPointerEvent<HTMLElement>): void => {
    const current = press.current
    // Not the pointer that is down on the canvas
    if (current?.pointerId !== event.pointerId) {
      return
    }
    const point = { x: event.clientX, y: event.clientY }
    // A press that has not travelled yet is still a click
    if (
      !current.isMoving &&
      distanceBetween(current.start, point) < DRAG_START_DISTANCE_PX
    ) {
      return
    }
    // The first move that counts: the gesture begins, and the way so far is part of it
    if (!current.isMoving) {
      current.isMoving = true
      dispatch({
        type: 'gesture-start',
        gesture:
          current.objectId === null
            ? { kind: 'panning' }
            : { kind: 'dragging', objectId: current.objectId },
      })
    }
    const dx = point.x - current.last.x
    const dy = point.y - current.last.y
    current.last = point
    dispatch(
      current.objectId === null
        ? { type: 'pan', dx, dy, announce: false }
        : {
            type: 'move',
            id: current.objectId,
            dx: dx / state.camera.zoom,
            dy: dy / state.camera.zoom,
            announce: false,
          },
    )
  }

  const finishPointer = (event: ReactPointerEvent<HTMLElement>): void => {
    // A pointer that was never down on the canvas has nothing to finish
    if (!pointers.current.delete(event.pointerId)) {
      return
    }
    // A pinch is over once a finger is up, and the finger left does not go on to pan
    if (pinch.current !== null) {
      // With fewer than two fingers down the pinch is over
      if (pointers.current.size < 2) {
        pinch.current = null
        press.current = null
        dispatch({ type: 'gesture-end' })
      }
      return
    }
    const current = press.current
    // Not the pointer that is down on the canvas
    if (current?.pointerId !== event.pointerId) {
      return
    }
    press.current = null
    // A press that never became a drag or a pan has nothing to end
    if (current.isMoving) {
      dispatch({ type: 'gesture-end' })
    }
  }

  const pointerProps: CanvasPointerProps = {
    onPointerDown: (event) => {
      const viewport = event.currentTarget
      // A press in a note's text field is the field's, and only the main button of a mouse takes hold of the canvas
      if (
        isInTextField(event) ||
        (event.pointerType === 'mouse' && event.button !== 0)
      ) {
        return
      }
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
      viewport.setPointerCapture(event.pointerId)
      // The first pointer takes hold of what is under it; the second makes a pinch; a third is left alone
      if (pointers.current.size === 1) {
        beginPress(event, viewport)
      } else if (pointers.current.size === 2) {
        beginPinch(viewport)
      }
    },
    onPointerMove: (event) => {
      // A pointer that is not down on the canvas moves nothing
      if (!pointers.current.has(event.pointerId)) {
        return
      }
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
      // Two fingers pinch; one pointer drags or pans
      if (pinch.current === null) {
        moveOnePointer(event)
      } else {
        movePinch(event.currentTarget)
      }
    },
    onPointerUp: finishPointer,
    onPointerCancel: finishPointer,
    onDoubleClick: (event) => {
      const hit = objectAt(
        state.objects,
        screenToWorld(
          state.camera,
          localPointOf(event.currentTarget, {
            x: event.clientX,
            y: event.clientY,
          }),
        ),
        state.camera.zoom,
      )
      // A double click on a note edits its text; anywhere else it does nothing
      if (hit?.kind === 'note') {
        dispatch({ type: 'edit-start', id: hit.id })
      }
    },
  }

  return { pointerProps, isKeyboardLast }
}
