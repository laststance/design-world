import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  PANEL_SURFACE_CLASS,
  PANEL_TITLE_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/class-names.ts'
import { FileList } from '../shared/FileList.tsx'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { useRowDialog } from '../shared/row-dialog.ts'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'
import type { SpecimenProps } from '../specimen-state.ts'

/**
 * The dialog's main button, the answer that acts. Only this specimen has one, so its classes are its own: in a shared
 * file every build that shows another specimen would hold their rules.
 */
const STRONG_BUTTON_CLASS =
  'inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md bg-neutral-100 px-3 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * Modal, Confirmation: a modal dialog centred on the screen with a title, one sentence and two buttons, opened by a
 * row's "Delete". The page behind it is inert; focus goes to the safe answer, Cancel, when it opens; Escape and both
 * buttons close it, and focus returns to the "Delete" that opened it. Nothing is deleted: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `modal--confirm`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its confirmation.
 *
 * @example
 * ```tsx
 * <Confirmation initialState="open" />
 * ```
 */
export default function Confirmation({
  initialState,
}: SpecimenProps): ReactElement {
  const dialog = useRowDialog(initialState)
  const safeAnswer = useRef<HTMLButtonElement>(null)
  return (
    <AlertDialog.Root
      onOpenChange={dialog.onOpenChange}
      open={dialog.isOpen}
      triggerId={dialog.triggerId}
    >
      <AppScreen inert={dialog.isOpen}>
        <FileList
          activeFileId={dialog.isOpen ? dialog.file.id : null}
          renderAction={(file) => (
            <AlertDialog.Trigger
              aria-label={`Delete ${file.name}`}
              className={QUIET_BUTTON_CLASS}
              id={rowIdOf(file.id)}
              {...startMarkOf(file.id)}
            >
              Delete
            </AlertDialog.Trigger>
          )}
          renderName={(file) => (
            <span className="text-[15px] font-medium text-neutral-50">
              {file.name}
            </span>
          )}
        />
      </AppScreen>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup
          className={`${PANEL_SURFACE_CLASS} fixed top-1/2 left-1/2 w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-white/10 p-6 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[scale,opacity] motion-safe:duration-200 motion-safe:ease-out`}
          data-covers-by-design="the entry is the modal dialog itself, and its open card lies over the page it interrupts"
          data-specimen-overlay=""
          initialFocus={safeAnswer}
        >
          <AlertDialog.Title className={PANEL_TITLE_CLASS}>
            Delete {dialog.file.name}?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-neutral-300">
            It moves to the bin, where it stays for 30 days.
          </AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialog.Close
              className={QUIET_BUTTON_CLASS}
              data-specimen-start=""
              ref={safeAnswer}
            >
              Cancel
            </AlertDialog.Close>
            <AlertDialog.Close className={STRONG_BUTTON_CLASS}>
              Delete
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
