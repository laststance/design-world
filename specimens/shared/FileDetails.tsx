import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { FileNotes } from './file-notes.ts'
import type { SampleFile } from './sample-files.ts'

/** What {@link FileDetails} shows around a file's facts. */
interface FileDetailsProps {
  /** The file whose details show. */
  readonly file: SampleFile
  /** The reader's notes: the field shows, and changes, the one on this file. */
  readonly notes: FileNotes
  /** The heading with the file's name: Base UI's drawer title, or a plain heading in a panel. */
  readonly title: ReactNode
  /** The visible close control of the drawer or panel. */
  readonly closeControl: ReactNode
}

/**
 * The details of one sample file, as the drawers and the inline panel show them: the file's name with the close
 * control beside it, its kind and last edit, its facts, and a notes field, so that the keyboard has something to
 * reach and to leave.
 *
 * The Overlay, Push and Inline specimens render it inside their drawer or panel.
 *
 * @param props - The file, the reader's notes, the file's heading and the close control.
 * @returns The details.
 *
 * @example
 * ```tsx
 * <FileDetails file={file} notes={notes} title={<Drawer.Title>{file.name}</Drawer.Title>} closeControl={<Drawer.Close>Close</Drawer.Close>} />
 * ```
 */
export function FileDetails({
  file,
  notes,
  title,
  closeControl,
}: FileDetailsProps): ReactElement {
  const notesId = useId()
  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="min-w-0">
          {title}
          <p className="mt-1 text-sm text-neutral-400">
            {file.kind} · {file.edited}
          </p>
        </div>
        {closeControl}
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-neutral-400">Status</dt>
          <dd>{file.status}</dd>
          <dt className="text-neutral-400">Shared with</dt>
          <dd>Design team</dd>
          <dt className="text-neutral-400">Folder</dt>
          <dd>Files</dd>
        </dl>
        <label
          className="mt-5 block text-sm font-medium text-neutral-200"
          htmlFor={notesId}
        >
          Notes
        </label>
        <textarea
          className="mt-2 block w-full resize-none rounded-md border border-white/15 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          id={notesId}
          onChange={(event) => {
            notes.writeNote(file, event.target.value)
          }}
          placeholder="Add a note for the team"
          rows={4}
          value={notes.noteOn(file)}
        />
      </div>
    </div>
  )
}
