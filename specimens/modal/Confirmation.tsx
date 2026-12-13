import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Button } from '@base-ui/react/button'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  PANEL_SURFACE_CLASS,
  PANEL_TITLE_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/class-names.ts'
import { FileList } from '../shared/FileList.tsx'
import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { useRowDialog } from '../shared/row-dialog.ts'
import { rowIdOf, SAMPLE_FILES, startMarkOf } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'
import { useHeldRooms } from '../shared/use-held-rooms.ts'
import type { SpecimenProps } from '../specimen-state.ts'

/**
 * The dialog's main button, the answer that acts. Only this specimen has one, so its classes are its own: in a shared
 * file every build that shows another specimen would hold their rules.
 */
const STRONG_BUTTON_CLASS =
  'inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md bg-neutral-100 px-3 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The id of Undo, under the list, which takes the focus when no row is left to take it. */
const UNDO_ID = 'bin-undo'

/**
 * Finds the control that takes the focus when a file goes to the bin: the Delete of the row after it, else of the row
 * before it, else Undo, as the resource list hands the focus to the next row's Remove.
 *
 * @param files - The files the list holds before the file goes.
 * @param file - The file that goes to the bin.
 * @returns The id of the control that takes the focus.
 *
 * @example
 * ```ts
 * neighbourIdOf(SAMPLE_FILES, budgetSheet) // => 'file-design-review'
 * ```
 */
function neighbourIdOf(files: readonly SampleFile[], file: SampleFile): string {
  const place = files.indexOf(file)
  const neighbour = files[place + 1] ?? files[place - 1]
  // No row is left to take the focus, so Undo takes it
  return neighbour === undefined ? UNDO_ID : rowIdOf(neighbour.id)
}

/**
 * Reads how tall a file's row stands, for the room it leaves in the list.
 *
 * @param file - The file.
 * @returns The row's height in px, or 0 when the row is not on the page.
 */
function rowHeightOf(file: SampleFile): number {
  return (
    document
      .getElementById(rowIdOf(file.id))
      ?.closest('li')
      ?.getBoundingClientRect().height ?? 0
  )
}

/**
 * Modal, Confirmation: a modal dialog centred on the screen with a title, one sentence and two buttons, opened by a
 * row's "Delete". The page behind it is inert; focus goes to the safe answer, Cancel, when it opens; Escape and Cancel
 * close it with nothing changed, and focus returns to the "Delete" that opened it. The dialog's Delete does what its
 * sentence says: the file goes to the bin, out of the list, whose count follows, and a line under the list says where
 * it went with Undo, which brings it back to its place (#949). A pointer's press leaves the row's room until the
 * pointer is done with the list ({@link useHeldRooms}), so that the next row's Delete stays where it stood; the focus
 * goes to that Delete, a control that is still there.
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
  const [binned, setBinned] = useState<readonly SampleFile[]>([])
  const files = SAMPLE_FILES.filter((file) => !binned.includes(file))
  const lastBinned = binned.at(-1)
  const { rooms, holdRoom, boxProps } = useHeldRooms()
  // The control the focus goes to when the dialog closes on Delete; Cancel and Escape leave it empty
  const focusOnClose = useRef<string | null>(null)
  // The control that takes the focus once the next draw has put it on the page, after Undo
  const focusAfterDraw = useRef<string | null>(null)

  useEffect(() => {
    const id = focusAfterDraw.current
    focusAfterDraw.current = null
    // Only a draw that follows Undo moves the focus
    if (id !== null) {
      document.getElementById(id)?.focus({ preventScroll: true })
    }
  })

  const binFile = (event: MouseEvent<HTMLButtonElement>): void => {
    const file = dialog.file
    // A pointer's press keeps the row's room; the keyboard's focus goes to the next row, which Enter there would delete
    if (event.detail > 0) {
      holdRoom({
        id: file.id,
        listId: 'files',
        index: slotIndexOf(listSlotsOf(files, rooms), file.id),
        heightPx: rowHeightOf(file),
      })
    }
    focusOnClose.current = neighbourIdOf(files, file)
    setBinned((held) => [...held, file])
  }

  const undo = (file: SampleFile): void => {
    // Undo stays while the bin holds more, and keeps the focus; the last Undo hands it to the row it brought back
    focusAfterDraw.current = binned.length > 1 ? UNDO_ID : rowIdOf(file.id)
    setBinned((held) => held.slice(0, -1))
  }

  return (
    <AlertDialog.Root
      onOpenChange={dialog.onOpenChange}
      open={dialog.isOpen}
      triggerId={dialog.triggerId}
    >
      <AppScreen inert={dialog.isOpen}>
        <div {...boxProps}>
          <FileList
            activeFileId={dialog.isOpen ? dialog.file.id : null}
            files={files}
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
            rooms={rooms}
          />
          {lastBinned === undefined ? null : (
            <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 pb-5 text-sm text-neutral-300">
              <span>{`${lastBinned.name} moved to the bin.`}</span>
              <Button
                className={QUIET_BUTTON_CLASS}
                id={UNDO_ID}
                onClick={() => {
                  undo(lastBinned)
                }}
              >
                Undo
              </Button>
            </p>
          )}
        </div>
      </AppScreen>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup
          className={`${PANEL_SURFACE_CLASS} fixed top-1/2 left-1/2 w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-white/10 p-6 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[scale,opacity] motion-safe:duration-200 motion-safe:ease-out`}
          data-covers-by-design="the entry is the modal dialog itself, and its open card lies over the page it interrupts"
          data-specimen-overlay=""
          finalFocus={() => {
            const id = focusOnClose.current
            focusOnClose.current = null
            // A close by Delete hands the focus to a control still there; Cancel and Escape give it back to the row
            return id === null ? true : document.getElementById(id)
          }}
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
            <AlertDialog.Close
              className={STRONG_BUTTON_CLASS}
              onClick={binFile}
            >
              Delete
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
