import { useEffect, useEffectEvent, useState } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'
import { isEscapeOfPage } from '../escape-key.ts'
import { handFocus } from '../shared/hand-focus.ts'
import {
  initialRowDialogState,
  nextRowDialogState,
} from '../shared/row-dialog.ts'
import { fileOfRow, rowIdOf } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'

/** A panel that stands in the layout beside the list of files: what it shows, and what opens and closes it. */
export interface RowPanel {
  readonly isOpen: boolean
  /** The file whose details it shows; while it is closed, the one it showed last. */
  readonly file: SampleFile
  /** Opens it on a file, from the file's row. */
  readonly open: (fileId: string) => void
  /** Closes it, and puts focus back on the row that opened it. */
  readonly close: () => void
}

/**
 * Holds the panel of a specimen whose details stand in the layout: whether it shows a file's details and which file,
 * opened from a row and closed with its button or Escape, focus going back to the row that opened it. The panel is a
 * part of the page like any other, so the keyboard goes into it and out of it in the order of the page.
 *
 * The Push and Inline specimens call it when they render.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * const panel = useRowPanel('open')
 * <button onClick={() => panel.open('budget-sheet')}>Budget sheet</button>
 * ```
 */
export function useRowPanel(initialState: SpecimenState): RowPanel {
  const [state, setState] = useState(() => initialRowDialogState(initialState))

  const close = (): void => {
    setState((current) => nextRowDialogState(current, false, undefined))
    // Focus goes back to the row that opened the panel, which stays in the list, with the keyboard's ring only after a
    // key: a press of Close in the stage drew it on the row, copied from the ring of the entry (pr608-wd-104)
    handFocus(document.getElementById(state.triggerId))
  }

  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    // Every other key is the page's
    if (isEscapeOfPage(event)) {
      close()
    }
  })

  useEffect(() => {
    // A closed panel has nothing to close
    if (!state.isOpen) {
      return undefined
    }
    document.addEventListener('keydown', closeOnEscape)
    return (): void => {
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [state.isOpen])

  return {
    isOpen: state.isOpen,
    file: fileOfRow(state.triggerId),
    open: (fileId): void => {
      setState((current) =>
        nextRowDialogState(current, true, { id: rowIdOf(fileId) }),
      )
    },
    close,
  }
}
