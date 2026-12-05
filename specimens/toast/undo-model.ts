/** One workspace of the made-up app. */
interface Workspace {
  /** The workspace's id, unique in the list. */
  readonly id: string
  /** Its name. */
  readonly name: string
}

/** The workspaces of the page, in the order the list always shows them, trashed or not. */
const WORKSPACES: readonly Workspace[] = [
  { id: 'orchard', name: 'Orchard' },
  { id: 'lantern', name: 'Lantern' },
  { id: 'quarry', name: 'Quarry' },
  { id: 'meadow', name: 'Meadow' },
]

/** How long the toast of a move stays, in milliseconds: long enough to reach its two follow-ups. */
export const MOVED_DURATION_MS = 10_000

/** How long the toast of a restore stays, in milliseconds: it only confirms. */
export const RESTORED_DURATION_MS = 4000

/** The toast on screen: what it reports, for which workspace, and a serial that tells it from the one before. */
export interface UndoToast {
  /** `moved` offers the two follow-ups; `restored` only says the workspace is back. */
  readonly kind: 'moved' | 'restored'
  /** The workspace the toast is about. */
  readonly workspaceId: string
  /** Which showing this is, so that a new toast starts its time again. */
  readonly serial: number
}

/** Everything the page remembers. */
interface UndoState {
  /** The ids of the workspaces in the trash. */
  readonly trashedIds: readonly string[]
  /** The toast on screen, or `null` when none is. */
  readonly toast: UndoToast | null
  /** Whether the reader asked for messages to stay until they close them. */
  readonly isHeld: boolean
  /** How many toasts were shown so far. */
  readonly count: number
}

/** What the reader and the clock can do. */
type UndoAction =
  | { readonly type: 'trash'; readonly id: string }
  | { readonly type: 'restore'; readonly id: string }
  | { readonly type: 'close' }
  | { readonly type: 'hold'; readonly isHeld: boolean }

/**
 * Makes the state the page starts in.
 *
 * @param initialState - `open` starts with one workspace just moved to the trash, its toast on screen and held, so that
 * the still has something to show; `closed` starts with every workspace in its place and no toast.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialUndoState('closed').trashedIds // => []
 * ```
 */
export function initialUndoState(initialState: 'open' | 'closed'): UndoState {
  const isOpen = initialState === 'open'
  return {
    trashedIds: isOpen ? ['quarry'] : [],
    toast: isOpen ? { kind: 'moved', workspaceId: 'quarry', serial: 1 } : null,
    isHeld: isOpen,
    count: isOpen ? 1 : 0,
  }
}

/**
 * Moves the page from one state to the next. Moving a workspace to the trash shows the toast with its two follow-ups;
 * restoring puts the workspace back where the list always had it and shows the shorter toast; closing or the end of the
 * time takes the toast away.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * undoReducer(initialUndoState('closed'), { type: 'trash', id: 'orchard' }).trashedIds // => ['orchard']
 * ```
 */
export function undoReducer(state: UndoState, action: UndoAction): UndoState {
  // Each action has its own next state
  switch (action.type) {
    case 'trash':
      return {
        ...state,
        trashedIds: [...state.trashedIds, action.id],
        toast: {
          kind: 'moved',
          workspaceId: action.id,
          serial: state.count + 1,
        },
        count: state.count + 1,
      }
    case 'restore':
      return {
        ...state,
        trashedIds: state.trashedIds.filter((id) => id !== action.id),
        toast: {
          kind: 'restored',
          workspaceId: action.id,
          serial: state.count + 1,
        },
        count: state.count + 1,
      }
    case 'close':
      return { ...state, toast: null }
    case 'hold':
      return { ...state, isHeld: action.isHeld }
  }
}

/**
 * Lists the workspaces that are in the list, in the list's own order.
 *
 * @param state - The page's state.
 * @returns The workspaces that are not in the trash.
 *
 * @example
 * ```ts
 * visibleWorkspaces(initialUndoState('open')).map((workspace) => workspace.id) // => ['orchard', 'lantern', 'meadow']
 * ```
 */
export function visibleWorkspaces(state: UndoState): Workspace[] {
  return WORKSPACES.filter(
    (workspace) => !state.trashedIds.includes(workspace.id),
  )
}

/**
 * Lists the workspaces that are in the trash, the last one moved first.
 *
 * @param state - The page's state.
 * @returns The workspaces in the trash.
 *
 * @example
 * ```ts
 * trashedWorkspaces(initialUndoState('open')).map((workspace) => workspace.id) // => ['quarry']
 * ```
 */
export function trashedWorkspaces(state: UndoState): Workspace[] {
  return state.trashedIds
    .toReversed()
    .flatMap((id) => WORKSPACES.filter((workspace) => workspace.id === id))
}

/**
 * Finds where the focus goes when a workspace leaves the list: the row after it, else the row before it, else nothing.
 *
 * @param visibleIds - The ids that are in the list before the move.
 * @param id - The id that leaves.
 * @returns The id of the neighbour, or `null` when the list is left empty.
 *
 * @example
 * ```ts
 * neighbourOf(['a', 'b', 'c'], 'b') // => 'c'
 * neighbourOf(['a', 'b', 'c'], 'c') // => 'b'
 * ```
 */
export function neighbourOf(
  visibleIds: readonly string[],
  id: string,
): string | null {
  const place = visibleIds.indexOf(id)
  return visibleIds[place + 1] ?? visibleIds[place - 1] ?? null
}

/**
 * Says what a toast reports.
 *
 * @param toast - The toast on screen.
 * @returns The sentence, which names the workspace.
 *
 * @example
 * ```ts
 * undoToastWords({ kind: 'moved', workspaceId: 'orchard', serial: 1 }) // => 'Orchard moved to the trash'
 * ```
 */
export function undoToastWords(toast: UndoToast): string {
  const name =
    WORKSPACES.find((workspace) => workspace.id === toast.workspaceId)?.name ??
    'The workspace'
  return toast.kind === 'moved'
    ? `${name} moved to the trash`
    : `${name} is back in the list`
}
