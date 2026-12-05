/**
 * The node graph's data and its rules in motion: which nodes stand where, which lines join which ports, what is
 * selected, what the reader is in the middle of (dragging a node, drawing a line, renaming), and what the graph says
 * out loud after each step. Pure TypeScript with no DOM, so that every step is tested without a browser; the
 * specimen's components only draw what {@link graphReducer} has decided.
 */

import {
  clampPosition,
  freePlaceFor,
  KEY_STEP_BIG_PX,
  KEY_STEP_PX,
  portAt,
  portCenterOf,
} from './graph-geometry.ts'
import {
  isSamePort,
  judgeLine,
  nodeById,
  portName,
  startRefusalOf,
} from './graph-rules.ts'
import type { Refusal } from './graph-rules.ts'
import { KINDS } from './graph-types.ts'
import type {
  FocusTarget,
  GraphLine,
  GraphNode,
  NodeKind,
  Point,
  PortRef,
  Selection,
} from './graph-types.ts'

/** The id of the node the reader's work starts at when the stage lets them into the specimen. */
export const START_NODE_ID = 'tone-1'

/** The most letters a node's name holds. */
export const NAME_LENGTH_MAX = 16

/** What the reader is in the middle of. */
type Gesture =
  | { readonly mode: 'none' }
  | {
      /** A node is being dragged by a pointer: it keeps the place it was taken from for Escape. */
      readonly mode: 'moving'
      readonly nodeId: string
      readonly origin: Point
    }
  | {
      /**
       * A line is being drawn from a port. By pointer it follows the pointer and is aimed at the port under it; by
       * steps (Enter or a click on the port, then another) it waits for the second port.
       */
      readonly mode: 'drawing'
      readonly from: PortRef
      readonly by: 'pointer' | 'steps'
      readonly pointer: Point | null
      readonly aimed: PortRef | null
    }
  | {
      /** A node's name is being edited. */
      readonly mode: 'renaming'
      readonly nodeId: string
    }

/** Everything the graph's components draw from. */
export interface GraphState {
  readonly nodes: readonly GraphNode[]
  readonly lines: readonly GraphLine[]
  /** What the reader has selected, or `null`. */
  readonly selection: Selection | null
  readonly gesture: Gesture
  /** The line joined last, kept until the next step so that the "connected" state stays on screen. */
  readonly joinedLineId: string | null
  /** The number the next node's id takes. */
  readonly nextNodeNumber: number
  /** The number the next line's id takes. */
  readonly nextLineNumber: number
  /** The sentence the live region says: what the last step did, or why it was refused. */
  readonly message: string
}

/** What the graph is doing, in the words the page names the state with. */
type GraphPhase =
  | 'empty'
  | 'idle'
  | 'selected'
  | 'moving'
  | 'drawing'
  | 'valid-target'
  | 'refused-target'
  | 'renaming'
  | 'connected'

/** The name the page gives each {@link GraphPhase}. */
export const PHASE_NAMES: Readonly<Record<GraphPhase, string>> = {
  empty: 'Empty graph',
  idle: 'Idle',
  selected: 'Selected',
  moving: 'Dragging a node',
  drawing: 'Drawing a line',
  'valid-target': 'Valid drop target',
  'refused-target': 'Refused drop target',
  renaming: 'Renaming',
  connected: 'Connected',
}

/** How a port looks and what its word says. */
export type PortStatus =
  | 'free'
  | 'joined'
  | 'start'
  | 'can-join'
  | 'cannot-join'
  | 'target'
  | 'refused'

/** The word each {@link PortStatus} shows beside the port: a word, never a colour alone. */
export const PORT_WORDS: Readonly<Record<PortStatus, string>> = {
  free: 'Free',
  joined: 'Joined',
  start: 'Start',
  'can-join': 'Can join',
  'cannot-join': 'Cannot join',
  target: 'Drop here',
  refused: 'Refused',
}

/** What is happening to a node. */
export type NodeStatus = 'rest' | 'selected' | 'moving'

/** The word under a node's name while something is happening to it; `null` at rest, where the node's kind shows. */
export const NODE_STATUS_WORDS: Readonly<Record<NodeStatus, string | null>> = {
  rest: null,
  selected: 'Selected',
  moving: 'Dragging',
}

/** What is happening to a line. */
export type LineStatus = 'rest' | 'selected' | 'joined'

/** The sentence the live region says before anything has happened. */
const READY_MESSAGE =
  'Ready. Drag a node by its title, or draw a line from one port to another.'

/** The sample graph's nodes: two sources, a mixer and a speaker, all made for this site. */
const INITIAL_NODES: readonly GraphNode[] = [
  { id: 'tone-1', kind: 'tone', name: 'Tone 1', x: 22, y: 24 },
  { id: 'tone-2', kind: 'tone', name: 'Tone 2', x: 22, y: 168 },
  { id: 'mix-1', kind: 'mix', name: 'Mix 1', x: 252, y: 84 },
  { id: 'speaker-1', kind: 'speaker', name: 'Speaker 1', x: 482, y: 172 },
]

