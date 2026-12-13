/** What a notice is about: a job that finished, or somebody's words. */
type NoticeKind = 'task' | 'comment'

/** One notice of the made-up app: a line in the list the bell opens. */
export interface Notice {
  /** The notice's id, unique in the list. */
  readonly id: string
  /** What happened, in a few words. */
  readonly title: string
  /** What it is about. */
  readonly kind: NoticeKind
  /** The line under the title: the sort of thing and where it stands. */
  readonly status: string
  /** When it happened, as a person would say it. */
  readonly when: string
  /** Whether the reader has not yet seen it, which the bell's dot and the row's dot say. */
  readonly isUnread: boolean
}

/** The notices the list starts with, newest first. */
const SAMPLE_NOTICES: readonly Notice[] = [
  {
    id: 'summary',
    title: 'Weekly summary is ready',
    kind: 'task',
    status: 'Report, completed',
    when: 'Today',
    isUnread: true,
  },
  {
    id: 'launch',
    title: 'New comment on Launch plan',
    kind: 'comment',
    status: 'Comment, new',
    when: 'Today',
    isUnread: true,
  },
  {
    id: 'import',
    title: 'Import of 240 rows finished',
    kind: 'task',
    status: 'Import, completed',
    when: 'Today',
    isUnread: true,
  },
  {
    id: 'backup',
    title: 'Backup of Orchard finished',
    kind: 'task',
    status: 'Backup, completed',
    when: 'Yesterday',
    isUnread: false,
  },
  {
    id: 'budget',
    title: 'Reply on Budget sheet',
    kind: 'comment',
    status: 'Comment, reply',
    when: 'Yesterday',
    isUnread: false,
  },
  {
    id: 'export',
    title: 'Export to CSV finished',
    kind: 'task',
    status: 'Export, completed',
    when: 'Mon',
    isUnread: false,
  },
  {
    id: 'cleanup',
    title: 'Cleanup of old drafts finished',
    kind: 'task',
    status: 'Cleanup, completed',
    when: 'Sun',
    isUnread: false,
  },
  {
    id: 'reading',
    title: 'Mention in Reading list',
    kind: 'comment',
    status: 'Comment, mention',
    when: 'Fri',
    isUnread: false,
  },
]

/** Everything the page remembers. */
interface NoticeState {
  /** Every notice the reader has not removed, newest first. */
  readonly notices: readonly Notice[]
  /** Whether finished jobs ring the bell. */
  readonly hearsTasks: boolean
  /** Whether comments ring the bell. */
  readonly hearsComments: boolean
  /** The id of the notice opened last, for the line on the page; `null` before any. */
  readonly openedId: string | null
  /** The line on the page about the last action: what it did. */
  readonly note: string
}

/** What the reader can do. */
type NoticeAction =
  | { readonly type: 'mark-all-read' }
  | { readonly type: 'open'; readonly id: string }
  | { readonly type: 'dismiss'; readonly id: string }
  | { readonly type: 'restore-samples' }
  | {
      readonly type: 'save-settings'
      readonly hearsTasks: boolean
      readonly hearsComments: boolean
    }

/** The state the page starts in: every sample, both kinds heard, nothing said yet. */
export const INITIAL_NOTICE_STATE: NoticeState = {
  notices: SAMPLE_NOTICES,
  hearsTasks: true,
  hearsComments: true,
  openedId: null,
  note: '',
}

/**
 * Every status sentence the specimen can write, so that {@link ReservedNote} keeps the room of the longest line from
 * the first frame and a press never shifts the key below the app window.
 */
export const NOTE_SENTENCES: readonly string[] = [
  'Every notice is marked as read.',
  'The sample notices are back.',
  'Saved. The list shows only the kinds you chose.',
  ...SAMPLE_NOTICES.map(
    (notice) => `Opened: ${notice.title}. A real page shows it here.`,
  ),
  ...SAMPLE_NOTICES.map((notice) => `Removed: ${notice.title}.`),
]

/**
 * Lists the notices the list shows: those whose kind the reader hears.
 *
 * @param state - The page's state.
 * @returns The notices, newest first.
 *
 * @example
 * ```ts
 * visibleNotices({ ...INITIAL_NOTICE_STATE, hearsComments: false }).length // => 5
 * ```
 */
export function visibleNotices(state: NoticeState): Notice[] {
  return state.notices.filter((notice) =>
    notice.kind === 'task' ? state.hearsTasks : state.hearsComments,
  )
}

/**
 * Counts the notices the reader has not seen, among those the list shows: the number the bell's dot stands for, and the
 * one its name says.
 *
 * @param state - The page's state.
 * @returns How many are unread.
 *
 * @example
 * ```ts
 * unreadCount(INITIAL_NOTICE_STATE) // => 3
 * ```
 */
export function unreadCount(state: NoticeState): number {
  return visibleNotices(state).filter((notice) => notice.isUnread).length
}

