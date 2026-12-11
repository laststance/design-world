import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** One page open in the made-up browser, as a row of the sidebar. */
export interface BrowserTab {
  /** The tab's id, unique across every space. */
  readonly id: string
  /** The page's title. */
  readonly title: string
  /** The drawing at the start of its row. */
  readonly icon: ScreenIconName
}

/** A folder of tabs, which opens under its row. */
interface TabFolder {
  /** The folder's id. */
  readonly id: string
  /** The folder's name. */
  readonly title: string
  /** The tabs inside it. */
  readonly tabs: readonly BrowserTab[]
}

/** A space: a set of tabs with a colour of its own, which tints the sidebar. */
export interface BrowserSpace {
  /** The space's id. */
  readonly id: 'work' | 'home' | 'trips'
  /** The space's name. */
  readonly label: string
  /** The two pinned slots: a tab, or `null` for an empty slot. */
  readonly pinned: readonly [BrowserTab | null, BrowserTab | null]
  /** The folders, in order. */
  readonly folders: readonly TabFolder[]
  /** The tabs that stand loose under the folders. */
  readonly looseTabs: readonly BrowserTab[]
}

/** The Work space, which the browser starts in and which stands in for an id no space has. */
const WORK_SPACE: BrowserSpace = {
  id: 'work',
  label: 'Work',
  pinned: [{ id: 'w-mail', title: 'Mail', icon: 'mail' }, null],
  folders: [
    {
      id: 'w-launch',
      title: 'Launch week',
      tabs: [
        { id: 'w-plan', title: 'Plan board', icon: 'grid' },
        { id: 'w-notes', title: 'Meeting notes', icon: 'file' },
      ],
    },
    {
      id: 'w-refs',
      title: 'References',
      tabs: [
        { id: 'w-specs', title: 'Spec sheet', icon: 'book' },
        { id: 'w-guide', title: 'Colour guide', icon: 'pie' },
      ],
    },
  ],
  looseTabs: [{ id: 'w-roadmap', title: 'Roadmap', icon: 'map' }],
}

/** The three made-up spaces. */
export const SPACES: readonly BrowserSpace[] = [
  WORK_SPACE,
  {
    id: 'home',
    label: 'Home',
    pinned: [
      { id: 'h-photos', title: 'Photos', icon: 'heart' },
      { id: 'h-radio', title: 'Radio', icon: 'bell' },
    ],
    folders: [
      {
        id: 'h-cook',
        title: 'Cooking',
        tabs: [
          { id: 'h-soup', title: 'Leek soup', icon: 'file' },
          { id: 'h-bread', title: 'Sourdough notes', icon: 'book' },
        ],
      },
    ],
    looseTabs: [
      { id: 'h-garden', title: 'Garden plan', icon: 'map' },
      { id: 'h-bills', title: 'Bills', icon: 'calendar' },
    ],
  },
  {
    id: 'trips',
    label: 'Trips',
    pinned: [{ id: 't-maps', title: 'Maps', icon: 'map' }, null],
    folders: [
      {
        id: 't-coast',
        title: 'Coast trip',
        tabs: [
          { id: 't-train', title: 'Train times', icon: 'calendar' },
          { id: 't-rooms', title: 'Rooms', icon: 'home' },
        ],
      },
    ],
    // Two loose tabs, so that Trips opens with as many rows as Work and Home: the sidebar keeps one height for every
    // space, and a space dot pressed in a short window moved with a list one row shorter (#657)
    looseTabs: [
      { id: 't-packing', title: 'Packing list', icon: 'check' },
      { id: 't-tickets', title: 'Ferry tickets', icon: 'file' },
    ],
  },
]

/** What the made-up browser remembers. */
export interface TabsState {
  /** The space shown, which sets the tint. */
  readonly spaceId: BrowserSpace['id']
  /** The id of the tab whose page shows. */
  readonly activeId: string
  /** The folders that are open. */
  readonly openFolderIds: readonly string[]
  /** Whether the sidebar shows. */
  readonly isSidebarOpen: boolean
  /** The tabs the reader opened, by space, in the order they were opened. */
  readonly openedTabs: Readonly<Record<string, readonly BrowserTab[]>>
  /** What the last change did, in words. */
  readonly message: string
}

/** What a reader can do. */
export type TabsAction =
  | { readonly type: 'select-tab'; readonly id: string }
  | { readonly type: 'toggle-folder'; readonly id: string }
  | { readonly type: 'set-space'; readonly id: BrowserSpace['id'] }
  | { readonly type: 'toggle-sidebar' }
  | { readonly type: 'open-tab'; readonly title: string }

