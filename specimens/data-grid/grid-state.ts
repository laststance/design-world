/**
 * What the data grid holds and how it reads it: the records, the order they are shown in, the focus, the edit in
 * progress, the selection, the columns' widths and the sentence the live region says. Pure TypeScript with no DOM, so
 * that every transition of the grid is tested without a browser; the components only draw what the transitions decided.
 *
 * Each transition is a plain function from one state to the next (`grid-keys.ts`, `grid-edit.ts`, `grid-selection.ts`,
 * `grid-layout.ts`), and the component hands React the call as an update ({@link GridUpdate}).
 */
import { compareByColumn } from './cell-values.ts'
import type { CellDraft } from './cell-values.ts'
import { COLUMNS } from './columns.ts'
import type { ColumnDefinition, ColumnId, GridColumnId } from './columns.ts'
import { makeRecords } from './records.ts'
import type { GridRecord } from './records.ts'

/** Where a cell stands: its record and its column. The header row has no record, so its `rowId` is `null`. */
export interface CellAddress {
  readonly rowId: string | null
  readonly columnId: GridColumnId
}

/** How a column is sorted. */
export type SortDirection = 'ascending' | 'descending'

/** The column the records are sorted by and the way. */
export interface SortState {
  readonly columnId: ColumnId
  readonly direction: SortDirection
}

/** A cell that is being edited, with what its editor holds. */
export interface Editing {
  readonly rowId: string
  readonly columnId: ColumnId
  /** What the editor holds: the text of a field or the state of a check box. */
  readonly draft: CellDraft
  /** The sentence that says why the draft is not allowed, or `null` while nothing has been refused. */
  readonly error: string | null
  /** Whether a typed character opened the editor, so that the next character adds to it instead of replacing the value. */
  readonly isSeeded: boolean
}

/** Everything the grid's components draw from. */
export interface GridState {
  /** Every record by id: an edit replaces one of them. */
  readonly byId: ReadonlyMap<string, GridRecord>
  /** The ids of every record in the order they came, before any filter or sort. */
  readonly allIds: readonly string[]
  /** The ids of the records shown, after the filter and the sort. */
  readonly order: readonly string[]
  readonly sort: SortState | null
  /** What the filter field holds. */
  readonly filter: string
  /**
   * The widths in CSS pixels that the reader has given columns by a drag or a key; a column that is absent was not
   * resized, so that the grid may narrow it to fit a narrow scroller (`columnLayoutOf` of `grid-geometry.ts`).
   */
  readonly readerWidths: Readonly<Partial<Record<ColumnId, number>>>
  /** The data columns that are hidden. */
  readonly hidden: readonly ColumnId[]
  /** Whether the first shown data column stays in place while the others scroll sideways. */
  readonly isFirstPinned: boolean
  /** The ids of the selected records. */
  readonly selected: ReadonlySet<string>
  /** The record a Shift range of the selection starts from: the one chosen last. */
  readonly anchorId: string | null
  /** The cell that has, or would have, the keyboard focus: the grid's one Tab stop. */
  readonly focus: CellAddress
  readonly editing: Editing | null
  /** The column whose handle is being dragged. */
  readonly resizing: ColumnId | null
  /** Whether the records are on their way, which the grid shows as rows of placeholders. */
  readonly isLoading: boolean
  /** The sentence the live region says: what the last action did. */
  readonly message: string
}

/** A change of the grid: the state it is given and the state that follows. */
export type GridUpdate = (state: GridState) => GridState

/** What the grid is doing, in the words the page names the state with. */
type GridPhase =
  'idle' | 'editing' | 'cell-error' | 'resizing' | 'loading' | 'empty'

/** The name the page gives each {@link GridPhase}. */
export const PHASE_NAMES: Readonly<Record<GridPhase, string>> = {
  idle: 'Idle',
  editing: 'Editing',
  'cell-error': 'Cell error',
  resizing: 'Resizing',
  loading: 'Loading',
  empty: 'Empty',
}

/** The words the live region says before anything has happened. */
const READY_MESSAGE =
  'Ready. Press Tab to reach the grid, then the arrow keys to move between cells.'

