import { SAMPLE_RECORDS } from './sample-records.ts'
import type { FileRecord, Status } from './sample-records.ts'

/**
 * The data table's data and its rules: which rows show for a sort, a filter and a page, which rows are selected, and
 * what the table says out loud after each change. Pure TypeScript with no DOM, so that every rule is tested without a
 * browser; the specimen's components only draw what {@link tableReducer} has decided.
 */

/** The id of a column the table can sort by. */
export type ColumnId = 'name' | 'kind' | 'status' | 'size' | 'modified'

/** One column of the table: its id, the word on its header and how its cells align. */
interface Column {
  readonly id: ColumnId
  /** The word on the column's header button. */
  readonly label: string
  /** Where the cells of the column align: numbers stand at the right so that their digits line up. */
  readonly align: 'left' | 'right'
}

/** The columns of the table after its checkbox column, left to right. Every one of them can be sorted. */
export const COLUMNS: readonly Column[] = [
  { id: 'name', label: 'Name', align: 'left' },
  { id: 'kind', label: 'Kind', align: 'left' },
  { id: 'status', label: 'Status', align: 'left' },
  { id: 'size', label: 'Size', align: 'right' },
  { id: 'modified', label: 'Modified', align: 'left' },
]

/** The label of each column by its id, for the sentences that name the column a sort is by. */
const LABEL_OF_COLUMN: Readonly<Record<ColumnId, string>> = {
  name: 'Name',
  kind: 'Kind',
  status: 'Status',
  size: 'Size',
  modified: 'Modified',
}

/** The numbers of rows a page can hold, in the order the page size control lists them. */
export const PAGE_SIZES = [5, 10, 25] as const

/** One of the numbers of rows a page can hold. */
export type PageSize = (typeof PAGE_SIZES)[number]

/** The number of rows a page holds when the table opens. */
const FIRST_PAGE_SIZE: PageSize = 10

/** The way a column is sorted: `ascending` runs low to high, `descending` high to low. */
type SortDirection = 'ascending' | 'descending'

/** What `aria-sort` says of a column header: its direction, or `none` for a column the rows are not sorted by. */
export type AriaSort = SortDirection | 'none'

/** Which column orders the rows, and in which direction. */
interface SortState {
  readonly column: ColumnId
  readonly direction: SortDirection
}

/** Where the rows come from: they stand ready, a load is under way, or the last load failed. */
type LoadState = 'ready' | 'loading' | 'error'

/** Everything the table's components draw from. */
export interface TableState {
  /** The files the table was last loaded with. A bulk action changes them; a reload brings the first ones back. */
  readonly records: readonly FileRecord[]
  /** The sort, or `null` while the rows stand in their first order. */
  readonly sort: SortState | null
  /** What the reader typed in the search box, as typed. */
  readonly query: string
  /** The status the rows are cut to, or `null` for every status. */
  readonly status: Status | null
  /** The ids of the selected rows, in the order of {@link TableState.records}. Every one of them matches the filters. */
  readonly selected: readonly string[]
  /** How many rows a page holds. */
  readonly pageSize: PageSize
  /** The page on the screen, counted from 1. */
  readonly page: number
  /** Whether the rows stand ready, are loading or failed to load. */
  readonly load: LoadState
  /** Whether the next load will fail, which is how the error state is reached on purpose. */
  readonly failNext: boolean
  /** The sentence the live region says: what the last change did. */
  readonly message: string
}

/** What the header checkbox shows: none of the selectable rows of the page, some of them, or all of them. */
export type PageSelection = 'none' | 'some' | 'all'

/** The words the live region says before anything has changed. */
const READY_MESSAGE =
  'Ready. Press a column name to sort, type to filter, and tick rows to select them.'

/**
 * Gives the table as it opens: every file in its first order, nothing filtered or selected, the first page of ten rows,
 * and the files loaded.
 *
 * The specimen starts its reducer from it, and the tests start each case from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTableState().pageSize // => 10
 * ```
 */
export function initialTableState(): TableState {
  return {
    records: SAMPLE_RECORDS,
    sort: null,
    query: '',
    status: null,
    selected: [],
    pageSize: FIRST_PAGE_SIZE,
    page: 1,
    load: 'ready',
    failNext: false,
    message: READY_MESSAGE,
  }
}

