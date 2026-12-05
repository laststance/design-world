/**
 * The vocabulary of the node graph specimen: what a node, a port and a line are, and the three kinds of node the
 * sample graph has. Plain data with no DOM, shared by the geometry, the rules, the reducer and the components.
 */

/** A place on the canvas, in the canvas's own pixels (the top left corner is 0, 0). */
export interface Point {
  readonly x: number
  readonly y: number
}

/** Which edge of a node a port stands on: inputs take a line on the left edge, outputs send one from the right edge. */
export type PortSide = 'input' | 'output'

/** The kinds of node a reader can add. */
export type NodeKind = 'tone' | 'mix' | 'speaker'

/** One port a kind of node has. */
export interface PortSpec {
  /** The port's id, unique within its node. */
  readonly id: string
  /** The short name drawn beside the port: A, B, In or Out. */
  readonly name: string
  /** The words a screen reader reads after the node's name: `input A`, `output`. */
  readonly label: string
  readonly side: PortSide
}

/** What one kind of node is: the word for it, the name a new one gets, and its ports from top to bottom. */
export interface KindSpec {
  /** The word under a node's name while nothing is happening to it. */
  readonly word: string
  /** The name a new node of the kind starts with, before its number. */
  readonly baseName: string
  /** The ports of the kind, inputs and outputs in the order they stand. */
  readonly ports: readonly PortSpec[]
}

/** A node of the graph: a named box a reader places. */
export interface GraphNode {
  readonly id: string
  readonly kind: NodeKind
  /** The name the reader sees, says and edits. */
  readonly name: string
  /** The node's left edge on the canvas. */
  readonly x: number
  /** The node's top edge on the canvas. */
  readonly y: number
}

/** A port on a node, by the node's id and the port's id. */
export interface PortRef {
  readonly nodeId: string
  readonly portId: string
}

/** A line of the graph: it always runs from an output port to an input port. */
export interface GraphLine {
  readonly id: string
  readonly from: PortRef
  readonly to: PortRef
}

/** What the reader has selected: a node or a line. */
export interface Selection {
  readonly kind: 'node' | 'line'
  readonly id: string
}

/** What a reader can be asked to give the focus to after something is removed or added. */
export type FocusTarget =
  { readonly type: 'node'; readonly nodeId: string } | { readonly type: 'add' }

/** The ports of each kind of node, and the words for it. */
export const KINDS: Readonly<Record<NodeKind, KindSpec>> = {
  tone: {
    word: 'Source',
    baseName: 'Tone',
    ports: [{ id: 'out', name: 'Out', label: 'output', side: 'output' }],
  },
  mix: {
    word: 'Mixer',
    baseName: 'Mix',
    ports: [
      { id: 'a', name: 'A', label: 'input A', side: 'input' },
      { id: 'b', name: 'B', label: 'input B', side: 'input' },
      { id: 'out', name: 'Out', label: 'output', side: 'output' },
    ],
  },
  speaker: {
    word: 'Output',
    baseName: 'Speaker',
    ports: [{ id: 'in', name: 'In', label: 'input', side: 'input' }],
  },
}

/** The kinds in the order the Add buttons stand. */
export const KIND_ORDER: readonly NodeKind[] = ['tone', 'mix', 'speaker']
