/** One task of the sample project: a row of the tree grid, and the row it hangs under. */
interface TaskNode {
  /** The task's id, unique in the project. */
  readonly id: string
  /** The id of the task it belongs to, or `null` for a task at the top. */
  readonly parentId: string | null
  /** The task's name, the first column. */
  readonly title: string
  /** Who has the task: a made-up first name. */
  readonly owner: string
  /** When the task is due, as the column shows it. */
  readonly due: string
  /** Whether the task is archived: its row takes the focus but cannot be opened or chosen. */
  readonly isArchived?: boolean
}

/** The columns of the grid, in order; the first is the row header. */
export const COLUMN_NAMES = ['Task', 'Owner', 'Due'] as const

/** The index of the last column, where the Right arrow stops. */
const LAST_COLUMN = COLUMN_NAMES.length - 1

/** How many rows Page Up and Page Down move. */
const PAGE_ROWS = 4

/** The tasks of the made-up launch project, parents before their children. */
const TASKS: readonly TaskNode[] = [
  {
    id: 'launch',
    parentId: null,
    title: 'Launch plan',
    owner: 'Mira',
    due: 'Mar 14',
  },
  {
    id: 'copy',
    parentId: 'launch',
    title: 'Write the copy',
    owner: 'Tomas',
    due: 'Feb 20',
  },
  {
    id: 'copy-draft',
    parentId: 'copy',
    title: 'First draft',
    owner: 'Tomas',
    due: 'Feb 12',
  },
  {
    id: 'copy-review',
    parentId: 'copy',
    title: 'Review pass',
    owner: 'Ines',
    due: 'Feb 18',
  },
  {
    id: 'design',
    parentId: 'launch',
    title: 'Design the page',
    owner: 'Ines',
    due: 'Mar 1',
  },
  {
    id: 'design-hero',
    parentId: 'design',
    title: 'Hero artwork',
    owner: 'Ines',
    due: 'Feb 25',
  },
  {
    id: 'design-phone',
    parentId: 'design',
    title: 'Phone layout',
    owner: 'Ola',
    due: 'Feb 28',
  },
  {
    id: 'legal',
    parentId: 'launch',
    title: 'Legal check',
    owner: 'Ola',
    due: 'Mar 5',
    isArchived: true,
  },
  {
    id: 'events',
    parentId: null,
    title: 'Event planning',
    owner: 'Ola',
    due: 'Apr 2',
  },
  {
    id: 'venue',
    parentId: 'events',
    title: 'Book the venue',
    owner: 'Ola',
    due: 'Mar 10',
  },
  {
    id: 'catering',
    parentId: 'events',
    title: 'Catering quote',
    owner: 'Tomas',
    due: 'Mar 20',
  },
  {
    id: 'budget',
    parentId: null,
    title: 'Budget review',
    owner: 'Mira',
    due: 'Apr 15',
  },
]

/** One row as the grid draws it: the task and what the tree says about the row. */
export interface VisibleRow {
  /** The task. */
  readonly task: TaskNode
  /** The depth of the row, 1 for a task at the top (`aria-level`). */
  readonly level: number
  /** The row's place among its siblings, from 1 (`aria-posinset`). */
  readonly posInSet: number
  /** How many siblings the row has, itself included (`aria-setsize`). */
  readonly setSize: number
  /** Whether the task has children, so that its row can open and close. */
  readonly hasChildren: boolean
  /** Whether the row is open: its children are drawn under it. */
  readonly isExpanded: boolean
}

/** Where the keyboard is: a row (`column` is `null`) or one cell of a row. */
export interface TreeGridFocus {
  /** The id of the task whose row has the focus. */
  readonly rowId: string
  /** The index of the cell that has the focus, or `null` when the row itself does. */
  readonly column: number | null
}

/** What the tree grid remembers. */
export interface TreeGridState {
  /** Where the keyboard is. */
  readonly focus: TreeGridFocus
  /** The ids of the open rows. */
  readonly expandedIds: readonly string[]
  /** The ids of the chosen rows. */
  readonly selectedIds: readonly string[]
  /** The sentence the status line shows: what the last action did. */
  readonly message: string
}

/** A key press as the tree grid reads it. */
interface TreeGridKeyPress {
  /** The key's name, as `KeyboardEvent.key` gives it. */
  readonly key: string
  /** Whether Control (or Command on a Mac) is held. */
  readonly ctrlKey: boolean
}

/** What the status line says before anything is done. */
const FIRST_MESSAGE = 'Nothing done yet.'