/**
 * Says the number of files with the right noun: `1 file`, `12 files`.
 *
 * @param count - How many files.
 * @returns The count and its noun.
 *
 * @example
 * ```ts
 * filesPhrase(1) // => '1 file'
 * ```
 */
export function filesPhrase(count: number): string {
  return `${String(count)} ${count === 1 ? 'file' : 'files'}`
}

/**
 * Formats a size in kilobytes the way the table shows it: kilobytes below a megabyte, megabytes with one decimal above.
 *
 * @param sizeKb - The size in kilobytes.
 * @returns The size with its unit.
 *
 * @example
 * ```ts
 * formatSize(5200) // => '5.1 MB'
 * ```
 */
export function formatSize(sizeKb: number): string {
  const kilobytesInMegabyte = 1024
  // A size under a megabyte stays in kilobytes
  if (sizeKb < kilobytesInMegabyte) {
    return `${String(sizeKb)} KB`
  }
  return `${(sizeKb / kilobytesInMegabyte).toFixed(1)} MB`
}

/** The short names of the months, for a day written as `12 Mar 2026`. */
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

/**
 * Formats a day the way the table shows it, from its `YYYY-MM-DD` form. It reads the parts of the text, not a `Date`,
 * so that the day never shifts with the reader's time zone.
 *
 * @param day - A day as `YYYY-MM-DD`.
 * @returns The day as `12 Mar 2026`.
 *
 * @example
 * ```ts
 * formatDay('2026-03-12') // => '12 Mar 2026'
 * ```
 */
export function formatDay(day: string): string {
  const [year = '', month = '1', date = ''] = day.split('-')
  return `${String(Number(date))} ${MONTH_NAMES[Number(month) - 1] ?? ''} ${year}`
}

/**
 * Gives a row's value in a column, as the thing a sort compares: a number for size and day, text for the others.
 *
 * @param record - The row.
 * @param column - The column.
 * @returns The value the sort compares.
 */
function sortKeyOf(record: FileRecord, column: ColumnId): string | number {
  // One value per column
  switch (column) {
    case 'name':
      return record.name
    case 'kind':
      return record.kind
    case 'status':
      return record.status
    case 'size':
      return record.sizeKb
    case 'modified':
      // An ISO day read as UTC is the same number in every time zone
      return Date.parse(record.modified)
  }
}

/**
 * Compares two sort values: numbers by their value, text by its letters without regard to case.
 *
 * @param first - A value from {@link sortKeyOf}.
 * @param second - A value of the same column.
 * @returns A negative number when `first` comes first, a positive one when `second` does, zero for equals.
 */
function compareKeys(first: string | number, second: string | number): number {
  // Two numbers compare by value, which is why 640 KB stands before 2400 KB
  if (typeof first === 'number' && typeof second === 'number') {
    return first - second
  }
  return String(first).localeCompare(String(second), 'en', {
    sensitivity: 'base',
  })
}

/**
 * Says whether a row passes the search box and the status chip.
 *
 * @param record - The row.
 * @param query - What the reader typed.
 * @param status - The status the rows are cut to, or `null`.
 * @returns Whether the row shows.
 */
function passesFilters(
  record: FileRecord,
  query: string,
  status: Status | null,
): boolean {
  const needle = query.trim().toLowerCase()
  const matchesQuery =
    needle === '' ||
    record.name.toLowerCase().includes(needle) ||
    record.kind.toLowerCase().includes(needle)
  return matchesQuery && (status === null || record.status === status)
}

/**
 * Tells whether any filter is on: the search box has a word, or a status is chosen.
 *
 * @param state - The table.
 * @returns Whether a filter cuts the rows.
 *
 * @example
 * ```ts
 * isFiltering({ ...initialTableState(), query: 'plan' }) // => true
 * ```
 */
export function isFiltering(
  state: Pick<TableState, 'query' | 'status'>,
): boolean {
  return state.query.trim() !== '' || state.status !== null
}

/**
 * Lists the rows that pass the filters, in their first order.
 *
 * @param state - The table.
 * @returns The matching rows.
 *
 * @example
 * ```ts
 * matchingRecords({ ...initialTableState(), status: 'Draft' }).length // => 8
 * ```
 */
export function matchingRecords(state: TableState): readonly FileRecord[] {
  return state.records.filter((record) =>
    passesFilters(record, state.query, state.status),
  )
}