/** The sample graph's lines: the first tone feeds the mixer, and the mixer feeds the speaker. */
const INITIAL_LINES: readonly GraphLine[] = [
  {
    id: 'line-1',
    from: { nodeId: 'tone-1', portId: 'out' },
    to: { nodeId: 'mix-1', portId: 'a' },
  },
  {
    id: 'line-2',
    from: { nodeId: 'mix-1', portId: 'out' },
    to: { nodeId: 'speaker-1', portId: 'in' },
  },
]

/** Everything a reader or a key press can do to the graph. */
export type GraphAction =
  | { readonly type: 'add-node'; readonly kind: NodeKind }
  | { readonly type: 'select'; readonly target: Selection }
  | { readonly type: 'clear' }
  | {
      readonly type: 'nudge'
      readonly nodeId: string
      readonly dx: number
      readonly dy: number
    }
  | { readonly type: 'drag-begin'; readonly nodeId: string }
  | {
      readonly type: 'drag-to'
      readonly nodeId: string
      readonly position: Point
    }
  | { readonly type: 'drag-end' }
  | { readonly type: 'port'; readonly port: PortRef }
  | {
      readonly type: 'draw-begin'
      readonly port: PortRef
      readonly pointer: Point
    }
  | { readonly type: 'draw-aim'; readonly pointer: Point }
  | { readonly type: 'draw-end'; readonly pointer: Point }
  | { readonly type: 'aim-port'; readonly port: PortRef }
  | { readonly type: 'delete'; readonly target: Selection }
  | { readonly type: 'rename-begin'; readonly nodeId: string }
  | { readonly type: 'rename-commit'; readonly name: string }
  | { readonly type: 'rename-cancel' }
  | { readonly type: 'cancel' }

/**
 * Gives the graph a specimen starts on: two sources, a mixer and a speaker, with the first source joined to the
 * mixer's input A and the mixer joined to the speaker. The second source and the mixer's input B are free to join.
 *
 * The specimen's reducer calls it once when it mounts, and the tests call it for a graph they know.
 *
 * @returns A graph with nothing selected and nothing in progress.
 *
 * @example
 * ```ts
 * initialGraphState().nodes.map((node) => node.name) // => ['Tone 1', 'Tone 2', 'Mix 1', 'Speaker 1']
 * ```
 */
export function initialGraphState(): GraphState {
  return {
    nodes: INITIAL_NODES,
    lines: INITIAL_LINES,
    selection: null,
    gesture: { mode: 'none' },
    joinedLineId: null,
    nextNodeNumber: 1,
    nextLineNumber: 3,
    message: READY_MESSAGE,
  }
}

/**
 * Says how many of a thing there are, in words.
 *
 * @param count - The number.
 * @param thing - The thing, in the singular.
 * @returns For example `1 line` or `3 lines`.
 *
 * @example
 * ```ts
 * countWords(2, 'line') // => '2 lines'
 * ```
 */
function countWords(count: number, thing: string): string {
  return `${String(count)} ${thing}${count === 1 ? '' : 's'}`
}

/**
 * Writes where a node stands, in the words the live region uses.
 *
 * @param node - The node.
 * @returns For example `x 22, y 24`.
 */
function placeWords(node: Pick<GraphNode, 'x' | 'y'>): string {
  return `x ${String(node.x)}, y ${String(node.y)}`
}

/**
 * Names a line by its two ends.
 *
 * @param state - The graph.
 * @param line - The line.
 * @returns For example `Tone 1 output to Mix 1 input A`.
 *
 * @example
 * ```ts
 * lineWords(initialGraphState(), initialGraphState().lines[0]) // => 'Tone 1 output to Mix 1 input A'
 * ```
 */
export function lineWords(
  state: Pick<GraphState, 'nodes'>,
  line: GraphLine,
): string {
  return `${portName(state.nodes, line.from)} to ${portName(state.nodes, line.to)}`
}

/**
 * Counts the lines that touch a port: an input has at most one, an output any number.
 *
 * @param lines - The lines.
 * @param port - The port.
 * @returns The number of lines.
 *
 * @example
 * ```ts
 * lineCountAt(initialGraphState().lines, { nodeId: 'mix-1', portId: 'a' }) // => 1
 * ```
 */
export function lineCountAt(
  lines: readonly GraphLine[],
  port: PortRef,
): number {
  return lines.filter(
    (line) => isSamePort(line.from, port) || isSamePort(line.to, port),
  ).length
}

/**
 * Tells what the graph is doing, as the name the page shows next to "State".
 *
 * @param state - The graph.
 * @returns The phase: a graph with no node is empty whatever else is true; a gesture comes before a selection.
 *
 * @example
 * ```ts
 * phaseOf(initialGraphState()) // => 'idle'
 * ```
 */
export function phaseOf(state: GraphState): GraphPhase {
  const { gesture } = state
  // A canvas with no node has nothing else to say
  if (state.nodes.length === 0) {
    return 'empty'
  }
  // A drag of a node
  if (gesture.mode === 'moving') {
    return 'moving'
  }
  // A name being edited
  if (gesture.mode === 'renaming') {
    return 'renaming'
  }
  // A line being drawn: its phase tells whether the port it is aimed at takes it
  if (gesture.mode === 'drawing') {
    // Aimed at no port yet
    if (gesture.aimed === null) {
      return 'drawing'
    }
    return judgeLine(state, gesture.from, gesture.aimed).ok
      ? 'valid-target'
      : 'refused-target'
  }
  // A line was just joined
  if (state.joinedLineId !== null) {
    return 'connected'
  }
  return state.selection === null ? 'idle' : 'selected'
}

