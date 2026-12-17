import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** One row of the sidebar's navigation. */
interface NavRow {
  /** The row's id. */
  readonly id: string
  /** Its name. */
  readonly label: string
  /** The drawing at its start. */
  readonly icon: ScreenIconName
  /** The count in the chip at its end; none by default. */
  readonly count?: number
  /** The names of the rows that open under it; a row with none is a plain link. */
  readonly children?: readonly string[]
}

/** The made-up navigation of the launcher. */
export const NAV_ROWS: readonly NavRow[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  {
    id: 'apps',
    label: 'Apps',
    icon: 'grid',
    count: 3,
    children: ['Recent apps', 'All apps'],
  },
  {
    id: 'files',
    label: 'Files',
    icon: 'file',
    children: ['Recent files', 'Shared with me'],
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: 'layers',
    count: 4,
    children: ['Active', 'Archived'],
  },
  { id: 'learn', label: 'Learn', icon: 'book', children: ['Lessons', 'Tours'] },
  {
    id: 'community',
    label: 'Community',
    icon: 'users',
    children: ['Forum', 'Events'],
  },
  {
    id: 'resources',
    label: 'Resources',
    icon: 'bookmark',
    children: ['Templates', 'Fonts'],
  },
]

/** One app card of "Recent apps". */
interface LauncherApp {
  /** The app's id. */
  readonly id: string
  /** Its made-up name. */
  readonly name: string
  /** Its one-line description. */
  readonly blurb: string
  /** The drawing in its tile. */
  readonly icon: ScreenIconName
  /** The tile's tint classes: a pale ground and its darker ink. */
  readonly tint: string
}

/** The three recent apps. */
export const APPS: readonly LauncherApp[] = [
  {
    id: 'woadplinth',
    name: 'Woadplinth',
    blurb: 'Page layout and print proofs',
    icon: 'book',
    tint: 'bg-violet-100 text-violet-700',
  },
  {
    id: 'siskinnib',
    name: 'Siskinnib',
    blurb: 'Drawing and hand lettering',
    icon: 'pencil',
    tint: 'bg-orange-100 text-orange-800',
  },
  {
    id: 'screefinch',
    name: 'Screefinch',
    blurb: 'Cutting short films',
    icon: 'bolt',
    tint: 'bg-rose-100 text-rose-700',
  },
]

/** One row of "Recent files". */
interface LauncherFile {
  /** The file's id. */
  readonly id: string
  /** Its name. */
  readonly name: string
  /** The app that made it and when it was last opened. */
  readonly meta: string
  /** How many people share it. */
  readonly people: number
}

/** The recent files. */
export const FILES: readonly LauncherFile[] = [
  {
    id: 'autumn',
    name: 'Autumn catalogue',
    meta: 'Woadplinth, 2 hours ago',
    people: 3,
  },
  {
    id: 'lettering',
    name: 'Shopfront lettering',
    meta: 'Siskinnib, yesterday',
    people: 1,
  },
  {
    id: 'teaser',
    name: 'Harbour teaser',
    meta: 'Screefinch, 3 days ago',
    people: 2,
  },
]

/** One row of "Active projects". */
interface LauncherProject {
  /** The project's id. */
  readonly id: string
  /** Its name. */
  readonly name: string
  /** What it is, in one line. */
  readonly blurb: string
  /** Its due date, as the chip says it. */
  readonly due: string
  /** How far it has got, in per cent. */
  readonly percent: number
}

/** The active projects. */
export const PROJECTS: readonly LauncherProject[] = [
  {
    id: 'shopfront',
    name: 'Shopfront redesign',
    blurb: 'New signs, windows and lettering for the high street shop',
    due: 'Due 15 Jan',
    percent: 62,
  },
  {
    id: 'zine',
    name: 'Winter zine',
    blurb: 'Sixteen pages of short stories and drawings',
    due: 'Due 2 Feb',
    percent: 28,
  },
]

/** The tabs of the segmented control, in order. */
export const TABS: readonly { readonly id: string; readonly label: string }[] =
  [
    { id: 'home', label: 'Home' },
    { id: 'apps', label: 'Apps' },
    { id: 'files', label: 'Files' },
    { id: 'projects', label: 'Projects' },
    { id: 'learn', label: 'Learn' },
  ]

/** The parts of the page's body. */
export type LauncherSection = 'banner' | 'apps' | 'files' | 'projects'

/** What the launcher remembers. */
export interface LauncherState {
  /** The tab chosen. */
  readonly tabId: string
  /** The navigation rows that are open. */
  readonly openNavIds: readonly string[]
  /** The apps that are starred. */
  readonly starredIds: readonly string[]
  /** Whether the sidebar shows. */
  readonly isSidebarOpen: boolean
  /** What the last press said it did, for the live region. */
  readonly message: string
}

/** What a reader can do. */
export type LauncherAction =
  | { readonly type: 'tab'; readonly id: string }
  | { readonly type: 'toggle-nav'; readonly id: string }
  | { readonly type: 'toggle-star'; readonly id: string }
  | { readonly type: 'announce'; readonly message: string }
  | { readonly type: 'toggle-sidebar' }
  | { readonly type: 'close-sidebar' }

/**
 * Builds the first state: the Home tab, every navigation row folded, nothing starred, the sidebar shown unless the window is
 * too narrow to put it beside the page.
 *
 * @param isNarrow - Whether the window is under 768 px, where the sidebar lies over the page and starts shut.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialLauncherState(false).tabId // => 'home'
 * ```
 */
export function initialLauncherState(isNarrow: boolean): LauncherState {
  return {
    tabId: 'home',
    openNavIds: [],
    starredIds: [],
    isSidebarOpen: !isNarrow,
    message: '',
  }
}

/**
 * Lists the parts of the body that a tab shows: Home shows the banner and the three lists, each other tab one part.
 *
 * @param tabId - The chosen tab.
 * @returns The parts, in the order they stand on the page.
 *
 * @example
 * ```ts
 * visibleSections('files') // => ['files']
 * ```
 */
export function visibleSections(tabId: string): readonly LauncherSection[] {
  // Each tab shows what its name says
  switch (tabId) {
    case 'apps':
      return ['apps']
    case 'files':
      return ['files']
    case 'projects':
      return ['projects']
    case 'learn':
      return ['banner']
    default:
      return ['banner', 'apps', 'files', 'projects']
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
 * launcherReducer(initialLauncherState(false), { type: 'toggle-star', id: 'siskinnib' }).starredIds // => ['siskinnib']
 * ```
 */
export function launcherReducer(
  state: LauncherState,
  action: LauncherAction,
): LauncherState {
  // Each kind of action is one case
  switch (action.type) {
    case 'tab':
      return { ...state, tabId: action.id }
    case 'toggle-nav':
      return {
        ...state,
        openNavIds: state.openNavIds.includes(action.id)
          ? state.openNavIds.filter((id) => id !== action.id)
          : [...state.openNavIds, action.id],
      }
    case 'toggle-star': {
      const name = APPS.find((app) => app.id === action.id)?.name ?? action.id
      const isStarred = state.starredIds.includes(action.id)
      return {
        ...state,
        starredIds: isStarred
          ? state.starredIds.filter((id) => id !== action.id)
          : [...state.starredIds, action.id],
        message: `${name} ${isStarred ? 'removed from' : 'added to'} your starred apps.`,
      }
    }
    case 'announce':
      return { ...state, message: action.message }
    case 'toggle-sidebar':
      return { ...state, isSidebarOpen: !state.isSidebarOpen }
    case 'close-sidebar':
      return { ...state, isSidebarOpen: false }
  }
}