/**
 * Lists the rows that pass the filters, in the order of the sort. A sort never drops a row: it runs over every
 * matching row, not over the page on the screen. Rows with the same value keep their first order, in both directions.
 *
 * @param state - The table.
 * @returns The matching rows, sorted.
 *
 * @example
 * ```ts
 * orderedRecords({ ...initialTableState(), sort: { column: 'size', direction: 'descending' } })[0]?.name // => 'Training deck'
 * ```
 */
export function orderedRecords(state: TableState): readonly FileRecord[] {
  const matching = matchingRecords(state)
  const { sort } = state
  // Without a sort the rows keep their first order
  if (sort === null) {
    return matching
  }
  const sign = sort.direction === 'ascending' ? 1 : -1
  // The sort is stable, so equal rows keep their first order whichever way the column runs
  return [...matching].sort(
    (first, second) =>
      sign *
      compareKeys(
        sortKeyOf(first, sort.column),
        sortKeyOf(second, sort.column),
      ),
  )
}

/**
 * Counts the pages the matching rows fill: at least one, so that an empty table still has a page.
 *
 * @param state - The table.
 * @returns The number of pages.
 *
 * @example
 * ```ts
 * pageCountOf(initialTableState()) // => 3
 * ```
 */
export function pageCountOf(state: TableState): number {
  return Math.max(1, Math.ceil(matchingRecords(state).length / state.pageSize))
}

/**
 * Lists the rows of the page on the screen.
 *
 * @param state - The table.
 * @returns The rows of the page, in the order of the sort.
 *
 * @example
 * ```ts
 * pageRecordsOf(initialTableState()).length // => 10
 * ```
 */
export function pageRecordsOf(state: TableState): readonly FileRecord[] {
  const first = (state.page - 1) * state.pageSize
  return orderedRecords(state).slice(first, first + state.pageSize)
}

/** Which rows of the matching ones the page shows: the number of the first and the last, and how many match. */
interface PageRange {
  /** The number of the first row on the page, counted from 1; 0 when no row matches. */
  readonly first: number
  /** The number of the last row on the page; 0 when no row matches. */
  readonly last: number
  /** How many rows match the filters. */
  readonly total: number
}

/**
 * Says which rows the page shows, for the line "Showing 11 to 20 of 30 files".
 *
 * @param state - The table.
 * @returns The range.
 *
 * @example
 * ```ts
 * pageRangeOf({ ...initialTableState(), page: 2 }) // => { first: 11, last: 20, total: 30 }
 * ```
 */
export function pageRangeOf(state: TableState): PageRange {
  const total = matchingRecords(state).length
  const shown = pageRecordsOf(state).length
  // A page with no row has no first and no last
  if (shown === 0) {
    return { first: 0, last: 0, total }
  }
  const first = (state.page - 1) * state.pageSize + 1
  return { first, last: first + shown - 1, total }
}

/**
 * Lists the rows of the page that a checkbox can select: every row but a locked one.
 *
 * @param state - The table.
 * @returns The selectable rows of the page.
 *
 * @example
 * ```ts
 * selectableOnPage(initialTableState()).length // => 10
 * ```
 */
export function selectableOnPage(state: TableState): readonly FileRecord[] {
  return pageRecordsOf(state).filter((record) => !record.locked)
}

/**
 * Says what the header checkbox shows: all the selectable rows of the page are selected, some of them are, or none.
 *
 * @param state - The table.
 * @returns `all` for a ticked box, `some` for the indeterminate one, `none` for an empty one.
 *
 * @example
 * ```ts
 * pageSelectionOf(initialTableState()) // => 'none'
 * ```
 */
export function pageSelectionOf(state: TableState): PageSelection {
  const selectable = selectableOnPage(state)
  const selectedOnPage = selectable.filter((record) =>
    state.selected.includes(record.id),
  )
  // No row selected, or no row to select at all
  if (selectedOnPage.length === 0) {
    return 'none'
  }
  return selectedOnPage.length === selectable.length ? 'all' : 'some'
}

/**
 * Says what `aria-sort` holds for a column: its direction while the rows are sorted by it, `none` otherwise.
 *
 * @param state - The table.
 * @param column - The column.
 * @returns The value for the column's header cell.
 *
 * @example
 * ```ts
 * ariaSortOf(initialTableState(), 'name') // => 'none'
 * ```
 */
export function ariaSortOf(
  state: Pick<TableState, 'sort'>,
  column: ColumnId,
): AriaSort {
  return state.sort?.column === column ? state.sort.direction : 'none'
}

