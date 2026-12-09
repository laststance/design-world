import type { ReactElement, ReactNode } from 'react'

import { SAMPLE_FILES } from './sample-files.ts'
import type { SampleFile } from './sample-files.ts'

/** What {@link FileList} shows in each row besides the file's facts. */
interface FileListProps {
  /** The row's name: the control that opens the file (a trigger), or plain text when the row opens nothing. */
  readonly renderName: (file: SampleFile) => ReactNode
  /** A control at the end of the row (Confirmation's "Delete"); none by default. */
  readonly renderAction?: (file: SampleFile) => ReactNode
  /** The file whose drawer or panel is open, which its row marks; none by default. */
  readonly activeFileId?: string | null
}

/**
 * The list of sample files every specimen shows: a heading with the count, then one row per file with its name,
 * kind, last edit and status. Each specimen decides what a row's name is (the trigger of its drawer, dialog or
 * panel) and whether a row has an action.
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
        <p className="text-sm text-neutral-400">{SAMPLE_FILES.length} files</p>
      </div>
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {SAMPLE_FILES.map((file) => (
          <li
            className="relative flex items-center gap-4 px-2 py-3 data-active:bg-white/[0.07] has-[[data-row-opener]:active]:brightness-[0.82] motion-safe:transition-[filter] motion-safe:duration-150"
            data-active={file.id === activeFileId ? '' : undefined}
            key={file.id}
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
        ))}
      </ul>
    </section>
  )
}
