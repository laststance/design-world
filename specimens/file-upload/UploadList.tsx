import type { ReactElement } from 'react'

import { EMPTY_LIST_CLASS, LIST_CLASS } from './class-names.ts'
import { FileRow } from './FileRow.tsx'
import { MAX_FILES, isFull } from './upload-model.ts'
import type { UploadItem } from './upload-model.ts'

/** What the list says in place of its rows while it holds no file. */
export const EMPTY_LIST_TEXT =
  'No files yet. Choose, drop or paste one and it shows here.'

/** What {@link UploadList} draws. */
interface UploadListProps {
  /** The rows, in the order the files were added. */
  readonly items: readonly UploadItem[]
  /** Called with a row's id when its Remove button is pressed. */
  readonly onRemove: (id: string) => void
}

/**
 * The list of files: a heading with how many files the form holds of the most it takes, then one row for each file
 * (name, size, type, status and a Remove button), or a sentence in the empty state.
 *
 * The specimen draws it under the zone.
 *
 * @param props - The rows and what to do on Remove.
 * @returns The list's section.
 *
 * @example
 * ```tsx
 * <UploadList items={state.items} onRemove={remove} />
 * ```
 */
export function UploadList({ items, onRemove }: UploadListProps): ReactElement {
  const taken = items.filter((item) => item.status !== 'error').length
  return (
    <section aria-labelledby="files-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="files-heading"
      >
        Files
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300" data-file-count="">
        {String(taken)} of {String(MAX_FILES)} files
        {isFull({ items }) ? ', the list is full' : ''}
      </p>
      {/* An empty list is a sentence: an empty <ul> would be an empty list for a screen reader */}
      {items.length === 0 ? (
        <p className={EMPTY_LIST_CLASS} data-empty-list="">
          {EMPTY_LIST_TEXT}
        </p>
      ) : (
        <ul aria-labelledby="files-heading" className={LIST_CLASS}>
          {items.map((item) => (
            <FileRow item={item} key={item.id} onRemove={onRemove} />
          ))}
        </ul>
      )}
    </section>
  )
}
