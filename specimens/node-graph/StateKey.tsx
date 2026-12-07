import { memo } from 'react'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_HEADER_CLASS,
  PINNED_NODE_CLASS,
  PINNED_PORT_HOVER_CLASS,
  PINNED_TOOL_DISABLED_CLASS,
  PORT_WORD_CLASS,
  SAMPLE_EMPTY_CLASS,
  SAMPLE_HEADER_BASE_CLASS,
  SAMPLE_LINE_CLASS,
  SAMPLE_NODE_BASE_CLASS,
  SAMPLE_RUBBER_CLASS,
} from './class-names.ts'
import { NODE_STATUS_WORDS, PORT_WORDS } from './graph-model.ts'
import type { NodeStatus, PortStatus } from './graph-model.ts'
import { NodeTitle } from './NodeView.tsx'
import { PortDot } from './PortParts.tsx'

/** What {@link SampleNode} draws. */
interface SampleNodeProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The node's status, pinned: a key of {@link PINNED_NODE_CLASS}. */
  readonly status: NodeStatus
  /** The title row's state, pinned: a key of {@link PINNED_HEADER_CLASS}. */
  readonly header: keyof typeof PINNED_HEADER_CLASS
}

/**
 * A node pinned in one state, for the state key: the same title as a real node, with the state held on by plain
 * classes instead of by the pointer, the keyboard or the graph.
 *
 * @param props - The sample's id, the node's status and the title row's state.
 * @returns The sample node.
 */
function SampleNode({ id, status, header }: SampleNodeProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_NODE_BASE_CLASS} ${PINNED_NODE_CLASS[status]}`}
      data-sample={id}
    >
      <div
        className={`${SAMPLE_HEADER_BASE_CLASS} ${PINNED_HEADER_CLASS[header]}`}
        data-sample-header={id}
      >
        <NodeTitle name="Mix 1" word={NODE_STATUS_WORDS[status] ?? 'Mixer'} />
      </div>
    </div>
  )
}

/** What {@link SamplePort} draws. */
interface SamplePortProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The port's status, which sets its dot and its word. */
  readonly status: PortStatus
}

/**
 * A port in one status, for the state key: its dot and its word, drawn from the same classes as a real port.
 *
 * @param props - The sample's id and the port's status.
 * @returns The sample port.
 */
function SamplePort({ id, status }: SamplePortProps): ReactElement {
  return (
    <div className="flex items-center gap-2" data-sample={id}>
      <PortDot status={status} />
      <span className={`text-xs ${PORT_WORD_CLASS[status]}`}>
        {PORT_WORDS[status]}
      </span>
    </div>
  )
}

/**
 * The states of the graph, named. The canvas above shows each of them as it is used; here each is held still beside
 * its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Nobody is touching anything: nodes stand still, free ports are hollow, and the status line says Idle.',
    sample: <SampleNode header="rest" id="idle" status="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      "The pointer is over a node's title or a port: the title's surface and the port's ring get lighter. A touch screen has no hover.",
    sample: (
      <div className="flex items-center gap-3">
        <SampleNode header="hover" id="hover" status="rest" />
        <span
          aria-hidden="true"
          className={PINNED_PORT_HOVER_CLASS}
          data-sample="hover-port"
        />
      </div>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      "The keyboard is on a node, a port or a line's handle: a white outline stands off its edge.",
    sample: <SampleNode header="focus" id="focus" status="rest" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      "A mouse button or a finger is down on a node's title or a port: the title turns darker.",
    sample: <SampleNode header="press" id="press" status="rest" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'A node has a white ring and says Selected under its name. A selected line has a thick white stroke and a filled diamond.',
    sample: <SampleNode header="rest" id="selected" status="selected" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'Rename and Delete cannot act while nothing is selected: they are dimmed, and Tab skips them.',
    sample: (
      <div
        className={`${QUIET_BUTTON_CLASS} ${PINNED_TOOL_DISABLED_CLASS}`}
        data-sample="disabled"
      >
        Delete
      </div>
    ),
  },
  {
    id: 'dragging-a-node',
    name: 'Dragging a node',
    description:
      'The node taken by a pointer is dimmed, has a deep shadow and says Dragging; its lines follow it. Escape puts it back.',
    sample: <SampleNode header="rest" id="dragging-a-node" status="moving" />,
  },
  {
    id: 'drawing-a-line',
    name: 'Drawing a line',
    description:
      'A line is on its way from a port with a white ring that says Start. A dashed curve follows the pointer, and every other port says Can join or Cannot join.',
    sample: (
      <div className="flex items-center gap-1" data-sample="drawing-a-line">
        <PortDot status="start" />
        <span className={SAMPLE_RUBBER_CLASS} />
        <span className={`text-xs ${PORT_WORD_CLASS.start}`}>Start</span>
      </div>
    ),
  },
  {
    id: 'valid-drop-target',
    name: 'Valid drop target',
    description:
      'The port under the line takes it: a green ring and the words Drop here. Letting go joins the two ports.',
    sample: <SamplePort id="valid-drop-target" status="target" />,
  },
  {
    id: 'refused-drop-target',
    name: 'Refused drop target',
    description:
      'The port under the line refuses it: a dashed red ring and the word Refused. The status line says why: the port is itself, the same kind, already taken, or the line would loop.',
    sample: <SamplePort id="refused-drop-target" status="refused" />,
  },
  {
    id: 'connected',
    name: 'Connected',
    description:
      'Two ports are joined by a line: both dots are filled, the new line is thick and green until the next step, and the status line says Connected.',
    sample: (
      <div className="flex items-center gap-1" data-sample="connected">
        <PortDot status="joined" />
        <span className={SAMPLE_LINE_CLASS} />
        <PortDot status="joined" />
      </div>
    ),
  },
  {
    id: 'empty-graph',
    name: 'Empty graph',
    description:
      'With no node left the canvas says so in a dashed box, and the Add buttons are the way on.',
    sample: (
      <p className={SAMPLE_EMPTY_CLASS} data-sample="empty-graph">
        No nodes yet.
      </p>
    ),
  },
]

/**
 * The key of the graph's states: a list with a pinned sample of each state beside its name and a sentence. The
 * canvas above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a drag re-renders the canvas on every pointer move and
 * leaves the key alone. The specimen draws it under the canvas.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the graph, held still and named. Use the canvas above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
