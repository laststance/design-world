import type { ReactElement, ReactNode } from 'react'

import { listSlotsOf } from './held-rooms.ts'
import type { HeldRoom } from './held-rooms.ts'
import { SAMPLE_FILES } from './sample-files.ts'
import type { SampleFile } from './sample-files.ts'

/** No room held. */
const NO_ROOMS: readonly HeldRoom[] = []

/** What {@link FileList} shows in each row besides the file's facts. */
interface FileListProps {
  /** The row's name: the control that opens the file (a trigger), or plain text when the row opens nothing. */
  readonly renderName: (file: SampleFile) => ReactNode
  /** A control at the end of the row (Confirmation's "Delete"); none by default. */
  readonly renderAction?: (file: SampleFile) => ReactNode
  /** The file whose drawer or panel is open, which its row marks; none by default. */
  readonly activeFileId?: string | null
  /** The files the list holds, in order, which the count follows (Confirmation's list once a file is in the bin); every sample file by default. */
  readonly files?: readonly SampleFile[]
  /** The rooms of the files a press has just taken out, each drawn empty at its file's place ({@link listSlotsOf}); none by default. */
  readonly rooms?: readonly HeldRoom[]
}

/**
 * The list of sample files every specimen shows: a heading with the count, then one row per file with its name,
 * kind, last edit and status. Each specimen decides what a row's name is (the trigger of its drawer, dialog or
 * panel) and whether a row has an action. A specimen that takes files out of the list (Confirmation) hands it the files
 * left and the rooms of those a press has just taken, so that no row slides under the pointer.
 *
 * Every specimen renders it inside its {@link AppScreen}.
 *
 * @param props - How each row's name and action render, and which file is open.
 * @returns The heading and the list.
 *
 * @example
 * ```tsx
 * <FileList renderName={(file) => <Drawer.Trigger id={rowIdOf(file.id)}>{file.name}</Drawer.Trigger>} />
 * ```
 */
export function FileList({
  renderName,
  renderAction,
  activeFileId = null,
  files = SAMPLE_FILES,
  rooms = NO_ROOMS,
}: FileListProps): ReactElement {
  return (
    <section aria-labelledby="files-heading" className="px-6 py-5">
      <div className="flex items-center justify-between gap-4">
        <h1
          className="text-xl font-semibold text-neutral-50"
          id="files-heading"
        >
          Files
        </h1>
        {/* A count that a press changes in place (Confirmation's) keeps one width for each digit */}
        <p className="text-sm text-neutral-400 tabular-nums">
          {countOf(files.length)}
        </p>
      </div>
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {listSlotsOf(files, rooms).map((slot) =>
          // A room stands where a file a press has just taken out stood, as tall as its row was
          slot.type === 'room' ? (
            <li
              aria-hidden="true"
              className="border border-dashed border-white/15"
              data-room={slot.id}
              key={`room:${slot.id}`}
              style={{ height: slot.heightPx }}
            />
          ) : (
            <FileRow
              activeFileId={activeFileId}
              file={slot.item}
              key={slot.item.id}
              renderAction={renderAction}
              renderName={renderName}
            />
          ),
        )}
      </ul>
    </section>
  )
}

/**
 * Says how many files the list holds.
 *
 * @param count - The number of files.
 * @returns The count in words.
 *
 * @example
 * ```ts
 * countOf(1) // => '1 file'
 * ```
 */
function countOf(count: number): string {
  // One file is a file; any other number is files
  return count === 1 ? '1 file' : `${String(count)} files`
}

/**
 * One row of the list: the file's picture, its name, its kind and last edit, its status and the row's action.
 *
 * {@link FileList} draws one for each file it holds.
 *
 * @param props - The file, which file is open, and how the row's name and action render.
 * @returns The row.
 */
function FileRow({
  file,
  activeFileId,
  renderName,
  renderAction,
}: Pick<FileListProps, 'renderName' | 'renderAction'> & {
  readonly file: SampleFile
  readonly activeFileId: string | null
}): ReactElement {
  return (
    <li
      className="relative flex items-center gap-4 px-2 py-3 data-active:bg-white/[0.07] has-[[data-row-opener]:active]:brightness-[0.82] motion-safe:transition-[filter] motion-safe:duration-150"
      data-active={file.id === activeFileId ? '' : undefined}
    >
      <span
        aria-hidden="true"
        className="size-8 shrink-0 rounded-md bg-white/10"
      />
      <div className="flex min-w-0 flex-1 flex-col items-start">
        {renderName(file)}
        <p className="text-sm text-neutral-400">
          {file.kind} · {file.edited}
        </p>
      </div>
      <span className="hidden shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-neutral-300 sm:inline">
        {file.status}
      </span>
      {renderAction?.(file)}
    </li>
  )
}
