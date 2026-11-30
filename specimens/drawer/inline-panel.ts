import { useEffect, useEffectEvent, useState } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'
import {
  initialRowDialogState,
  nextRowDialogState,
} from '../shared/row-dialog.ts'
import { fileOfRow, rowIdOf } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'

/** The key that closes the panel. */
const CLOSE_KEY = 'Escape'

/**
 * Holds the inline panel of the Inline specimen: whether it shows a file's details and which file, opened in place
 * from a row (focus stays in the list, where the reader works) and closed with its button or Escape, focus going
 * back to the row that opened it.
 *
 * The Inline specimen calls it when it renders.
 *
 * @param initialState - The state the specimen starts in.
 * @returns Whether the panel is open, its file, the id of the row that opened it, and the two actions.
 *
 * @example
 * ```tsx
 * const panel = useInlinePanel('open')
 * <button onClick={() => panel.open('budget-sheet')}>Budget sheet</button>
 * ```
 */
export function useInlinePanel(initialState: SpecimenState): {
  readonly isOpen: boolean
  readonly file: SampleFile
  readonly triggerId: string
  readonly open: (fileId: string) => void
  readonly close: () => void
} {
  const [state, setState] = useState(() => initialRowDialogState(initialState))

  const close = (): void => {
    setState((current) => nextRowDialogState(current, false, undefined))
    // Focus goes back to the row that opened the panel, which stays in the list
    document.getElementById(state.triggerId)?.focus()
  }

  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    // Only Escape closes the panel; every other key is the list's
    if (event.key === CLOSE_KEY) {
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
    triggerId: state.triggerId,
    open: (fileId): void => {
      setState((current) =>
        nextRowDialogState(current, true, { id: rowIdOf(fileId) }),
      )
    },
    close,
  }
}
