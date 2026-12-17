/** One page of the manual, or a group that holds pages. */
export interface DocsEntry {
  /** The entry's id, unique in the manual. */
  readonly id: string
  /** Its name in the tree. */
  readonly label: string
  /** A small tag after the name, such as "Preview"; none by default. */
  readonly badge?: string
  /** The pages inside, for a group; a page has none. */
  readonly pages?: readonly DocsEntry[]
}

/** A labelled run of entries in the tree. */
interface DocsSection {
  /** The section's id. */
  readonly id: string
  /** Its label, set small and in capitals. */
  readonly label: string
  /** The entries under the label. */
  readonly entries: readonly DocsEntry[]
}

/** The made-up manual of a bookkeeping tool called Pennyquoll. */
export const DOCS_SECTIONS: readonly DocsSection[] = [
  {
    id: 'start',
    label: 'Start',
    entries: [
      { id: 'intro', label: 'Introduction' },
      { id: 'fit', label: 'How it fits together' },
      {
        id: 'install',
        label: 'Install',
        pages: [
          { id: 'laptop', label: 'On a laptop' },
          { id: 'server', label: 'On a server' },
        ],
      },
    ],
  },
  {
    id: 'ledgers',
    label: 'Ledgers',
    entries: [
      {
        id: 'accounts',
        label: 'Accounts',
        pages: [
          { id: 'creating', label: 'Creating accounts' },
          { id: 'closing', label: 'Closing accounts' },
        ],
      },
      {
        id: 'importing',
        label: 'Importing',
        pages: [
          { id: 'from-file', label: 'From a file' },
          { id: 'adopting', label: 'Adopting an existing ledger' },
          { id: 'checking-import', label: 'Checking an import' },
        ],
      },
      {
        id: 'history',
        label: 'History',
        pages: [
          { id: 'marks', label: 'Marks' },
          { id: 'rewinding', label: 'Rewinding' },
        ],
      },
      { id: 'exports', label: 'Exports', badge: 'Preview' },
    ],
  },
  {
    id: 'tools',
    label: 'Tools',
    entries: [
      {
        id: 'command-line',
        label: 'Command line',
        pages: [
          { id: 'commands', label: 'Commands' },
          { id: 'config', label: 'Config file' },
        ],
      },
      {
        id: 'schedules',
        label: 'Schedules',
        pages: [{ id: 'nightly', label: 'Nightly runs' }],
      },
    ],
  },
]

/** The page the article shows: the one the tree marks as current. */
export const CURRENT_PAGE_ID = 'adopting'

/** The headings of the article, which the outline lists in the same order. */
export const OUTLINE_HEADINGS: readonly {
  readonly id: string
  readonly label: string
}[] = [
  { id: 'why', label: 'Why the first import is marked' },
  { id: 'marking', label: 'Marking the import' },
  { id: 'checking', label: 'Checking the result' },
]

/** How far under the top of the scroller a heading counts as the one being read, in pixels. */
const READING_LINE_PX = 96

/** Which side panel is open over the article on a narrow window. */
type DocsPanel = 'tree' | 'outline' | null

/** What the docs layout remembers. */
export interface DocsState {
  /** The groups that are open in the tree. */
  readonly openGroupIds: readonly string[]
  /** The side panel that lies over the article, on a window too narrow for three columns. */
  readonly panel: DocsPanel
  /** The id of the heading being read. */
  readonly headingId: string
  /** Whether the assistant's note is open. */
  readonly isAssistantOpen: boolean
  /** What the last fake link or button said it would do. */
  readonly message: string
}

/** What a reader can do. */
export type DocsAction =
  | { readonly type: 'toggle-group'; readonly id: string }
  | { readonly type: 'toggle-panel'; readonly panel: 'tree' | 'outline' }
  | { readonly type: 'close-panel' }
  | { readonly type: 'read'; readonly headingId: string }
  | { readonly type: 'toggle-assistant' }
  | { readonly type: 'announce'; readonly message: string }

/**
 * Builds the state the manual starts in: the group of the current page open, the first heading read, nothing else open.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialDocsState().openGroupIds // => ['importing']
 * ```
 */
export function initialDocsState(): DocsState {
  return {
    openGroupIds: ['importing'],
    panel: null,
    headingId: OUTLINE_HEADINGS[0]?.id ?? '',
    isAssistantOpen: false,
    message: '',
  }
}

/**
 * Applies what a reader did. A side panel opens one at a time and closes when the other opens; a heading that is already
 * the one being read gives back the same state, so that a scroll that crosses no heading draws nothing again.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * docsReducer(initialDocsState(), { type: 'toggle-panel', panel: 'tree' }).panel // => 'tree'
 * ```
 */
export function docsReducer(state: DocsState, action: DocsAction): DocsState {
  // Each kind of action is one case
  switch (action.type) {
    case 'toggle-group':
      return {
        ...state,
        openGroupIds: state.openGroupIds.includes(action.id)
          ? state.openGroupIds.filter((id) => id !== action.id)
          : [...state.openGroupIds, action.id],
      }
    case 'toggle-panel':
      return {
        ...state,
        panel: state.panel === action.panel ? null : action.panel,
      }
    case 'close-panel':
      return { ...state, panel: null }
    case 'read':
      return state.headingId === action.headingId
        ? state
        : { ...state, headingId: action.headingId }
    case 'toggle-assistant':
      return { ...state, isAssistantOpen: !state.isAssistantOpen }
    case 'announce':
      return { ...state, panel: null, message: action.message }
  }
}

/**
 * Picks the heading being read: the last one whose top has reached the reading line, or the first one before any has. At
 * the end of the page it is the last heading, which a short last section could never bring up to the line.
 *
 * @param tops - Each heading's id and its distance from the top of the scroller, in the order of the article.
 * @param isAtEnd - Whether the scroller is scrolled to its end.
 * @returns The id of the heading being read, or an empty string for no headings.
 *
 * @example
 * ```ts
 * activeHeadingOf([{ id: 'a', top: -300 }, { id: 'b', top: 40 }, { id: 'c', top: 500 }]) // => 'b'
 * activeHeadingOf([{ id: 'a', top: -300 }, { id: 'c', top: 500 }], true) // => 'c'
 * ```
 */
export function activeHeadingOf(
  tops: readonly { readonly id: string; readonly top: number }[],
  isAtEnd = false,
): string {
  // At the very end of the page the last heading is the one read, though it may never reach the line
  if (isAtEnd) {
    return tops.at(-1)?.id ?? ''
  }
  const reached = tops.filter((heading) => heading.top <= READING_LINE_PX)
  return reached.at(-1)?.id ?? tops[0]?.id ?? ''
}
