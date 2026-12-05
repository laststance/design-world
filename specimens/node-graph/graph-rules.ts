/**
 * The rules of the node graph: which two ports a line may join, and why it may not when it may not. Pure functions of
 * the nodes and the lines, so that every refusal is tested without a browser. The reducer asks them for each line a
 * reader tries to draw, and the components ask them to label each port while a line is being drawn.
 */

import { portSpecOf } from './graph-geometry.ts'
import type { GraphLine, GraphNode, PortRef, PortSide } from './graph-types.ts'

/** The ways a line can be refused. */
type RefusalRule =
  'same-port' | 'same-node' | 'same-side' | 'input-taken' | 'loop'

/** A line that may not be drawn, and why, once for the live region and once short enough for a port's name. */
export interface Refusal {
  readonly ok: false
  readonly rule: RefusalRule
  /** The sentence the live region says. */
  readonly reason: string
  /** A few words for the name of a port that would refuse the line. */
  readonly short: string
}

/** A line that may be drawn: its two ends, in the direction a line runs. */
interface Allowed {
  readonly ok: true
  readonly output: PortRef
  readonly input: PortRef
}

/** The answer to "may these two ports be joined?". */
type Verdict = Allowed | Refusal

/** The graph the rules read. */
interface Graph {
  readonly nodes: readonly GraphNode[]
  readonly lines: readonly GraphLine[]
}

/**
 * Tells whether two references name the same port.
 *
 * @param first - A port.
 * @param second - Another port.
 * @returns Whether both the node and the port are the same.
 *
 * @example
 * ```ts
 * isSamePort({ nodeId: 'a', portId: 'out' }, { nodeId: 'a', portId: 'out' }) // => true
 * ```
 */
export function isSamePort(first: PortRef, second: PortRef): boolean {
  return first.nodeId === second.nodeId && first.portId === second.portId
}

/**
 * Finds a node by its id.
 *
 * @param nodes - The nodes.
 * @param nodeId - The id.
 * @returns The node, or `undefined` when none has the id.
 *
 * @example
 * ```ts
 * nodeById([{ id: 'a', kind: 'tone', name: 'Tone', x: 0, y: 0 }], 'a')?.name // => 'Tone'
 * ```
 */
export function nodeById(
  nodes: readonly GraphNode[],
  nodeId: string,
): GraphNode | undefined {
  return nodes.find((node) => node.id === nodeId)
}

/**
 * Tells which side of its node a port is on.
 *
 * @param nodes - The nodes.
 * @param port - The port.
 * @returns `input` or `output`, or `null` when the node or the port does not exist.
 *
 * @example
 * ```ts
 * sideOf([{ id: 'a', kind: 'tone', name: 'Tone', x: 0, y: 0 }], { nodeId: 'a', portId: 'out' }) // => 'output'
 * ```
 */
export function sideOf(
  nodes: readonly GraphNode[],
  port: PortRef,
): PortSide | null {
  const node = nodeById(nodes, port.nodeId)
  return node === undefined
    ? null
    : (portSpecOf(node, port.portId)?.side ?? null)
}

/**
 * Names a port in words: the node's name and the port's label, such as `Mix input A`.
 *
 * @param nodes - The nodes.
 * @param port - The port.
 * @returns The name, or `a port that is gone` for a port that does not exist.
 *
 * @example
 * ```ts
 * portName([{ id: 'a', kind: 'mix', name: 'Mix', x: 0, y: 0 }], { nodeId: 'a', portId: 'b' }) // => 'Mix input B'
 * ```
 */
export function portName(nodes: readonly GraphNode[], port: PortRef): string {
  const node = nodeById(nodes, port.nodeId)
  const spec = node === undefined ? undefined : portSpecOf(node, port.portId)
  return node === undefined || spec === undefined
    ? 'a port that is gone'
    : `${node.name} ${spec.label}`
}

/**
 * Finds the line that ends at an input port, if one does.
 *
 * @param lines - The lines.
 * @param input - An input port.
 * @returns The line, or `undefined` when the input is free.
 *
 * @example
 * ```ts
 * lineInto([{ id: 'l', from: { nodeId: 'a', portId: 'out' }, to: { nodeId: 'b', portId: 'in' } }], { nodeId: 'b', portId: 'in' })?.id // => 'l'
 * ```
 */
export function lineInto(
  lines: readonly GraphLine[],
  input: PortRef,
): GraphLine | undefined {
  return lines.find((line) => isSamePort(line.to, input))
}

/**
 * Tells whether a path of lines already leads from one node to another, so that a new line the other way round would
 * close a loop.
 *
 * @param lines - The lines.
 * @param fromNodeId - Where the path starts.
 * @param toNodeId - Where it must arrive.
 * @returns Whether following the lines' direction from the first node reaches the second.
 *
 * @example
 * ```ts
 * leadsTo([{ id: 'l', from: { nodeId: 'a', portId: 'out' }, to: { nodeId: 'b', portId: 'in' } }], 'a', 'b') // => true
 * ```
 */