/**
 * Says what the bell is called: its name, with the number of unread notices after it when there are any, so that a
 * reader who cannot see the dot hears it.
 *
 * @param count - How many notices are unread.
 * @returns The bell's accessible name.
 *
 * @example
 * ```ts
 * bellName(3) // => 'Notifications, 3 unread'
 * bellName(0) // => 'Notifications'
 * ```
 */
export function bellName(count: number): string {
  return count === 0
    ? 'Notifications'
    : `Notifications, ${String(count)} unread`
}

/**
 * Moves the page from one state to the next when the reader acts.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * unreadCount(noticeReducer(INITIAL_NOTICE_STATE, { type: 'mark-all-read' })) // => 0
 * ```
 */
export function noticeReducer(
  state: NoticeState,
  action: NoticeAction,
): NoticeState {
  // Each action has its own next state
  switch (action.type) {
    case 'mark-all-read':
      return {
        ...state,
        notices: state.notices.map((notice) => ({
          ...notice,
          isUnread: false,
        })),
        note: 'Every notice is marked as read.',
      }
    case 'open': {
      const opened = state.notices.find((notice) => notice.id === action.id)
      return {
        ...state,
        notices: state.notices.map((notice) =>
          notice.id === action.id ? { ...notice, isUnread: false } : notice,
        ),
        openedId: action.id,
        note: `Opened: ${opened?.title ?? 'a notice'}. A real page shows it here.`,
      }
    }
    case 'dismiss': {
      const removed = state.notices.find((notice) => notice.id === action.id)
      return {
        ...state,
        notices: state.notices.filter((notice) => notice.id !== action.id),
        note: `Removed: ${removed?.title ?? 'a notice'}.`,
      }
    }
    case 'restore-samples':
      return {
        ...INITIAL_NOTICE_STATE,
        hearsTasks: state.hearsTasks,
        hearsComments: state.hearsComments,
        note: 'The sample notices are back.',
      }
    case 'save-settings':
      return {
        ...state,
        hearsTasks: action.hearsTasks,
        hearsComments: action.hearsComments,
        note: 'Saved. The list shows only the kinds you chose.',
      }
  }
}

/**
 * Tells whether an Escape closes the panel. A tooltip that is showing takes it first (it hides, and the panel stays), and
 * so does the settings dialog over the panel (it closes, and the panel stays); any other key is none of its business.
 *
 * The panel asks it at every key press that reaches it, before the header controls' tooltips can take the key, since a
 * tooltip's own control swallows Escape even while its tooltip is closed.
 *
 * @param press - Whether the key is an Escape of the page, whether the settings dialog is open and whether a tooltip shows.
 * @returns Whether the panel closes.
 *
 * @example
 * ```ts
 * canPanelTakeEscape({ isEscape: true, isSettingsOpen: false, isTooltipShowing: true }) // => false
 * ```
 */
export function canPanelTakeEscape({
  isEscape,
  isSettingsOpen,
  isTooltipShowing,
}: {
  readonly isEscape: boolean
  readonly isSettingsOpen: boolean
  readonly isTooltipShowing: boolean
}): boolean {
  return isEscape && !isSettingsOpen && !isTooltipShowing
}

/** The reason Base UI gives when a tooltip opens because its control took the keyboard's focus. */
const FOCUS_OPENING = 'trigger-focus'

/**
 * Tells whether a header control's tooltip is opening on a focus that the reader did not move. The settings dialog hands
 * the focus back to its control once its own elements have left the page, so that focus comes from no element; a tooltip
 * opened then would take the reader's next Escape, and the panel would need two more to close (#946). A focus the reader
 * moves with Tab comes from the control before it, and a hover is no focus: both still open the tooltip.
 *
 * Each header control asks it when its tooltip is about to open, and cancels the opening when it says yes.
 *
 * @param opening - Whether the tooltip is opening, Base UI's reason and the event that moved it.
 * @returns Whether the opening comes from a handed-back focus, which the control cancels.
 *
 * @example
 * ```ts
 * isOpeningOnHandedBackFocus({ isOpening: true, reason: 'trigger-focus', event: new FocusEvent('focus') }) // => true
 * ```
 */
export function isOpeningOnHandedBackFocus({
  isOpening,
  reason,
  event,
}: {
  readonly isOpening: boolean
  readonly reason: string
  readonly event: Event
}): boolean {
  return (
    isOpening &&
    reason === FOCUS_OPENING &&
    'relatedTarget' in event &&
    event.relatedTarget === null
  )
}

/** What a row tells the panel when its removal control is pressed: whether a pointer pressed it, and how tall the row was. */
export interface RowRemoval {
  /** Whether a mouse, a pen or a finger pressed the control (a click with a detail above 0); the keyboard's press is none. */
  readonly isPress: boolean
  /** The height of the row that is leaving, in pixels. */
  readonly height: number
}
