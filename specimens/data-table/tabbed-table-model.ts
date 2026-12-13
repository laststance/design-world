/** Where a task stands. */
export type TaskStatus = 'in-progress' | 'blocked' | 'done'

/** One row of the made-up plan. */
export interface Task {
  /** The task's id, unique in the plan. */
  readonly id: string
  /** Its name, which is the row's header cell. */
  readonly title: string
  /** Its kind, drawn as a small tag. */
  readonly kind: string
  /** Where it stands. */
  readonly status: TaskStatus
  /** The hours planned for it. */
  readonly planned: number
  /** The hours spent on it so far. */
  readonly spent: number
  /** The person it belongs to. */
  readonly owner: string
}

/** The columns a reader can show and hide; the name, the handle, the check box and the row menu always stay. */
export type ColumnId = 'kind' | 'status' | 'planned' | 'spent' | 'owner'

/** The columns, in the order they stand, with their names. */
export const COLUMNS: readonly {
  readonly id: ColumnId
  readonly label: string
}[] = [
  { id: 'kind', label: 'Kind' },
  { id: 'status', label: 'Status' },
  { id: 'planned', label: 'Planned' },
  { id: 'spent', label: 'Spent' },
  { id: 'owner', label: 'Owner' },
]

/** The tabs: each is a view of the same rows, and all but the first carry a count. */
export const TABS: readonly {
  readonly id: string
  readonly label: string
  readonly status?: TaskStatus
}[] = [
  { id: 'all', label: 'All tasks' },
  { id: 'in-progress', label: 'In progress', status: 'in-progress' },
  { id: 'blocked', label: 'Blocked', status: 'blocked' },
  { id: 'done', label: 'Done', status: 'done' },
]

/** The words of each status. */
export const STATUS_WORDS: Readonly<Record<TaskStatus, string>> = {
  'in-progress': 'In progress',
  blocked: 'Blocked',
  done: 'Done',
}

/** The made-up plan the table starts with. */
export const INITIAL_TASKS: readonly Task[] = [
  {
    id: 'cover',
    title: 'Cover sheet',
    kind: 'Front matter',
    status: 'in-progress',
    planned: 6,
    spent: 2,
    owner: 'Tavi',
  },
  {
    id: 'contents',
    title: 'Contents page',
    kind: 'Front matter',
    status: 'done',
    planned: 4,
    spent: 4,
    owner: 'Tavi',
  },
  {
    id: 'summary',
    title: 'One-page summary',
    kind: 'Writing',
    status: 'done',
    planned: 8,
    spent: 9,
    owner: 'Tavi',
  },
  {
    id: 'method',
    title: 'Method and sources',
    kind: 'Writing',
    status: 'in-progress',
    planned: 14,
    spent: 6,
    owner: 'Oriel',
  },
  {
    id: 'budget',
    title: 'Budget tables',
    kind: 'Numbers',
    status: 'blocked',
    planned: 10,
    spent: 1,
    owner: 'Oriel',
  },
  {
    id: 'schedule',
    title: 'Delivery schedule',
    kind: 'Numbers',
    status: 'in-progress',
    planned: 5,
    spent: 3,
    owner: 'Oriel',
  },
  {
    id: 'risks',
    title: 'Risks and answers',
    kind: 'Writing',
    status: 'blocked',
    planned: 7,
    spent: 0,
    owner: 'Quill',
  },
  {
    id: 'people',
    title: 'People and roles',
    kind: 'Writing',
    status: 'in-progress',
    planned: 3,
    spent: 1,
    owner: 'Quill',
  },
  {
    id: 'annex',
    title: 'Annex of drawings',
    kind: 'Attachments',
    status: 'blocked',
    planned: 12,
    spent: 2,
    owner: 'Quill',
  },
]

/** What the table remembers. */
interface TableState {
  /** The rows, in the order the reader has put them. */
  readonly tasks: readonly Task[]
  /** The tab chosen. */
  readonly tabId: string
  /** The ids of the rows that are ticked; always rows of the tab on screen. */
  readonly selectedIds: readonly string[]
  /** The columns that are shown. */
  readonly shownColumns: readonly ColumnId[]
  /** What the last change did, in words, for the live region. */
  readonly message: string
  /** How many rows the reader has added. */
  readonly addedCount: number
}

