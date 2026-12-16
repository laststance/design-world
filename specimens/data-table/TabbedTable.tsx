import { Tabs } from '@base-ui/react/tabs'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { countWords } from '../../lib/count-words.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  CELL_CLASS,
  HANDLE_CLASS,
  HEAD_CELL_CLASS,
  KIND_TAG_CLASS,
  ROW_CLASS,
  TAB_BADGE_CLASS,
  TAB_CLASS,
  TAB_TRACK_CLASS,
  TABLE_CLASS,
  TABLE_REGION_CLASS,
  TOOLBAR_BUTTON_CLASS,
} from './tabbed-table-class-names.ts'
import {
  COLUMNS,
  countOfTab,
  initialTableState,
  rowsOfTab,
  selectionLevelOf,
  TABS,
  tableReducer,
} from './tabbed-table-model.ts'
import type { ColumnId } from './tabbed-table-model.ts'
import {
  ColumnsMenu,
  RowCheckbox,
  RowMenu,
  StatusPill,
} from './tabbed-table-parts.tsx'
import { PhoneStrip, TableSidebar } from './tabbed-table-sidebar.tsx'
import { TABBED_TABLE_STATES } from './tabbed-table-states.tsx'
import { useRowReorder } from './use-row-reorder.ts'

/**
 * Data table, Tabbed table with selectable rows: a made-up planner's task table under a heading. A strip of tabs cuts the
 * table into views and carries a count on each; a header check box ticks the rows of the tab (a dash while some are
 * ticked); every row has a drag handle that moves it with a mouse, a finger or the Up and Down keys, a check box, a kind
 * tag, a status pill with a drawing, numbers that line up, an owner and a menu of its own; a Columns menu shows and hides
 * columns and Add task puts a row at the end. At 390 px the table scrolls inside its own region.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `data-table--tabbed-selectable-table`. The state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <TabbedTable />
 * ```
 */
