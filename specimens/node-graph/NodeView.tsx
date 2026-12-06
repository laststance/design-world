import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  GRIP_CLASS,
  NODE_CLASS,
  NODE_HEADER_CLASS,
  NODE_NAME_CLASS,
  NODE_TITLE_CLASS,
  NODE_WORD_CLASS,
} from './class-names.ts'
import { NODE_HINT_ID } from './graph-dom.ts'
import type { GraphHandlers } from './graph-handlers.ts'
import { NODE_STATUS_WORDS, nodeStatusOf } from './graph-model.ts'
import type { GraphState, NodeStatus } from './graph-model.ts'
import { KINDS } from './graph-types.ts'
import type { GraphNode } from './graph-types.ts'
import { NameField } from './NameField.tsx'
import { PortRow } from './PortParts.tsx'

/** The six dots of a grip, as the column and row each one stands in. */
const GRIP_DOTS = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3'] as const

/**
 * The grip of a node's title: six dots, decoration for the eye. The whole title row drags the node.
 *
 * @returns The grip.
 */
function Grip(): ReactElement {
  return (
    <span aria-hidden="true" className={GRIP_CLASS}>
      {GRIP_DOTS.map((dot) => (
        <span className="size-1 rounded-full bg-current" key={dot} />
      ))}
    </span>
  )
}

/** What {@link NodeTitle} draws. */
interface NodeTitleProps {
  readonly name: string
  /** The word under the name: the node's kind, or what is happening to it. */
  readonly word: string
}

/**
 * The inside of a node's title row: its grip, its name and the word under it. The real node, and the samples of the
 * state key, both draw it, so that a sample cannot drift from the node it names.
 *
 * The two words are separated by a space of their own, so that the button's name, which is made of its text, reads
 * `Mix 1 Mixer` and holds the visible text whole.
 *
 * @param props - The node's name and the word under it.
 * @returns The title's content.
 *
 * @example
 * ```tsx
 * <NodeTitle name="Mix 1" word="Mixer" />
 * ```
 */
export function NodeTitle({ name, word }: NodeTitleProps): ReactElement {
  return (
    <>
      <Grip />
      <span className={NODE_TITLE_CLASS}>
        <span className={NODE_NAME_CLASS}>{name}</span>{' '}
        <span className={NODE_WORD_CLASS}>{word}</span>
      </span>
    </>
  )
}

/**
 * Gives the word under a node's name: what is happening to it, or its kind at rest.
 *
 * @param status - The node's status.
 * @param node - The node.
 * @returns The word.
 */
function wordOf(status: NodeStatus, node: GraphNode): string {
  return NODE_STATUS_WORDS[status] ?? KINDS[node.kind].word
}

/** What {@link GraphNodeView} draws. */
interface GraphNodeViewProps {
  readonly state: GraphState
  readonly node: GraphNode
  /** Whether the node is where the reader's work starts when the stage lets them into the specimen. */
  readonly isStart: boolean
  readonly handlers: GraphHandlers
}

/**
 * One node of the graph: a box at its own place with a title row and a row for each of its ports. The title is a
 * button: a pointer drags the node by it, a click or Space selects it, the arrow keys move it, Enter renames it and
 * Delete removes it. While its name is edited a field takes the title's place.
 *
 * The canvas draws one for each node of the graph.
 *
 * @param props - The graph, the node, whether it is the start, and the handlers.
 * @returns The node.
 *
 * @example
 * ```tsx
 * <GraphNodeView handlers={handlers} isStart={false} node={node} state={state} />
 * ```
 */
export function GraphNodeView({
  state,
  node,
  isStart,
  handlers,
}: GraphNodeViewProps): ReactElement {
  const status = nodeStatusOf(state, node)
  const isRenaming =
    state.gesture.mode === 'renaming' && state.gesture.nodeId === node.id
  return (
    <div
      className={NODE_CLASS}
      data-node-id={node.id}
      data-status={status}
      style={{ left: node.x, top: node.y }}
    >
      {isRenaming ? (
        <NameField handlers={handlers} node={node} />
      ) : (
        <Button
          aria-describedby={NODE_HINT_ID}
          aria-pressed={status !== 'rest'}
          className={NODE_HEADER_CLASS}
          data-node-handle={node.id}
          data-specimen-start={isStart ? '' : undefined}
          onClick={() => {
            handlers.onNodeClick(node)
          }}
          // A node that the keyboard reaches is brought wholly into the sideways scroller: a browser leaves it where it
          // is when most of it shows, so on a phone the focus ring of a node at the edge would be cut off. A press or
          // a tap focuses the node too, and must not slide the canvas under the pointer: only a focus that shows a
          // focus ring (`:focus-visible`) is the keyboard's
          onFocus={(event) => {
            // A focus that arrived by a pointer leaves the canvas where it is
            if (!event.currentTarget.matches(':focus-visible')) {
              return
            }
            event.currentTarget.scrollIntoView({
              block: 'nearest',
              inline: 'nearest',
            })
          }}
          onKeyDown={(event) => {
            handlers.onNodeKeyDown(event, node)
          }}
          {...handlers.pointerOfNode(node)}
        >
          <NodeTitle name={node.name} word={wordOf(status, node)} />
        </Button>
      )}
      {KINDS[node.kind].ports.map((port) => (
        <PortRow
          handlers={handlers}
          key={port.id}
          node={node}
          port={port}
          state={state}
        />
      ))}
    </div>
  )
}
