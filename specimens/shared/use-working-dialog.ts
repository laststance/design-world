import type { AlertDialog } from '@base-ui/react/alert-dialog'

import { usePendingTask } from './use-pending-task.ts'

/** How long the answer's pretend work takes, in milliseconds: long enough to read the dimmed buttons. */
const WORK_MS = 1200

/** What {@link useWorkingDialog} needs from the specimen. */
interface WorkingDialogOptions {
  /** Whether the answer's work is running, with every button off until it ends. */
  readonly isWorking: boolean
  /** Called once when the work ends, so that the specimen closes the dialog and says what happened. */
  readonly onFinish: () => void
  /** Called when an opener raises the dialog, with the id of the opener Base UI reports (none when it names none). */
  readonly onOpen: (triggerId: string | undefined) => void
  /** Called when the dialog asks to close by itself (Escape, a Close part), with Base UI's reason; never while work runs. */
  readonly onClose: (reason: string) => void
}

/**
 * Runs the pretend work of a dialog's answer and gives the dialog its `onOpenChange`: an opener raises it, a close
 * while the work runs is turned away (work that has begun cannot be called off), and any other close is passed on.
 *
 * The alert dialog and the confirmation dialog call it, so that both stand the same way while their answer works.
 *
 * @param options - The work's state, what ends it, and what an open and a close do.
 * @returns The handler for the dialog root's `onOpenChange`.
 *
 * @example
 * ```tsx
 * const changeOpen = useWorkingDialog({ isWorking, onFinish, onOpen, onClose })
 * <AlertDialog.Root onOpenChange={changeOpen} />
 * ```
 */
export function useWorkingDialog({
  isWorking,
  onFinish,
  onOpen,
  onClose,
}: WorkingDialogOptions): (
  isOpen: boolean,
  details: AlertDialog.Root.ChangeEventDetails,
) => void {
  // The work ends by itself, and then the specimen closes the dialog
  usePendingTask(isWorking, onFinish, WORK_MS)
  return (isOpen, details): void => {
    // An opener was pressed
    if (isOpen) {
      onOpen(details.trigger?.id)
      return
    }
    // Work that has begun cannot be called off, so Escape and Cancel are turned away while it runs
    if (isWorking) {
      details.cancel()
      return
    }
    onClose(details.reason)
  }
}