/** What a reader can do. */
export type TableAction =
  | { readonly type: 'tab'; readonly id: string }
  | { readonly type: 'toggle-row'; readonly id: string }
  | { readonly type: 'toggle-all' }
  | { readonly type: 'move-by'; readonly id: string; readonly delta: -1 | 1 }
  | {
      readonly type: 'move-onto'
      readonly id: string
      readonly targetId: string
    }
  | { readonly type: 'mark-done'; readonly id: string }
  | { readonly type: 'toggle-column'; readonly id: ColumnId }
  | { readonly type: 'add' }
  | { readonly type: 'announce'; readonly message: string }

/**
 * Builds the first state: every task in the starting order, the first tab, nothing ticked, every column shown.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTableState().tasks.length // => 9
 * ```
 */
export function initialTableState(): TableState {
  return {
    tasks: INITIAL_TASKS,
    tabId: 'all',
    selectedIds: [],
    shownColumns: COLUMNS.map((column) => column.id),
    message: '',
    addedCount: 0,
  }
}

/**
 * Lists the rows a tab shows, in the order the reader has put them.
 *
 * @param tasks - Every row.
 * @param tabId - The chosen tab.
 * @returns The rows whose status the tab names, or every row for the first tab.
 *
 * @example
 * ```ts
 * rowsOfTab(INITIAL_TASKS, 'blocked').map((task) => task.id) // => ['budget', 'risks', 'annex']
 * ```
 */
export function rowsOfTab(
  tasks: readonly Task[],
  tabId: string,
): readonly Task[] {
  const status = TABS.find((tab) => tab.id === tabId)?.status
  return status === undefined
    ? tasks
    : tasks.filter((task) => task.status === status)
}

/**
 * Counts the rows of a tab, which the tab carries as a badge.
 *
 * @param tasks - Every row.
 * @param tabId - A tab.
 * @returns How many rows the tab shows.
 *
 * @example
 * ```ts
 * countOfTab(INITIAL_TASKS, 'done') // => 2
 * ```
 */
export function countOfTab(tasks: readonly Task[], tabId: string): number {
  return rowsOfTab(tasks, tabId).length
}

/**
 * Tells how much of the tab on screen is ticked, which the header's check box shows: none, some (the dash) or all.
 *
 * @param state - The table's state.
 * @returns `none`, `some` or `all`; `none` when the tab has no rows.
 *
 * @example
 * ```ts
 * selectionLevelOf(initialTableState()) // => 'none'
 * ```
 */
export function selectionLevelOf(state: TableState): 'none' | 'some' | 'all' {
  const visible = rowsOfTab(state.tasks, state.tabId)
  const ticked = visible.filter((task) =>
    state.selectedIds.includes(task.id),
  ).length
  // Nothing ticked, or nothing to tick
  if (ticked === 0) {
    return 'none'
  }
  return ticked === visible.length ? 'all' : 'some'
}

/**
 * Moves a row onto the place of another row: the row takes that row's index and the rows between slide by one.
 *
 * @param tasks - The rows.
 * @param id - The row that moves.
 * @param targetId - The row whose place it takes.
 * @returns The rows in their new order; the same list when either id is unknown or both are one row.
 *
 * @example
 * ```ts
 * moveOnto(INITIAL_TASKS, 'annex', 'cover')[0]?.id // => 'annex'
 * ```
 */
export function moveOnto(
  tasks: readonly Task[],
  id: string,
  targetId: string,
): readonly Task[] {
  const from = tasks.findIndex((task) => task.id === id)
  const to = tasks.findIndex((task) => task.id === targetId)
  const moving = tasks[from]
  // A move needs two different rows that exist
  if (moving === undefined || to === -1 || from === to) {
    return tasks
  }
  const rest = tasks.filter((task) => task.id !== id)
  return [...rest.slice(0, to), moving, ...rest.slice(to)]
}

