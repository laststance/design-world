import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { holdHeight } from '../shared/hold-height.ts'

import { BulkSlot } from './BulkSlot.tsx'
import {
  BUTTON_CLASS,
  CAPTION_CLASS,
  REGION_CLASS,
  SUMMARY_CLASS,
  TABLE_CLASS,
  TABLE_STACK_CLASS,
} from './class-names.ts'
import { Pager } from './Pager.tsx'
import { StateKey } from './StateKey.tsx'
import { StatusPanel } from './StatusPanel.tsx'
import {
  activeStatesOf,
  matchingRecords,
  pageCountOf,
  pageRecordsOf,
  pageSelectionOf,
  rangeSentenceOf,
  selectableOnPage,
  skeletonRowsOf,
  summarySentenceOf,
} from './table-model.ts'
import type { TableState } from './table-model.ts'
import { TableHead } from './TableHead.tsx'
import { MessageRow, RecordRows, SkeletonRows } from './TableRows.tsx'
import { TableToolbar } from './TableToolbar.tsx'
import { useDataTable } from './use-data-table.ts'

/** What {@link TableBody} draws. */
interface TableBodyProps {
  readonly state: TableState
  readonly onToggleRow: (id: string) => void
  readonly onClearFilters: () => void
  readonly onRetry: () => void
}

/**
 * The rows of the table, by what the table is doing: a skeleton while the files load, a message with "Try again" when
 * they failed, a message with "Clear filters" when no file matches, and the page's rows otherwise.
 *
 * @param props - The table, and the handlers of its rows and its two message buttons.
 * @returns The `tbody`.
 */
function TableBody({
  state,
  onToggleRow,
  onClearFilters,
  onRetry,
}: TableBodyProps): ReactElement {
  // The files are on their way
  if (state.load === 'loading') {
    return (
      <tbody>
        <SkeletonRows count={skeletonRowsOf(state)} />
      </tbody>
    )
  }
  // The last load failed
  if (state.load === 'error') {
    return (
      <tbody>
        <MessageRow
          action={
            <button className={BUTTON_CLASS} onClick={onRetry} type="button">
              Try again
            </button>
          }
          kind="error"
          text="The list did not arrive. Try again to load it."
          title="Could not load the files"
        />
      </tbody>
    )
  }
  // The files loaded and no file passes the filters
  if (matchingRecords(state).length === 0) {
    return (
      <tbody>
        <MessageRow
          action={
            <button
              className={BUTTON_CLASS}
              onClick={onClearFilters}
              type="button"
            >
              Clear filters
            </button>
          }
          kind="empty"
          text="No file fits the search words and the status together."
          title="No files match"
        />
      </tbody>
    )
  }
  return (
    <tbody>
      <RecordRows
        onToggle={onToggleRow}
        records={pageRecordsOf(state)}
        selected={state.selected}
      />
    </tbody>
  )
}

/**
 * Data table, Sortable: a real `<table>` of thirty invented files in a fake application. Each column header is a button
 * that sorts (ascending, descending, none) and sets `aria-sort`; a search box and status chips filter; a checkbox on
 * each row and in the header (with its indeterminate state) select rows and show a bar of bulk actions; page size and
 * page buttons paginate. Every sort, filter, selection and page change is said in a live region, and a key under the
 * table names each state. Everything works by keyboard alone. On a phone the table scrolls sideways inside its own
 * labelled, focusable region, so that the columns keep their meaning and the page itself never scrolls sideways. A page
 * of fewer rows keeps the table's room ({@link holdHeight}), so that the pager under it stays under the pointer that
 * chose it: Safari has no scroll anchoring, and 25 rows to 5 took the page size field 480px up (#874).
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `data-table--sortable`. The state
 * a specimen starts in makes no difference to a table, so it takes no props.
 *
 * @returns The fake application with its table.
 *
 * @example
 * ```tsx
 * <Sortable />
 * ```
 */
export default function Sortable(): ReactElement {
  const table = useDataTable()
  const { state, dispatch } = table
  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Shared folder
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Press a column name to sort. Type or choose a status to filter. Tick
            rows to act on them. Everything here works with the keyboard.
          </p>
        </header>
        <StatusPanel message={state.message} states={activeStatesOf(state)} />
        <div className={TABLE_STACK_CLASS}>
          <TableToolbar
            onClearFilters={table.clearFilters}
            onQuery={(query) => {
              dispatch({ type: 'query', query })
            }}
            onReload={() => {
              dispatch({ type: 'reload' })
            }}
            onStatus={(status) => {
              dispatch({ type: 'status', status })
            }}
            onToggleFailNext={() => {
              dispatch({ type: 'toggle-fail-next' })
            }}
            searchRef={table.searchRef}
            state={state}
          />
          <p className={SUMMARY_CLASS} data-summary="">
            {summarySentenceOf(state)}
          </p>
          <BulkSlot
            count={state.selected.length}
            onClear={table.clearSelection}
            onPublish={table.publishSelected}
          />
          <div
            aria-label="Files table"
            className={REGION_CLASS}
            ref={table.regionRef}
            role="region"
            tabIndex={0}
          >
            <table aria-busy={state.load === 'loading'} className={TABLE_CLASS}>
              <caption className={CAPTION_CLASS}>
                Files in the shared folder
              </caption>
              <TableHead
                canSelectPage={
                  state.load === 'ready' && selectableOnPage(state).length > 0
                }
                onSort={(column) => {
                  dispatch({ type: 'sort', column })
                }}
                onTogglePage={() => {
                  dispatch({ type: 'toggle-page' })
                }}
                pageSelection={pageSelectionOf(state)}
                state={state}
              />
              <TableBody
                onClearFilters={table.clearFilters}
                onRetry={table.retry}
                onToggleRow={(id) => {
                  dispatch({ type: 'toggle-row', id })
                }}
                state={state}
              />
            </table>
          </div>
          <Pager
            onPage={(page) => {
              // The table keeps its room for a page of fewer rows, so that the pager stays under the pointer
              holdHeight(table.regionRef.current)
              dispatch({ type: 'go-to-page', page })
            }}
            onPageSize={(size) => {
              // The table keeps its room for fewer rows per page, so that the pager stays under the pointer
              holdHeight(table.regionRef.current)
              dispatch({ type: 'page-size', size })
            }}
            page={state.page}
            pageCount={pageCountOf(state)}
            pageSize={state.pageSize}
            rangeSentence={rangeSentenceOf(state)}
          />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
