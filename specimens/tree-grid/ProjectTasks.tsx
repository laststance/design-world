import { useState } from 'react'
import type { FocusEvent, KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { KeyList } from '../shared/KeyList.tsx'
import type { KeyRow } from '../shared/KeyList.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { useRovingRefs } from '../shared/use-roving-refs.ts'

import {
  GRID_CLASS,
  HEADER_CELL_CLASS,
  HEADER_ROW_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { TaskRow } from './TaskRow.tsx'
import {
  COLUMN_NAMES,
  focusAt,
  focusIdOf,
  initialTreeGridState,
  keyOnTreeGrid,
  toggleExpanded,
  toggleSelected,
  visibleRows,
} from './tree-grid-model.ts'

/** The keys of the grid, for the list of keys under it. */
const KEY_ROWS: readonly KeyRow[] = [
  {
    keys: 'Tab',
    words: 'Enter the grid on one row or cell; the next Tab leaves it.',
  },
  {
    keys: 'Up, Down',
    words:
      'On a row, the row above or below. On a cell, the cell above or below.',
  },
  {
    keys: 'Right',
    words:
      'On a closed parent, open it. On an open parent or a leaf, step into its first cell. On a cell, the next cell.',
  },
  {
    keys: 'Left',
    words:
      'On an open parent, close it. On the first cell, back to the row. On any other cell, the cell before.',
  },
  {
    keys: 'Home, End',
    words:
      'On a row, the first or last row. On a cell, the first or last cell of the row.',
  },
  {
    keys: 'Ctrl + Home, End',
    words: 'The first or last row, keeping the column when on a cell.',
  },
  { keys: 'Page Up, Down', words: 'Four rows up or down.' },
  {
    keys: 'Space',
    words: 'Choose or unchoose the row; several can be chosen.',
  },
  { keys: 'Enter', words: 'Open the task (nothing is changed here).' },
]

/**
 * Tree grid, Project tasks: the tasks of a made-up launch plan as a table whose rows nest. Parents open and close with the
 * Right and Left arrows or the chevron, a task keeps its owner and due date in the columns beside it, and every row says
 * its level, its place among its siblings and whether it is open. The keyboard has one Tab stop and moves over rows and
 * over cells; Space chooses rows, and an archived row takes the keyboard but cannot be opened or chosen. Nothing is saved:
 * the line under the grid says what the last key did.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `tree-grid--project-tasks`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the grid, the status line, the list of keys and the key of states.
 *
 * @example
 * ```tsx
 * <ProjectTasks />
 * ```
 */
export default function ProjectTasks(): ReactElement {
  const [state, setState] = useState(initialTreeGridState)
  const { register, focusItem } = useRovingRefs()
  const rows = visibleRows(state.expandedIds)

  /** Takes a key that is pressed in the grid: the model decides, the grid moves the browser's focus after it. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const next = keyOnTreeGrid(state, {
      key: event.key,
      ctrlKey: event.ctrlKey || event.metaKey,
    })
    // A key the grid does not take is left to the browser (Tab moves on)
    if (next !== null) {
      event.preventDefault()
      setState(next)
      focusItem(focusIdOf(next.focus))
    }
  }

  /** Follows the browser's focus: a press, a tap or Tab onto a row or a cell makes it the grid's Tab stop. */
  function handleFocus(event: FocusEvent<HTMLDivElement>): void {
    const holder =
      event.target instanceof Element
        ? event.target.closest('[data-row]')
        : null
    const rowId = holder?.getAttribute('data-row') ?? null
    // An element outside every row (the grid itself) is no place to follow
    if (rowId === null) {
      return
    }
    const columnText = holder?.getAttribute('data-column') ?? null
    setState((before) =>
      focusAt(before, {
        rowId,
        column: columnText === null ? null : Number(columnText),
      }),
    )
  }

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Tab into the grid, then use the arrow keys, or press a chevron or a row. Nothing is saved: the line under the grid says what the last key did."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Tasks: Launch project"
      >
        <div
          aria-label="Launch project tasks"
          aria-multiselectable="true"
          className={GRID_CLASS}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          role="treegrid"
        >
          <div className={HEADER_ROW_CLASS} role="row">
            {COLUMN_NAMES.map((name) => (
              <div className={HEADER_CELL_CLASS} key={name} role="columnheader">
                {name}
              </div>
            ))}
          </div>
          {rows.map((row) => (
            <TaskRow
              focus={state.focus}
              isSelected={state.selectedIds.includes(row.task.id)}
              key={row.task.id}
              onPress={(rowId) => {
                setState((before) => toggleSelected(before, rowId))
              }}
              onToggleExpanded={(rowId) => {
                setState((before) => toggleExpanded(before, rowId))
                // A press leaves the browser's focus on the chevron, which the keyboard does not stop on
                focusItem(`${rowId}:0`)
              }}
              register={register}
              row={row}
            />
          ))}
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last action: </span>
          {state.message}
        </p>
        <KeyList heading="Keys" rows={KEY_ROWS} />
      </PopupDemoPage>
    </AppScreen>
  )
}
