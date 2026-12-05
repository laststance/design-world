import { useRef, useState } from 'react'
import type {
  ActionDispatch,
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  RefObject,
} from 'react'

import { imageNameOf, validateImageFile } from './background-model.ts'
import type { WellAction } from './background-model.ts'

/** The handlers that make an element a place to put a picture: a drop or a paste. */
interface DropProps {
  /** A picture is dragged onto the element. */
  readonly onDragEnter: (event: DragEvent<HTMLElement>) => void
  /** A picture is dragged over the element: the default of the browser, which refuses a drop, is held back. */
  readonly onDragOver: (event: DragEvent<HTMLElement>) => void
  /** The dragged picture leaves the element. */
  readonly onDragLeave: () => void
  /** The picture is let go over the element. */
  readonly onDrop: (event: DragEvent<HTMLElement>) => void
  /** A picture is pasted while the element has the keyboard. */
  readonly onPaste: (event: ClipboardEvent<HTMLElement>) => void
}

/** What a variant gets from {@link useImageIntake}. */
export interface ImageIntake {
  /** The hidden file input that the Choose button opens. */
  readonly inputRef: RefObject<HTMLInputElement | null>
  /** Whether a picture is being dragged over a place that takes it. */
  readonly isDragOver: boolean
  /** Opens the system's file chooser. */
  readonly choose: () => void
  /** Called when the file input's chosen file changes. */
  readonly onInputChange: (event: ChangeEvent<HTMLInputElement>) => void
  /** Handlers for an element that takes a dropped or pasted picture. */
  readonly dropProps: DropProps
}

/**
 * Gives a variant the three ways a picture comes in: the file chooser behind a button, a picture dropped on a well, and a
 * picture pasted while a well has the keyboard. Each file is judged first (a PNG, a JPEG or a WebP image, at most 2 MB):
 * a file that passes goes into the library and becomes the background, and one that does not is refused with the reason
 * in words and changes nothing else.
 *
 * Every one of the five variants calls it once.
 *
 * @param dispatch - Moves the settings on.
 * @returns The input's ref, whether a drag is over, the chooser opener, the input's handler and the drop handlers.
 *
 * @example
 * ```tsx
 * const intake = useImageIntake(dispatch)
 * ```
 */
export function useImageIntake(
  dispatch: ActionDispatch<[action: WellAction]>,
): ImageIntake {
  const inputRef = useRef<HTMLInputElement>(null)
  const addedCount = useRef(0)
  const [isDragOver, setIsDragOver] = useState(false)
  const take = (file: File | undefined): void => {
    // A drop or a paste with no file in it is none of the well's business
    if (file === undefined) {
      return
    }
    const reason = validateImageFile(file)
    // A file that is no picture, or is too large, is refused with its reason
    if (reason !== null) {
      dispatch({ type: 'reject', reason })
      return
    }
    addedCount.current += 1
    dispatch({
      type: 'add',
      image: {
        id: `added-${String(addedCount.current)}`,
        name: imageNameOf(file.name),
        css: `url("${URL.createObjectURL(file)}")`,
      },
    })
  }
  return {
    inputRef,
    isDragOver,
    choose: (): void => {
      inputRef.current?.click()
    },
    onInputChange: (event): void => {
      take(event.target.files?.[0])
      // The same file can be chosen again
      event.target.value = ''
    },
    dropProps: {
      onDragEnter: (event): void => {
        event.preventDefault()
        setIsDragOver(true)
      },
      onDragOver: (event): void => {
        event.preventDefault()
      },
      onDragLeave: (): void => {
        setIsDragOver(false)
      },
      onDrop: (event): void => {
        event.preventDefault()
        setIsDragOver(false)
        take(event.dataTransfer.files[0])
      },
      onPaste: (event): void => {
        take(event.clipboardData.files[0])
      },
    },
  }
}
