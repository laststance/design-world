import { Dialog } from '@base-ui/react/dialog'
import { useState } from 'react'
import type { ReactElement, RefObject } from 'react'

import {
  BUTTON_WORDS_CLASS,
  QUIET_BUTTON_CLASS,
  STRONG_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'

import {
  CHOICE_BOX_CLASS,
  CHOICE_CLASS,
  DIALOG_ACTIONS_CLASS,
  DIALOG_BACKDROP_CLASS,
  DIALOG_CARD_CLASS,
  DIALOG_TITLE_CLASS,
} from './class-names.ts'

/** What {@link SettingsDialog} draws. */
interface SettingsDialogProps {
  /** Whether the dialog is on screen. */
  readonly isOpen: boolean
  /** What happens when the dialog asks to open or close. */
  readonly onOpenChange: (isOpen: boolean) => void
  /** Whether finished jobs ring the bell now. */
  readonly hearsTasks: boolean
  /** Whether comments ring the bell now. */
  readonly hearsComments: boolean
  /** What Save does with the two choices. */
  readonly onSave: (hearsTasks: boolean, hearsComments: boolean) => void
  /** The trigger control that takes focus back when the dialog closes. */
  readonly finalFocus: RefObject<HTMLButtonElement | null>
}

/** What {@link SettingsForm} draws. */
type SettingsFormProps = Pick<
  SettingsDialogProps,
  'hearsTasks' | 'hearsComments' | 'onSave'
>

/**
 * The choices of the dialog and its buttons. It lives only while the dialog is open, so that each opening starts from
 * what is saved and a Cancel throws the draft away.
 *
 * @param props - What is saved and what Save does.
 * @returns The form.
 */
function SettingsForm({
  hearsTasks,
  hearsComments,
  onSave,
}: SettingsFormProps): ReactElement {
  const [draftTasks, setDraftTasks] = useState(hearsTasks)
  const [draftComments, setDraftComments] = useState(hearsComments)
  return (
    <>
      <label className={CHOICE_CLASS}>
        <input
          checked={draftTasks}
          className={CHOICE_BOX_CLASS}
          onChange={(event) => {
            setDraftTasks(event.target.checked)
          }}
          type="checkbox"
        />
        Finished tasks
      </label>
      <label className={CHOICE_CLASS}>
        <input
          checked={draftComments}
          className={CHOICE_BOX_CLASS}
          onChange={(event) => {
            setDraftComments(event.target.checked)
          }}
          type="checkbox"
        />
        Comments
      </label>
      <div className={DIALOG_ACTIONS_CLASS}>
        <Dialog.Close className={QUIET_BUTTON_CLASS}>
          <span className={BUTTON_WORDS_CLASS}>Cancel</span>
        </Dialog.Close>
        <Dialog.Close
          className={STRONG_BUTTON_CLASS}
          onClick={() => {
            onSave(draftTasks, draftComments)
          }}
        >
          <span className={BUTTON_WORDS_CLASS}>Save</span>
        </Dialog.Close>
      </div>
    </>
  )
}

/**
 * The dialog the settings control opens over the dimmed panel: two check boxes for the kinds of notice that ring the
 * bell, and Cancel and Save. A header control opens a dialog, never a form inside the panel, so that the list is not
 * pushed about. Escape and Cancel close it and leave the panel open, and focus returns to the control that opened it.
 *
 * The notification center draws it beside its popover.
 *
 * @param props - Whether it is open, what changes that, what is saved, what Save does and where focus returns on close.
 * @returns The dialog.
 *
 * @example
 * ```tsx
 * <SettingsDialog finalFocus={triggerRef} hearsComments hearsTasks isOpen onOpenChange={setIsOpen} onSave={save} />
 * ```
 */
export function SettingsDialog({
  isOpen,
  onOpenChange,
  hearsTasks,
  hearsComments,
  onSave,
  finalFocus,
}: SettingsDialogProps): ReactElement {
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={isOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className={DIALOG_BACKDROP_CLASS} />
        <Dialog.Popup
          className={DIALOG_CARD_CLASS}
          data-specimen-overlay=""
          finalFocus={finalFocus}
        >
          <Dialog.Title className={DIALOG_TITLE_CLASS}>
            Choose what rings the bell
          </Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-300">
            Notices of a kind you switch off leave the list.
          </Dialog.Description>
          <SettingsForm
            hearsComments={hearsComments}
            hearsTasks={hearsTasks}
            onSave={onSave}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
