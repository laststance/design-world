import { Drawer } from '@base-ui/react/drawer'
import type { ReactElement } from 'react'

import {
  PANEL_TITLE_CLASS,
  QUIET_BUTTON_CLASS,
  ROW_OPENER_CLASS,
} from '../shared/class-names.ts'
import { FileDetails } from '../shared/FileDetails.tsx'
import { FileList } from '../shared/FileList.tsx'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'

/**
 * The file list of a Base UI drawer specimen: every row's name is a `Drawer.Trigger` with the row's id, so that the
 * drawer shows the file of the row that opened it and focus returns there when it closes. The first row's trigger is
 * where the reader's work starts while the drawer is closed.
 *
 * The Overlay and Push specimens render it inside their `Drawer.Root`.
 *
 * @param props - The open file's id, which its row marks, or `null` while the drawer is closed.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <DrawerFileList activeFileId={dialog.isOpen ? dialog.file.id : null} />
 * ```
 */
export function DrawerFileList({
  activeFileId,
}: {
  readonly activeFileId: string | null
}): ReactElement {
  return (
    <FileList
      activeFileId={activeFileId}
      renderName={(file) => (
        <Drawer.Trigger
          className={ROW_OPENER_CLASS}
          id={rowIdOf(file.id)}
          {...startMarkOf(file.id)}
        >
          {file.name}
        </Drawer.Trigger>
      )}
    />
  )
}

/**
 * The content of a Base UI drawer specimen's popup: the file's details under a `Drawer.Title`, with a visible
 * `Drawer.Close` that is where focus goes when the reader enters the specimen.
 *
 * The Overlay and Push specimens render it inside their `Drawer.Popup`.
 *
 * @param props - The file to show.
 * @returns The drawer's content.
 *
 * @example
 * ```tsx
 * <DrawerFileDetails file={dialog.file} />
 * ```
 */
export function DrawerFileDetails({
  file,
}: {
  readonly file: SampleFile
}): ReactElement {
  return (
    <Drawer.Content className="h-full min-w-[min(320px,90vw)]">
      <FileDetails
        closeControl={
          <Drawer.Close className={QUIET_BUTTON_CLASS} data-specimen-start="">
            Close
          </Drawer.Close>
        }
        file={file}
        title={
          <Drawer.Title className={PANEL_TITLE_CLASS}>{file.name}</Drawer.Title>
        }
      />
    </Drawer.Content>
  )
}
