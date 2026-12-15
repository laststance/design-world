import type { ReactElement, ReactNode } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BOX_CLASS,
  CELL_CLASS,
  CELL_CODE_CLASS,
  CELL_END_CLASS,
  CELL_PADDING_CLASS,
  CELL_TEXT_CLASS,
  EDITOR_CLASS,
  ERROR_MARK_CLASS,
  FLOWING_CLASS,
  HANDLE_CLASS,
  HANDLE_LINE_CLASS,
  HEADER_CELL_CLASS,
  PINNED_EDGE_CLASS,
  ROW_CLASS,
} from './class-names.ts'
import { SkeletonRows } from './Placeholders.tsx'
import { SortMark } from './SortMark.tsx'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The look the row is pinned in: `hover` or `selected`; none for a row at rest. */
  readonly pinned?: string
  readonly children: ReactNode
}

/**
 * A row of two cells pinned in one state, for the key: the classes of a real row, with the state held on by an attribute
 * instead of by the pointer or the selection.
 *
 * @param props - The sample's id, its pinned look and its cells.
 * @returns The sample row.
 */
function SampleRow({ id, pinned, children }: SampleRowProps): ReactElement {
  return (
    <div
      className={`${ROW_CLASS} relative w-36 overflow-hidden border border-white/10`}
      data-pinned={pinned}
      data-sample={id}
    >
      {children}
    </div>
  )
}

/** What {@link SampleCell} draws. */
interface SampleCellProps {
  /** The look the cell is pinned in: `focus`; none for a cell at rest. */
  readonly pinned?: string
  /** Whether the cell is a cell of a read-only column. */
  readonly isReadOnly?: boolean
  /** The width class of the cell. */
  readonly width: string
  /** Whether the cell leans to the end, as a number does. */
  readonly isNumber?: boolean
  readonly children: ReactNode
}

/**
 * A cell pinned in one state, for the key.
 *
 * @param props - Its pinned look, its width and its words.
 * @returns The sample cell.
 */
function SampleCell({
  pinned,
  isReadOnly = false,
  width,
  isNumber = false,
  children,
}: SampleCellProps): ReactElement {
  return (
    <div
      className={`${CELL_CLASS} ${CELL_PADDING_CLASS} ${FLOWING_CLASS} ${width} ${isNumber ? CELL_END_CLASS : ''}`}
      data-pinned={pinned}
      data-readonly={isReadOnly ? '' : undefined}
    >
      {children}
    </div>
  )
}

/** A check box drawn checked, for the selected sample. */
function CheckedBox(): ReactElement {
  return (
    <span className={BOX_CLASS} data-checked="">
      <CheckIcon className="size-3.5" />
    </span>
  )
}