/**
 * Says the sort in words, for the line above the table.
 *
 * @param state - The table.
 * @returns A sentence such as `Sorted by Size, descending`, or `Not sorted`.
 *
 * @example
 * ```ts
 * sortSentenceOf(initialTableState()) // => 'Not sorted'
 * ```
 */
export function sortSentenceOf(state: TableState): string {
  // Rows in their first order have no column to name
  if (state.sort === null) {
    return 'Not sorted'
  }
  return `Sorted by ${LABEL_OF_COLUMN[state.sort.column]}, ${state.sort.direction}`
}

/**
 * Says how many files show and how they are sorted, for the line above the table.
 *
 * @param state - The table.
 * @returns A line such as `30 files · Not sorted`, `12 of 30 files match · Sorted by Size, descending`, or the words
 * for a table that is loading or failed to load.
 *
 * @example
 * ```ts
 * summarySentenceOf(initialTableState()) // => '30 files · Not sorted'
 * ```
 */
export function summarySentenceOf(state: TableState): string {
  // Rows that are not there yet, or never came, have nothing to count
  if (state.load === 'loading') {
    return 'Loading files…'
  }
  // The last load failed
  if (state.load === 'error') {
    return 'No files loaded'
  }
  const matching = matchingRecords(state).length
  const counted = isFiltering(state)
    ? `${String(matching)} of ${filesPhrase(state.records.length)} ${matching === 1 ? 'matches' : 'match'}`
    : filesPhrase(matching)
  return `${counted} · ${sortSentenceOf(state)}`
}

/**
 * Says which rows the page shows, for the foot of the table.
 *
 * @param state - The table.
 * @returns A line such as `Showing 11 to 20 of 30 files`, or the words for a table with no row to show.
 *
 * @example
 * ```ts
 * rangeSentenceOf(initialTableState()) // => 'Showing 1 to 10 of 30 files'
 * ```
 */
export function rangeSentenceOf(state: TableState): string {
  const { first, last, total } = pageRangeOf(state)
  // A table that is not ready, or that matches nothing, shows no rows
  if (state.load !== 'ready' || total === 0) {
    return 'No files to show'
  }
  return `Showing ${String(first)} to ${String(last)} of ${filesPhrase(total)}`
}

/** The names of the states the table can be in, which the page shows in its status line and names in its state key. */
export type StateName =
  | 'Rest'
  | 'Sorted ascending'
  | 'Sorted descending'
  | 'Selected'
  | 'Indeterminate'
  | 'Empty'
  | 'Loading'
  | 'Error'

/**
 * Lists the states the table is in, for the line "State: …" above it. A table that is loading or failed to load is in
 * that state alone; a ready one can be sorted, selected, indeterminate and empty at once.
 *
 * @param state - The table.
 * @returns The names of the states, `Rest` alone when none applies.
 *
 * @example
 * ```ts
 * activeStatesOf(initialTableState()) // => ['Rest']
 * ```
 */
export function activeStatesOf(state: TableState): readonly StateName[] {
  // Rows that are not there yet, or never came, are the only state the table has
  if (state.load === 'loading') {
    return ['Loading']
  }
  // The last load failed
  if (state.load === 'error') {
    return ['Error']
  }
  const names: StateName[] = []
  // No row passes the filters
  if (matchingRecords(state).length === 0) {
    names.push('Empty')
  }
  // A sorted column names its direction
  if (state.sort !== null) {
    names.push(
      state.sort.direction === 'ascending'
        ? 'Sorted ascending'
        : 'Sorted descending',
    )
  }
  // Rows selected anywhere, and only some of the page's own
  if (state.selected.length > 0) {
    names.push('Selected')
  }
  // Some of the page's selectable rows are selected, and not all
  if (pageSelectionOf(state) === 'some') {
    names.push('Indeterminate')
  }
  return names.length === 0 ? ['Rest'] : names
}

/**
 * Says how many files are selected, for the end of a sentence about the selection.
 *
 * @param count - How many files are selected.
 * @returns `No files selected.` or `3 files selected.`
 *
 * @example
 * ```ts
 * selectionSentence(3) // => '3 files selected.'
 * ```
 */
export function selectionSentence(count: number): string {
  return count === 0 ? 'No files selected.' : `${filesPhrase(count)} selected.`
}