/**
 * Hands React the grid's one reducer: an update is applied to the state.
 *
 * The component passes it to `useReducer`, so that every action is a function from a state to a state, tested on its own.
 *
 * @param state - The state before.
 * @param update - The change to make.
 * @returns The state after.
 *
 * @example
 * ```ts
 * applyUpdate(initialGridState(), (state) => ({ ...state, message: 'Hi.' })).message // => 'Hi.'
 * ```
 */
export function applyUpdate(state: GridState, update: GridUpdate): GridState {
  return update(state)
}

/**
 * Tells whether two cell addresses name the same cell.
 *
 * @param first - One address.
 * @param second - The other.
 * @returns Whether both the record and the column are the same.
 *
 * @example
 * ```ts
 * sameAddress({ rowId: null, columnId: 'item' }, { rowId: null, columnId: 'item' }) // => true
 * ```
 */
export function sameAddress(first: CellAddress, second: CellAddress): boolean {
  return first.rowId === second.rowId && first.columnId === second.columnId
}

/**
 * Finds a record by id.
 *
 * @param state - The state.
 * @param rowId - The record's id.
 * @returns The record, or `undefined` when there is none.
 *
 * @example
 * ```ts
 * recordOf(initialGridState(), 'PT-0001')?.item // => 'Brass hinge'
 * ```
 */
export function recordOf(
  state: GridState,
  rowId: string | null,
): GridRecord | undefined {
  return rowId === null ? undefined : state.byId.get(rowId)
}

/**
 * Lists the data columns that are not hidden, in the order the grid draws them.
 *
 * The grid draws from it with the list of hidden columns as its only input, so that it is made again only when a column
 * is hidden or shown.
 *
 * @param hidden - The hidden data columns.
 * @returns The columns that are shown.
 *
 * @example
 * ```ts
 * shownColumnsOf(['sku']).map((column) => column.id).slice(0, 2) // => ['item', 'category']
 * ```
 */
export function shownColumnsOf(
  hidden: readonly ColumnId[],
): readonly ColumnDefinition[] {
  return COLUMNS.filter((column) => !hidden.includes(column.id))
}

/**
 * Lists the data columns that are shown, in the order the grid draws them.
 *
 * @param state - The state.
 * @returns The columns that are not hidden.
 *
 * @example
 * ```ts
 * shownColumns(initialGridState()).map((column) => column.id).slice(0, 2) // => ['item', 'sku']
 * ```
 */
export function shownColumns(state: GridState): readonly ColumnDefinition[] {
  return shownColumnsOf(state.hidden)
}

/**
 * Lists the columns a focus can stand in: the selection column and the shown data columns, left to right.
 *
 * @param state - The state.
 * @returns The ids.
 *
 * @example
 * ```ts
 * columnIdsOf(initialGridState()).slice(0, 2) // => ['select', 'item']
 * ```
 */
export function columnIdsOf(state: GridState): readonly GridColumnId[] {
  return ['select', ...shownColumns(state).map((column) => column.id)]
}

/**
 * Gives a row's place from the top, the header being the first row.
 *
 * @param state - The state.
 * @param rowId - A record's id, or `null` for the header.
 * @returns 0 for the header, 1 for the first record shown, and so on; 0 for a record that is not shown.
 *
 * @example
 * ```ts
 * rowIndexOf(initialGridState(), 'PT-0003') // => 3
 * ```
 */
export function rowIndexOf(state: GridState, rowId: string | null): number {
  // A record that is not shown has no place, and the header is the first row
  return rowId === null ? 0 : state.order.indexOf(rowId) + 1
}

/**
 * Gives the record at a place from the top, the header being the first row.
 *
 * @param state - The state.
 * @param rowIndex - 0 for the header, 1 for the first record shown.
 * @returns The record's id, or `null` for the header and for a place past the last record.
 *
 * @example
 * ```ts
 * rowIdAt(initialGridState(), 1) // => 'PT-0001'
 * ```
 */
export function rowIdAt(state: GridState, rowIndex: number): string | null {
  return state.order[rowIndex - 1] ?? null
}

