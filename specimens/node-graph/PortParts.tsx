import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  INPUT_BUTTON_CLASS,
  INPUT_ROW_CLASS,
  OUTPUT_BUTTON_CLASS,
  OUTPUT_ROW_CLASS,
  PORT_BUTTON_CLASS,
  PORT_DOT_CLASS,
  PORT_NAME_CLASS,
  PORT_ROW_CLASS,
  PORT_WORD_CLASS,
} from './class-names.ts'
import { PORT_HINT_ID } from './graph-dom.ts'
import type { GraphHandlers } from './graph-handlers.ts'
import { PORT_WORDS, portLabelOf, portStatusOf } from './graph-model.ts'
import type { GraphState, PortStatus } from './graph-model.ts'
import type { GraphNode, PortSpec } from './graph-types.ts'

/** What {@link PortDot} draws. */
interface PortDotProps {
  /** How the port looks: free, joined, the start of a line, a target and the rest. */
  readonly status: PortStatus
}

/**
 * The dot of a port: a small circle whose look is chosen by the port's status. The real port and the samples of the
 * state key both draw it, so that a sample cannot drift from the port it names.
 *
 * @param props - The port's status.
 * @returns The dot, hidden from assistive technology: the button around it carries the port's name.
 *
 * @example
 * ```tsx
 * <PortDot status="joined" />
 * ```
 */
export function PortDot({ status }: PortDotProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={PORT_DOT_CLASS[status]}
      data-port-dot={status}
    />
  )
}

/** What {@link PortRow} draws. */
interface PortRowProps {
  readonly state: GraphState
  readonly node: GraphNode
  /** The port this row holds. */
  readonly port: PortSpec
  readonly handlers: GraphHandlers
}

/**
 * One row of a node: a port's name and its status word, with the port's button on the node's edge. The words stand
 * to the right of an input and to the left of an output. The button is a 44 px square over the edge, its name says
 * the node, the port and how it stands, and a press on it starts a line, joins the line that was started, or (when a
 * pointer drags from it) draws a line to another port.
 *
 * {@link GraphNodeView} draws one for each port of its node.
 *
 * @param props - The graph, the node, the port and the handlers.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <PortRow handlers={handlers} node={node} port={port} state={state} />
 * ```
 */
export function PortRow({
  state,
  node,
  port,
  handlers,
}: PortRowProps): ReactElement {
  const ref = { nodeId: node.id, portId: port.id }
  const status = portStatusOf(state, ref)
  const isInput = port.side === 'input'
  return (
    <div
      className={`${PORT_ROW_CLASS} ${isInput ? INPUT_ROW_CLASS : OUTPUT_ROW_CLASS}`}
    >
      <span className="flex flex-col">
        <span className={PORT_NAME_CLASS}>{port.name}</span>
        <span className={PORT_WORD_CLASS[status]} data-port-word={status}>
          {PORT_WORDS[status]}
        </span>
      </span>
      <Button
        aria-describedby={PORT_HINT_ID}
        aria-label={portLabelOf(state, ref)}
        className={`${PORT_BUTTON_CLASS} ${isInput ? INPUT_BUTTON_CLASS : OUTPUT_BUTTON_CLASS}`}
        data-port={`${node.id}:${port.id}`}
        data-status={status}
        onClick={() => {
          handlers.onPortClick(ref)
        }}
        onFocus={() => {
          handlers.onPortFocus(ref)
        }}
        {...handlers.pointerOfPort(ref)}
      >
        <PortDot status={status} />
      </Button>
    </div>
  )
}