/**
 * Says which files match the filters, in words that name each filter that is on.
 *
 * @param state - The table, after the filters changed.
 * @returns A sentence such as `12 files match "plan" with status Draft.`
 *
 * @example
 * ```ts
 * filterSentence({ ...initialTableState(), query: 'plan' }) // => '3 files match "plan".'
 * ```
 */
function filterSentence(state: TableState): string {
  const count = matchingRecords(state).length
  const query = state.query.trim()
  // No filter is on: every file shows
  if (!isFiltering(state)) {
    return `Showing all ${filesPhrase(count)}.`
  }
  const subject = count === 0 ? 'No files' : filesPhrase(count)
  // Both filters on, then one, in words that read as a sentence
  if (query !== '' && state.status !== null) {
    return `${subject} ${count === 1 ? 'matches' : 'match'} "${query}" with status ${state.status}.`
  }
  // Only the search box is on
  if (query !== '') {
    return `${subject} ${count === 1 ? 'matches' : 'match'} "${query}".`
  }
  return `${subject} ${count === 1 ? 'has' : 'have'} status ${state.status ?? ''}.`
}

/**
 * Keeps the selection to rows that still match the filters: a row the reader cannot see is never selected, so a bulk
 * action never touches a file that is out of sight.
 *
 * @param state - The table, with its new filters and its old selection.
 * @returns The selection that remains and how many rows left it.
 */
function pruneSelection(state: TableState): {
  readonly selected: readonly string[]
  readonly dropped: number
} {
  const matchingIds = new Set(matchingRecords(state).map((record) => record.id))
  const selected = state.selected.filter((id) => matchingIds.has(id))
  return { selected, dropped: state.selected.length - selected.length }
}

/**
 * Moves the table to new filters: back to the first page, with the selection cut to what still shows, and a sentence
 * that says how many files match and how many selected ones were hidden.
 *
 * @param state - The table before the change.
 * @param filters - The new search text and status.
 * @returns The table after the change.
 */
function withFilters(
  state: TableState,
  filters: Pick<TableState, 'query' | 'status'>,
): TableState {
  const filtered: TableState = { ...state, ...filters, page: 1 }
  const { selected, dropped } = pruneSelection(filtered)
  const hidden =
    dropped === 0
      ? ''
      : ` ${filesPhrase(dropped)} selected ${dropped === 1 ? 'was' : 'were'} hidden and deselected.`
  return {
    ...filtered,
    selected,
    message: `${filterSentence(filtered)}${hidden}`,
  }
}

/**
 * Gives the sort that one press on a column header leads to: ascending, then descending, then none.
 *
 * @param current - The sort now.
 * @param column - The column whose header was pressed.
 * @returns The next sort, `null` for the rows' first order.
 *
 * @example
 * ```ts
 * nextSort(null, 'size') // => { column: 'size', direction: 'ascending' }
 * ```
 */
export function nextSort(
  current: SortState | null,
  column: ColumnId,
): SortState | null {
  // Another column, or none yet, starts at the lowest
  if (current?.column !== column) {
    return { column, direction: 'ascending' }
  }
  return current.direction === 'ascending'
    ? { column, direction: 'descending' }
    : null
}

/**
 * Applies a press on a column header.
 *
 * @param state - The table before the press.
 * @param column - The column.
 * @returns The table sorted by the next step of the cycle, back on page 1, with the sentence.
 */
function pressColumn(state: TableState, column: ColumnId): TableState {
  const sort = nextSort(state.sort, column)
  const pageNote = state.page === 1 ? '' : ' Back on page 1.'
  const message =
    sort === null
      ? `Sort removed. Files are in their first order.${pageNote}`
      : `Sorted by ${LABEL_OF_COLUMN[column]}, ${sort.direction}.${pageNote}`
  return { ...state, sort, page: 1, message }
}

/**
 * Applies a tick or an untick of one row's checkbox. A locked row, or an id the table does not have, changes nothing.
 *
 * @param state - The table before the change.
 * @param id - The row's id.
 * @returns The table with the row selected or deselected, and the sentence.
 */
function toggleRow(state: TableState, id: string): TableState {
  const record = state.records.find((candidate) => candidate.id === id)
  // A locked row cannot be selected, and an unknown one is not there
  if (record === undefined || record.locked) {
    return state
  }
  const isSelected = state.selected.includes(id)
  const selected = state.records
    .filter((candidate) =>
      candidate.id === id ? !isSelected : state.selected.includes(candidate.id),
    )
    .map((candidate) => candidate.id)
  const verb = isSelected ? 'Deselected' : 'Selected'
  return {
    ...state,
    selected,
    message: `${verb} ${record.name}. ${selectionSentence(selected.length)}`,
  }
}

