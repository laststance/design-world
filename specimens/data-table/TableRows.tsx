import type { ReactElement } from 'react'

import {
  CELL_CLASS,
  CHECK_CELL_CLASS,
  LOCKED_WORD_CLASS,
  MESSAGE_CELL_CLASS,
  MESSAGE_STACK_CLASS,
  MESSAGE_TEXT_CLASS,
  MESSAGE_TITLE_CLASS,
  NUMBER_CELL_CLASS,
  ROW_CLASS,
  ROW_HEADER_CELL_CLASS,
  SKELETON_BAR_CLASS,
  SKELETON_BOX_CLASS,
} from './class-names.ts'
import type { FileRecord } from './sample-records.ts'
import { formatDay, formatSize } from './table-model.ts'
import { TableCheckbox } from './TableCheckbox.tsx'

/** The number of cells in a row: the checkbox and the five columns. A message row spans them all. */
const CELLS_IN_A_ROW = 6

/** What {@link RecordRows} draws. */
interface RecordRowsProps {
  /** The rows of the page, in the order the sort gives. */
  readonly records: readonly FileRecord[]
  /** The ids of the selected rows. */
  readonly selected: readonly string[]
  /** Called with a row's id when its checkbox is ticked or unticked. */
  readonly onToggle: (id: string) => void
}

/**
 * The rows of the page: a checkbox, the file's name as the row's header cell, and its kind, status, size and day. A
 * selected row says so with its ticked box and a stronger face; a locked row says Locked in words and has a box that
 * cannot be ticked.
 *
 * The specimen draws it inside the table's `tbody` while the files are ready.
 *
 * @param props - The rows, the selection and the handler.
 * @returns The rows.
 *
 * @example
 * ```tsx
 * <tbody><RecordRows onToggle={() => {}} records={[]} selected={[]} /></tbody>
 * ```
 */
export function RecordRows({
  records,
  selected,
  onToggle,
}: RecordRowsProps): ReactElement {
  return (
    <>
      {records.map((record, index) => {
        const isSelected = selected.includes(record.id)
        return (
          <tr
            className={ROW_CLASS}
            data-locked={record.locked ? '' : undefined}
            data-row-id={record.id}
            data-selected={isSelected ? '' : undefined}
            // Key by slot index so switching pages updates the 10 existing rows in place instead of removing and
            // re-inserting 480px of rows above the pager, which made WebKit scroll-anchor `<main>` by +480px
            key={index}
          >
            <td className={CHECK_CELL_CLASS}>
              <TableCheckbox
                checked={isSelected}
                disabled={record.locked}
                label={`Select ${record.name}`}
                onToggle={() => {
                  onToggle(record.id)
                }}
              />
            </td>
            <th className={ROW_HEADER_CELL_CLASS} scope="row">
              {record.name}
              {record.locked ? (
                <span className={LOCKED_WORD_CLASS}>Locked</span>
              ) : null}
            </th>
            <td className={CELL_CLASS}>{record.kind}</td>
            <td className={CELL_CLASS}>{record.status}</td>
            <td className={`${CELL_CLASS} ${NUMBER_CELL_CLASS}`}>
              {formatSize(record.sizeKb)}
            </td>
            <td className={CELL_CLASS}>{formatDay(record.modified)}</td>
          </tr>
        )
      })}
    </>
  )
}

/** The widths of the bars of one skeleton row, one for each cell after the checkbox. */
const SKELETON_BAR_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/2', 'w-3/4']

/**
 * The rows of a table that is loading: grey bars where the words will be. They are hidden from assistive technology,
 * which hears the live region say that the files load, and they stand still for a reader who asked for less motion.
 *
 * The specimen draws it inside the table's `tbody` while the files load.
 *
 * @param props - How many rows to draw.
 * @returns The skeleton rows.
 *
 * @example
 * ```tsx
 * <tbody><SkeletonRows count={5} /></tbody>
 * ```
 */
export function SkeletonRows({
  count,
}: {
  readonly count: number
}): ReactElement {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <tr
          aria-hidden="true"
          className={ROW_CLASS}
          data-skeleton=""
          key={index}
        >
          <td className={CHECK_CELL_CLASS}>
            <span className={SKELETON_BOX_CLASS} />
          </td>
          {SKELETON_BAR_WIDTHS.map((width) => (
            <td className={CELL_CLASS} key={width + String(index)}>
              <span className={`${SKELETON_BAR_CLASS} ${width}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** What {@link MessageRow} draws. */
interface MessageRowProps {
  /** The heading of the message. */
  readonly title: string
  /** The sentence under the heading. */
  readonly text: string
  /** The button under the sentence. */
  readonly action: ReactElement
  /** The row's name for the tests and the key: `empty` or `error`. */
  readonly kind: 'empty' | 'error'
}

/**
 * The one row that stands in the place of the rows when there are none to show: the empty state (no file matches the
 * filters) and the error state (the files failed to load). It holds a heading, a sentence and a way out.
 *
 * The specimen draws it inside the table's `tbody` for those two states.
 *
 * @param props - The heading, the sentence, the button and the kind.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <tbody><MessageRow action={<button type="button">Try again</button>} kind="error" text="Try again." title="Could not load" /></tbody>
 * ```
 */
export function MessageRow({
  title,
  text,
  action,
  kind,
}: MessageRowProps): ReactElement {
  return (
    <tr data-message={kind}>
      <td className={MESSAGE_CELL_CLASS} colSpan={CELLS_IN_A_ROW}>
        <div className={MESSAGE_STACK_CLASS}>
          <h2 className={MESSAGE_TITLE_CLASS}>{title}</h2>
          <p className={MESSAGE_TEXT_CLASS}>{text}</p>
          {action}
        </div>
      </td>
    </tr>
  )
}