/**
 * Tells whether a record has the words of a filter in any of its text columns.
 *
 * @param record - The record.
 * @param needle - The filter, in lower case.
 * @returns Whether the item, the code, the category, the shelf or the note holds it.
 */
function matchesFilter(record: GridRecord, needle: string): boolean {
  return [
    record.item,
    record.sku,
    record.category,
    record.shelf,
    record.note,
  ].some((text) => text.toLowerCase().includes(needle))
}

/**
 * Works out which records are shown and in which order: the filter first, then the sort.
 *
 * @param byId - Every record.
 * @param allIds - Their ids in the order they came.
 * @param filter - What the filter field holds.
 * @param sort - The sorted column, or `null`.
 * @returns The ids of the records shown.
 *
 * @example
 * ```ts
 * orderedIds(new Map(), [], '', null) // => []
 * ```
 */
export function orderedIds(
  byId: ReadonlyMap<string, GridRecord>,
  allIds: readonly string[],
  filter: string,
  sort: SortState | null,
): string[] {
  const needle = filter.trim().toLowerCase()
  const shown = allIds.flatMap((id) => {
    const record = byId.get(id)
    return record !== undefined && matchesFilter(record, needle) ? [record] : []
  })
  const sign = sort?.direction === 'descending' ? -1 : 1
  // A sort compares by the column; without one the records keep the order they came in
  const sorted =
    sort === null
      ? shown
      : shown.toSorted(
          (first, second) =>
            sign * compareByColumn(sort.columnId, first, second),
        )
  return sorted.map((record) => record.id)
}

/**
 * Gives a state its order again, after something changed what is shown: a filter, a sort or an edit.
 *
 * A focus or an edit on a record that is no longer shown goes back to the header, since a cell that is not on the page
 * cannot hold the focus.
 *
 * @param state - The state with a new record, filter or sort.
 * @returns The same state with its `order` made again.
 *
 * @example
 * ```ts
 * withOrder({ ...initialGridState(), filter: 'zzz' }).order // => []
 * ```
 */
export function withOrder(state: GridState): GridState {
  const order = orderedIds(state.byId, state.allIds, state.filter, state.sort)
  const { focus, editing } = state
  const isFocusGone = focus.rowId !== null && !order.includes(focus.rowId)
  const isEditGone = editing !== null && !order.includes(editing.rowId)
  return {
    ...state,
    order,
    focus: isFocusGone ? { rowId: null, columnId: focus.columnId } : focus,
    editing: isEditGone ? null : editing,
  }
}

/**
 * Makes the grid's first state: the 240 sample records in the order they came, nothing sorted, selected or edited, the
 * columns at their own widths with the first one pinned, and the focus on the first cell of the header.
 *
 * The specimen calls it once, and the tests call it for a state to change.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialGridState().order.length // => 240
 * ```
 */
export function initialGridState(): GridState {
  const records = makeRecords()
  return withOrder({
    byId: new Map(records.map((record) => [record.id, record])),
    allIds: records.map((record) => record.id),
    order: [],
    sort: null,
    filter: '',
    readerWidths: {},
    hidden: [],
    isFirstPinned: true,
    selected: new Set(),
    anchorId: null,
    focus: { rowId: null, columnId: 'select' },
    editing: null,
    resizing: null,
    isLoading: false,
    message: READY_MESSAGE,
  })
}

/**
 * Tells what the grid is doing, for the name the page shows beside its sentence.
 *
 * @param state - The state.
 * @returns Loading while the records are on their way, then resizing, a refused edit, an edit, an empty list, or idle.
 *
 * @example
 * ```ts
 * phaseOf(initialGridState()) // => 'idle'
 * ```
 */
export function phaseOf(state: GridState): GridPhase {
  // The first that holds is the one the page names: a state that hides the rest comes before them
  if (state.isLoading) {
    return 'loading'
  }
  // Dragging a handle hides every edit, since a drag and an edit cannot both be going on
  if (state.resizing !== null) {
    return 'resizing'
  }
  // An edit is either refused (it holds an error) or still being typed
  if (state.editing !== null) {
    return state.editing.error === null ? 'editing' : 'cell-error'
  }
  return state.order.length === 0 ? 'empty' : 'idle'
}
