import { initialListboxState } from '../shared/listbox-model.ts'
import type { ListboxOption, ListboxState } from '../shared/listbox-model.ts'

/** The pictures an item can lead with. */
export type IconName =
  | 'pencil'
  | 'copy'
  | 'refresh'
  | 'invite'
  | 'export'
  | 'archive'
  | 'trash'
  | 'list'
  | 'board'
  | 'calendar'
  | 'timeline'
  | 'owner'
  | 'due'
  | 'labels'

/**
 * How the list is used.
 * - `actions`: every item runs a command when pressed, and nothing stays marked.
 * - `single`: one item is chosen, as in a choice of view.
 * - `multiple`: any number are chosen, as in the columns a table shows.
 */
type ActionListMode = 'actions' | 'single' | 'multiple'

/** One item of the list: a label, usually a leading picture, sometimes a line of description and some words at its end. */
export interface ActionItem extends ListboxOption {
  /** The picture that leads the item. */
  readonly icon: IconName
  /** A line under the label that says more about it. */
  readonly description?: string
  /** Words at the end of the item: a shortcut, a count, a note. */
  readonly trailing?: string
  /** Whether the item destroys something, so that it is drawn in rose. */
  readonly isDanger?: boolean
  /** Whether the item is at work: it shows a spinner and cannot be pressed again until it is done. */
  readonly isLoading?: boolean
  /** What the status line says after the item runs. */
  readonly result?: string
  /** Why the item is off, which the status line says when someone presses it. */
  readonly reason?: string
}

/** The commands of the made-up project, in two groups. Export is off, and Delete project is the one that destroys. */
const ACTION_ITEMS: readonly ActionItem[] = [
  {
    id: 'rename',
    label: 'Rename project',
    icon: 'pencil',
    group: 'Project',
    description: 'Changes the name wherever it shows',
    trailing: 'F2',
    result: 'The rename box would open here. Nothing was renamed.',
  },
  {
    id: 'duplicate',
    label: 'Duplicate',
    icon: 'copy',
    group: 'Project',
    trailing: 'Ctrl+D',
    result: 'Made a copy named "Launch plan copy".',
  },
  {
    id: 'sync',
    label: 'Sync now',
    icon: 'refresh',
    group: 'Project',
    description: 'Last synced 2 days ago',
    result: 'Synced just now.',
  },
  {
    id: 'invite',
    label: 'Invite people',
    icon: 'invite',
    group: 'Project',
    trailing: '3 seats left',
    result: 'The invite box would open here. Nobody was invited.',
  },
  {
    id: 'export',
    label: 'Export',
    icon: 'export',
    group: 'Project',
    description: 'Needs the Team plan',
    isDisabled: true,
    reason: 'Export is off: it needs the Team plan.',
  },
  {
    id: 'archive',
    label: 'Archive project',
    icon: 'archive',
    group: 'Danger zone',
    description: 'Hides it from the list; it can be brought back',
    result: 'Moved to the archive. It can be brought back.',
  },
  {
    id: 'delete',
    label: 'Delete project',
    icon: 'trash',
    group: 'Danger zone',
    description: 'Cannot be undone',
    isDanger: true,
    result: 'This would delete the project for good. Nothing was deleted.',
  },
]

/** The views a project can be shown in: one is chosen. Timeline is off. */
const VIEW_ITEMS: readonly ActionItem[] = [
  {
    id: 'list',
    label: 'List',
    icon: 'list',
    description: 'One row for each task',
    trailing: 'L',
  },
  {
    id: 'board',
    label: 'Board',
    icon: 'board',
    description: 'Columns by status',
    trailing: 'B',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    icon: 'calendar',
    description: 'Tasks on the days they are due',
    trailing: 'C',
  },
  {
    id: 'timeline',
    label: 'Timeline',
    icon: 'timeline',
    description: 'Needs the Team plan',
    isDisabled: true,
  },
]

/** The columns a table can show: any number are chosen. */
const COLUMN_ITEMS: readonly ActionItem[] = [
  {
    id: 'owner',
    label: 'Owner',
    icon: 'owner',
    description: 'Who has the task',
  },
  { id: 'due', label: 'Due date', icon: 'due', description: 'When it is due' },
  {
    id: 'labels',
    label: 'Labels',
    icon: 'labels',
    description: 'Tags on the task',
    trailing: '3 in use',
  },
]

/** The words of each mode, for the switch above the list. */
export const MODE_CHOICES: readonly { value: ActionListMode; label: string }[] =
  [
    { value: 'actions', label: 'Actions' },
    { value: 'single', label: 'One choice' },
    { value: 'multiple', label: 'Several choices' },
  ]

/** How long the Sync now item stays at work, in milliseconds. */
export const SYNC_DURATION_MS = 1500

/** What the status line says before anything is done. */
const FIRST_MESSAGE = 'Nothing done yet.'

/** Where the Sync now item is: waiting, at work, or finished. */
type SyncStatus = 'idle' | 'syncing' | 'done'

/** What the action list remembers. */
interface ActionListState {
  /** How the list is used now. */
  readonly mode: ActionListMode
  /** The state of the list of views, used in the `single` mode. */
  readonly view: ListboxState
  /** The state of the list of columns, used in the `multiple` mode. */
  readonly columns: ListboxState
  /** Where the Sync now item is. */
  readonly syncStatus: SyncStatus
  /** The sentence the status line shows: what the last press did. */
  readonly message: string
}

