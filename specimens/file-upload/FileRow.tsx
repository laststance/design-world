import { Button } from '@base-ui/react/button'
import { Progress } from '@base-ui/react/progress'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  FILE_FACTS_CLASS,
  FILE_NAME_CLASS,
  INDICATOR_CLASS,
  NEW_WORD_CLASS,
  ROW_CLASS,
  ROW_TEXT_CLASS,
  STATUS_LINE_CLASS,
  TRACK_CLASS,
} from './class-names.ts'
import { REMOVE_BUTTON_ATTRIBUTE } from './upload-dom.ts'
import {
  formatSize,
  SOURCE_LABELS,
  statusLineOf,
  typeLabelOf,
} from './upload-model.ts'
import type { UploadItem } from './upload-model.ts'

/** What {@link RowFace} and {@link FileRow} draw. */
interface RowProps {
  /** The row. */
  readonly item: UploadItem
}

/**
 * The inside of a row: the file's name, its size, type and way in, its status in words and, for a file that was taken,
 * its bar. The real rows and the samples of the state key both draw it, so that they cannot drift apart.
 *
 * It holds nothing that takes focus, so a sample that is hidden from assistive technology stays valid.
 *
 * @param props - The row.
 * @returns The row's content.
 *
 * @example
 * ```tsx
 * <RowFace item={item} />
 * ```
 */
export function RowFace({ item }: RowProps): ReactElement {
  return (
    <div className={ROW_TEXT_CLASS}>
      <p className={FILE_NAME_CLASS}>
        <span>{item.name}</span>
        {item.fresh ? <span className={NEW_WORD_CLASS}>New</span> : null}
      </p>
      <p className={FILE_FACTS_CLASS}>
        {formatSize(item.size)} · {typeLabelOf(item.type)} ·{' '}
        {SOURCE_LABELS[item.source]}
      </p>
      <p className={STATUS_LINE_CLASS} data-status-line="">
        {statusLineOf(item)}
      </p>
      {/* A refused file never started, so it has no bar */}
      {item.status === 'error' ? null : (
        <Progress.Root className="block" value={item.progress}>
          <Progress.Label className="sr-only">
            Upload of {item.name}
          </Progress.Label>
          <Progress.Track className={TRACK_CLASS}>
            <Progress.Indicator
              className={INDICATOR_CLASS}
              // Base UI sets a width from the value; the fill is as wide as its track and slides in instead
              style={{
                translate: `${String(item.progress - 100)}% 0`,
                width: '100%',
              }}
            />
          </Progress.Track>
        </Progress.Root>
      )}
    </div>
  )
}

/** What {@link FileRow} draws. */
interface FileRowProps extends RowProps {
  /** Called with the row's id when the Remove button is pressed. */
  readonly onRemove: (id: string) => void
}

/**
 * One row of the list: the file's face and a Remove button named after the file. A press on Remove stops an upload on
 * its way and takes the row out whatever its status.
 *
 * The list draws one for each file.
 *
 * @param props - The row and what to do on Remove.
 * @returns The list item.
 *
 * @example
 * ```tsx
 * <FileRow item={item} onRemove={(id) => dispatch({ type: 'remove', id })} />
 * ```
 */
export function FileRow({ item, onRemove }: FileRowProps): ReactElement {
  return (
    <li
      className={ROW_CLASS}
      data-file-id={item.id}
      data-fresh={item.fresh ? '' : undefined}
      data-status={item.status}
    >
      <RowFace item={item} />
      <Button
        {...{ [REMOVE_BUTTON_ATTRIBUTE]: item.id }}
        className={QUIET_BUTTON_CLASS}
        onClick={() => {
          onRemove(item.id)
        }}
      >
        Remove<span className="sr-only"> {item.name}</span>
      </Button>
    </li>
  )
}