/**
 * The states of the grid, named. The grid above shows each of them as it is used; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Nobody is touching the grid: rows sit on a dark surface with thin rules between them.',
    sample: (
      <SampleRow id="idle">
        <SampleCell width="w-24">
          <span className={CELL_TEXT_CLASS}>Brass hinge</span>
        </SampleCell>
        <SampleCell isNumber width="w-12">
          17
        </SampleCell>
      </SampleRow>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a row: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <SampleRow id="hover" pinned="hover">
        <SampleCell width="w-24">
          <span className={CELL_TEXT_CLASS}>Brass hinge</span>
        </SampleCell>
        <SampleCell isNumber width="w-12">
          17
        </SampleCell>
      </SampleRow>
    ),
  },
  {
    id: 'focused-cell',
    name: 'Focused cell',
    description:
      'The keyboard, a click or a tap is on one cell: a white line is drawn inside its edge. The grid has this one stop for the Tab key.',
    sample: (
      <SampleRow id="focused-cell">
        <SampleCell pinned="focus" width="w-24">
          <span className={CELL_TEXT_CLASS}>Brass hinge</span>
        </SampleCell>
        <SampleCell isNumber width="w-12">
          17
        </SampleCell>
      </SampleRow>
    ),
  },
  {
    id: 'editing',
    name: 'Editing',
    description:
      'Enter, F2 or a double click opened the cell: a field fills it with a white line round it. Enter saves and Escape cancels.',
    sample: (
      <div className="relative h-11 w-36" data-sample="editing">
        <div className={`${EDITOR_CLASS} flex items-center`}>17</div>
      </div>
    ),
  },
  {
    id: 'cell-error',
    name: 'Cell error',
    description:
      'The value is not allowed: the line round the field turns dashed and rose, the word Not allowed marks the cell, and the status says why.',
    sample: (
      <div className="relative h-11 w-36" data-sample="cell-error">
        <div className={`${EDITOR_CLASS} flex items-center`} data-invalid="">
          12x
        </div>
        <span className={ERROR_MARK_CLASS}>Not allowed</span>
      </div>
    ),
  },
  {
    id: 'selected-row',
    name: 'Selected row',
    description:
      "The row's check box is ticked and its surface is lighter; the page counts the selected rows in words.",
    sample: (
      <SampleRow id="selected-row" pinned="selected">
        <SampleCell width="w-12">
          <CheckedBox />
        </SampleCell>
        <SampleCell width="w-24">
          <span className={CELL_TEXT_CLASS}>Brass hinge</span>
        </SampleCell>
      </SampleRow>
    ),
  },
  {
    id: 'sorted-ascending',
    name: 'Sorted ascending',
    description:
      'The header of the sorted column carries an arrow that points up and says ascending to a screen reader; the smallest value is first.',
    sample: (
      <div
        className={`${HEADER_CELL_CLASS} ${FLOWING_CLASS} w-36`}
        data-sample="sorted-ascending"
        data-sort="ascending"
      >
        <span className="truncate">Quantity</span>
        <SortMark direction="ascending" />
      </div>
    ),
  },
  {
    id: 'sorted-descending',
    name: 'Sorted descending',
    description:
      'The same header with an arrow that points down: the largest value is first. A third press clears the sort.',
    sample: (
      <div
        className={`${HEADER_CELL_CLASS} ${FLOWING_CLASS} w-36`}
        data-sample="sorted-descending"
        data-sort="descending"
      >
        <span className="truncate">Quantity</span>
        <SortMark direction="descending" />
      </div>
    ),
  },
  {
    id: 'resizing',
    name: 'Resizing',
    description:
      'A handle at the edge of a header is being dragged: its line turns white and the status names the column. A finger has 44 px to take it by.',
    sample: (
      <div
        className={`${HEADER_CELL_CLASS} ${FLOWING_CLASS} w-28`}
        data-sample="resizing"
      >
        <span className="truncate">Note</span>
        <div className={HANDLE_CLASS} data-resizing="">
          <span className={HANDLE_LINE_CLASS} />
        </div>
      </div>
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'The records are on their way: bars stand where the rows will be, and the grid says it is busy.',
    sample: (
      <div className="h-11 w-36 overflow-hidden" data-sample="loading">
        <SkeletonRows count={1} widthPx={null} />
      </div>
    ),
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'The filter matches no record: a sentence stands in the room of the rows and says what to do.',
    sample: (
      <p
        className="grid h-11 w-36 place-items-center rounded border border-dashed border-white/25 text-center text-xs text-neutral-300"
        data-sample="empty"
      >
        No record matches
      </p>
    ),
  },
  {
    id: 'read-only',
    name: 'Read-only cell',
    description:
      'A cell of the Code column is grey and monospaced; Enter on it says it is read-only and opens nothing.',
    sample: (
      <SampleRow id="read-only">
        <SampleCell isReadOnly width="w-24">
          <span className={CELL_CODE_CLASS}>PT-0001</span>
        </SampleCell>
      </SampleRow>
    ),
  },
  {
    id: 'pinned-column',
    name: 'Pinned column',
    description:
      'The first column stays in place while the others scroll sideways under it; a brighter line marks its edge. On a phone the columns narrow, so that each stands whole beside it at the width it starts with; a long value ends in an ellipsis.',
    sample: (
      <SampleRow id="pinned-column">
        <div
          className={`${CELL_CLASS} ${CELL_PADDING_CLASS} ${FLOWING_CLASS} ${PINNED_EDGE_CLASS} w-20`}
        >
          <span className={CELL_TEXT_CLASS}>Brass hinge</span>
        </div>
        <SampleCell width="w-20">Hardware</SampleCell>
      </SampleRow>
    ),
  },
]

/**
 * The key under the grid: each state of the grid, named and held still. Beside the real grid, which shows each state as
 * it is used, this is the page naming what every look is.
 *
 * The specimen draws it at the bottom; the Kanban board and the file upload draw theirs the same way.
 *
 * @returns The section of the named states.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the grid, held still and named. The live grid above shows each of them as you use it."
      states={NAMED_STATES}
    />
  )
}
