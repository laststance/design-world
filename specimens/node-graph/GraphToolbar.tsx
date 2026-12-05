import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import { TOOL_DISABLED_CLASS, TOOLBAR_CLASS } from './class-names.ts'
import { KIND_ORDER, KINDS } from './graph-types.ts'
import type { NodeKind, Selection } from './graph-types.ts'

/** What {@link GraphToolbar} draws. */
interface GraphToolbarProps {
  /** What the reader has selected, which Rename and Delete act on; `null` leaves both dimmed. */
  readonly selection: Selection | null
  /** An Add button: put a node of the kind on the canvas. */
  readonly onAdd: (kind: NodeKind) => void
  /** The Rename button: edit the selected node's name. */
  readonly onRename: () => void
  /** The Delete button: remove the selected node or line. */
  readonly onDelete: () => void
}

/**
 * The tools of the graph for a reader with no keyboard shortcut at hand: one Add button for each kind of node, and
 * Rename and Delete for what is selected. Rename acts on a node only, so a selected line leaves it dimmed.
 *
 * The specimen draws it between the header and the canvas.
 *
 * @param props - The selection and what each button does.
 * @returns The group of buttons.
 *
 * @example
 * ```tsx
 * <GraphToolbar onAdd={add} onDelete={remove} onRename={rename} selection={null} />
 * ```
 */
export function GraphToolbar({
  selection,
  onAdd,
  onRename,
  onDelete,
}: GraphToolbarProps): ReactElement {
  return (
    <div aria-label="Graph tools" className={TOOLBAR_CLASS} role="group">
      {KIND_ORDER.map((kind) => (
        <Button
          className={QUIET_BUTTON_CLASS}
          key={kind}
          onClick={() => {
            onAdd(kind)
          }}
          data-add-node={kind}
        >
          Add {KINDS[kind].baseName}
        </Button>
      ))}
      <Button
        className={`${QUIET_BUTTON_CLASS} ${TOOL_DISABLED_CLASS}`}
        disabled={selection?.kind !== 'node'}
        onClick={onRename}
      >
        Rename
      </Button>
      <Button
        className={`${QUIET_BUTTON_CLASS} ${TOOL_DISABLED_CLASS}`}
        disabled={selection === null}
        onClick={onDelete}
      >
        Delete
      </Button>
    </div>
  )
}
