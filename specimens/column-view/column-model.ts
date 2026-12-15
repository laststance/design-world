/**
 * The column view's made-up file tree and the moves a reader makes in it, as plain data and plain functions with no
 * DOM: which row is chosen in each column, which column holds the keyboard's focus, and which folders have loaded. The
 * view draws what {@link columnsOf} gives and hands every press and key to {@link moveFocus} or {@link chooseRow}.
 */

/** A folder of the tree: choosing it opens a column of what it holds. */
interface FolderNode {
  readonly kind: 'folder'
  /** The node's id, unique in the tree. */
  readonly id: string
  readonly name: string
  readonly children: readonly TreeNode[]
  /** Whether the folder is locked: it stays in its column, dimmed and marked, and takes neither the focus nor a press. */
  readonly isLocked?: boolean
  /** Whether its children take a moment to come the first time it is chosen, which the next column shows. */
  readonly loadsSlowly?: boolean
}

/** A file of the tree: choosing it opens a preview of it in the next column. */
interface FileNode {
  readonly kind: 'file'
  /** The node's id, unique in the tree. */
  readonly id: string
  readonly name: string
  /** The line the preview shows under its name. */
  readonly detail: string
}

/** A row of a column: a folder or a file. */
export type TreeNode = FolderNode | FileNode

/** The tree the specimen browses: four folders deep, with a locked folder, an empty one and one that loads slowly. */
const TREE: readonly TreeNode[] = [
  {
    kind: 'folder',
    id: 'projects',
    name: 'Projects',
    children: [
      {
        kind: 'folder',
        id: 'website',
        name: 'Website',
        children: [
          {
            kind: 'folder',
            id: 'specs',
            name: 'Specs',
            children: [
              { kind: 'folder', id: 'drafts', name: 'Drafts', children: [] },
              {
                kind: 'file',
                id: 'layout-notes',
                name: 'Layout notes',
                detail: 'Edited today, 4 pages',
              },
            ],
          },
          {
            kind: 'file',
            id: 'task-list',
            name: 'Task list',
            detail: '12 tasks, 3 overdue',
          },
        ],
      },
      {
        kind: 'folder',
        id: 'hiring',
        name: 'Hiring',
        children: [
          {
            kind: 'file',
            id: 'open-roles',
            name: 'Open roles',
            detail: '4 roles, 2 interviews this week',
          },
        ],
      },
    ],
  },
  {
    kind: 'folder',
    id: 'invoices',
    name: 'Invoices',
    children: [
      {
        kind: 'folder',
        id: 'year-2026',
        name: '2026',
        loadsSlowly: true,
        children: [
          {
            kind: 'file',
            id: 'march-2026',
            name: 'March',
            detail: '18 invoices, 2 unpaid',
          },
          {
            kind: 'file',
            id: 'april-2026',
            name: 'April',
            detail: '11 invoices, all paid',
          },
        ],
      },
      {
        kind: 'folder',
        id: 'year-2025',
        name: '2025',
        children: [
          {
            kind: 'file',
            id: 'summary-2025',
            name: 'Year summary',
            detail: '41 invoices, all paid',
          },
        ],
      },
    ],
  },
  {
    kind: 'folder',
    id: 'payroll',
    name: 'Payroll',
    isLocked: true,
    children: [],
  },
  {
    kind: 'file',
    id: 'workshop-notes',
    name: 'Quarterly planning workshop notes for the whole team',
    detail: 'Shared with the team, 9 pages',
  },
]

/** How long a folder that loads slowly shows its spinner before its children come, in milliseconds. */
export const LOADING_MS = 900

/** Where the reader is in the tree: what the view draws from. */
export interface ColumnViewState {
  /** The id of the chosen row of each column, from the first: the path. */
  readonly path: readonly string[]
  /** The column whose chosen row holds the keyboard's focus and is the view's one Tab stop. */
  readonly focusColumn: number
  /** The folders that load slowly whose children have come. */
  readonly loaded: readonly string[]
}

/** What a column after the first shows, and the one the view draws for each. */
export type Column =
  | {
      readonly kind: 'rows'
      readonly name: string
      readonly rows: readonly TreeNode[]
    }
  | { readonly kind: 'empty'; readonly name: string }
  | { readonly kind: 'loading'; readonly name: string }
  | { readonly kind: 'preview'; readonly name: string; readonly file: FileNode }

