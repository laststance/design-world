/**
 * Where everything stands on the node graph's canvas: the size of the canvas and of a node, the centre of each port,
 * the curve of a line, and the free place for a new node. Pure arithmetic with no DOM, so that every place is tested
 * without a browser and the lines can follow their nodes from the nodes' positions alone.
 */

import { KINDS } from './graph-types.ts'
import type {
  GraphNode,
  KindSpec,
  NodeKind,
  Point,
  PortRef,
  PortSpec,
} from './graph-types.ts'

/** The canvas's width: the three columns of the sample graph fit a 768 px screen, and a phone scrolls the rest. */
export const CANVAS_WIDTH_PX = 640

/** The canvas's height. */
export const CANVAS_HEIGHT_PX = 400

/** A node's width. */
const NODE_WIDTH_PX = 136

/** The height of a node's title row, the part a pointer drags by. */
const HEADER_HEIGHT_PX = 44

/** The height of one row of ports: a port's hit area is as tall as its row, so that two rows never overlap. */
const ROW_HEIGHT_PX = 44

/** The side of a port's square hit area, which is centred on the node's edge. */
const PORT_SIZE_PX = 44

/** How far a port's hit area reaches outside its node: half of it. */
export const PORT_OVERHANG_PX = PORT_SIZE_PX / 2

/** How far an arrow key moves a node. */
export const KEY_STEP_PX = 16

/** How far an arrow key moves a node while Shift is held. */
export const KEY_STEP_BIG_PX = 48

/** The room kept between two nodes that a new node is placed beside. */
const PLACEMENT_GAP_PX = 8

/** The columns a new node is tried in, left to right: the three columns of the sample graph. */
const PLACEMENT_COLUMNS_PX: readonly number[] = [22, 252, 482]

/** How far a new node's place moves down each time it is tried. */
const PLACEMENT_STEP_PX = 8

/** The least a line's curve leans out of a port before it turns, so that a line between close ports still leaves sideways. */
const CURVE_LEAN_MIN_PX = 40

/**
 * Gives the kind a node is of.
 *
 * @param node - The node, or only its kind.
 * @returns The kind's ports and words.
 *
 * @example
 * ```ts
 * specOf({ kind: 'mix' }).ports.length // => 3
 * ```
 */
function specOf(node: Pick<GraphNode, 'kind'>): KindSpec {
  return KINDS[node.kind]
}

/**
 * Finds one port of a node.
 *
 * @param node - The node.
 * @param portId - The port's id.
 * @returns The port, or `undefined` when the node's kind has no such port.
 *
 * @example
 * ```ts
 * portSpecOf({ kind: 'mix' }, 'b')?.label // => 'input B'
 * ```
 */
export function portSpecOf(
  node: Pick<GraphNode, 'kind'>,
  portId: string,
): PortSpec | undefined {
  return specOf(node).ports.find((port) => port.id === portId)
}

/**
 * Counts the rows of ports a kind of node has: one for each port, so that the words of two ports never share a row.
 *
 * @param kind - The kind.
 * @returns The number of rows.
 *
 * @example
 * ```ts
 * rowCountOf('mix') // => 3
 * ```
 */
export function rowCountOf(kind: NodeKind): number {
  return KINDS[kind].ports.length
}

/**
 * Gives a node's height: its title row and one row for each port.
 *
 * @param node - The node, or only its kind.
 * @returns The height in canvas pixels.
 *
 * @example
 * ```ts
 * nodeHeightOf({ kind: 'mix' }) // => 176
 * ```
 */
export function nodeHeightOf(node: Pick<GraphNode, 'kind'>): number {
  return HEADER_HEIGHT_PX + rowCountOf(node.kind) * ROW_HEIGHT_PX
}

/**
 * Finds the middle of a port on the canvas: on the node's left edge for an input and its right edge for an output, at
 * the height of the port's row.
 *
 * Lines end here, and the pointer's aim is measured from here.
 *
 * @param node - The node.
 * @param portId - The port's id.
 * @returns The middle, or `null` when the node has no such port.
 *
 * @example
 * ```ts
 * portCenterOf({ kind: 'speaker', x: 100, y: 50 }, 'in') // => { x: 100, y: 116 }
 * ```
 */
export function portCenterOf(
  node: Pick<GraphNode, 'kind' | 'x' | 'y'>,
  portId: string,
): Point | null {
  const row = specOf(node).ports.findIndex((port) => port.id === portId)
  const port = portSpecOf(node, portId)
  // A port the kind does not have has no middle
  if (port === undefined) {
    return null
  }
  return {
    x: port.side === 'input' ? node.x : node.x + NODE_WIDTH_PX,
    y: node.y + HEADER_HEIGHT_PX + (row + 0.5) * ROW_HEIGHT_PX,
  }
}

/**
 * Keeps a node's top left corner where the whole node, ports included, stays on the canvas.
 *
 * @param kind - The node's kind, which sets its height.
 * @param point - Where the node would stand.
 * @returns The nearest place on the canvas.
 *
 * @example
 * ```ts
 * clampPosition('tone', { x: -50, y: 900 }) // => { x: 22, y: 312 }
 * ```
 */