/**
 * Applies the header checkbox: it selects every selectable row of the page, or, when they are all selected already,
 * deselects them. Rows of other pages stay as they are.
 *
 * @param state - The table before the change.
 * @returns The table with the page's rows selected or deselected, and the sentence.
 */
function togglePage(state: TableState): TableState {
  const selectable = selectableOnPage(state)
  // A page with nothing to select leaves the table as it is
  if (selectable.length === 0) {
    return state
  }
  const pageIds = new Set(selectable.map((record) => record.id))
  const deselects = pageSelectionOf(state) === 'all'
  const selected = state.records
    .filter((record) =>
      pageIds.has(record.id) ? !deselects : state.selected.includes(record.id),
    )
    .map((record) => record.id)
  const verb = deselects ? 'Deselected' : 'Selected'
  return {
    ...state,
    selected,
    message: `${verb} ${filesPhrase(selectable.length)} on this page. ${selectionSentence(selected.length)}`,
  }
}

/**
 * Applies the bulk action "Mark as Published" to the selected rows, and clears the selection.
 *
 * @param state - The table before the action.
 * @returns The table with the files published, no row selected, and a sentence that counts the files that changed.
 */
function publishSelected(state: TableState): TableState {
  // Nothing selected, nothing to do
  if (state.selected.length === 0) {
    return state
  }
  const chosen = new Set(state.selected)
  const changed = state.records.filter(
    (record) => chosen.has(record.id) && record.status !== 'Published',
  ).length
  const records = state.records.map((record) =>
    chosen.has(record.id)
      ? { ...record, status: 'Published' as const }
      : record,
  )
  const message =
    changed === 0
      ? 'The selected files were already Published. Selection cleared.'
      : `Marked ${filesPhrase(changed)} as Published. Selection cleared.`
  const published: TableState = { ...state, records, selected: [], message }
  return {
    ...published,
    page: Math.min(published.page, pageCountOf(published)),
  }
}

/**
 * Moves to a page. A number outside the pages is pulled to the nearest one; the page already on the screen changes
 * nothing.
 *
 * @param state - The table before the move.
 * @param page - The page asked for, counted from 1.
 * @returns The table on the page, with the sentence that names the rows it shows.
 */
function goToPage(state: TableState, page: number): TableState {
  const pageCount = pageCountOf(state)
  const target = Math.min(Math.max(1, page), pageCount)
  // The page asked for is the page on the screen
  if (target === state.page) {
    return state
  }
  const moved = { ...state, page: target }
  const { first, last, total } = pageRangeOf(moved)
  return {
    ...moved,
    message: `Page ${String(target)} of ${String(pageCount)}. Showing files ${String(first)} to ${String(last)} of ${String(total)}.`,
  }
}

/**
 * Tells whether a number is one of the page sizes.
 *
 * @param size - A number from the page size control.
 * @returns Whether the table has a page of that size.
 */
function isPageSize(size: number): size is PageSize {
  return PAGE_SIZES.some((pageSize) => pageSize === size)
}

/**
 * Applies a new page size, and keeps the first row of the page on the screen on the page that follows.
 *
 * @param state - The table before the change.
 * @param size - The number of rows asked for.
 * @returns The table with the new page size, or as it was for a size the table does not offer.
 */
function changePageSize(state: TableState, size: number): TableState {
  // A size the control does not list, or the one in use, changes nothing
  if (!isPageSize(size) || size === state.pageSize) {
    return state
  }
  const firstRowIndex = (state.page - 1) * state.pageSize
  const resized: TableState = {
    ...state,
    pageSize: size,
    page: Math.floor(firstRowIndex / size) + 1,
  }
  return {
    ...resized,
    message: `Showing ${String(size)} files per page. Page ${String(resized.page)} of ${String(pageCountOf(resized))}.`,
  }
}

/**
 * Gives the table as a load that works leaves it: the first files back, on the page it was on, or the last page that
 * still holds rows.
 *
 * @param state - The table that is loading.
 * @returns The table with the files back, before its selection and its message are brought up to date.
 */
