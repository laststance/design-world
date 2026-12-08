import { useEffect, useRef } from 'react'
import type {
  Dispatch,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import { scrollStepAt } from '../shared/edge-scroll.ts'

import { canvasPointOf, focusTarget } from './graph-dom.ts'
import type { GraphAction } from './graph-model.ts'
import type { GraphNode, Point, PortRef } from './graph-types.ts'

/** How far a pressed pointer must travel before the press becomes a drag, so that a click is no drag. */
const DRAG_START_DISTANCE_PX = 4

/** A pointer that is down on a node's title or on a port, until it is up. */
type Press = {
  readonly pointerId: number
  /** Where the pointer went down, on the screen. */
  readonly start: Point
  /** Where the pointer went down on the canvas, so a node stays under the pointer while the scroller moves. */
  readonly startCanvas: Point
  /** The pointer's latest screen coordinates, read each animation frame for edge scrolling. */
  latest: Point
  /** Whether the press has travelled far enough to be a drag. */
  isDragging: boolean
} & (
  | { readonly kind: 'node'; readonly node: GraphNode }
  | { readonly kind: 'port'; readonly port: PortRef }
)

/** The pointer handlers one node or one port takes. */
export interface PointerProps {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
}

/** What {@link useGraphPointer} gives back. */
interface GraphPointer {
  /** Gives the pointer handlers of a node's title. */
  readonly propsOfNode: (node: GraphNode) => PointerProps
  /** Gives the pointer handlers of a port. */
  readonly propsOfPort: (port: PortRef) => PointerProps
  /**
   * Tells whether a drag has just ended, and forgets it: the click that the browser sends after a drag is no
   * click of the reader's, and the click handlers of a node and a port ask this first.
   */
  readonly consumeDrag: () => boolean
}

/** What {@link useGraphPointer} needs from the specimen. */
interface GraphPointerOptions {
  /** The horizontal scroller around the canvas, which scrolls by itself when a drag nears its edge on a phone. */
  readonly scrollerRef: RefObject<HTMLElement | null>
  /** The canvas, which pointer places are measured from. */
  readonly canvasRef: RefObject<HTMLElement | null>
  /** The whole specimen, in which a node's title takes the focus back after a drag. */
  readonly rootRef: RefObject<HTMLElement | null>
  /** The graph's dispatch. */
  readonly dispatch: Dispatch<GraphAction>
  /** Whether the reader is in the middle of nothing: only then does a press begin a drag. */
  readonly isFree: boolean
  /** Whether a drag or a line is in progress, which Escape calls off. */
  readonly isCancellable: boolean
}

/**
 * Tells whether a pointer press may start a drag: the primary button of a mouse, or the one finger or pen of a touch
 * screen.
 *
 * @param event - The pointer press.
 * @returns Whether the press may become a drag.
 */
function isDragPress(event: ReactPointerEvent<HTMLElement>): boolean {
  return event.isPrimary && event.button === 0
}

/**
 * Tells whether a press has travelled far enough from where it went down to be a drag.
 *
 * @param press - The press.
 * @param event - The pointer's latest event.
 * @returns Whether the distance is at least {@link DRAG_START_DISTANCE_PX}.
 */
function hasTravelled(
  press: Press,
  event: ReactPointerEvent<HTMLElement>,
): boolean {
  return (
    Math.hypot(event.clientX - press.start.x, event.clientY - press.start.y) >=
    DRAG_START_DISTANCE_PX
  )
}

/**
 * Drags a node by its title and draws a line from a port with a pointer: a mouse, a finger or a pen. A press becomes a
 * drag after it travels a few pixels. A node follows the pointer, and a line follows it too and is aimed at the port
 * under it; the line is joined where the pointer is released. When the canvas scrolls sideways on a narrow screen, a
 * pointer held near either edge of the scroller scrolls it automatically so nodes and lines can reach across the whole
 * canvas in one drag. Escape calls a drag off.
 *
 * Pointer capture keeps the drag on the element the press began on, so that the moves and the release arrive wherever
 * the pointer goes. The specimen calls it once and gives each node and each port the handlers it returns.
 *
 * @param options - The scroller, the canvas, the root, the dispatch, whether a drag may begin, and whether Escape has a drag to call off.
 * @returns The handlers of each node and port, and the question that tells a click from the end of a drag.
 *
 * @example
 * ```tsx
 * const pointer = useGraphPointer({ scrollerRef, canvasRef, rootRef, dispatch, isFree: true, isCancellable: false })
 * <Button {...pointer.propsOfNode(node)} />
 * ```
 */
export function useGraphPointer({
  scrollerRef,
  canvasRef,
  rootRef,
  dispatch,
  isFree,
  isCancellable,
}: GraphPointerOptions): GraphPointer {
  const press = useRef<Press | null>(null)
  const didDrag = useRef(false)

  // While a pointer drags a node or a line near the edge of a horizontally scrolling canvas, scroll automatically and
  // update the dragged node or aimed line to follow the newly revealed part of the canvas
  useEffect(() => {
    const scroller = scrollerRef.current
    // No gesture in progress, or no scroller mounted yet
    if (!isCancellable || scroller === null) {
      return undefined
    }
    let frame = 0
    const scrollOnFrame = (): void => {
      const current = press.current
      // Stop when no pointer drag is active (keyboard line drawing needs no edge scroll)
      if (current?.isDragging !== true) {
        return
      }
      const maxScroll = scroller.scrollWidth - scroller.clientWidth
      // Only scroll when the canvas actually overflows its scroller horizontally
      if (maxScroll > 0) {
        const step = scrollStepAt(
          current.latest.x,
          scroller.getBoundingClientRect(),
        )
        // Pointer is inside one of the horizontal edge scroll zones
        if (step !== 0) {
          const before = scroller.scrollLeft
          scroller.scrollLeft = Math.max(0, Math.min(maxScroll, before + step))
          // Only update node or line coordinates when the scroller actually moved
          if (scroller.scrollLeft !== before) {
            const place = canvasPointOf(
              canvasRef.current,
              current.latest.x,
              current.latest.y,
            )
            // Keep the dragged node or rubber-band line tracking the canvas under the pointer
            if (current.kind === 'node') {
              dispatch({
                type: 'drag-to',
                nodeId: current.node.id,
                position: {
                  x: current.node.x + place.x - current.startCanvas.x,
                  y: current.node.y + place.y - current.startCanvas.y,
                },
              })
            } else {
              dispatch({ type: 'draw-aim', pointer: place })
            }
          }
        }
      }
      frame = requestAnimationFrame(scrollOnFrame)
    }
    frame = requestAnimationFrame(scrollOnFrame)
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [canvasRef, dispatch, isCancellable, scrollerRef])

  // While a drag or a line is in progress Escape calls it off, wherever the focus is: Safari does not focus a button a mouse presses
  useEffect(() => {
    // Nothing in progress: Escape is not the canvas's
    if (!isCancellable) {
      return undefined
    }
    const listener = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        // Only Escape calls a drag off
        if (event.key === 'Escape') {
          // A drag called off ends with a release that is no click of the reader's
          if (press.current?.isDragging === true) {
            didDrag.current = true
          }
          press.current = null
          dispatch({ type: 'cancel' })
        }
      },
      { signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [dispatch, isCancellable])

  const begin = (
    event: ReactPointerEvent<HTMLElement>,
    target:
      | { readonly kind: 'node'; readonly node: GraphNode }
      | { readonly kind: 'port'; readonly port: PortRef },
  ): void => {
    didDrag.current = false
    // Not a press that drags, or the reader is in the middle of something else
    if (!isDragPress(event) || !isFree) {
      return
    }
    const start = { x: event.clientX, y: event.clientY }
    press.current = {
      ...target,
      pointerId: event.pointerId,
      start,
      startCanvas: canvasPointOf(canvasRef.current, start.x, start.y),
      latest: start,
      isDragging: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const move = (event: ReactPointerEvent<HTMLElement>): void => {
    const current = press.current
    // Not the pointer that is down on a node or a port
    if (current?.pointerId !== event.pointerId) {
      return
    }
    // A press that has not travelled yet is still a click
    if (!current.isDragging && !hasTravelled(current, event)) {
      return
    }
    current.latest = { x: event.clientX, y: event.clientY }
    const place = canvasPointOf(canvasRef.current, event.clientX, event.clientY)
    // A node follows the pointer by the distance the pointer has gone on the canvas (including any edge scroll)
    if (current.kind === 'node') {
      // The first move that counts: the node is taken
      if (!current.isDragging) {
        current.isDragging = true
        dispatch({ type: 'drag-begin', nodeId: current.node.id })
      }
      dispatch({
        type: 'drag-to',
        nodeId: current.node.id,
        position: {
          x: current.node.x + place.x - current.startCanvas.x,
          y: current.node.y + place.y - current.startCanvas.y,
        },
      })
      return
    }
    // A line starts at the port, and then follows the pointer
    if (!current.isDragging) {
      current.isDragging = true
      dispatch({ type: 'draw-begin', port: current.port, pointer: place })
    }
    dispatch({ type: 'draw-aim', pointer: place })
  }

  const end = (
    event: ReactPointerEvent<HTMLElement>,
    isCancelled: boolean,
  ): void => {
    const current = press.current
    // Not the pointer that is down on a node or a port
    if (current?.pointerId !== event.pointerId) {
      return
    }
    press.current = null
    // A press that never became a drag has nothing to end: the click is the reader's
    if (!current.isDragging) {
      return
    }
    didDrag.current = true
    // A browser that takes the pointer away calls the drag off
    if (isCancelled) {
      dispatch({ type: 'cancel' })
      return
    }
    // A node lands in the place it was taken to, and keeps the focus a mouse press may not have given it
    if (current.kind === 'node') {
      flushSync(() => {
        dispatch({ type: 'drag-end' })
      })
      focusTarget(rootRef.current, { type: 'node', nodeId: current.node.id })
      return
    }
    dispatch({
      type: 'draw-end',
      pointer: canvasPointOf(canvasRef.current, event.clientX, event.clientY),
    })
  }

  return {
    propsOfNode: (node) => ({
      onPointerDown: (event): void => {
        begin(event, { kind: 'node', node })
      },
      onPointerMove: move,
      onPointerUp: (event): void => {
        end(event, false)
      },
      onPointerCancel: (event): void => {
        end(event, true)
      },
    }),
    propsOfPort: (port) => ({
      onPointerDown: (event): void => {
        begin(event, { kind: 'port', port })
      },
      onPointerMove: move,
      onPointerUp: (event): void => {
        end(event, false)
      },
      onPointerCancel: (event): void => {
        end(event, true)
      },
    }),
    consumeDrag: (): boolean => {
      const hadDrag = didDrag.current
      didDrag.current = false
      return hadDrag
    },
  }
}