/**
 * Moves a row one place up or down among the rows its tab shows, so that a row that a tab hides is never jumped to.
 *
 * @param state - The table's state.
 * @param id - The row that moves.
 * @param delta - `-1` for up, `1` for down.
 * @returns The state with the rows reordered and a sentence for the live region; the same state at the first or last row.
 *
 * @example
 * ```ts
 * moveBy(initialTableState(), 'contents', -1).tasks[0]?.id // => 'contents'
 * ```
 */
export function moveBy(
  state: TableState,
  id: string,
  delta: -1 | 1,
): TableState {
  const visible = rowsOfTab(state.tasks, state.tabId)
  const index = visible.findIndex((task) => task.id === id)
  const neighbour = visible[index + delta]
  const moving = visible[index]
  // The first row cannot go up and the last cannot go down
  if (neighbour === undefined || moving === undefined) {
    return state
  }
  return {
    ...state,
    tasks: moveOnto(state.tasks, id, neighbour.id),
    message: `${moving.title} moved ${delta === -1 ? 'up' : 'down'} to place ${String(index + delta + 1)} of ${String(visible.length)}.`,
  }
}

/**
 * Applies what a reader did.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * tableReducer(initialTableState(), { type: 'toggle-all' }).selectedIds.length // => 9
 * ```
 */
export function tableReducer(
  state: TableState,
  action: TableAction,
): TableState {
  // Each kind of action is one case
  switch (action.type) {
    // A tab shows other rows, so the ticks of rows it hides are let go
    case 'tab': {
      const visibleIds = rowsOfTab(state.tasks, action.id).map(
        (task) => task.id,
      )
      return {
        ...state,
        tabId: action.id,
        selectedIds: state.selectedIds.filter((id) => visibleIds.includes(id)),
        // A tab of one row says it in the singular (#957)
        message:
          visibleIds.length === 1
            ? '1 row in this tab.'
            : `${String(visibleIds.length)} rows in this tab.`,
      }
    }
    case 'toggle-row':
      return {
        ...state,
        selectedIds: state.selectedIds.includes(action.id)
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id],
      }
    // The header's box ticks every row of the tab, or clears them when all are ticked already
    case 'toggle-all': {
      const visibleIds = rowsOfTab(state.tasks, state.tabId).map(
        (task) => task.id,
      )
      return {
        ...state,
        selectedIds: selectionLevelOf(state) === 'all' ? [] : visibleIds,
      }
    }
    case 'move-by':
      return moveBy(state, action.id, action.delta)
    case 'move-onto':
      return {
        ...state,
        tasks: moveOnto(state.tasks, action.id, action.targetId),
      }
    // A row marked done leaves a tab that only shows rows of another status
    case 'mark-done': {
      const tasks = state.tasks.map((task) =>
        task.id === action.id ? { ...task, status: 'done' as const } : task,
      )
      const visibleIds = rowsOfTab(tasks, state.tabId).map((task) => task.id)
      return {
        ...state,
        tasks,
        selectedIds: state.selectedIds.filter((id) => visibleIds.includes(id)),
        message: `${tasks.find((task) => task.id === action.id)?.title ?? 'The task'} marked done.`,
      }
    }
    case 'toggle-column':
      return {
        ...state,
        shownColumns: state.shownColumns.includes(action.id)
          ? state.shownColumns.filter((id) => id !== action.id)
          : COLUMNS.map((column) => column.id).filter(
              (id) => id === action.id || state.shownColumns.includes(id),
            ),
      }
    case 'announce':
      return { ...state, message: action.message }
    case 'add': {
      const number = state.addedCount + 1
      const task: Task = {
        id: `added-${String(number)}`,
        title: `New task ${String(number)}`,
        kind: 'Writing',
        status: 'in-progress',
        planned: 4,
        spent: 0,
        owner: 'Tavi',
      }
      return {
        ...state,
        tasks: [...state.tasks, task],
        addedCount: number,
        message: `${task.title} added at the end.`,
      }
    }
  }
}