/** A key that moves the focus: up and down inside a column, right into the next one, left back. */
type FocusMove = 'up' | 'down' | 'right' | 'left'

/** The keys of the keyboard and the move each makes. */
export const FOCUS_MOVES: ReadonlyMap<string, FocusMove> = new Map([
  ['ArrowUp', 'up'],
  ['ArrowDown', 'down'],
  ['ArrowRight', 'right'],
  ['ArrowLeft', 'left'],
])

/**
 * Gives the state the view opens in: Projects, Website and its Task list chosen, so that the path ends in the file's
 * preview, which tells a column view at a glance, and the Tab stop on the deepest chosen row, Task list, which the view
 * shows whole at every width while the earliest columns leave on the left.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialColumnViewState().path // => ['projects', 'website', 'task-list']
 * initialColumnViewState().focusColumn // => 2
 * ```
 */
export function initialColumnViewState(): ColumnViewState {
  return {
    path: ['projects', 'website', 'task-list'],
    focusColumn: 2,
    loaded: [],
  }
}

/**
 * Lists the columns the view draws for a state: the tree's top level, then one column for each chosen row, which says
 * what the row holds (its rows, that it is empty, that its rows are on their way) or previews the chosen file.
 *
 * The view calls it at every render, and so do the moves, to know what a column holds.
 *
 * @param state - The state.
 * @returns The columns, left to right.
 *
 * @example
 * ```ts
 * columnsOf(initialColumnViewState()).map((column) => column.name) // => ['Files', 'Projects', 'Website', 'Task list']
 * ```
 */
export function columnsOf(state: ColumnViewState): Column[] {
  const columns: Column[] = [{ kind: 'rows', name: 'Files', rows: TREE }]
  let rows: readonly TreeNode[] = TREE
  // Each chosen row adds the column of what it holds
  for (const id of state.path) {
    const node = rows.find((row) => row.id === id)
    // A path that leaves the tree ends there; the moves never make one
    if (node === undefined) {
      break
    }
    columns.push(columnOfNode(node, state.loaded))
    rows = node.kind === 'folder' ? node.children : []
  }
  return columns
}

/**
 * Gives the column a chosen row opens.
 *
 * @param node - The chosen row.
 * @param loaded - The folders that load slowly whose children have come.
 * @returns A preview for a file, a waiting column for a folder still loading, an empty one, or its rows.
 */
function columnOfNode(node: TreeNode, loaded: readonly string[]): Column {
  // A file opens its preview
  if (node.kind === 'file') {
    return { kind: 'preview', name: node.name, file: node }
  }
  // A folder that loads slowly waits for its children the first time
  if (node.loadsSlowly === true && !loaded.includes(node.id)) {
    return { kind: 'loading', name: node.name }
  }
  return node.children.length === 0
    ? { kind: 'empty', name: node.name }
    : { kind: 'rows', name: node.name, rows: node.children }
}

/**
 * Tells whether a row can be chosen: a locked folder cannot.
 *
 * @param node - A row.
 * @returns Whether it takes the focus and a press.
 *
 * @example
 * ```ts
 * isChoosable({ kind: 'folder', id: 'payroll', name: 'Payroll', isLocked: true, children: [] }) // => false
 * ```
 */
export function isChoosable(node: TreeNode): boolean {
  return node.kind === 'file' || node.isLocked !== true
}

/**
 * Chooses a row: it becomes the chosen row of its column, the columns after it close and its own opens, and the focus
 * goes to it. A press, a tap and the arrows call it.
 *
 * @param state - The state before.
 * @param columnIndex - The column of the row, from 0.
 * @param id - The row's id.
 * @returns The state with the row chosen; the same state for a locked row or a row the column does not hold.
 *
 * @example
 * ```ts
 * chooseRow(initialColumnViewState(), 1, 'hiring').path // => ['projects', 'hiring']
 * ```
 */