export default function TabbedTable(): ReactElement {
  const [state, dispatch] = useReducer(
    tableReducer,
    undefined,
    initialTableState,
  )
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const reorder = useRowReorder(dispatch)
  const visible = rowsOfTab(state.tasks, state.tabId)
  const level = selectionLevelOf(state)
  const shows = (id: ColumnId): boolean => state.shownColumns.includes(id)
  return (
    <>
      <AppScreen hasRail={false} start={<TableSidebar dispatch={dispatch} />}>
        <div className="contents" ref={setPopupHost}>
          <PhoneStrip dispatch={dispatch} />
          <div className="flex min-w-0 flex-col gap-4 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-semibold text-white">Launch plan</h1>
              <div className="flex gap-2">
                <ColumnsMenu
                  dispatch={dispatch}
                  popupHost={popupHost}
                  shownColumns={state.shownColumns}
                />
                <button
                  className={TOOLBAR_BUTTON_CLASS}
                  onClick={() => {
                    dispatch({ type: 'add' })
                  }}
                  type="button"
                >
                  <ScreenIcon className="size-4" name="plus" />
                  Add task
                </button>
              </div>
            </div>
            <Tabs.Root
              className="flex min-w-0 flex-col gap-3"
              onValueChange={(value) => {
                dispatch({ type: 'tab', id: String(value) })
              }}
              value={state.tabId}
            >
              <Tabs.List
                aria-label="Task views"
                className={TAB_TRACK_CLASS}
                tabIndex={-1}
              >
                {TABS.map((tab) => (
                  <Tabs.Tab
                    className={TAB_CLASS}
                    data-specimen-start={tab.id === 'all' ? '' : undefined}
                    key={tab.id}
                    value={tab.id}
                  >
                    {tab.label}
                    {tab.status === undefined ? null : (
                      <span className={TAB_BADGE_CLASS}>
                        {countOfTab(state.tasks, tab.id)}
                      </span>
                    )}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              <Tabs.Panel className="min-w-0" tabIndex={-1} value={state.tabId}>
                <div
                  aria-label="Tasks"
                  className={TABLE_REGION_CLASS}
                  ref={reorder.regionRef}
                  role="region"
                  tabIndex={0}
                  {...reorder.regionEvents}
                >
                  <table className={TABLE_CLASS}>
                    <caption className="sr-only">
                      Tasks in the launch plan
                    </caption>
                    <thead>
                      <tr>
                        <th className={`${HEAD_CELL_CLASS} w-12`} scope="col">
                          <span className="sr-only">Reorder</span>
                        </th>
                        <th className={`${HEAD_CELL_CLASS} w-14`} scope="col">
                          <RowCheckbox
                            isChecked={level === 'all'}
                            isMixed={level === 'some'}
                            label="Select all tasks in this tab"
                            onToggle={() => {
                              dispatch({ type: 'toggle-all' })
                            }}
                          />
                        </th>
                        <th className={HEAD_CELL_CLASS} scope="col">
                          Task
                        </th>
                        {COLUMNS.filter((column) => shows(column.id)).map(
                          (column) => (
                            <th
                              className={`${HEAD_CELL_CLASS} ${column.id === 'planned' || column.id === 'spent' ? 'text-right' : ''}`}
                              key={column.id}
                              scope="col"
                            >
                              {column.label}
                            </th>
                          ),
                        )}
                        <th className={`${HEAD_CELL_CLASS} w-14`} scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.length === 0 ? (
                        <tr>
                          <td
                            className="px-3 py-6 text-center align-middle text-neutral-300"
                            colSpan={COLUMNS.length + 4}
                          >
                            No tasks in this tab.
                          </td>
                        </tr>
                      ) : null}
                      {visible.map((task) => (
                        <tr
                          className={ROW_CLASS}
                          data-dragging={
                            reorder.draggingId === task.id ? '' : undefined
                          }
                          data-row-id={task.id}
                          data-selected={
                            state.selectedIds.includes(task.id) ? '' : undefined
                          }
                          key={task.id}
                        >
                          <td className={CELL_CLASS}>
                            <button
                              aria-label={`Reorder ${task.title}`}
                              className={HANDLE_CLASS}
                              data-handle={task.id}
                              onKeyDown={(event) => {
                                reorder.moveByKey(event, task.id)
                              }}
                              onPointerDown={(event) => {
                                reorder.startDrag(event, task.id)
                              }}
                              type="button"
                            >
                              <ScreenIcon className="size-5" name="grip" />
                            </button>
                          </td>
                          <td className={CELL_CLASS}>
                            <RowCheckbox
                              isChecked={state.selectedIds.includes(task.id)}
                              label={`Select ${task.title}`}
                              onToggle={() => {
                                dispatch({ type: 'toggle-row', id: task.id })
                              }}
                            />
                          </td>
                          <th
                            className={`${CELL_CLASS} font-medium whitespace-nowrap`}
                            scope="row"
                          >
                            {task.title}
                          </th>
                          {shows('kind') ? (
                            <td className={CELL_CLASS}>
                              <span className={KIND_TAG_CLASS}>
                                {task.kind}
                              </span>
                            </td>
                          ) : null}
                          {shows('status') ? (
                            <td className={CELL_CLASS}>
                              <StatusPill status={task.status} />
                            </td>
                          ) : null}
                          {shows('planned') ? (
                            <td
                              className={`${CELL_CLASS} text-right tabular-nums`}
                            >
                              {task.planned}
                            </td>
                          ) : null}
                          {shows('spent') ? (
                            <td
                              className={`${CELL_CLASS} text-right tabular-nums`}
                            >
                              {task.spent}
                            </td>
                          ) : null}
                          {shows('owner') ? (
                            <td className={CELL_CLASS}>{task.owner}</td>
                          ) : null}
                          <td className={CELL_CLASS}>
                            <RowMenu
                              dispatch={dispatch}
                              popupHost={popupHost}
                              task={task}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Tabs.Panel>
            </Tabs.Root>
            <p
              aria-live="polite"
              className="min-h-5 text-sm text-neutral-300 tabular-nums"
              role="status"
            >
              {state.selectedIds.length} of{' '}
              {countWords(visible.length, 'row', 'rows')} ticked.{' '}
              {state.message}
            </p>
          </div>
        </div>
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the table, held still and named. The live screen above is the real thing: choose a tab, tick rows, drag a handle or press Up and Down on it, open Columns or a row's menu."
          states={TABBED_TABLE_STATES}
        />
      </div>
    </>
  )
}