/** The longest title a tab opened from the address field keeps. */
const OPENED_TITLE_LIMIT = 24

/**
 * Finds a space by its id.
 *
 * @param id - A space id.
 * @returns The space; the first one for an id that no space has.
 *
 * @example
 * ```ts
 * spaceOf('home').label // => 'Home'
 * ```
 */
export function spaceOf(id: string): BrowserSpace {
  return SPACES.find((space) => space.id === id) ?? WORK_SPACE
}

/**
 * Lists every tab of a space in the order the sidebar shows them: the pinned ones, the folders' tabs, the loose tabs and
 * the ones the reader opened.
 *
 * @param space - The space.
 * @param opened - The tabs the reader opened in it.
 * @returns The tabs.
 *
 * @example
 * ```ts
 * tabsOf(spaceOf('trips'), []).map((tab) => tab.id) // => ['t-maps', 't-train', 't-rooms', 't-packing']
 * ```
 */
export function tabsOf(
  space: BrowserSpace,
  opened: readonly BrowserTab[],
): readonly BrowserTab[] {
  return [
    ...space.pinned.filter((tab) => tab !== null),
    ...space.folders.flatMap((folder) => folder.tabs),
    ...space.looseTabs,
    ...opened,
  ]
}

/**
 * Builds the state the browser starts in: the Work space, its first folder open, its roadmap tab on screen.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTabsState().activeId // => 'w-roadmap'
 * ```
 */
export function initialTabsState(): TabsState {
  return {
    spaceId: 'work',
    activeId: 'w-roadmap',
    openFolderIds: ['w-launch'],
    isSidebarOpen: true,
    openedTabs: {},
    message: 'Showing Roadmap in Work.',
  }
}

/**
 * Tells the title of the tab on screen.
 *
 * @param state - The browser's state.
 * @returns The active tab's title, or an empty string for none.
 *
 * @example
 * ```ts
 * activeTitleOf(initialTabsState()) // => 'Roadmap'
 * ```
 */
export function activeTitleOf(state: TabsState): string {
  const opened = state.openedTabs[state.spaceId] ?? []
  return (
    tabsOf(spaceOf(state.spaceId), opened).find(
      (tab) => tab.id === state.activeId,
    )?.title ?? ''
  )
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
 * tabsReducer(initialTabsState(), { type: 'set-space', id: 'home' }).activeId // => 'h-photos'
 * ```
 */
export function tabsReducer(state: TabsState, action: TabsAction): TabsState {
  // Each kind of action is one case
  switch (action.type) {
    case 'select-tab':
      return {
        ...state,
        activeId: action.id,
        message: 'Showing the chosen tab.',
      }
    case 'toggle-folder': {
      const isOpen = state.openFolderIds.includes(action.id)
      return {
        ...state,
        openFolderIds: isOpen
          ? state.openFolderIds.filter((id) => id !== action.id)
          : [...state.openFolderIds, action.id],
        message: isOpen ? 'Folder folded.' : 'Folder opened.',
      }
    }
    // Another space brings its own tabs and its own tint, and shows its first tab
    case 'set-space': {
      const space = spaceOf(action.id)
      const first = tabsOf(space, state.openedTabs[space.id] ?? [])[0]
      return {
        ...state,
        spaceId: space.id,
        activeId: first?.id ?? '',
        openFolderIds:
          space.folders[0] === undefined ? [] : [space.folders[0].id],
        message: `Switched to the ${space.label} space.`,
      }
    }
    case 'toggle-sidebar':
      return {
        ...state,
        isSidebarOpen: !state.isSidebarOpen,
        message: state.isSidebarOpen ? 'Sidebar hidden.' : 'Sidebar shown.',
      }
    // An address typed in the field opens a tab in the space on screen
    case 'open-tab': {
      const title = action.title.trim().slice(0, OPENED_TITLE_LIMIT)
      // An empty address opens nothing
      if (title === '') {
        return state
      }
      const opened = state.openedTabs[state.spaceId] ?? []
      const tab: BrowserTab = {
        id: `${state.spaceId}-opened-${String(opened.length + 1)}`,
        title,
        icon: 'globe',
      }
      return {
        ...state,
        activeId: tab.id,
        openedTabs: { ...state.openedTabs, [state.spaceId]: [...opened, tab] },
        message: `Opened ${title}.`,
      }
    }
  }
}