export function leadsTo(
  lines: readonly GraphLine[],
  fromNodeId: string,
  toNodeId: string,
): boolean {
  const seen = new Set<string>([fromNodeId])
  const queue = [fromNodeId]
  // Walk the lines outward from the first node, once through each node
  for (const nodeId of queue) {
    // Each line that leaves the node leads one step on
    for (const line of lines) {
      // A line that leaves another node is not on this path
      if (line.from.nodeId !== nodeId) {
        continue
      }
      // The path has arrived
      if (line.to.nodeId === toNodeId) {
        return true
      }
      // A node not reached before is walked on from
      if (!seen.has(line.to.nodeId)) {
        seen.add(line.to.nodeId)
        queue.push(line.to.nodeId)
      }
    }
  }
  return false
}

/**
 * Builds a refusal.
 *
 * @param rule - Which rule refuses.
 * @param reason - The sentence for the live region.
 * @param short - A few words for a port's name.
 * @returns The refusal.
 */
function refuse(rule: RefusalRule, reason: string, short: string): Refusal {
  return { ok: false, rule, reason, short }
}

/**
 * Refuses a port that cannot take a line because it is an input that has one already: an input takes a single line.
 *
 * @param graph - The nodes and the lines.
 * @param input - The input port.
 * @returns The refusal, or `null` when the input is free.
 */
function takenBy(graph: Graph, input: PortRef): Refusal | null {
  const name = portName(graph.nodes, input)
  return lineInto(graph.lines, input) === undefined
    ? null
    : refuse(
        'input-taken',
        `${name} already has a line, and an input takes only one. Delete that line first.`,
        'already has a line',
      )
}

/**
 * Says whether a line from one port to another may be drawn, or which rule refuses it. The rules are tried in order:
 * a port cannot join itself; a line goes between two different nodes; an output joins an input; an input takes one
 * line; and a line may not close a loop.
 *
 * The line is the same whichever end the reader started from, so the two ports may come in either order.
 *
 * @param graph - The nodes and the lines.
 * @param first - The port the line starts at.
 * @param second - The port it is aimed at.
 * @returns The line's two ends in the direction it runs, or the refusal.
 *
 * @example
 * ```ts
 * judgeLine({ nodes, lines: [] }, { nodeId: 'a', portId: 'out' }, { nodeId: 'b', portId: 'in' }).ok // => true
 * ```
 */
export function judgeLine(
  graph: Graph,
  first: PortRef,
  second: PortRef,
): Verdict {
  const firstSide = sideOf(graph.nodes, first)
  const secondSide = sideOf(graph.nodes, second)
  // A port joined to itself
  if (isSamePort(first, second)) {
    return refuse(
      'same-port',
      `${portName(graph.nodes, first)} cannot join itself. A line runs between two ports.`,
      'same port',
    )
  }
  // Two ports of one node
  if (first.nodeId === second.nodeId) {
    return refuse(
      'same-node',
      `Both ports belong to ${nodeById(graph.nodes, first.nodeId)?.name ?? 'one node'}. A line runs between two different nodes.`,
      'same node',
    )
  }
  // An output with an output, or an input with an input
  if (firstSide === secondSide || firstSide === null || secondSide === null) {
    return refuse(
      'same-side',
      `${portName(graph.nodes, first)} and ${portName(graph.nodes, second)} are both ${firstSide === 'input' ? 'inputs' : 'outputs'}. A line joins an output to an input.`,
      'same kind of port',
    )
  }
  const [output, input] =
    firstSide === 'output' ? [first, second] : [second, first]
  const taken = takenBy(graph, input)
  // An input holds one line
  if (taken !== null) {
    return taken
  }
  // The input's node already feeds the output's node, so the new line would close a circle
  if (leadsTo(graph.lines, input.nodeId, output.nodeId)) {
    return refuse(
      'loop',
      `${portName(graph.nodes, output)} to ${portName(graph.nodes, input)} would make a loop: ${nodeById(graph.nodes, input.nodeId)?.name ?? 'that node'} already feeds ${nodeById(graph.nodes, output.nodeId)?.name ?? 'the other'}.`,
      'would make a loop',
    )
  }
  return { ok: true, output, input }
}

/**
 * Says whether a line may start at a port. An input that has a line cannot start another, so the reader is told to
 * delete the old one; every other port may start a line.
 *
 * @param graph - The nodes and the lines.
 * @param port - The port.
 * @returns The refusal, or `null` when the port may start a line.
 *
 * @example
 * ```ts
 * startRefusalOf({ nodes, lines: [] }, { nodeId: 'a', portId: 'out' }) // => null
 * ```
 */
export function startRefusalOf(graph: Graph, port: PortRef): Refusal | null {
  return sideOf(graph.nodes, port) === 'input' ? takenBy(graph, port) : null
}