/**
 * Tells how a port looks now: free or joined at rest; while a line is being drawn, the line's start, a port that
 * could take it, a port that could not, and the one port the line is aimed at, which takes it or refuses it.
 *
 * @param state - The graph.
 * @param port - The port.
 * @returns The port's status.
 *
 * @example
 * ```ts
 * portStatusOf(initialGraphState(), { nodeId: 'mix-1', portId: 'a' }) // => 'joined'
 * ```
 */
export function portStatusOf(state: GraphState, port: PortRef): PortStatus {
  const { gesture } = state
  // At rest a port is free or has a line
  if (gesture.mode !== 'drawing') {
    return lineCountAt(state.lines, port) === 0 ? 'free' : 'joined'
  }
  // The port the line was started at
  if (isSamePort(gesture.from, port)) {
    return 'start'
  }
  const isOk = judgeLine(state, gesture.from, port).ok
  // The port the line is aimed at takes it or refuses it; every other port says what it would do
  if (gesture.aimed !== null && isSamePort(gesture.aimed, port)) {
    return isOk ? 'target' : 'refused'
  }
  return isOk ? 'can-join' : 'cannot-join'
}

/**
 * Gives a port's name in the words a screen reader reads: the node, the port, and how it stands now.
 *
 * @param state - The graph.
 * @param port - The port.
 * @returns For example `Mix 1 input A, 1 line` or `Mix 1 input A, cannot join: already has a line`.
 *
 * @example
 * ```ts
 * portLabelOf(initialGraphState(), { nodeId: 'mix-1', portId: 'b' }) // => 'Mix 1 input B, no line'
 * ```
 */
export function portLabelOf(state: GraphState, port: PortRef): string {
  const name = portName(state.nodes, port)
  const { gesture } = state
  // At rest: how many lines the port has
  if (gesture.mode !== 'drawing') {
    const count = lineCountAt(state.lines, port)
    return `${name}, ${count === 0 ? 'no line' : countWords(count, 'line')}`
  }
  // The port the line was started at
  if (isSamePort(gesture.from, port)) {
    return `${name}, the line starts here`
  }
  const verdict = judgeLine(state, gesture.from, port)
  return verdict.ok
    ? `${name}, can join`
    : `${name}, cannot join: ${verdict.short}`
}

/**
 * Tells what is happening to a node.
 *
 * @param state - The graph.
 * @param node - The node.
 * @returns `moving` while it is dragged, `selected` while it is selected, `rest` otherwise.
 *
 * @example
 * ```ts
 * nodeStatusOf(initialGraphState(), initialGraphState().nodes[0]) // => 'rest'
 * ```
 */
export function nodeStatusOf(state: GraphState, node: GraphNode): NodeStatus {
  // The node under a pointer that drags it
  if (state.gesture.mode === 'moving' && state.gesture.nodeId === node.id) {
    return 'moving'
  }
  return state.selection?.kind === 'node' && state.selection.id === node.id
    ? 'selected'
    : 'rest'
}

/**
 * Tells what is happening to a line.
 *
 * @param state - The graph.
 * @param line - The line.
 * @returns `joined` while it is the line joined last (it is selected too), `selected` while it is selected, `rest`
 * otherwise.
 *
 * @example
 * ```ts
 * lineStatusOf(initialGraphState(), initialGraphState().lines[0]) // => 'rest'
 * ```
 */
export function lineStatusOf(state: GraphState, line: GraphLine): LineStatus {
  // The line just joined shows as joined until the next step, though the join selected it
  if (state.joinedLineId === line.id) {
    return 'joined'
  }
  return state.selection?.kind === 'line' && state.selection.id === line.id
    ? 'selected'
    : 'rest'
}

/**
 * Finds the two ends of a line on the canvas, where its curve is drawn.
 *
 * @param state - The graph.
 * @param line - The line.
 * @returns The output port's middle and the input port's middle, or `null` when a node of the line is gone.
 *
 * @example
 * ```ts
 * lineEndsOf(initialGraphState(), initialGraphState().lines[1]) // => { start: { x: 388, y: 238 }, end: { x: 482, y: 238 } }
 * ```
 */
export function lineEndsOf(
  state: Pick<GraphState, 'nodes'>,
  line: GraphLine,
): { start: Point; end: Point } | null {
  const output = nodeById(state.nodes, line.from.nodeId)
  const input = nodeById(state.nodes, line.to.nodeId)
  const start =
    output === undefined ? null : portCenterOf(output, line.from.portId)
  const end = input === undefined ? null : portCenterOf(input, line.to.portId)
  return start === null || end === null ? null : { start, end }
}

/**
 * Says where the focus goes after a node or a line is deleted, so that the reader's place stays on the graph: the
 * next node, else the one before, else the Add buttons.
 *
 * @param state - The graph before the deletion.
 * @param target - What is about to be deleted.
 * @returns The place to focus.
 *
 * @example
 * ```ts
 * focusAfterDelete(initialGraphState(), { kind: 'node', id: 'tone-2' }) // => { type: 'node', nodeId: 'mix-1' }
 * ```
 */
