import type { ReactElement, ReactNode } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CHEVRON_BOX_CLASS,
  LEVEL_INDENT_CLASS,
  PINNED_CELL_CLASS,
  PINNED_CELL_FOCUS_CLASS,
  PINNED_ROW_CLASS,
  PINNED_ROW_SHAPE_CLASS,
  TITLE_CELL_CLASS,
} from './class-names.ts'
import { ChevronMark, TaskTitle } from './TaskRow.tsx'

/** What {@link RowSample} draws. */
interface RowSampleProps {
  /** The pinned look of the row: a key of {@link PINNED_ROW_CLASS}. */
  readonly pinned: keyof typeof PINNED_ROW_CLASS
  /** The task's name. */
  readonly title: string
  /** The depth of the row, 1 to 3. */
  readonly level: number
  /** `closed` or `open` for a parent, `leaf` for a row with no children, `bare` for a row with no place for a chevron. */
  readonly kind: 'closed' | 'open' | 'leaf' | 'bare'
  /** Whether the task is archived. */
  readonly isArchived?: boolean
  /** Whether the first cell, instead of the whole row, shows the keyboard's outline. */
  readonly hasCellFocus?: boolean
}

/**
 * One row of the grid held still in a state: the real row's shape, cells and chevron, with the state held on by plain
 * classes instead of by the pointer, the keyboard or the row's attributes.
 *
 * @param props - The pinned look, the task's words, the depth and the kind of row.
 * @returns The sample.
 */
function RowSample({
  pinned,
  title,
  level,
  kind,
  isArchived = false,
  hasCellFocus = false,
}: RowSampleProps): ReactElement {
  return (
    <div className={`${PINNED_ROW_SHAPE_CLASS} ${PINNED_ROW_CLASS[pinned]}`}>
      <div
        className={`${TITLE_CELL_CLASS} ${hasCellFocus ? PINNED_CELL_FOCUS_CLASS : ''}`}
      >
        <span
          className={`flex min-w-0 items-center gap-1 ${LEVEL_INDENT_CLASS[level] ?? ''} ${hasCellFocus ? 'me-2' : ''}`}
        >
          {kind === 'bare' ? null : (
            <span className={`${CHEVRON_BOX_CLASS} text-neutral-300`}>
              {kind === 'leaf' ? null : (
                <ChevronMark isExpanded={kind === 'open'} />
              )}
            </span>
          )}
          <TaskTitle isArchived={isArchived} title={title} />
        </span>
      </div>
      <div className={PINNED_CELL_CLASS}>Mar 5</div>
    </div>
  )
}

/** What {@link GridSample} draws. */
interface GridSampleProps {
  /** The rows of the sample. */
  readonly children: ReactNode
}

/**
 * A few rows in the grid's box, held still in the state key.
 *
 * @param props - The rows.
 * @returns The sample.
 */
function GridSample({ children }: GridSampleProps): ReactElement {
  return (
    <div className="overflow-hidden rounded-lg border border-white/15 bg-neutral-950">
      {children}
    </div>
  )
}

/**
 * The states of the tree grid, named. The grid above shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'collapsed',
    name: 'Row closed',
    description:
      'A parent whose children are hidden: its chevron points right and the row says aria-expanded false. The Right arrow or a press on the chevron opens it.',
    sample: (
      <GridSample>
        <RowSample kind="closed" level={1} pinned="rest" title="Events" />
      </GridSample>
    ),
  },
  {
    id: 'expanded',
    name: 'Row open',
    description:
      'The children are drawn under the parent, one level further in, and the chevron points down. The Left arrow closes the row again.',
    sample: (
      <GridSample>
        <RowSample kind="open" level={1} pinned="rest" title="Launch" />
        <RowSample kind="leaf" level={2} pinned="rest" title="Legal" />
      </GridSample>
    ),
  },
  {
    id: 'leaf',
    name: 'Row with no children',
    description:
      'A row that has nothing under it keeps an empty place where the chevron would be, and has no aria-expanded at all, so it is not told as a parent.',
    sample: (
      <GridSample>
        <RowSample kind="leaf" level={1} pinned="rest" title="Budget" />
      </GridSample>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a row: its surface gets a little lighter. A touch screen has no hover.',
    sample: (
      <GridSample>
        <RowSample kind="leaf" level={1} pinned="hover" title="Budget" />
      </GridSample>
    ),
  },
  {
    id: 'row-focus',
    name: 'Row focused',
    description:
      'The keyboard is on the whole row: a white outline runs round it. Tab brings the keyboard here, and Up and Down move from row to row.',
    sample: (
      <GridSample>
        <RowSample kind="closed" level={1} pinned="focus" title="Events" />
      </GridSample>
    ),
  },
  {
    id: 'cell-focus',
    name: 'Cell focused',
    description:
      'The Right arrow from a row steps into its first cell, and then from cell to cell. The outline shrinks to the one cell, and Up and Down keep the column.',
    sample: (
      <GridSample>
        <RowSample
          hasCellFocus
          kind="leaf"
          level={2}
          pinned="rest"
          title="Venue"
        />
      </GridSample>
    ),
  },
  {
    id: 'selected',
    name: 'Row chosen',
    description:
      'Space or a press chooses a row: a white bar stands at its start and it says aria-selected true. Several rows can be chosen, and a closed parent keeps its children chosen.',
    sample: (
      <GridSample>
        <RowSample kind="leaf" level={2} pinned="selected" title="Venue" />
      </GridSample>
    ),
  },
  {
    id: 'disabled',
    name: 'Row archived',
    description:
      'An archived task is dim and carries a badge that says so. The keyboard still stops on it, but Enter and Space only say why it cannot be opened or chosen.',
    sample: (
      <GridSample>
        <RowSample
          isArchived
          kind="bare"
          level={1}
          pinned="disabled"
          title="Old"
        />
      </GridSample>
    ),
  },
  {
    id: 'nesting',
    name: 'Level, place and size',
    description:
      'Each level is pushed in one step, and the row tells a screen reader its level, its place among its siblings and how many siblings it has.',
    sample: (
      <div className="rounded-lg border border-white/15 bg-neutral-950 p-2 font-mono text-xs leading-5 text-neutral-300">
        <div>aria-level 3</div>
        <div>aria-posinset 1</div>
        <div>aria-setsize 2</div>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live grid is. */
export const STATES_INTRO =
  'Every state of the tree grid, held still and named. Use the grid above to see each one as it happens.'