function withFilesBack(state: TableState): TableState {
  const loaded: TableState = {
    ...state,
    records: SAMPLE_RECORDS,
    load: 'ready',
  }
  return { ...loaded, page: Math.min(loaded.page, pageCountOf(loaded)) }
}

/**
 * Counts the skeleton rows a load draws: as many as the page it brings back, so that the table is as tall while the
 * files load as once they are there, and the pager under it stays under the finger when they arrive (five rows stood
 * for a page of ten, and the end of the load dropped the pager 240px in every engine, #850). A page that will hold no
 * row still draws one.
 *
 * The specimen's table body calls it while the files load.
 *
 * @param state - The table that is loading.
 * @returns The number of rows to draw, at least one.
 *
 * @example
 * ```ts
 * skeletonRowsOf(tableReducer(initialTableState(), { type: 'reload' })) // => 10
 * ```
 */
export function skeletonRowsOf(state: TableState): number {
  return Math.max(1, pageRecordsOf(withFilesBack(state)).length)
}

/**
 * Applies the end of a load. A load that was set to fail ends in the error state and the next one works; any other
 * brings the first files back, keeping the selection to what is still there.
 *
 * @param state - The table that was loading.
 * @returns The table, ready or failed.
 */
function finishLoad(state: TableState): TableState {
  // Only a load under way can end
  if (state.load !== 'loading') {
    return state
  }
  // The load was set to fail: say so once, and let the next one work
  if (state.failNext) {
    return {
      ...state,
      load: 'error',
      failNext: false,
      message: 'Could not load the files. Use Try again to load them.',
    }
  }
  const loaded = withFilesBack(state)
  return {
    ...loaded,
    selected: pruneSelection(loaded).selected,
    message: `Loaded ${filesPhrase(SAMPLE_RECORDS.length)}.`,
  }
}

/** What can happen to the table: a press, a keystroke or a tick of the reader's, or the end of a load. */
export type TableAction =
  | { readonly type: 'sort'; readonly column: ColumnId }
  | { readonly type: 'query'; readonly query: string }
  | { readonly type: 'status'; readonly status: Status | null }
  | { readonly type: 'clear-filters' }
  | { readonly type: 'toggle-row'; readonly id: string }
  | { readonly type: 'toggle-page' }
  | { readonly type: 'clear-selection' }
  | { readonly type: 'publish-selected' }
  | { readonly type: 'go-to-page'; readonly page: number }
  | { readonly type: 'page-size'; readonly size: number }
  | { readonly type: 'reload' }
  | { readonly type: 'loaded' }
  | { readonly type: 'toggle-fail-next' }

/**
 * The one reducer of the table: it takes what happened and gives the next state, with the sentence the live region
 * says. Every rule of the table is in the functions it calls; the components only dispatch and draw.
 *
 * The specimen runs it with `useReducer`, and the tests call it directly.
 *
 * @param state - The table before.
 * @param action - What happened.
 * @returns The table after.
 *
 * @example
 * ```ts
 * tableReducer(initialTableState(), { type: 'sort', column: 'size' }).message // => 'Sorted by Size, ascending.'
 * ```
 */
export function tableReducer(
  state: TableState,
  action: TableAction,
): TableState {
  // One rule per kind of action
  switch (action.type) {
    case 'sort':
      return pressColumn(state, action.column)
    case 'query':
      return action.query === state.query
        ? state
        : withFilters(state, { query: action.query, status: state.status })
    case 'status':
      return action.status === state.status
        ? state
        : withFilters(state, { query: state.query, status: action.status })
    case 'clear-filters':
      return isFiltering(state)
        ? withFilters(state, { query: '', status: null })
        : state
    case 'toggle-row':
      return toggleRow(state, action.id)
    case 'toggle-page':
      return togglePage(state)
    case 'clear-selection':
      return state.selected.length === 0
        ? state
        : { ...state, selected: [], message: 'Selection cleared.' }
    case 'publish-selected':
      return publishSelected(state)
    case 'go-to-page':
      return goToPage(state, action.page)
    case 'page-size':
      return changePageSize(state, action.size)
    case 'reload':
      // A load already under way is not started twice
      return state.load === 'loading'
        ? state
        : { ...state, load: 'loading', message: 'Loading files.' }
    case 'loaded':
      return finishLoad(state)
    case 'toggle-fail-next':
      return {
        ...state,
        failNext: !state.failNext,
        message: state.failNext
          ? 'The next load will work.'
          : 'The next load will fail.',
      }
  }
}