export function focusAfterDelete(
  state: GraphState,
  target: Selection,
): FocusTarget {
  // A line that goes: the focus goes to the node it came from
  if (target.kind === 'line') {
    const line = state.lines.find((candidate) => candidate.id === target.id)
    return line === undefined
      ? { type: 'add' }
      : { type: 'node', nodeId: line.from.nodeId }
  }
  const index = state.nodes.findIndex((node) => node.id === target.id)
  const neighbour =
    index === -1
      ? undefined
      : (state.nodes[index + 1] ?? state.nodes[index - 1])
  return neighbour === undefined
    ? { type: 'add' }
    : { type: 'node', nodeId: neighbour.id }
}

/**
 * Turns a key pressed on a node into what it does: an arrow key moves the node, Enter renames it and Delete or
 * Backspace removes it. Space is left to the button, which selects.
 *
 * @param key - A `KeyboardEvent.key`.
 * @param isShiftHeld - Whether Shift is held, which makes a move three times as long.
 * @param nodeId - The node that has the focus.
 * @returns The action, or `null` for a key the node leaves to the page.
 *
 * @example
 * ```ts
 * nodeKeyAction('ArrowRight', false, 'tone-1') // => { type: 'nudge', nodeId: 'tone-1', dx: 16, dy: 0 }
 * ```
 */
export function nodeKeyAction(
  key: string,
  isShiftHeld: boolean,
  nodeId: string,
): GraphAction | null {
  const step = isShiftHeld ? KEY_STEP_BIG_PX : KEY_STEP_PX
  // One case for each key a node takes
  switch (key) {
    case 'ArrowLeft':
      return { type: 'nudge', nodeId, dx: -step, dy: 0 }
    case 'ArrowRight':
      return { type: 'nudge', nodeId, dx: step, dy: 0 }
    case 'ArrowUp':
      return { type: 'nudge', nodeId, dx: 0, dy: -step }
    case 'ArrowDown':
      return { type: 'nudge', nodeId, dx: 0, dy: step }
    case 'Enter':
      return { type: 'rename-begin', nodeId }
    case 'Delete':
    case 'Backspace':
      return { type: 'delete', target: { kind: 'node', id: nodeId } }
    default:
      return null
  }
}

/**
 * Turns a key pressed on a line's handle into what it does: Delete or Backspace removes the line. Space and Enter are
 * left to the button, which selects.
 *
 * @param key - A `KeyboardEvent.key`.
 * @param lineId - The line that has the focus.
 * @returns The action, or `null` for a key the handle leaves to the page.
 *
 * @example
 * ```ts
 * lineKeyAction('Delete', 'line-1') // => { type: 'delete', target: { kind: 'line', id: 'line-1' } }
 * ```
 */
export function lineKeyAction(key: string, lineId: string): GraphAction | null {
  return key === 'Delete' || key === 'Backspace'
    ? { type: 'delete', target: { kind: 'line', id: lineId } }
    : null
}

/**
 * Replaces a node.
 *
 * @param nodes - The nodes.
 * @param changed - The node with its new fields.
 * @returns The nodes with the one of that id replaced.
 */
function withNode(
  nodes: readonly GraphNode[],
  changed: GraphNode,
): readonly GraphNode[] {
  return nodes.map((node) => (node.id === changed.id ? changed : node))
}

/**
 * Gives a new node the lowest number its kind's name is free at: `Tone 3` when `Tone 1` and `Tone 2` stand.
 *
 * @param nodes - The nodes.
 * @param kind - The kind of the new node.
 * @returns The name.
 */
function freshNameFor(nodes: readonly GraphNode[], kind: NodeKind): string {
  const names = new Set(nodes.map((node) => node.name))
  let number = 1
  // Count up until a name is free
  while (names.has(`${KINDS[kind].baseName} ${String(number)}`)) {
    number += 1
  }
  return `${KINDS[kind].baseName} ${String(number)}`
}

/**
 * Starts a graph's step: whatever was joined last stops being "just joined", because something else is happening.
 *
 * @param state - The graph.
 * @returns The graph with the mark taken off.
 */
function moveOn(state: GraphState): GraphState {
  return state.joinedLineId === null ? state : { ...state, joinedLineId: null }
}

/**
 * Adds a node of a kind at the first free place, selects it and says so; with no free place it says that instead.
 *
 * @param state - The graph.
 * @param kind - The kind to add.
 * @returns The graph after.
 */
function addNode(state: GraphState, kind: NodeKind): GraphState {
  // A name being edited or a node being dragged has the reader's hands
  if (state.gesture.mode === 'renaming' || state.gesture.mode === 'moving') {
    return state
  }
  const place = freePlaceFor(kind, state.nodes)
  // The canvas is full
  if (place === null) {
    return {
      ...state,
      message:
        'There is no free place for another node. Delete one or move one first.',
    }
  }
  const node: GraphNode = {
    id: `node-${String(state.nextNodeNumber)}`,
    kind,
    name: freshNameFor(state.nodes, kind),
    ...place,
  }
  return {
    ...state,
    nodes: [...state.nodes, node],
    selection: { kind: 'node', id: node.id },
    nextNodeNumber: state.nextNodeNumber + 1,
    message: `Added ${node.name} at ${placeWords(node)}.`,
  }
}

