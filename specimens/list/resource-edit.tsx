import { Dialog } from '@base-ui/react/dialog'
import { useRef } from 'react'
import type { FormEvent, ReactElement } from 'react'

import {
  EDIT_CARD_CLASS,
  FIELD_CLASS,
  FILLED_BUTTON_CLASS,
  QUIET_BUTTON_CLASS,
  SCRIM_CLASS,
} from './resource-class-names.ts'
import type { Resource } from './resource-model.ts'

/** What {@link EditDialog} draws. */
interface EditDialogProps {
  /** The row being edited, or `null` while the dialog is shut. */
  readonly resource: Resource | null
  /** What closing does, by Cancel, Escape or a press outside. */
  readonly onClose: () => void
  /** What Save does, with the name and the note typed. */
  readonly onSave: (title: string, note: string) => void
}

/**
 * The small dialog that edits a row: a name field and a note field, Cancel and Save. The focus starts in the note, the
 * field a reader most often comes to change, and goes back to the Edit button when the dialog closes. Enter in the name
 * saves; Escape and Cancel keep what was there.
 *
 * The page draws it once and opens it for the row whose Edit button was pressed.
 *
 * @param props - The row, the close handler and the save handler.
 * @returns The dialog.
 *
 * @example
 * ```tsx
 * <EditDialog onClose={close} onSave={save} resource={null} />
 * ```
 */
export function EditDialog({
  resource,
  onClose,
  onSave,
}: EditDialogProps): ReactElement {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const save = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onSave(String(data.get('title') ?? ''), String(data.get('note') ?? ''))
  }
  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        // A dialog that closes by any way but Save keeps what was there
        if (!isOpen) {
          onClose()
        }
      }}
      open={resource !== null}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={SCRIM_CLASS} />
        <Dialog.Popup
          className={EDIT_CARD_CLASS}
          data-specimen-overlay=""
          initialFocus={noteRef}
        >
          <Dialog.Title className="text-lg font-semibold text-white">
            Edit resource
          </Dialog.Title>
          <form
            className="flex flex-col gap-3"
            key={resource?.id ?? 'none'}
            onSubmit={save}
          >
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-200">
              Name
              <input
                className={FIELD_CLASS}
                defaultValue={resource?.title ?? ''}
                name="title"
                type="text"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-200">
              Note
              <textarea
                className={`${FIELD_CLASS} min-h-20`}
                defaultValue={resource?.note ?? ''}
                name="note"
                ref={noteRef}
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <Dialog.Close className={QUIET_BUTTON_CLASS}>Cancel</Dialog.Close>
              <button className={FILLED_BUTTON_CLASS} type="submit">
                Save
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
