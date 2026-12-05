import type { KeyboardEvent } from 'react'

import type { GraphLine, GraphNode, PortRef } from './graph-types.ts'
import type { PointerProps } from './use-graph-pointer.ts'

/**
 * What the specimen hands each node, port and line to react with: the pointer handlers of the drag, and what a click, a
 * key press, a focus and a finished name do. One object, so that the components under the canvas take a single prop for
 * all of it.
 */
export interface GraphHandlers {
  /** Gives the pointer handlers of a node's title. */
  readonly pointerOfNode: (node: GraphNode) => PointerProps
  /** Gives the pointer handlers of a port. */
  readonly pointerOfPort: (port: PortRef) => PointerProps
  /** A click, a tap, or Space on a node's title: select it. */
  readonly onNodeClick: (node: GraphNode) => void
  /** A key press on a node's title: an arrow moves it, Enter renames it, Delete removes it. */
  readonly onNodeKeyDown: (
    event: KeyboardEvent<HTMLElement>,
    node: GraphNode,
  ) => void
  /** A click, a tap, or Enter on a port: start a line there, or join the line that was started. */
  readonly onPortClick: (port: PortRef) => void
  /** The focus arriving on a port: while a line waits, that port is the one it is aimed at. */
  readonly onPortFocus: (port: PortRef) => void
  /** A click, a tap, or Space on a line's handle: select it. */
  readonly onLineClick: (line: GraphLine) => void
  /** A key press on a line's handle: Delete removes it. */
  readonly onLineKeyDown: (
    event: KeyboardEvent<HTMLElement>,
    line: GraphLine,
  ) => void
  /** The name field's Enter, or its blur: keep this name. A name finished with Enter gives the focus back to the node's title. */
  readonly onNameCommit: (name: string, returnsFocus: boolean) => void
  /** The name field's Escape: keep the old name. */
  readonly onNameCancel: () => void
}
