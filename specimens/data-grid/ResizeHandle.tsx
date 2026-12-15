import { useRef } from 'react'
import type { PointerEvent, ReactElement } from 'react'

import {
  HANDLE_AT_END_CLASS,
  HANDLE_CLASS,
  HANDLE_LINE_CLASS,
} from './class-names.ts'
import type { ColumnId } from './columns.ts'
import { beginResize, endResize, resizeColumn } from './grid-layout.ts'
import type { GridUpdate } from './grid-state.ts'

/** What {@link ResizeHandle} draws. */
interface ResizeHandleProps {
  /** The column the handle resizes. */
  readonly columnId: ColumnId
  /** The column's width now, which a drag starts from. */
  readonly widthPx: number
  /** Whether this handle is being dragged. */
  readonly isResizing: boolean
  /** Whether the column is the last one, whose handle stands inside its header at the grid's right edge. */
  readonly isAtEnd: boolean
  /** Hands the grid a change. */
  readonly update: (update: GridUpdate) => void
}

/** Where a drag began: the pointer's place and the column's width then. */
interface DragStart {
  readonly pointerX: number
  readonly widthPx: number
}

/**
 * The handle at the right edge of a column's header, which a mouse or a finger drags to resize the column. It is 44 px
 * wide (22 px on each side of the edge) with a thin line drawn in it; the keyboard resizes the same column with Shift and
 * the side arrows on its header, so the handle is a picture for a screen reader and no Tab stop.
 *
 * Every sortable header draws one.
 *
 * @param props - The column, its width, whether it is dragged, whether it is the last column's, and how to hand the grid
 * a change.
 * @returns The handle.
 *
 * @example
 * ```tsx
 * <ResizeHandle columnId="note" isAtEnd isResizing={false} update={update} widthPx={240} />
 * ```
 */
export function ResizeHandle({
  columnId,
  widthPx,
  isResizing,
  isAtEnd,
  update,
}: ResizeHandleProps): ReactElement {
  const dragStart = useRef<DragStart | null>(null)

  const start = (event: PointerEvent<HTMLDivElement>): void => {
    // The press is the handle's: the header under it must not sort or take it for a tap
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStart.current = { pointerX: event.clientX, widthPx }
    update((state) => beginResize(state, columnId))
  }

  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const from = dragStart.current
    // A pointer that moves over the handle with no press is no drag
    if (from === null) {
      return
    }
    const next = from.widthPx + event.clientX - from.pointerX
    update((state) => resizeColumn(state, columnId, next))
  }

  const finish = (event: PointerEvent<HTMLDivElement>): void => {
    // Only a drag that began here ends here
    if (dragStart.current === null) {
      return
    }
    event.currentTarget.releasePointerCapture(event.pointerId)
    dragStart.current = null
    update((state) => endResize(state, widthPx))
  }

  return (
    <div
      aria-hidden="true"
      className={isAtEnd ? HANDLE_AT_END_CLASS : HANDLE_CLASS}
      data-resize-handle={columnId}
      data-resizing={isResizing ? '' : undefined}
      onClick={(event): void => {
        // The click that ends a drag is no press on the header
        event.stopPropagation()
      }}
      onMouseDown={(event): void => {
        // A press on the handle takes no focus to the header: the focus would bring the column into view and scroll it
        // from under the pointer that drags its edge, and a drag selects no words of the page
        event.preventDefault()
      }}
      onPointerCancel={finish}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
    >
      <span className={HANDLE_LINE_CLASS} />
    </div>
  )
}
