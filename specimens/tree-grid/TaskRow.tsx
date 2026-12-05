import type { ReactElement } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import {
  BADGE_CLASS,
  CELL_CLASS,
  CHEVRON_BOX_CLASS,
  CHEVRON_BUTTON_CLASS,
  CHEVRON_CLOSED_CLASS,
  CHEVRON_ICON_CLASS,
  CHEVRON_OPEN_CLASS,
  LEVEL_INDENT_CLASS,
  ROW_CLASS,
  TITLE_CELL_CLASS,
} from './class-names.ts'
import { COLUMN_NAMES } from './tree-grid-model.ts'
import type { TreeGridFocus, VisibleRow } from './tree-grid-model.ts'

/** What {@link ChevronMark} draws. */
interface ChevronMarkProps {
  /** Whether the row is open, so that the chevron points down. */
  readonly isExpanded: boolean
}

/**
 * The chevron of a parent row: points to the right while the row is closed and down once it is open. It is hidden from
 * assistive technology, because the row's `aria-expanded` says it in words.
 *
 * The row's chevron button and the samples of the state key both draw it.
 *
 * @param props - Whether the row is open.
 * @returns The chevron.
 *
 * @example
 * ```tsx
 * <ChevronMark isExpanded={false} />
 * ```
 */
export function ChevronMark({ isExpanded }: ChevronMarkProps): ReactElement {
  return (
    <ChevronDownIcon
      className={`${CHEVRON_ICON_CLASS} ${isExpanded ? CHEVRON_OPEN_CLASS : CHEVRON_CLOSED_CLASS}`}
    />
  )
}

/** What {@link TaskTitle} draws. */
interface TaskTitleProps {
  /** The task's name. */
  readonly title: string
  /** Whether the task is archived, so that the badge says so. */
  readonly isArchived: boolean
}

/**
 * The words of a task and, when it is archived, a badge that says so. Colour alone would be no sign.
 *
 * The row and the samples of the state key draw it.
 *
 * @param props - The name and whether the task is archived.
 * @returns The words.
 *
 * @example
 * ```tsx
 * <TaskTitle isArchived title="Legal check" />
 * ```
 */
export function TaskTitle({ title, isArchived }: TaskTitleProps): ReactElement {
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 sm:flex-row sm:items-center">
      <span className="min-w-0">{title}</span>
      {isArchived ? <span className={BADGE_CLASS}>Archived</span> : null}
    </span>
  )
}

/** What {@link TaskRow} draws. */
interface TaskRowProps {
  /** The row: the task and what the tree says about it. */
  readonly row: VisibleRow
  /** Where the keyboard is, so that the one element with the Tab stop is the one that has it. */
  readonly focus: TreeGridFocus
  /** Whether the row is chosen. */
  readonly isSelected: boolean
  /** Gives the `ref` callback of the element with an id, for the grid's focus. */
  readonly register: (id: string) => (element: HTMLElement | null) => void
  /** Called when a press on the chevron opens or closes the row. */
  readonly onToggleExpanded: (rowId: string) => void
  /** Called when a press on the row chooses or unchooses it. */
  readonly onPress: (rowId: string) => void
}

/**
 * One row of the tree grid, with the numbers that a screen reader needs (level, place among its siblings, how many
 * siblings, open or closed for a parent) and three cells: the task with its chevron, the owner and the due date. The
 * row or one of its cells has the Tab stop, whichever the grid's focus names, and the chevron is a press target that
 * the keyboard does not stop on (the Right and Left arrows do the same job).
 *
 * The tree grid specimen draws one for every visible task.
 *
 * @param props - The row, the grid's focus, whether the row is chosen, and the handlers.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <TaskRow focus={focus} isSelected={false} onPress={press} onToggleExpanded={toggle} register={register} row={row} />
 * ```
 */
export function TaskRow({
  row,
  focus,
  isSelected,
  register,
  onToggleExpanded,
  onPress,
}: TaskRowProps): ReactElement {
  const { task } = row
  const isRowFocus = focus.rowId === task.id && focus.column === null
  const isArchived = task.isArchived === true
  /** The element of one cell has the Tab stop when the grid's focus names it. */
  const cellTabIndex = (column: number): 0 | -1 =>
    focus.rowId === task.id && focus.column === column ? 0 : -1
  const cells = [task.owner, task.due]
  return (
    <div
      aria-disabled={isArchived ? true : undefined}
      aria-expanded={row.hasChildren ? row.isExpanded : undefined}
      aria-level={row.level}
      aria-posinset={row.posInSet}
      aria-selected={isSelected}
      aria-setsize={row.setSize}
      className={ROW_CLASS}
      data-row={task.id}
      onClick={() => {
        onPress(task.id)
      }}
      ref={register(task.id)}
      role="row"
      tabIndex={isRowFocus ? 0 : -1}
    >
      <div
        className={TITLE_CELL_CLASS}
        data-column={0}
        data-row={task.id}
        ref={register(`${task.id}:0`)}
        role="rowheader"
        tabIndex={cellTabIndex(0)}
      >
        <span
          className={`flex min-w-0 items-center gap-1 ${LEVEL_INDENT_CLASS[row.level] ?? ''}`}
        >
          {/* A parent has a button that opens it; a leaf keeps an empty place so that the names line up */}
          {row.hasChildren ? (
            <button
              aria-label={`${row.isExpanded ? 'Close' : 'Open'} ${task.title}`}
              className={CHEVRON_BUTTON_CLASS}
              onClick={(event) => {
                // The press opens the row and does not also choose it
                event.stopPropagation()
                onToggleExpanded(task.id)
              }}
              tabIndex={-1}
              type="button"
            >
              <ChevronMark isExpanded={row.isExpanded} />
            </button>
          ) : (
            <span aria-hidden="true" className={CHEVRON_BOX_CLASS} />
          )}
          <TaskTitle isArchived={isArchived} title={task.title} />
        </span>
      </div>
      {cells.map((text, index) => (
        <div
          className={CELL_CLASS}
          data-column={index + 1}
          data-row={task.id}
          key={COLUMN_NAMES[index + 1]}
          ref={register(`${task.id}:${String(index + 1)}`)}
          role="gridcell"
          tabIndex={cellTabIndex(index + 1)}
        >
          {text}
        </div>
      ))}
    </div>
  )
}