/**
 * Selects a node or a line, or takes the selection off when it is already on it. A line being drawn by steps is
 * called off by a selection elsewhere.
 *
 * @param state - The graph.
 * @param target - The node or the line.
 * @returns The graph after.
 */
function select(state: GraphState, target: Selection): GraphState {
  // A name being edited keeps the reader's hands
  if (state.gesture.mode === 'renaming') {
    return state
  }
  const words = selectionWords(state, target)
  // A node or a line the graph does not have selects nothing
  if (words === null) {
    return state
  }
  const isChosen =
    state.selection?.kind === target.kind && state.selection.id === target.id
  return {
    ...state,
    selection: isChosen ? null : target,
    gesture:
      state.gesture.mode === 'drawing' ? { mode: 'none' } : state.gesture,
    joinedLineId: null,
    message: isChosen ? 'Selection cleared.' : `Selected ${words}.`,
  }
}

/**
 * Names what a selection is, for the live region.
 *
 * @param state - The graph.
 * @param target - The node or the line.
 * @returns The node's name, or `the line from …` for a line, or `null` for a node or a line the graph does not have.
 */
function selectionWords(state: GraphState, target: Selection): string | null {
  // A node is named by its name
  if (target.kind === 'node') {
    return nodeById(state.nodes, target.id)?.name ?? null
  }
  const line = state.lines.find((candidate) => candidate.id === target.id)
  return line === undefined ? null : `the line from ${lineWords(state, line)}`
}

/**
 * Handles a press on the empty canvas: it calls off a line drawn by steps, else takes the selection off.
 *
 * @param state - The graph.
 * @returns The graph after.
 */
function clear(state: GraphState): GraphState {
  // A line waiting for its second port is called off
  if (state.gesture.mode === 'drawing') {
    return {
      ...moveOn(state),
      gesture: { mode: 'none' },
      message: 'Cancelled. No line was drawn.',
    }
  }
  // Nothing selected and nothing drawn: nothing changes
  if (state.selection === null || state.gesture.mode !== 'none') {
    return state
  }
  return {
    ...moveOn(state),
    selection: null,
    message: 'Selection cleared.',
  }
}

/**
 * Names the edge of the canvas a step ran into.
 *
 * @param dx - The step along x.
 * @param dy - The step along y.
 * @returns `left`, `right`, `top` or `bottom`.
 */
function edgeOf(dx: number, dy: number): string {
  // A step along x runs into the left or the right edge
  if (dx !== 0) {
    return dx < 0 ? 'left' : 'right'
  }
  return dy < 0 ? 'top' : 'bottom'
}

/**
 * Moves a node by a step of the keyboard, keeping it on the canvas, and says where it stands now, or that it is at an
 * edge.
 *
 * @param state - The graph.
 * @param nodeId - The node.
 * @param dx - The step along x.
 * @param dy - The step along y.
 * @returns The graph after.
 */
function nudge(
  state: GraphState,
  nodeId: string,
  dx: number,
  dy: number,
): GraphState {
  const node = nodeById(state.nodes, nodeId)
  // A node the graph does not have, or a reader whose hands are on something else
  if (node === undefined || state.gesture.mode === 'renaming') {
    return state
  }
  const place = clampPosition(node.kind, { x: node.x + dx, y: node.y + dy })
  // The step was stopped by the edge of the canvas
  if (place.x === node.x && place.y === node.y) {
    return {
      ...moveOn(state),
      selection: { kind: 'node', id: node.id },
      message: `${node.name} is at the ${edgeOf(dx, dy)} edge of the canvas.`,
    }
  }
  return {
    ...moveOn(state),
    nodes: withNode(state.nodes, { ...node, ...place }),
    selection: { kind: 'node', id: node.id },
    message: `Moved ${node.name} to ${placeWords(place)}.`,
  }
}

/**
 * Starts a gesture on a node: the node is selected, the gesture begins and the graph says so. Only a reader in the
 * middle of nothing begins one.
 *
 * @param state - The graph.
 * @param nodeId - The node.
 * @param start - Gives the gesture and the sentence for the node.
 * @returns The graph after: the same object when the node is gone or the reader is busy.
 */
function beginOnNode(
  state: GraphState,
  nodeId: string,
  start: (node: GraphNode) => { gesture: Gesture; message: string },
): GraphState {
  const node = nodeById(state.nodes, nodeId)
  // Nothing to start on, or the reader is in the middle of something else
  if (node === undefined || state.gesture.mode !== 'none') {
    return state
  }
  return {
    ...moveOn(state),
    ...start(node),
    selection: { kind: 'node', id: nodeId },
  }
}

/**
 * Begins a pointer drag of a node: the node is selected, and the place it was taken from is kept for Escape.
 *
 * @param state - The graph.
 * @param nodeId - The node.
 * @returns The graph after.
 */