/**
 * Gives the state the tree grid starts in: the first row has the keyboard, and two parents are open and one is closed.
 *
 * The specimen calls it once when it mounts.
 *
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialTreeGridState().expandedIds // => ['launch', 'copy']
 * ```
 */
export function initialTreeGridState(): TreeGridState {
  return {
    focus: { rowId: 'launch', column: null },
    expandedIds: ['launch', 'copy'],
    selectedIds: [],
    message: FIRST_MESSAGE,
  }
}

/**
 * Gives the id under which the grid registers the element that a focus names: the row's id, or the row's id and the
 * cell's index.
 *
 * The specimen calls it to put the browser's focus where the state says.
 *
 * @param focus - Where the keyboard is.
 * @returns The id of the row or the cell.
 *
 * @example
 * ```ts
 * focusIdOf({ rowId: 'venue', column: 1 }) // => 'venue:1'
 * focusIdOf({ rowId: 'venue', column: null }) // => 'venue'
 * ```
 */
export function focusIdOf(focus: TreeGridFocus): string {
  return focus.column === null
    ? focus.rowId
    : `${focus.rowId}:${String(focus.column)}`
}

/**
 * Finds a task.
 *
 * @param id - The task's id.
 * @returns The task, or `undefined` when none has the id.
 *
 * @example
 * ```ts
 * taskOf('venue')?.title // => 'Book the venue'
 * ```
 */
export function taskOf(id: string): TaskNode | undefined {
  return TASKS.find((task) => task.id === id)
}

/**
 * Tells whether a task lies anywhere under another.
 *
 * @param id - The task that may be a descendant.
 * @param ancestorId - The task that may be its ancestor.
 * @returns Whether `ancestorId` is on the path from `id` up to the top.
 *
 * @example
 * ```ts
 * isUnder('copy-draft', 'launch') // => true
 * isUnder('launch', 'copy') // => false
 * ```
 */
export function isUnder(id: string, ancestorId: string): boolean {
  let parentId = taskOf(id)?.parentId ?? null
  // Up the tree, one parent at a time, until the top
  while (parentId !== null) {
    // This parent is the ancestor that was asked about
    if (parentId === ancestorId) {
      return true
    }
    parentId = taskOf(parentId)?.parentId ?? null
  }
  return false
}

/**
 * Lists the rows the grid draws now: every task whose parents are all open, in tree order, with the numbers that a
 * screen reader needs to say where each row stands (level, place among its siblings, how many siblings).
 *
 * The specimen calls it on every render, and the keys of the grid call it to know which row is above or below.
 *
 * @param expandedIds - The ids of the open rows.
 * @returns The rows to draw, in order.
 *
 * @example
 * ```ts
 * visibleRows(['launch']).map((row) => row.task.id) // => ['launch', 'copy', 'design', 'legal', 'events', 'budget']
 * ```
 */
export function visibleRows(
  expandedIds: readonly string[],
): readonly VisibleRow[] {
  return TASKS.filter((task) => {
    // A task at the top is always drawn; any other only when every parent above it is open
    let parentId = task.parentId
    // Every parent above the task must be open for the task to be drawn
    while (parentId !== null) {
      // A closed parent hides everything under it
      if (!expandedIds.includes(parentId)) {
        return false
      }
      parentId = taskOf(parentId)?.parentId ?? null
    }
    return true
  }).map((task) => {
    const siblings = TASKS.filter((other) => other.parentId === task.parentId)
    let level = 1
    let parentId = task.parentId
    // One level for each parent above the task
    while (parentId !== null) {
      level += 1
      parentId = taskOf(parentId)?.parentId ?? null
    }
    return {
      task,
      level,
      posInSet: siblings.indexOf(task) + 1,
      setSize: siblings.length,
      hasChildren: TASKS.some((other) => other.parentId === task.id),
      isExpanded: expandedIds.includes(task.id),
    }
  })
}

/**
 * Moves the keyboard to a row or a cell without saying anything: the state after the browser reports that an element of
 * the grid took the focus (a press, a tap, Tab).
 *
 * The specimen calls it from the grid's focus handler.
 *
 * @param state - The state before.
 * @param focus - Where the focus now is.
 * @returns The state with the new focus, or the same state when the focus has not moved.
 *
 * @example
 * ```ts
 * focusAt(initialTreeGridState(), { rowId: 'events', column: 1 }).focus // => { rowId: 'events', column: 1 }
 * ```
 */
export function focusAt(
  state: TreeGridState,
  focus: TreeGridFocus,
): TreeGridState {
  // The same place again changes nothing, so that no render follows
  return state.focus.rowId === focus.rowId &&
    state.focus.column === focus.column
    ? state
    : { ...state, focus }
}

