import { useEffect, useRef } from 'react'
import type { DragEvent as ReactDragEvent, Dispatch } from 'react'

import { factsOf, filesOf, isFileDrag } from './file-intake.ts'
import type { UploadAction } from './upload-model.ts'

/** What marks the zone, so that the window's guard can tell a drop on the zone from a drop elsewhere. */
export const DROP_ZONE_ATTRIBUTE = 'data-drop-zone'

/** The four drag handlers the zone takes. */
export interface ZoneHandlers {
  readonly onDragEnter: (event: ReactDragEvent<HTMLElement>) => void
  readonly onDragLeave: (event: ReactDragEvent<HTMLElement>) => void
  readonly onDragOver: (event: ReactDragEvent<HTMLElement>) => void
  readonly onDrop: (event: ReactDragEvent<HTMLElement>) => void
}

/**
 * Keeps a file that is dropped beside the zone from opening in the page: the browser's own answer to such a drop is to
 * leave the page for the file. A drop outside the zone does nothing, and the pointer says so.
 *
 * {@link useFileIntake} registers it on the window for `dragover` and `drop`.
 *
 * @param event - The window's drag event.
 */
function keepFileOutsideTheZoneFromOpening(event: DragEvent): void {
  // Text and links dragged over the page keep their own behaviour
  if (!isFileDrag(event.dataTransfer)) {
    return
  }
  event.preventDefault()
  const isOverZone =
    event.target instanceof Element &&
    event.target.closest(`[${DROP_ZONE_ATTRIBUTE}]`) !== null
  // Outside the zone no drop is taken, and the pointer must not promise a copy
  if (!isOverZone && event.dataTransfer !== null) {
    event.dataTransfer.dropEffect = 'none'
  }
}

/**
 * Takes the files of a paste and of a drop on the zone, and sends each to the reducer as an add.
 *
 * The paste listener stands on the document, so that a paste works wherever the focus is on the page, the zone or
 * the page itself. The drag handlers belong to the zone. The file specimen calls it once.
 *
 * @param dispatch - The reducer's dispatch.
 * @param isListFull - Whether the list is full: the zone then answers a drag with "no drop here".
 * @returns The four drag handlers for the zone.
 *
 * @example
 * ```tsx
 * const zoneHandlers = useFileIntake(dispatch, isFull(state))
 * <div {...zoneHandlers} data-drop-zone="" />
 * ```
 */
export function useFileIntake(
  dispatch: Dispatch<UploadAction>,
  isListFull: boolean,
): ZoneHandlers {
  // A drag crosses the zone's children too: each enter and leave is counted, and the zone is left at zero
  const depth = useRef(0)

  useEffect(() => {
    const takePaste = (event: ClipboardEvent): void => {
      const files = filesOf(event.clipboardData)
      // A paste of files is the specimen's; a paste of text keeps the browser's own way
      if (files.length > 0) {
        event.preventDefault()
      }
      dispatch({ type: 'add', source: 'paste', files: files.map(factsOf) })
    }
    document.addEventListener('paste', takePaste)
    window.addEventListener('dragover', keepFileOutsideTheZoneFromOpening)
    window.addEventListener('drop', keepFileOutsideTheZoneFromOpening)
    return (): void => {
      document.removeEventListener('paste', takePaste)
      window.removeEventListener('dragover', keepFileOutsideTheZoneFromOpening)
      window.removeEventListener('drop', keepFileOutsideTheZoneFromOpening)
    }
  }, [dispatch])

  return {
    onDragEnter: (event): void => {
      // Only files light the zone up
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      event.preventDefault()
      depth.current += 1
      dispatch({ type: 'drag-over' })
    },
    onDragOver: (event): void => {
      // Only files take part in the drag
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      // The drop only happens on an element that cancels dragover; a full list says no with the pointer
      event.preventDefault()
      event.dataTransfer.dropEffect = isListFull ? 'none' : 'copy'
    },
    onDragLeave: (event): void => {
      // Only files take part in the drag
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      depth.current = Math.max(0, depth.current - 1)
      // The pointer has left the zone when it has left every child as well
      if (depth.current === 0) {
        dispatch({ type: 'drag-leave' })
      }
    },
    onDrop: (event): void => {
      // Only files take part in the drag
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      event.preventDefault()
      depth.current = 0
      dispatch({
        type: 'add',
        source: 'drop',
        files: filesOf(event.dataTransfer).map(factsOf),
      })
    },
  }
}
