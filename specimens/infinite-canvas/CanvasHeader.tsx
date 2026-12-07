import type { ReactElement } from 'react'

import { HELP_ID } from './CanvasItem.tsx'
import { STATUS_PANEL_CLASS } from './class-names.ts'

/** What {@link CanvasHeader} draws. */
interface CanvasHeaderProps {
  /** The name of the board's state: Idle, Panning, Dragging, Editing, Selected, Zoomed or Empty canvas. */
  readonly phaseName: string
  /** The sentence the live region says: what the last change did. */
  readonly message: string
  /** How many objects the plane holds, in view or not. */
  readonly objectCount: number
}

/**
 * The top of the board: its title, the sentence that says how to work the canvas (the canvas and each object name it as
 * their description), and a status panel with the name of the board's state, how many objects there are and the live
 * region that says each change in words. The panel keeps room for the longest message, so that a message that wraps
 * never moves the canvas under a dragging pointer.
 *
 * The specimen draws it above the toolbar.
 *
 * @param props - The state's name, the live region's message and the object count.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <CanvasHeader message="Ready." objectCount={3} phaseName="Idle" />
 * ```
 */
export function CanvasHeader({
  phaseName,
  message,
  objectCount,
}: CanvasHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Planning board
        </h1>
        <p
          data-specimen-intro
          className="text-sm text-neutral-300"
          id={HELP_ID}
        >
          Drag the empty canvas or press the arrow keys to pan. Hold Ctrl or Cmd
          and turn the wheel, pinch with two fingers, or press + and - to zoom.
          Press Space on an object to select it, the arrow keys to move it,
          Enter to edit a note and Delete to remove it.
        </p>
      </header>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong
            className="font-semibold text-neutral-50"
            data-canvas-phase=""
          >
            {phaseName}
          </strong>
          {' · '}
          <span className="tabular-nums" data-object-count={objectCount}>
            {objectCount === 1 ? '1 object' : `${String(objectCount)} objects`}
          </span>
        </p>
        <p className="mt-1 text-sm text-neutral-100 tabular-nums" role="status">
          {message}
        </p>
      </div>
    </>
  )
}