/** What can happen to the action list. */
type ActionListEvent =
  | { readonly type: 'mode'; readonly mode: ActionListMode }
  | { readonly type: 'run'; readonly id: string }
  | { readonly type: 'sync-finished' }
  | { readonly type: 'view'; readonly next: ListboxState }
  | { readonly type: 'columns'; readonly next: ListboxState }

/**
 * Gives the state the action list starts in: the commands showing, List chosen as the view, Owner and Due date chosen as
 * the columns.
 *
 * The specimen calls it once when it mounts.
 *
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialActionListState().mode // => 'actions'
 * ```
 */
export function initialActionListState(): ActionListState {
  return {
    mode: 'actions',
    view: initialListboxState('list', ['list']),
    columns: initialListboxState('owner', ['owner', 'due']),
    syncStatus: 'idle',
    message: FIRST_MESSAGE,
  }
}

/**
 * Gives the items the list shows in a mode. In the `actions` mode the Sync now item follows its status: at work it shows a
 * spinner and says Syncing, and once done its description says it was just synced.
 *
 * The specimen calls it on every render.
 *
 * @param state - What the list remembers.
 * @returns The items, in order.
 *
 * @example
 * ```ts
 * itemsOf(initialActionListState()).map((item) => item.id) // => ['rename', 'duplicate', 'sync', 'invite', 'export', 'archive', 'delete']
 * ```
 */
export function itemsOf(state: ActionListState): readonly ActionItem[] {
  // The choice of one shows the list of views
  if (state.mode === 'single') {
    return VIEW_ITEMS
  }
  // The choice of several shows the list of columns
  if (state.mode === 'multiple') {
    return COLUMN_ITEMS
  }
  // The Sync now item takes the look of the status it is in
  return ACTION_ITEMS.map((item) => {
    // Only Sync now follows its status; every other item is as it is written
    if (item.id !== 'sync') {
      return item
    }
    // While it works the item shows a spinner and says Syncing
    if (state.syncStatus === 'syncing') {
      return {
        ...item,
        label: 'Syncing…',
        description: 'This takes a moment',
        isLoading: true,
      }
    }
    return state.syncStatus === 'done'
      ? { ...item, description: 'Last synced just now' }
      : item
  })
}

/**
 * Says in a sentence which of a list's items are chosen, for the status line.
 *
 * @param prefix - The words before the names.
 * @param items - The list's items.
 * @param state - The list's state.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * chosenMessage('View is', VIEW_ITEMS, initialListboxState('list', ['list'])) // => 'View is List.'
 * ```
 */
function chosenMessage(
  prefix: string,
  items: readonly ActionItem[],
  state: ListboxState,
): string {
  const names = items
    .filter((item) => state.selectedIds.includes(item.id))
    .map((item) => item.label)
  return `${prefix} ${names.length === 0 ? 'none' : names.join(', ')}.`
}

/**
 * Works out what a press on a command does: it runs it, says why it is off, starts the Sync now item, or turns a second
 * press on Sync now away.
 *
 * @param state - The state before.
 * @param id - The id of the command that was pressed.
 * @returns The state after.
 */
function pressCommand(state: ActionListState, id: string): ActionListState {
  const item = ACTION_ITEMS.find((candidate) => candidate.id === id)
  // An id that is no command changes nothing
  if (item === undefined) {
    return state
  }
  // An item that is off says why and does nothing
  if (item.isDisabled === true) {
    return { ...state, message: item.reason ?? `${item.label} is off.` }
  }
  // Sync now takes a while: a second press while it works is turned away
  if (item.id === 'sync') {
    return state.syncStatus === 'syncing'
      ? { ...state, message: 'Already syncing.' }
      : { ...state, syncStatus: 'syncing', message: 'Syncing…' }
  }
  return { ...state, message: item.result ?? `${item.label} ran.` }
}

/**
 * The action list's reducer: it follows a press on a command (which runs it, or says why it is off, or starts the
 * Sync now item), the end of the sync, a change of either choice list, and a switch of mode.
 *
 * `useReducer` in the specimen calls it for every event.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * reduceActionList(initialActionListState(), { type: 'run', id: 'duplicate' }).message // => 'Made a copy named "Launch plan copy".'
 * ```
 */
export function reduceActionList(
  state: ActionListState,
  event: ActionListEvent,
): ActionListState {
  // One case for each kind of event
  switch (event.type) {
    case 'mode':
      return { ...state, mode: event.mode, message: FIRST_MESSAGE }
    case 'sync-finished':
      return { ...state, syncStatus: 'done', message: 'Synced just now.' }
    case 'view':
      return {
        ...state,
        view: event.next,
        // A move of the focus alone says nothing new
        message:
          event.next.selectedIds === state.view.selectedIds
            ? state.message
            : chosenMessage('View is', VIEW_ITEMS, event.next),
      }
    case 'columns':
      return {
        ...state,
        columns: event.next,
        message:
          event.next.selectedIds === state.columns.selectedIds
            ? state.message
            : chosenMessage('Columns shown:', COLUMN_ITEMS, event.next),
      }
    case 'run':
      return pressCommand(state, event.id)
  }
}