export function clampPosition(kind: NodeKind, point: Point): Point {
  const lowestTop = CANVAS_HEIGHT_PX - nodeHeightOf({ kind })
  const rightmostLeft = CANVAS_WIDTH_PX - NODE_WIDTH_PX - PORT_OVERHANG_PX
  return {
    x: Math.min(Math.max(Math.round(point.x), PORT_OVERHANG_PX), rightmostLeft),
    y: Math.min(Math.max(Math.round(point.y), 0), lowestTop),
  }
}

/**
 * Draws the curve of a line as an SVG path: it leaves the first point sideways, turns, and arrives at the second
 * sideways, like a wire.
 *
 * @param start - Where the line begins (an output port's middle, or the pointer).
 * @param end - Where it ends (an input port's middle, or the pointer).
 * @returns The `d` of the path.
 *
 * @example
 * ```ts
 * linePath({ x: 0, y: 0 }, { x: 100, y: 50 }) // => 'M 0 0 C 50 0, 50 50, 100 50'
 * ```
 */
export function linePath(start: Point, end: Point): string {
  const lean = Math.max(CURVE_LEAN_MIN_PX, Math.abs(end.x - start.x) / 2)
  // A short gap leans the full minimum, so the path may pass its own end: that is the wire's slack
  return `M ${String(start.x)} ${String(start.y)} C ${String(start.x + lean)} ${String(start.y)}, ${String(end.x - lean)} ${String(end.y)}, ${String(end.x)} ${String(end.y)}`
}

/**
 * Finds the middle of a line, where its handle stands: the curve's middle is the middle of its two ends.
 *
 * @param start - Where the line begins.
 * @param end - Where it ends.
 * @returns The middle.
 *
 * @example
 * ```ts
 * lineMiddle({ x: 0, y: 0 }, { x: 100, y: 50 }) // => { x: 50, y: 25 }
 * ```
 */
export function lineMiddle(start: Point, end: Point): Point {
  return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
}

/**
 * Finds the port whose hit area a point is in: the square of {@link PORT_SIZE_PX} around its middle. Where two squares
 * meet the nearer middle takes the point.
 *
 * The pointer drag asks it on every move and on release, to know which port a line is aimed at.
 *
 * @param nodes - The nodes on the canvas.
 * @param point - A place on the canvas.
 * @returns The port, or `null` when the point is over none.
 *
 * @example
 * ```ts
 * portAt([{ id: 'n', kind: 'speaker', name: 'Speaker', x: 100, y: 50 }], { x: 110, y: 120 }) // => { nodeId: 'n', portId: 'in' }
 * ```
 */
export function portAt(
  nodes: readonly GraphNode[],
  point: Point,
): PortRef | null {
  let nearest: { ref: PortRef; distance: number } | null = null
  // Each port of each node, in the order they are drawn
  for (const node of nodes) {
    // Each port the node's kind has
    for (const port of specOf(node).ports) {
      const center = portCenterOf(node, port.id)
      const dx = center === null ? Infinity : Math.abs(point.x - center.x)
      const dy = center === null ? Infinity : Math.abs(point.y - center.y)
      // Inside the square, and nearer than the best so far
      if (
        dx <= PORT_OVERHANG_PX &&
        dy <= PORT_OVERHANG_PX &&
        (nearest === null || dx + dy < nearest.distance)
      ) {
        nearest = {
          ref: { nodeId: node.id, portId: port.id },
          distance: dx + dy,
        }
      }
    }
  }
  return nearest === null ? null : nearest.ref
}

/**
 * Tells whether a node of a kind, standing at a place, would touch a node that is already there: the boxes are the
 * node and its ports' reach on both sides, with a small gap kept all round.
 *
 * @param kind - The kind of the node to place.
 * @param place - Its top left corner.
 * @param other - A node on the canvas.
 * @returns Whether the two would overlap.
 */
function touches(kind: NodeKind, place: Point, other: GraphNode): boolean {
  const reach = PORT_OVERHANG_PX + PLACEMENT_GAP_PX
  return (
    place.x - reach < other.x + NODE_WIDTH_PX + reach &&
    other.x - reach < place.x + NODE_WIDTH_PX + reach &&
    place.y - PLACEMENT_GAP_PX <
      other.y + nodeHeightOf(other) + PLACEMENT_GAP_PX &&
    other.y - PLACEMENT_GAP_PX <
      place.y + nodeHeightOf({ kind }) + PLACEMENT_GAP_PX
  )
}

/**
 * Finds a free place for a new node: the first, by column from the left and by row from the top, where it touches no
 * node that is there and stays on the canvas.
 *
 * The Add buttons call it through the reducer.
 *
 * @param kind - The kind of the new node.
 * @param nodes - The nodes already on the canvas.
 * @returns The top left corner, or `null` when the canvas has no room left.
 *
 * @example
 * ```ts
 * freePlaceFor('tone', []) // => { x: 22, y: 0 }
 * ```
 */
export function freePlaceFor(
  kind: NodeKind,
  nodes: readonly GraphNode[],
): Point | null {
  const lowestTop = CANVAS_HEIGHT_PX - nodeHeightOf({ kind })
  // Each column, left to right
  for (const x of PLACEMENT_COLUMNS_PX) {
    // Each row in the column, top to bottom
    for (let y = 0; y <= lowestTop; y += PLACEMENT_STEP_PX) {
      // The first place that touches nothing is the one
      if (!nodes.some((other) => touches(kind, { x, y }, other))) {
        return { x, y }
      }
    }
  }
  return null
}
