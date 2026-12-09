import { Drawer } from '@base-ui/react/drawer'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  PANEL_SURFACE_CLASS,
  PANEL_TITLE_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/class-names.ts'
import { useFileNotes } from '../shared/file-notes.ts'
import { FileDetails } from '../shared/FileDetails.tsx'
import { FileList } from '../shared/FileList.tsx'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { useRowDialog } from '../shared/row-dialog.ts'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { DRAWER_EASE_CLASS, ROW_OPENER_CLASS } from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Drawer, Overlay: a modal drawer from the right that covers part of the page and dims the rest. The page behind it
 * is inert while it is open; Escape, its close button and a press outside close it, and focus returns to the row
 * that opened it. On a touch screen a swipe to the right closes it too.
 * Under the list stands the key of its states, in the same scrolling area, so that it never moves the drawer.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--overlay`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its drawer.
 *
 * @example
 * ```tsx
 * <Overlay initialState="open" />
 * ```
 */
export default function Overlay({ initialState }: SpecimenProps): ReactElement {
  const dialog = useRowDialog(initialState)
  const notes = useFileNotes()
  return (
    <Drawer.Root
      onOpenChange={dialog.onOpenChange}
      open={dialog.isOpen}
      swipeDirection="right"
      triggerId={dialog.triggerId}
    >
      <AppScreen inert={dialog.isOpen}>
        <FileList
          activeFileId={dialog.isOpen ? dialog.file.id : null}
          // Every row's name is a trigger with the row's id: the drawer shows the file of the row that opened it, and
          // focus returns there when it closes
          renderName={(file) => (
            <Drawer.Trigger
              className={ROW_OPENER_CLASS}
              data-row-opener=""
              id={rowIdOf(file.id)}
              {...startMarkOf(file.id)}
            >
              {file.name}
            </Drawer.Trigger>
          )}
        />
        <StateKey kind="overlay" />
      </AppScreen>
      <Drawer.Portal>
        <Drawer.Backdrop className={BACKDROP_CLASS} />
        <Drawer.Viewport className="fixed inset-0 flex justify-end">
          <Drawer.Popup
            className={`${PANEL_SURFACE_CLASS} h-full w-[min(360px,90vw)] border-l border-white/10 shadow-[-24px_0_64px_rgb(0_0_0/0.5)] outline-none [transform:translateX(var(--drawer-swipe-movement-x))] data-ending-style:[transform:translateX(100%)] data-starting-style:[transform:translateX(100%)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:data-ending-style:duration-150 ${DRAWER_EASE_CLASS}`}
            data-covers-by-design="the variant is the overlay drawer itself, and its open panel lies over the page it slides over"
            data-specimen-overlay=""
          >
            <Drawer.Content className="h-full min-w-[min(320px,90vw)]">
              <FileDetails
                closeControl={
                  <Drawer.Close
                    className={QUIET_BUTTON_CLASS}
                    data-specimen-start=""
                  >
                    Close
                  </Drawer.Close>
                }
                file={dialog.file}
                notes={notes}
                title={
                  <Drawer.Title className={PANEL_TITLE_CLASS}>
                    {dialog.file.name}
                  </Drawer.Title>
                }
              />
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