function dragBegin(state: GraphState, nodeId: string): GraphState {
  return beginOnNode(state, nodeId, (node) => ({
    gesture: { mode: 'moving', nodeId, origin: { x: node.x, y: node.y } },
    message: `Dragging ${node.name}.`,
  }))
}

/**
 * Carries the node being dragged to the place the pointer has taken it to. The lines follow because they are drawn
 * from the nodes' places.
 *
 * @param state - The graph.
 * @param nodeId - The node.
 * @param position - Where the node's top left corner would be.
 * @returns The graph after.
 */
function dragTo(
  state: GraphState,
  nodeId: string,
  position: Point,
): GraphState {
  const node = nodeById(state.nodes, nodeId)
  // Only the node that is being dragged moves
  if (
    node === undefined ||
    state.gesture.mode !== 'moving' ||
    state.gesture.nodeId !== nodeId
  ) {
    return state
  }
  return {
    ...state,
    nodes: withNode(state.nodes, {
      ...node,
      ...clampPosition(node.kind, position),
    }),
  }
}

/**
 * Ends the pointer drag of a node where it was released, and says where the node stands.
 *
 * @param state - The graph.
 * @returns The graph after.
 */
function dragEnd(state: GraphState): GraphState {
  const { gesture } = state
  // No node is being dragged
  if (gesture.mode !== 'moving') {
    return state
  }
  const node = nodeById(state.nodes, gesture.nodeId)
  return {
    ...state,
    gesture: { mode: 'none' },
    message:
      node === undefined
        ? 'Dropped.'
        : `Moved ${node.name} to ${placeWords(node)}.`,
  }
}

/**
 * Adds the line a verdict allows: it runs from the output to the input, it is selected, and it is the line joined last.
 *
 * @param state - The graph.
 * @param output - The output port.
 * @param input - The input port.
 * @returns The graph after.
 */
function join(state: GraphState, output: PortRef, input: PortRef): GraphState {
  const line: GraphLine = {
    id: `line-${String(state.nextLineNumber)}`,
    from: output,
    to: input,
  }
  return {
    ...state,
    lines: [...state.lines, line],
    selection: { kind: 'line', id: line.id },
    gesture: { mode: 'none' },
    joinedLineId: line.id,
    nextLineNumber: state.nextLineNumber + 1,
    message: `Joined ${lineWords(state, line)}.`,
  }
}

/**
 * Tries to join the port a line was started at with another port: the line is added when the rules allow it, and the
 * reason is said when they do not. A line drawn by steps stays open after a refusal, so that another port can be tried;
 * a line dragged by a pointer ends where it was dropped.
 *
 * @param state - The graph, with a line being drawn.
 * @param from - The port the line started at.
 * @param to - The port the reader chose.
 * @returns The graph after.
 */
function tryJoin(state: GraphState, from: PortRef, to: PortRef): GraphState {
  const verdict = judgeLine(state, from, to)
  // The rules allow it
  if (verdict.ok) {
    return join(state, verdict.output, verdict.input)
  }
  const isByPointer =
    state.gesture.mode === 'drawing' && state.gesture.by === 'pointer'
  return {
    ...state,
    gesture: isByPointer ? { mode: 'none' } : state.gesture,
    message: `Refused. ${verdict.reason}`,
  }
}

/**
 * Begins a line at a port, by steps or by a pointer, unless the port cannot start one: an input that has a line is
 * told to have it deleted first.
 *
 * @param state - The graph.
 * @param port - The port.
 * @param by - How the line is drawn.
 * @param pointer - Where the pointer is, for a line drawn by a pointer.
 * @returns The graph after.
 */
function beginLine(
  state: GraphState,
  port: PortRef,
  by: 'pointer' | 'steps',
  pointer: Point | null,
): GraphState {
  const refusal: Refusal | null = startRefusalOf(state, port)
  // An input that has a line cannot start another
  if (refusal !== null) {
    return { ...moveOn(state), message: `Refused. ${refusal.reason}` }
  }
  const name = portName(state.nodes, port)
  return {
    ...moveOn(state),
    gesture: { mode: 'drawing', from: port, by, pointer, aimed: null },
    message:
      by === 'pointer'
        ? `Drawing a line from ${name}. Drop it on a port to join, or press Escape to cancel.`
        : `Line started at ${name}. Choose another port with Enter, a click or a tap, or press Escape to cancel.`,
  }
}

/**
 * Handles the Enter key, a click or a tap on a port: it starts a line there, or, when a line was started at another
 * port, tries to join the two.
 *
 * @param state - The graph.
 * @param port - The port.
 * @returns The graph after.
 */
function activatePort(state: GraphState, port: PortRef): GraphState {
  const { gesture } = state
  // A node being dragged or a name being edited has the reader's hands
  if (gesture.mode === 'moving' || gesture.mode === 'renaming') {
    return state
  }
  // A line is waiting for its second port
  if (gesture.mode === 'drawing') {
    return tryJoin(moveOn(state), gesture.from, port)
  }
  return beginLine(state, port, 'steps', null)
}

/**
 * Aims the line being drawn by a pointer at the port under the pointer, and says whether that port takes it.
 *
 * @param state - The graph.
 * @param pointer - The pointer's place on the canvas.
 * @returns The graph after: the same object when no line is drawn by a pointer.
 */
