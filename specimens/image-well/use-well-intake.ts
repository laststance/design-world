import { useCallback, useEffect, useRef } from 'react'
import type { ChangeEvent, DragEvent, Dispatch } from 'react'

import { filesOf, isFileDrag } from '../file-upload/file-intake.ts'

import { LOADING_HOLD_MS, measurePicture, wait } from './picture-dom.ts'
import { checkFile, PASTED_NAME } from './well-model.ts'
import type { PictureSource, WellAction } from './well-model.ts'

/** The handlers the well takes for a drag of files and for a file chosen with the picker. */
export interface WellHandlers {
  readonly onChoose: (event: ChangeEvent<HTMLInputElement>) => void
  readonly onDragEnter: (event: DragEvent<HTMLElement>) => void
  readonly onDragLeave: (event: DragEvent<HTMLElement>) => void
  readonly onDragOver: (event: DragEvent<HTMLElement>) => void
  readonly onDrop: (event: DragEvent<HTMLElement>) => void
}

/**
 * Keeps a file that is dropped beside the well from opening in the page: the browser's own answer to such a drop is to
 * leave the page for the file.
 *
 * {@link useWellIntake} registers it on the window for `dragover` and `drop`.
 *
 * @param event - The window's drag event.
 */
function keepFileFromOpening(event: globalThis.DragEvent): void {
  // Text and links dragged over the page keep their own behaviour
  if (isFileDrag(event.dataTransfer)) {
    event.preventDefault()
  }
}

/**
 * Takes the pictures that reach the well by a drop, a paste or the file picker: it checks each file, reads it on this
 * device, and tells the reducer what is happening. A newer file wins over one that is still being read.
 *
 * A file is checked first ({@link checkFile}); one that passes is read by the browser with a blob address and held in
 * the loading state for at least {@link LOADING_HOLD_MS}, so that the state can be seen. Nothing is uploaded: the
 * address names a file in this tab's memory.
 *
 * The paste listener stands on the document, so a paste works wherever the focus is on the page. The well's specimen
 * calls it once.
 *
 * @param dispatch - The reducer's dispatch.
 * @returns The handlers for the well's drag events and its file input.
 *
 * @example
 * ```tsx
 * const handlers = useWellIntake(dispatch)
 * <div onDrop={handlers.onDrop} />
 * ```
 */
export function useWellIntake(dispatch: Dispatch<WellAction>): WellHandlers {
  // A drag crosses the well's children too: each enter and leave is counted, and the well is left at zero
  const depth = useRef(0)
  // Each file takes the next number, so that a file read late never replaces a newer one
  const latestRequest = useRef(0)

  const take = useCallback(
    async (file: File, source: PictureSource): Promise<void> => {
      const name = file.name === '' ? PASTED_NAME : file.name
      const problem = checkFile({ name, size: file.size, type: file.type })
      // A file that is turned away never starts reading
      if (problem !== null) {
        dispatch({ type: 'refused', message: problem })
        return
      }
      latestRequest.current += 1
      const request = latestRequest.current
      dispatch({ type: 'loading', name, source })
      const url = URL.createObjectURL(file)
      try {
        const [{ width, height }] = await Promise.all([
          measurePicture(url),
          wait(LOADING_HOLD_MS),
        ])
        // A newer file was given while this one was read: this one is dropped
        if (request !== latestRequest.current) {
          URL.revokeObjectURL(url)
          return
        }
        dispatch({
          type: 'loaded',
          picture: { url, name, source, width, height, bytes: file.size },
        })
      } catch {
        URL.revokeObjectURL(url)
        // Only the newest file may say that it could not be read
        if (request === latestRequest.current) {
          dispatch({ type: 'failed', name })
        }
      }
    },
    [dispatch],
  )

  useEffect(() => {
    const takePaste = (event: ClipboardEvent): void => {
      const [file] = filesOf(event.clipboardData)
      // A paste of text keeps the browser's own way
      if (file === undefined) {
        return
      }
      event.preventDefault()
      void take(file, 'paste')
    }
    document.addEventListener('paste', takePaste)
    window.addEventListener('dragover', keepFileFromOpening)
    window.addEventListener('drop', keepFileFromOpening)
    return (): void => {
      document.removeEventListener('paste', takePaste)
      window.removeEventListener('dragover', keepFileFromOpening)
      window.removeEventListener('drop', keepFileFromOpening)
    }
  }, [take])

  return {
    onChoose: (event): void => {
      const [file] = Array.from(event.currentTarget.files ?? [])
      // Choosing the same file twice must still fire a change, so the input is emptied after each choice
      event.currentTarget.value = ''
      // A picker that was cancelled hands over no file
      if (file !== undefined) {
        void take(file, 'choose')
      }
    },
    onDragEnter: (event): void => {
      // Only files light the well up
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      event.preventDefault()
      depth.current += 1
      dispatch({ type: 'drag-over' })
    },
    onDragLeave: (event): void => {
      // Only a drag of files was counted in, so only a drag of files is counted out
      if (isFileDrag(event.dataTransfer)) {
        depth.current -= 1
        // The pointer has left the well when it has left every child as well
        if (depth.current <= 0) {
          depth.current = 0
          dispatch({ type: 'drag-leave' })
        }
      }
    },
    onDragOver: (event): void => {
      // Only files take part in the drag
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      // The drop only happens on an element that cancels dragover
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    onDrop: (event): void => {
      // Only files take part in the drag
      if (!isFileDrag(event.dataTransfer)) {
        return
      }
      event.preventDefault()
      depth.current = 0
      const [file] = filesOf(event.dataTransfer)
      // A drop that carried a file is read as the well's picture; the first file is the one used
      if (file === undefined) {
        dispatch({ type: 'drag-leave' })
        return
      }
      void take(file, 'drop')
    },
  }
}
