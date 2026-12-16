import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  CANVAS_CLASS,
  CANVAS_SCROLLER_CLASS,
  EMPTY_CANVAS_CLASS,
} from './class-names.ts'
import { focusTarget } from './graph-dom.ts'
import type { GraphHandlers } from './graph-handlers.ts'
import {
  focusAfterDelete,
  graphReducer,
  initialGraphState,
  isInProgress,
  lineKeyAction,
  nodeKeyAction,
  PHASE_NAMES,
  phaseOf,
  START_NODE_ID,
} from './graph-model.ts'
import type { GraphAction } from './graph-model.ts'
import type { FocusTarget } from './graph-types.ts'
import { GraphHeader, GraphStatus } from './GraphHeader.tsx'
import { GraphToolbar } from './GraphToolbar.tsx'
import { LineHandle, LineLayer } from './LineParts.tsx'
import { GraphNodeView } from './NodeView.tsx'
import { StateKey } from './StateKey.tsx'
import { useGraphPointer } from './use-graph-pointer.ts'

/**
 * Tells whether a key press is the repeat of a key held down that must act once: renaming and deleting happen once
 * per press, while an arrow held down keeps moving the node.
 *
 * @param event - The key press.
 * @returns Whether to ignore it.
 */
function isRepeatToIgnore(event: KeyboardEvent<HTMLElement>): boolean {
  return event.repeat && !event.key.startsWith('Arrow')
}

/**
 * Node graph, Canvas: a canvas of nodes in a fake application, joined by lines. A node moves by mouse, by finger (by
 * its title) and by keyboard (the arrows), and is selected, renamed and deleted. A line is drawn by dragging from one
 * port to another with a mouse or a finger, or by Enter, a click or a tap on one port and then another; it is selected
 * and deleted by its handle. A line the rules refuse (a port to itself, an output to an output, a second line into an
 * input, a loop) is refused with the reason said in a live region. The lines follow their nodes, a key under the
 * canvas names each state, and the canvas scrolls sideways on a phone.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `node-graph--canvas`. The state a
 * specimen starts in makes no difference to a graph, so it takes no props.
 *
 * @returns The fake application with its canvas.
 *
 * @example
 * ```tsx
 * <Canvas />
 * ```
 */
export default function Canvas(): ReactElement {
  const [state, dispatch] = useReducer(
    graphReducer,
    undefined,
    initialGraphState,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const pointer = useGraphPointer({
    scrollerRef,
    canvasRef,
    rootRef,
    dispatch,
    isFree: state.gesture.mode === 'none',
    isCancellable:
      state.gesture.mode === 'moving' || state.gesture.mode === 'drawing',
  })

  // A step that adds, removes or renames an element has its render done before the focus goes to the place it names
  const act = (action: GraphAction, focus: FocusTarget | null = null): void => {
    flushSync(() => {
      dispatch(action)
    })
    focusTarget(rootRef.current, focus)
  }

  const takeKey = (
    event: KeyboardEvent<HTMLElement>,
    action: GraphAction | null,
  ): void => {
    // A key the node or the handle does not take stays the page's (Tab moves on, Escape leaves the stage)
    if (action === null) {
      return
    }
    event.preventDefault()
    // Renaming and deleting happen once per press, however long the key is held
    if (isRepeatToIgnore(event)) {
      return
    }
    act(
      action,
      action.type === 'delete' ? focusAfterDelete(state, action.target) : null,
    )
  }

  const handlers: GraphHandlers = {
    pointerOfNode: pointer.propsOfNode,
    pointerOfPort: pointer.propsOfPort,
    onNodeClick: (node) => {
      // The click a browser sends at the end of a drag is no click of the reader's
      if (!pointer.consumeDrag()) {
        dispatch({ type: 'select', target: { kind: 'node', id: node.id } })
      }
    },
    onNodeKeyDown: (event, node) => {
      takeKey(event, nodeKeyAction(event.key, event.shiftKey, node.id))
    },
    onPortClick: (port) => {
      // The click a browser sends at the end of a drag is no click of the reader's
      if (!pointer.consumeDrag()) {
        dispatch({ type: 'port', port })
      }
    },
    onPortFocus: (port) => {
      dispatch({ type: 'aim-port', port })
    },
    onLineClick: (line) => {
      dispatch({ type: 'select', target: { kind: 'line', id: line.id } })
    },
    onLineKeyDown: (event, line) => {
      takeKey(event, lineKeyAction(event.key, line.id))
    },
    onNameCommit: (name, returnsFocus) => {
      // A name left by a blur has no focus to give back, and renders in the normal way
      if (!returnsFocus || state.gesture.mode !== 'renaming') {
        dispatch({ type: 'rename-commit', name })
        return
      }
      act(
        { type: 'rename-commit', name },
        { type: 'node', nodeId: state.gesture.nodeId },
      )
    },
    onNameCancel: () => {
      act(
        { type: 'rename-cancel' },
        state.gesture.mode === 'renaming'
          ? { type: 'node', nodeId: state.gesture.nodeId }
          : null,
      )
    },
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <GraphHeader />
        <GraphToolbar
          onAdd={(kind) => {
            act(
              { type: 'add-node', kind },
              { type: 'node', nodeId: `node-${String(state.nextNodeNumber)}` },
            )
          }}
          onDelete={() => {
            // Delete is dimmed with nothing selected, so a selection is there
            if (state.selection !== null) {
              act(
                { type: 'delete', target: state.selection },
                focusAfterDelete(state, state.selection),
              )
            }
          }}
          onRename={() => {
            // Rename is dimmed unless a node is selected, so a node is there
            if (state.selection?.kind === 'node') {
              act({ type: 'rename-begin', nodeId: state.selection.id })
            }
          }}
          selection={state.selection}
        />
        {/* While a gesture is in progress the canvas takes Escape: the stage's frame must not read it as "leave" */}
        <div
          className={CANVAS_SCROLLER_CLASS}
          data-open={isInProgress(state) ? '' : undefined}
          data-specimen-overlay=""
          ref={scrollerRef}
          // The canvas scrolls sideways on a phone, and Firefox makes a box that scrolls a Tab stop of its own before the
          // nodes in it: the nodes and ports are the stops (#1102)
          tabIndex={-1}
        >
          <div
            className={CANVAS_CLASS}
            data-canvas=""
            onPointerDown={(event) => {
              // Only a press on the bare canvas clears: a press on a node or a port is theirs
              if (event.target === event.currentTarget) {
                dispatch({ type: 'clear' })
              }
            }}
            ref={canvasRef}
          >
            <LineLayer state={state} />
            {state.nodes.map((node) => (
              <GraphNodeView
                handlers={handlers}
                isStart={node.id === START_NODE_ID}
                key={node.id}
                node={node}
                state={state}
              />
            ))}
            {state.lines.map((line) => (
              <LineHandle
                handlers={handlers}
                key={line.id}
                line={line}
                state={state}
              />
            ))}
            {state.nodes.length === 0 ? (
              <p className={EMPTY_CANVAS_CLASS} data-empty-graph="">
                Empty graph. Add a node with the buttons above.
              </p>
            ) : null}
          </div>
        </div>
        <GraphStatus
          message={state.message}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
