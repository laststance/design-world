import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  LINE_DIAMOND_CLASS,
  LINE_HANDLE_CLASS,
  LINE_LAYER_CLASS,
  LINE_STROKE_CLASS,
  RUBBER_LINE_CLASS,
} from './class-names.ts'
import { LINE_HINT_ID } from './graph-dom.ts'
import {
  CANVAS_HEIGHT_PX,
  CANVAS_WIDTH_PX,
  lineMiddle,
  linePath,
  PORT_OVERHANG_PX,
  portCenterOf,
} from './graph-geometry.ts'
import type { GraphHandlers } from './graph-handlers.ts'
import { lineEndsOf, lineStatusOf, lineWords } from './graph-model.ts'
import type { GraphState } from './graph-model.ts'
import { nodeById, sideOf } from './graph-rules.ts'
import type { GraphLine, Point, PortRef } from './graph-types.ts'

/**
 * Finds the middle of a port on the canvas.
 *
 * @param state - The graph.
 * @param port - The port.
 * @returns The middle, or `null` when the node or the port is gone.
 */
function centerOfPort(
  state: Pick<GraphState, 'nodes'>,
  port: PortRef,
): Point | null {
  const node = nodeById(state.nodes, port.nodeId)
  return node === undefined ? null : portCenterOf(node, port.portId)
}

/**
 * Finds the line being drawn by a pointer, as the two ends of its curve: from the port it started at to the port it
 * is aimed at, or to the pointer while it is aimed at none. A line started at an input runs the other way round, so
 * that its curve still leaves an output sideways.
 *
 * @param state - The graph.
 * @returns The curve's two ends, or `null` while no line is drawn by a pointer.
 *
 * @example
 * ```ts
 * rubberEndsOf(initialGraphState()) // => null
 * ```
 */
function rubberEndsOf(state: GraphState): { start: Point; end: Point } | null {
  const { gesture } = state
  // Only a line drawn by a pointer follows it
  if (gesture.mode !== 'drawing' || gesture.by !== 'pointer') {
    return null
  }
  const anchor = centerOfPort(state, gesture.from)
  const aimedCentre =
    gesture.aimed === null ? null : centerOfPort(state, gesture.aimed)
  const free = aimedCentre ?? gesture.pointer
  // No pointer place yet, or the start's node is gone
  if (anchor === null || free === null) {
    return null
  }
  return sideOf(state.nodes, gesture.from) === 'input'
    ? { start: free, end: anchor }
    : { start: anchor, end: free }
}

/** What {@link LineLayer} draws. */
interface LineLayerProps {
  readonly state: GraphState
}

/**
 * The layer of lines under the nodes: one curve for each line of the graph, and the dashed curve that follows the
 * pointer while a line is being drawn. It is decoration for the eye and takes no press, since each line has a handle
 * that is the control; every curve is drawn from the nodes' places, so that the lines follow their nodes as they move.
 *
 * The canvas draws it once, before its nodes.
 *
 * @param props - The graph.
 * @returns The layer.
 *
 * @example
 * ```tsx
 * <LineLayer state={state} />
 * ```
 */
export function LineLayer({ state }: LineLayerProps): ReactElement {
  const rubber = rubberEndsOf(state)
  return (
    <svg
      aria-hidden="true"
      className={LINE_LAYER_CLASS}
      viewBox={`0 0 ${String(CANVAS_WIDTH_PX)} ${String(CANVAS_HEIGHT_PX)}`}
    >
      {state.lines.map((line) => {
        const ends = lineEndsOf(state, line)
        // A line whose node is gone draws nothing
        if (ends === null) {
          return null
        }
        return (
          <path
            className={LINE_STROKE_CLASS[lineStatusOf(state, line)]}
            d={linePath(ends.start, ends.end)}
            data-line-id={line.id}
            key={line.id}
          />
        )
      })}
      {rubber === null ? null : (
        <path
          className={RUBBER_LINE_CLASS}
          d={linePath(rubber.start, rubber.end)}
          data-rubber-line=""
        />
      )}
    </svg>
  )
}

/** What {@link LineHandle} draws. */
interface LineHandleProps {
  readonly state: GraphState
  readonly line: GraphLine
  readonly handlers: GraphHandlers
}

/**
 * The handle of a line: a 44 px button on the middle of the line, with a diamond in it. It is the line's control and
 * its name: a click, a tap or Space selects the line, and Delete removes it. It stands under the nodes, so that it never
 * covers a port.
 *
 * The canvas draws one for each line, after its nodes, so that Tab goes to the nodes first.
 *
 * @param props - The graph, the line and the handlers.
 * @returns The handle, or nothing for a line whose node is gone.
 *
 * @example
 * ```tsx
 * <LineHandle handlers={handlers} line={line} state={state} />
 * ```
 */
export function LineHandle({
  state,
  line,
  handlers,
}: LineHandleProps): ReactElement | null {
  const ends = lineEndsOf(state, line)
  // A line whose node is gone has no handle
  if (ends === null) {
    return null
  }
  const middle = lineMiddle(ends.start, ends.end)
  const status = lineStatusOf(state, line)
  return (
    <Button
      aria-describedby={LINE_HINT_ID}
      aria-label={`Line from ${lineWords(state, line)}`}
      aria-pressed={status !== 'rest'}
      className={LINE_HANDLE_CLASS}
      data-line-handle={line.id}
      data-status={status}
      onClick={() => {
        handlers.onLineClick(line)
      }}
      onKeyDown={(event) => {
        handlers.onLineKeyDown(event, line)
      }}
      style={{
        left: middle.x - PORT_OVERHANG_PX,
        top: middle.y - PORT_OVERHANG_PX,
      }}
    >
      <span
        aria-hidden="true"
        className={LINE_DIAMOND_CLASS[status]}
        data-line-diamond={status}
      />
    </Button>
  )
}
