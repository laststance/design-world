import { useEffect, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent, PointerEvent, RefObject } from 'react'

import type { TableAction } from './tabbed-table-model.ts'

/** What {@link useRowReorder} gives the table. */
interface RowReorder {
  /** The region that holds the table: it takes the pointer's capture while a row is dragged. */
  readonly regionRef: RefObject<HTMLDivElement | null>
  /** The id of the row being dragged, or `null`. */
  readonly draggingId: string | null
  /** The events of the region that follow a drag. */
  readonly regionEvents: {
    readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void
    readonly onPointerUp: () => void
    readonly onPointerCancel: () => void
  }
  /** Starts a drag from a row's handle. */
  readonly startDrag: (
    event: PointerEvent<HTMLButtonElement>,
    id: string,
  ) => void
  /** Moves a row by the arrow keys while its handle has the focus. */
  readonly moveByKey: (
    event: KeyboardEvent<HTMLButtonElement>,
    id: string,
  ) => void
}

/**
 * The reordering of a table's rows by the handle: a drag with a mouse or a finger, and the Up and Down arrow keys with the
 * focus on the handle. While a handle is dragged the region keeps the pointer, so that the move goes on when the dragged
 * row has changed its place in the list; a move by key gives the focus back to the handle, which the browser drops when it
 * moves the row's element.
 *
 * The tabbed table calls it once and spreads what it returns on the region and the handles.
 *
 * @param dispatch - The table's dispatcher, which takes the moves.
 * @returns The region's ref and events, the dragged row, and the handle's two handlers.
 *
 * @example
 * ```tsx
 * const reorder = useRowReorder(dispatch)
 * ```
 */
export function useRowReorder(dispatch: Dispatch<TableAction>): RowReorder {
  const regionRef = useRef<HTMLDivElement>(null)
  const refocusId = useRef<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  // A row that moved by key keeps the focus on its handle
  useEffect(() => {
    // Only a move by key asks for the focus back
    if (refocusId.current !== null) {
      regionRef.current
        ?.querySelector<HTMLElement>(`[data-handle="${refocusId.current}"]`)
        ?.focus()
      refocusId.current = null
    }
  })
  return {
    regionRef,
    draggingId,
    startDrag: (event, id): void => {
      // Only the main button or a finger drags
      if (event.button !== 0) {
        return
      }
      regionRef.current?.setPointerCapture(event.pointerId)
      setDraggingId(id)
    },
    regionEvents: {
      onPointerMove: (event): void => {
        // The row under the pointer is the place the dragged row takes
        const target = document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest<HTMLElement>('[data-row-id]')
        const targetId = target?.dataset['rowId']
        // A drag moves the row only onto another row
        if (
          draggingId !== null &&
          targetId !== undefined &&
          targetId !== draggingId
        ) {
          dispatch({ type: 'move-onto', id: draggingId, targetId })
        }
      },
      onPointerUp: (): void => {
        setDraggingId(null)
      },
      onPointerCancel: (): void => {
        setDraggingId(null)
      },
    },
    moveByKey: (event, id): void => {
      // Only the two arrow keys move a row
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
        return
      }
      event.preventDefault()
      refocusId.current = id
      dispatch({ type: 'move-by', id, delta: event.key === 'ArrowUp' ? -1 : 1 })
    },
  }
}