/**
 * Opens or closes a row, as a press on its chevron or the Right and Left arrows do. Closing a row hides its children,
 * and if the keyboard was on one of them it moves to the row that closed, so that the grid never loses its Tab stop.
 *
 * @param state - The state before.
 * @param rowId - The row to open or close.
 * @returns The state after, with a sentence that says what happened.
 *
 * @example
 * ```ts
 * toggleExpanded(initialTreeGridState(), 'events').message // => 'Opened Event planning: 2 tasks under it.'
 * ```
 */
export function toggleExpanded(
  state: TreeGridState,
  rowId: string,
): TreeGridState {
  const task = taskOf(rowId)
  const childCount = TASKS.filter((other) => other.parentId === rowId).length
  // A row with no children has nothing to open
  if (task === undefined || childCount === 0) {
    return state
  }
  const wasOpen = state.expandedIds.includes(rowId)
  const isFocusHidden = wasOpen && isUnder(state.focus.rowId, rowId)
  return {
    ...state,
    expandedIds: wasOpen
      ? state.expandedIds.filter((id) => id !== rowId)
      : [...state.expandedIds, rowId],
    // A focus on a row that is about to disappear goes up to the row that closes
    focus: isFocusHidden ? { rowId, column: null } : state.focus,
    message: wasOpen
      ? `Closed ${task.title}: its tasks are hidden.`
      : `Opened ${task.title}: ${String(childCount)} ${childCount === 1 ? 'task' : 'tasks'} under it.`,
  }
}

/**
 * Chooses or unchooses a row, as Space and a press on the row do. An archived row cannot be chosen.
 *
 * @param state - The state before.
 * @param rowId - The row to flip.
 * @returns The state after, with a sentence that says what happened.
 *
 * @example
 * ```ts
 * toggleSelected(initialTreeGridState(), 'budget').selectedIds // => ['budget']
 * ```
 */
export function toggleSelected(
  state: TreeGridState,
  rowId: string,
): TreeGridState {
  const task = taskOf(rowId)
  // An archived row only says why it cannot be chosen
  if (task?.isArchived === true) {
    return {
      ...state,
      message: `${task.title} is archived and cannot be chosen.`,
    }
  }
  // A task that does not exist cannot be chosen
  if (task === undefined) {
    return state
  }
  const wasSelected = state.selectedIds.includes(rowId)
  return {
    ...state,
    selectedIds: wasSelected
      ? state.selectedIds.filter((id) => id !== rowId)
      : [...state.selectedIds, rowId],
    message: wasSelected ? `Unchose ${task.title}.` : `Chose ${task.title}.`,
  }
}

/** The keys that move the keyboard to another row, with how many rows each moves (negative for up). */
const ROW_STEPS: ReadonlyMap<string, number> = new Map([
  ['ArrowDown', 1],
  ['ArrowUp', -1],
  ['PageDown', PAGE_ROWS],
  ['PageUp', -PAGE_ROWS],
])

/** Where a key is pressed: the state, the rows drawn, and the row and cell that have the keyboard. */
interface Cursor {
  /** The state before the key. */
  readonly state: TreeGridState
  /** The rows drawn now. */
  readonly rows: readonly VisibleRow[]
  /** The place of the row that has the keyboard, in `rows`. */
  readonly rowIndex: number
  /** The row that has the keyboard. */
  readonly current: VisibleRow
  /** The cell that has the keyboard, or `null` when the row itself has it. */
  readonly column: number | null
}

/**
 * Finds where the keyboard is, for a key that is pressed.
 *
 * @param state - The state before the key.
 * @returns The cursor, or `null` when the row that has the keyboard is not drawn (nothing to move from).
 */
function cursorOf(state: TreeGridState): Cursor | null {
  const rows = visibleRows(state.expandedIds)
  const rowIndex = rows.findIndex((row) => row.task.id === state.focus.rowId)
  const current = rows[rowIndex]
  return current === undefined
    ? null
    : { state, rows, rowIndex, current, column: state.focus.column }
}

/**
 * Moves the keyboard to the row at an index, keeping the column and stopping at the first and the last row.
 *
 * @param cursor - Where the key was pressed.
 * @param index - The place to move to, which may lie past either end.
 * @returns The state with the keyboard moved.
 */
function moveToRow(cursor: Cursor, index: number): TreeGridState {
  const target =
    cursor.rows[Math.min(cursor.rows.length - 1, Math.max(0, index))]
  return {
    ...cursor.state,
    focus: {
      rowId: target?.task.id ?? cursor.current.task.id,
      column: cursor.column,
    },
  }
}