function drawAim(state: GraphState, pointer: Point): GraphState {
  const { gesture } = state
  // Only a line drawn by a pointer follows it
  if (gesture.mode !== 'drawing' || gesture.by !== 'pointer') {
    return state
  }
  const over = portAt(state.nodes, pointer)
  const aimed = over !== null && isSamePort(over, gesture.from) ? null : over
  const hasChanged =
    (aimed === null) !== (gesture.aimed === null) ||
    (aimed !== null &&
      gesture.aimed !== null &&
      !isSamePort(aimed, gesture.aimed))
  return {
    ...state,
    gesture: { ...gesture, pointer, aimed },
    // The sentence is said again only when the port under the pointer changes
    message: hasChanged ? aimWords(state, gesture.from, aimed) : state.message,
  }
}

/**
 * Says what the line being drawn does now: where it is aimed, and whether that port takes it.
 *
 * @param state - The graph.
 * @param from - The port the line started at.
 * @param aimed - The port under the pointer, or `null` over none.
 * @returns The sentence for the live region.
 */
function aimWords(
  state: GraphState,
  from: PortRef,
  aimed: PortRef | null,
): string {
  // Over no port: the line only follows the pointer
  if (aimed === null) {
    return `Drawing a line from ${portName(state.nodes, from)}.`
  }
  const verdict = judgeLine(state, from, aimed)
  return verdict.ok
    ? `Drop target: ${portName(state.nodes, aimed)}. Release to join.`
    : `Refused: ${verdict.reason}`
}

/**
 * Ends a line drawn by a pointer where it was released: it joins the port under the pointer when the rules allow it, and
 * otherwise says why not, or that it was dropped on the empty canvas.
 *
 * @param state - The graph.
 * @param pointer - The pointer's place on the canvas.
 * @returns The graph after.
 */
function drawEnd(state: GraphState, pointer: Point): GraphState {
  const { gesture } = state
  // Only a line drawn by a pointer ends with a release
  if (gesture.mode !== 'drawing' || gesture.by !== 'pointer') {
    return state
  }
  const over = portAt(state.nodes, pointer)
  // Released over no port
  if (over === null) {
    return {
      ...state,
      gesture: { mode: 'none' },
      message: 'Dropped on the empty canvas. No line was drawn.',
    }
  }
  return tryJoin(state, gesture.from, over)
}

/**
 * Notes which port the keyboard's focus is on while a line waits for its second port, so that the page can name the
 * port's state. It says nothing aloud: the port's own name already tells a screen reader.
 *
 * @param state - The graph.
 * @param port - The port that took the focus.
 * @returns The graph after.
 */
function aimPort(state: GraphState, port: PortRef): GraphState {
  const { gesture } = state
  // Only a line drawn by steps follows the focus
  if (gesture.mode !== 'drawing' || gesture.by !== 'steps') {
    return state
  }
  return {
    ...state,
    gesture: {
      ...gesture,
      aimed: isSamePort(gesture.from, port) ? null : port,
    },
  }
}

/**
 * Deletes a node with its lines, or a line, and says what went.
 *
 * @param state - The graph.
 * @param target - The node or the line.
 * @returns The graph after: the same object when the graph has no such node or line.
 */
function remove(state: GraphState, target: Selection): GraphState {
  // A name being edited keeps the reader's hands
  if (state.gesture.mode === 'renaming') {
    return state
  }
  // A line goes alone
  if (target.kind === 'line') {
    const line = state.lines.find((candidate) => candidate.id === target.id)
    // A line the graph does not have
    if (line === undefined) {
      return state
    }
    return {
      ...moveOn(state),
      lines: state.lines.filter((candidate) => candidate.id !== line.id),
      selection: null,
      message: `Deleted the line from ${lineWords(state, line)}.`,
    }
  }
  const node = nodeById(state.nodes, target.id)
  // A node the graph does not have
  if (node === undefined) {
    return state
  }
  const lost = state.lines.filter(
    (line) => line.from.nodeId === node.id || line.to.nodeId === node.id,
  )
  return {
    ...moveOn(state),
    nodes: state.nodes.filter((candidate) => candidate.id !== node.id),
    lines: state.lines.filter((line) => !lost.includes(line)),
    selection: null,
    gesture: { mode: 'none' },
    message:
      lost.length === 0
        ? `Deleted ${node.name}.`
        : `Deleted ${node.name} and its ${countWords(lost.length, 'line')}.`,
  }
}

/**
 * Starts editing a node's name.
 *
 * @param state - The graph.
 * @param nodeId - The node.
 * @returns The graph after.
 */
function renameBegin(state: GraphState, nodeId: string): GraphState {
  return beginOnNode(state, nodeId, (node) => ({
    gesture: { mode: 'renaming', nodeId },
    message: `Renaming ${node.name}. Type a name and press Enter, or Escape to cancel.`,
  }))
}

/**
 * Finishes editing a node's name: the name is kept when it is not empty, not too long and not another node's.
 *
 * @param state - The graph.
 * @param name - What the field holds.
 * @returns The graph after: still renaming, with the reason, when the name is refused.
 */
