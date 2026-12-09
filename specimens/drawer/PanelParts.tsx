import { Button } from '@base-ui/react/button'
import type { ReactElement, RefObject } from 'react'

import { PANEL_TITLE_CLASS, QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import type { FileNotes } from '../shared/file-notes.ts'
import { FileDetails } from '../shared/FileDetails.tsx'
import { FileList } from '../shared/FileList.tsx'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'

import { ROW_OPENER_CLASS } from './class-names.ts'
import type { RowPanel } from './row-panel.ts'

/** What {@link PanelFileList} needs of the panel its rows open. */
interface PanelFileListProps {
  readonly panel: RowPanel
  /** The id of the panel's element, which every row says it controls. */
  readonly panelId: string
  /** Whether the panel is a dialog, which a row then announces; not by default. */
  readonly opensDialog?: boolean
  /** Opens the panel on a file. */
  readonly onOpen: (fileId: string) => void
}

/**
 * The file list of a drawer specimen whose details stand in the layout: every row's name is a button with the row's
 * id, which opens its file in the panel and says whether the panel shows it. The first row's button is where the
 * reader's work starts while the panel is closed.
 *
 * The Push and Inline specimens render it inside their screen.
 *
 * @param props - The panel, its element's id, what kind of panel it is, and what a press on a row does.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <PanelFileList onOpen={panel.open} panel={panel} panelId={panelId} />
 * ```
 */
export function PanelFileList({
  panel,
  panelId,
  opensDialog = false,
  onOpen,
}: PanelFileListProps): ReactElement {
  return (
    <FileList
      activeFileId={panel.isOpen ? panel.file.id : null}
      renderName={(file) => (
        <Button
          aria-controls={panelId}
          aria-expanded={panel.isOpen && panel.file.id === file.id}
          aria-haspopup={opensDialog ? 'dialog' : undefined}
          className={ROW_OPENER_CLASS}
          data-row-opener=""
          id={rowIdOf(file.id)}
          onClick={() => {
            onOpen(file.id)
          }}
          {...startMarkOf(file.id)}
        >
          {file.name}
        </Button>
      )}
    />
  )
}

/** What {@link PanelDetails} shows. */
interface PanelDetailsProps {
  readonly panel: RowPanel
  readonly notes: FileNotes
  /** The id of the heading, which names the panel. */
  readonly headingId: string
  /** The ref to attach to the close button, for a panel that takes focus when it opens. */
  readonly closeRef?: RefObject<HTMLButtonElement | null>
}

/**
 * The content of a panel that stands in the layout: the file's details under a heading that names the panel, with a
 * visible close button that is where focus goes when the reader enters the specimen.
 *
 * The Push and Inline specimens render it inside their panel.
 *
 * @param props - The panel, the reader's notes on the files, the heading's id and the close button's ref.
 * @returns The panel's content.
 *
 * @example
 * ```tsx
 * <PanelDetails headingId={headingId} notes={notes} panel={panel} />
 * ```
 */
export function PanelDetails({
  panel,
  notes,
  headingId,
  closeRef,
}: PanelDetailsProps): ReactElement {
  return (
    <FileDetails
      closeControl={
        <Button
          className={QUIET_BUTTON_CLASS}
          data-specimen-start=""
          onClick={panel.close}
          ref={closeRef}
        >
          Close
        </Button>
      }
      file={panel.file}
      notes={notes}
      title={
        <h2 className={PANEL_TITLE_CLASS} id={headingId}>
          {panel.file.name}
        </h2>
      }
    />
  )
}