/**
 * Moves the keyboard to a cell of the same row, or to the row itself.
 *
 * @param cursor - Where the key was pressed.
 * @param column - The cell to move to, or `null` for the row.
 * @returns The state with the keyboard moved.
 */
function moveToColumn(cursor: Cursor, column: number | null): TreeGridState {
  return {
    ...cursor.state,
    focus: { rowId: cursor.current.task.id, column },
  }
}

/**
 * Takes Right and Left: on a row they open and close a parent (and Right steps into the first cell otherwise); on a cell
 * they move to the next and the previous cell, and Left on the first cell goes back to the row.
 *
 * @param cursor - Where the key was pressed.
 * @param key - `ArrowRight` or `ArrowLeft`.
 * @returns The state after the key.
 */
function horizontalKey(cursor: Cursor, key: string): TreeGridState {
  const { column, current, state } = cursor
  const isRight = key === 'ArrowRight'
  // On a cell the arrows step along the row
  if (column !== null) {
    // Right moves one cell on
    if (isRight) {
      return moveToColumn(cursor, Math.min(LAST_COLUMN, column + 1))
    }
    return moveToColumn(cursor, column === 0 ? null : column - 1)
  }
  // On a row Right opens a closed parent and Left closes an open one
  if (current.hasChildren && current.isExpanded !== isRight) {
    return toggleExpanded(state, current.task.id)
  }
  // On any other row Right steps into the first cell and Left stays
  return isRight ? moveToColumn(cursor, 0) : state
}

/**
 * Takes Home and End: on a row, or with Control, they go to the first and last row; on a cell they go to the first and last
 * cell of the row.
 *
 * @param cursor - Where the key was pressed.
 * @param key - `Home` or `End`.
 * @param isControl - Whether Control is held.
 * @returns The state after the key.
 */
function endKey(
  cursor: Cursor,
  key: string,
  isControl: boolean,
): TreeGridState {
  const isHome = key === 'Home'
  // On a row, or with Control, Home and End go by rows
  if (cursor.column === null || isControl) {
    return moveToRow(cursor, isHome ? 0 : cursor.rows.length - 1)
  }
  return moveToColumn(cursor, isHome ? 0 : LAST_COLUMN)
}

/**
 * Takes Enter: opens the task, which here only says so, or says why an archived task cannot open.
 *
 * @param cursor - Where the key was pressed.
 * @returns The state with the sentence for the status line.
 */
function openKey(cursor: Cursor): TreeGridState {
  const { task } = cursor.current
  return {
    ...cursor.state,
    message:
      task.isArchived === true
        ? `${task.title} is archived and cannot be opened.`
        : `Opened the task ${task.title}. Nothing is changed.`,
  }
}

/**
 * Works out the state after a key on the grid, following the keys of the WAI-ARIA treegrid pattern with the row able to
 * take the focus: on a row, Right opens a closed parent and otherwise steps into the first cell, and Left closes an open
 * parent; on a cell the arrows move to the next cell or row in the column, Home and End go to the row's first and last
 * cell, and Control+Home and End to the top and bottom of the column. Space chooses the row, Enter opens the task.
 *
 * The specimen asks it for every key that is pressed in the grid.
 *
 * @param state - The state before.
 * @param press - The key and whether Control is held.
 * @returns The state after, or `null` for a key the grid does not take (Tab, a letter).
 *
 * @example
 * ```ts
 * keyOnTreeGrid(initialTreeGridState(), { key: 'ArrowDown', ctrlKey: false })?.focus // => { rowId: 'copy', column: null }
 * ```
 */
export function keyOnTreeGrid(
  state: TreeGridState,
  press: TreeGridKeyPress,
): TreeGridState | null {
  const cursor = cursorOf(state)
  // A focus on a row that is not drawn leaves nothing to move from
  if (cursor === null) {
    return null
  }
  const rowStep = ROW_STEPS.get(press.key)
  // The arrows and the page keys move by rows
  if (rowStep !== undefined) {
    return moveToRow(cursor, cursor.rowIndex + rowStep)
  }
  // The keys that are not a move by rows
  switch (press.key) {
    case 'ArrowRight':
    case 'ArrowLeft':
      return horizontalKey(cursor, press.key)
    case 'Home':
    case 'End':
      return endKey(cursor, press.key, press.ctrlKey)
    case ' ':
      return toggleSelected(state, cursor.current.task.id)
    case 'Enter':
      return openKey(cursor)
    default:
      return null
  }
}