function renameCommit(state: GraphState, name: string): GraphState {
  const { gesture } = state
  // No name is being edited
  if (gesture.mode !== 'renaming') {
    return state
  }
  const node = nodeById(state.nodes, gesture.nodeId)
  const trimmed = name.trim()
  // The node is gone: nothing to rename
  if (node === undefined) {
    return { ...state, gesture: { mode: 'none' } }
  }
  // A node needs a name to be told apart by
  if (trimmed === '') {
    return { ...state, message: 'Refused. A node needs a name.' }
  }
  // A name too long for the node's title
  if (trimmed.length > NAME_LENGTH_MAX) {
    return {
      ...state,
      message: `Refused. A name holds at most ${String(NAME_LENGTH_MAX)} letters.`,
    }
  }
  const isTaken = state.nodes.some(
    (other) =>
      other.id !== node.id &&
      other.name.toLowerCase() === trimmed.toLowerCase(),
  )
  // Two nodes with one name could not be told apart by a screen reader
  if (isTaken) {
    return {
      ...state,
      message: `Refused. Another node is already called ${trimmed}.`,
    }
  }
  return {
    ...state,
    nodes: withNode(state.nodes, { ...node, name: trimmed }),
    gesture: { mode: 'none' },
    message:
      trimmed === node.name
        ? `${node.name} keeps its name.`
        : `Renamed ${node.name} to ${trimmed}.`,
  }
}

/**
 * Calls off a name being edited, which keeps its old name.
 *
 * @param state - The graph.
 * @returns The graph after.
 */
function renameCancel(state: GraphState): GraphState {
  const { gesture } = state
  // No name is being edited
  if (gesture.mode !== 'renaming') {
    return state
  }
  const node = nodeById(state.nodes, gesture.nodeId)
  return {
    ...state,
    gesture: { mode: 'none' },
    message: `Cancelled. ${node?.name ?? 'The node'} keeps its name.`,
  }
}

/**
 * Handles Escape: a node being dragged goes back to where it was taken from, and a line being drawn is called off.
 *
 * @param state - The graph.
 * @returns The graph after: the same object when nothing is in progress.
 */
function cancel(state: GraphState): GraphState {
  const { gesture } = state
  // A node being dragged goes back
  if (gesture.mode === 'moving') {
    const node = nodeById(state.nodes, gesture.nodeId)
    return {
      ...state,
      nodes:
        node === undefined
          ? state.nodes
          : withNode(state.nodes, { ...node, ...gesture.origin }),
      gesture: { mode: 'none' },
      message: `Cancelled. ${node?.name ?? 'The node'} is back at ${placeWords(gesture.origin)}.`,
    }
  }
  // A line being drawn is called off
  if (gesture.mode === 'drawing') {
    return {
      ...state,
      gesture: { mode: 'none' },
      message: 'Cancelled. No line was drawn.',
    }
  }
  return state
}

/**
 * Works out the graph after something happened to it. It is the one place that knows the rules: the specimen's
 * components dispatch what the reader did, and draw the state it returns, with its message in the live region.
 *
 * The specimen passes it to `useReducer`.
 *
 * @param state - The graph before.
 * @param action - Something the reader did: add, select, move, draw, delete, rename or cancel.
 * @returns The graph after: the same object when the action changes nothing.
 *
 * @example
 * ```ts
 * graphReducer(initialGraphState(), { type: 'add-node', kind: 'tone' }).nodes.length // => 5
 * ```
 */
export function graphReducer(
  state: GraphState,
  action: GraphAction,
): GraphState {
  // One case for each thing that can happen to the graph
  switch (action.type) {
    case 'add-node':
      return addNode(moveOn(state), action.kind)
    case 'select':
      return select(state, action.target)
    case 'clear':
      return clear(state)
    case 'nudge':
      return nudge(state, action.nodeId, action.dx, action.dy)
    case 'drag-begin':
      return dragBegin(state, action.nodeId)
    case 'drag-to':
      return dragTo(state, action.nodeId, action.position)
    case 'drag-end':
      return dragEnd(state)
    case 'port':
      return activatePort(state, action.port)
    case 'draw-begin':
      return beginLine(state, action.port, 'pointer', action.pointer)
    case 'draw-aim':
      return drawAim(state, action.pointer)
    case 'draw-end':
      return drawEnd(state, action.pointer)
    case 'aim-port':
      return aimPort(state, action.port)
    case 'delete':
      return remove(state, action.target)
    case 'rename-begin':
      return renameBegin(state, action.nodeId)
    case 'rename-commit':
      return renameCommit(state, action.name)
    case 'rename-cancel':
      return renameCancel(state)
    case 'cancel':
      return cancel(state)
  }
}

/**
 * Tells whether the graph is in the middle of something that Escape calls off: a node being dragged, a line being
 * drawn or a name being edited. While it is, the stage's frame must not read Escape as "leave the specimen".
 *
 * @param state - The graph.
 * @returns Whether a gesture is in progress.
 *
 * @example
 * ```ts
 * isInProgress(initialGraphState()) // => false
 * ```
 */
export function isInProgress(state: GraphState): boolean {
  return state.gesture.mode !== 'none'
}
