import { useState } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import { fileOfRow, OPEN_FILE, rowIdOf } from './sample-files.ts'
import type { SampleFile } from './sample-files.ts'

/** Whether a row's drawer or dialog is open, and which row opened it last (where focus goes back to). */
interface RowDialogState {
  readonly isOpen: boolean
  /** The id of the row control that opened it last; kept after it closes, so focus can return there. */
  readonly triggerId: string
}

/**
 * Gives the state a row's drawer or dialog starts in: open on the open state's file, or closed with that file's row
 * as the one focus would return to.
 *
 * {@link useRowDialog} and the panel of Push and Inline (`row-panel.ts`) call it once when a specimen mounts.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialRowDialogState('open') // => { isOpen: true, triggerId: 'file-release-notes' }
 * ```
 */
export function initialRowDialogState(
  initialState: SpecimenState,
): RowDialogState {
  return { isOpen: initialState === 'open', triggerId: rowIdOf(OPEN_FILE.id) }
}

/**
 * Works out the state after a row's drawer, dialog or panel opens or closes: opening from a row makes that row the
 * one shown and the one focus returns to; closing keeps the last row, so that the content stays while it animates
 * out.
 *
 * {@link useRowDialog} calls it from Base UI's `onOpenChange`, and the panel of Push and Inline when it opens or closes.
 *
 * @param state - The state before the change.
 * @param isOpen - Whether it is now open.
 * @param trigger - The element Base UI reports as the trigger of the change, when there is one.
 * @returns The state after the change.
 *
 * @example
 * ```ts
 * nextRowDialogState({ isOpen: false, triggerId: 'file-release-notes' }, true, budgetSheetRow)
 * // => { isOpen: true, triggerId: 'file-budget-sheet' }
 * ```
 */
export function nextRowDialogState(
  state: RowDialogState,
  isOpen: boolean,
  trigger: Pick<Element, 'id'> | undefined,
): RowDialogState {
  // A change without a trigger (Escape, the close button) keeps the row it came from
  return { isOpen, triggerId: trigger?.id || state.triggerId }
}

/**
 * Holds the open state of a specimen's drawer or dialog whose triggers are the rows of the file list, in the shape
 * Base UI's controlled `Root` takes (`open`, `triggerId`, `onOpenChange`).
 *
 * The Overlay and Confirmation specimens call it when they render.
 *
 * @param initialState - The state the specimen starts in.
 * @returns Whether it is open, the active row's id, that row's file and the change handler.
 *
 * @example
 * ```tsx
 * const dialog = useRowDialog(initialState)
 * <Drawer.Root open={dialog.isOpen} triggerId={dialog.triggerId} onOpenChange={dialog.onOpenChange} />
 * ```
 */
export function useRowDialog(initialState: SpecimenState): {
  readonly isOpen: boolean
  readonly triggerId: string
  readonly file: SampleFile
  readonly onOpenChange: (
    isOpen: boolean,
    details: { readonly trigger: Element | undefined },
  ) => void
} {
  const [state, setState] = useState(() => initialRowDialogState(initialState))
  return {
    isOpen: state.isOpen,
    triggerId: state.triggerId,
    file: fileOfRow(state.triggerId),
    onOpenChange: (isOpen, details): void => {
      setState((current) =>
        nextRowDialogState(current, isOpen, details.trigger),
      )
    },
  }
}
