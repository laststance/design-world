import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  SIGN_BUTTON_CLASS,
  TOOLBAR_GROUP_CLASS,
  WORD_BUTTON_CLASS,
  ZOOM_LEVEL_CLASS,
} from './class-names.ts'

/** What {@link CanvasToolbar} draws, and what it tells the board. */
interface CanvasToolbarProps {
  /** The zoom as the whole number of percent the control shows. */
  readonly zoomPercent: number
  /** Whether a note is selected, which Edit text acts on. */
  readonly canEdit: boolean
  /** Whether an object is selected, which Delete acts on. */
  readonly canDelete: boolean
  readonly onAdd: (what: 'note' | 'shape') => void
  readonly onEdit: () => void
  readonly onDelete: () => void
  /** Zooms one step in (1) or out (-1) about the middle of the view. */
  readonly onZoom: (direction: 1 | -1) => void
  readonly onResetView: () => void
  readonly onShowAll: () => void
}

/**
 * The controls of the board, in two groups: what to put on the canvas and do to the selected object, and how to look
 * at the canvas (zoom out, the level as a number, zoom in, Reset view and Show all). Each is a button with words for a
 * name, a visible focus and a 44 px target on a touch screen; a button with nothing to act on is disabled.
 *
 * The specimen draws it between the status panel and the canvas.
 *
 * @param props - The zoom level, what is selected and the handlers.
 * @returns The toolbar.
 *
 * @example
 * ```tsx
 * <CanvasToolbar canDelete canEdit={false} zoomPercent={100} onAdd={add} … />
 * ```
 */
export function CanvasToolbar({
  zoomPercent,
  canEdit,
  canDelete,
  onAdd,
  onEdit,
  onDelete,
  onZoom,
  onResetView,
  onShowAll,
}: CanvasToolbarProps): ReactElement {
  const wordButtonClass = `${QUIET_BUTTON_CLASS} ${WORD_BUTTON_CLASS}`
  const signButtonClass = `${QUIET_BUTTON_CLASS} ${SIGN_BUTTON_CLASS}`
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1.5 sm:gap-y-2">
      <div aria-label="Objects" className={TOOLBAR_GROUP_CLASS} role="group">
        <Button
          className={wordButtonClass}
          onClick={() => {
            onAdd('note')
          }}
        >
          Add note
        </Button>
        <Button
          className={wordButtonClass}
          onClick={() => {
            onAdd('shape')
          }}
        >
          Add shape
        </Button>
        <Button
          className={wordButtonClass}
          disabled={!canEdit}
          onClick={onEdit}
        >
          Edit text
        </Button>
        <Button
          className={wordButtonClass}
          disabled={!canDelete}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
      <div aria-label="View" className={TOOLBAR_GROUP_CLASS} role="group">
        <Button
          aria-label="Zoom out"
          className={signButtonClass}
          onClick={() => {
            onZoom(-1)
          }}
        >
          <span aria-hidden="true">−</span>
        </Button>
        <span className={ZOOM_LEVEL_CLASS} data-zoom-level={zoomPercent}>
          <span className="sr-only">Zoom </span>
          {String(zoomPercent)}%
        </span>
        <Button
          aria-label="Zoom in"
          className={signButtonClass}
          onClick={() => {
            onZoom(1)
          }}
        >
          <span aria-hidden="true">+</span>
        </Button>
        <Button className={wordButtonClass} onClick={onResetView}>
          Reset view
        </Button>
        <Button className={wordButtonClass} onClick={onShowAll}>
          Show all
        </Button>
      </div>
    </div>
  )
}