export function chooseRow(
  state: ColumnViewState,
  columnIndex: number,
  id: string,
): ColumnViewState {
  const column = columnsOf(state)[columnIndex]
  const node =
    column?.kind === 'rows'
      ? column.rows.find((row) => row.id === id)
      : undefined
  // Only a row the column shows, and one that is not locked, can be chosen
  if (node === undefined || !isChoosable(node)) {
    return state
  }
  return {
    ...state,
    path: [...state.path.slice(0, columnIndex), id],
    focusColumn: columnIndex,
  }
}

/**
 * Moves the focus by a key: up and down to the next row of the column that can be chosen, which they choose; right into
 * the next column, to its chosen row or else its first; left back to the row it came from. A move past the end of a
 * column, right from a file, an empty folder or one still loading, and left from the first column change nothing.
 *
 * @param state - The state before.
 * @param move - The move.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * moveFocus(initialColumnViewState(), 'left').focusColumn // => 1
 * moveFocus(initialColumnViewState(), 'up').path // => ['projects', 'website', 'specs']
 * ```
 */
export function moveFocus(
  state: ColumnViewState,
  move: FocusMove,
): ColumnViewState {
  // Left goes back to the row the focus came from, which stays chosen with the column after it
  if (move === 'left') {
    return state.focusColumn === 0
      ? state
      : { ...state, focusColumn: state.focusColumn - 1 }
  }
  return move === 'right'
    ? moveRight(state)
    : moveWithinColumn(state, move === 'down' ? 1 : -1)
}

/**
 * Moves the focus into the column after the focused one, when it holds rows.
 *
 * @param state - The state before.
 * @returns The state with the focus one column further right, on the column's chosen row or else its first row that can
 * be chosen; the same state when the next column holds no row.
 */
function moveRight(state: ColumnViewState): ColumnViewState {
  const next = columnsOf(state)[state.focusColumn + 1]
  const chosen = state.path[state.focusColumn + 1]
  // A preview, an empty folder or one still loading has no row to move to
  if (next?.kind !== 'rows') {
    return state
  }
  // The row chosen there before keeps its place; else the first row that can be chosen is
  if (chosen !== undefined) {
    return { ...state, focusColumn: state.focusColumn + 1 }
  }
  const first = next.rows.find(isChoosable)
  return first === undefined
    ? state
    : chooseRow(state, state.focusColumn + 1, first.id)
}

/**
 * Moves the focus to the next or the previous row of its column that can be chosen, and chooses it.
 *
 * @param state - The state before.
 * @param step - 1 for down, -1 for up.
 * @returns The state with the row chosen; the same state at the end of the column.
 */
function moveWithinColumn(
  state: ColumnViewState,
  step: 1 | -1,
): ColumnViewState {
  const column = columnsOf(state)[state.focusColumn]
  // Only a column of rows is focused; the moves never focus another
  if (column?.kind !== 'rows') {
    return state
  }
  const choosable = column.rows.filter(isChoosable)
  const place = choosable.findIndex(
    (row) => row.id === state.path[state.focusColumn],
  )
  const target = choosable[place + step]
  // At the first or the last row the focus stays: a column view does not wrap
  if (place === -1 || target === undefined) {
    return state
  }
  return chooseRow(state, state.focusColumn, target.id)
}

/**
 * Says that a folder's children have come: its column lists them instead of the spinner.
 *
 * The view's timer calls it {@link LOADING_MS} after the folder was chosen.
 *
 * @param state - The state before.
 * @param id - The folder.
 * @returns The state with the folder loaded.
 *
 * @example
 * ```ts
 * finishLoading(initialColumnViewState(), 'year-2026').loaded // => ['year-2026']
 * ```
 */
export function finishLoading(
  state: ColumnViewState,
  id: string,
): ColumnViewState {
  return state.loaded.includes(id)
    ? state
    : { ...state, loaded: [...state.loaded, id] }
}

/**
 * Gives the folder whose children are on their way, which the view waits for.
 *
 * @param state - The state.
 * @returns The id of the chosen folder whose column is loading, or `null`.
 *
 * @example
 * ```ts
 * loadingFolderOf(chooseRow(chooseRow(initialColumnViewState(), 0, 'invoices'), 1, 'year-2026')) // => 'year-2026'
 * ```
 */
export function loadingFolderOf(state: ColumnViewState): string | null {
  const columns = columnsOf(state)
  const last = columns.at(-1)
  return last?.kind === 'loading' ? (state.path.at(-1) ?? null) : null
}
