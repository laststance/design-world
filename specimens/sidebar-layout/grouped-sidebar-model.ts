import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** One page the sidebar can open. */
interface SidebarPage {
  /** The page's id, unique in the sidebar. */
  readonly id: string
  /** The page's name, as the row and the breadcrumb say it. */
  readonly label: string
}

/** A group of pages that opens in place under its own row. */
interface SidebarGroup {
  /** The group's id. */
  readonly id: string
  /** The group's name. */
  readonly label: string
  /** The drawing at the start of the group's row. */
  readonly icon: ScreenIconName
  /** The pages under it, in the order the row shows them. */
  readonly pages: readonly SidebarPage[]
}

/** A project row: a page with no group, standing under the label "Projects". */
interface ProjectRow extends SidebarPage {
  /** The drawing at the start of the row. */
  readonly icon: ScreenIconName
}

/** A workspace the switcher offers. */
interface Workspace {
  /** The workspace's id. */
  readonly id: string
  /** Its name. */
  readonly name: string
  /** Its plan, the line under the name. */
  readonly plan: string
  /** The two letters of its tile. */
  readonly initials: string
}

/** The label of the section of project rows, which is also the first level of their breadcrumb. */
export const PROJECTS_LABEL = 'Projects'

/** The made-up groups of the sidebar's first section, "Platform". */
export const PLATFORM_GROUPS: readonly SidebarGroup[] = [
  {
    id: 'pipelines',
    label: 'Pipelines',
    icon: 'layers',
    pages: [
      { id: 'runs', label: 'Runs' },
      { id: 'schedules', label: 'Schedules' },
      { id: 'pipeline-settings', label: 'Settings' },
    ],
  },
  {
    id: 'registry',
    label: 'Registry',
    icon: 'box',
    pages: [
      { id: 'images', label: 'Images' },
      { id: 'tokens', label: 'Tokens' },
    ],
  },
  {
    id: 'guides',
    label: 'Guides',
    icon: 'book',
    pages: [
      { id: 'first-steps', label: 'First steps' },
      { id: 'recipes', label: 'Recipes' },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    icon: 'sliders',
    pages: [
      { id: 'members', label: 'Members' },
      { id: 'billing', label: 'Billing' },
    ],
  },
]

/** The made-up rows of the second section. */
export const PROJECT_ROWS: readonly ProjectRow[] = [
  { id: 'harbour', label: 'Harbour redesign', icon: 'grid' },
  { id: 'quarterly', label: 'Quarterly review', icon: 'pie' },
  { id: 'field-trips', label: 'Field trips', icon: 'map' },
]

/** The workspaces of the switcher. */
export const WORKSPACES: readonly Workspace[] = [
  {
    id: 'tarnquoll',
    name: 'Tarnquoll Labs',
    plan: 'Team plan',
    initials: 'TL',
  },
  { id: 'alder', name: 'Alder Yard', plan: 'Free plan', initials: 'AY' },
  { id: 'wick', name: 'Wick and Sons', plan: 'Business plan', initials: 'WS' },
]

/** What the sidebar layout remembers. */
export interface SidebarState {
  /** The workspace the switcher shows. */
  readonly workspaceId: string
  /** The page that is open. */
  readonly currentId: string
  /** The groups that are open, each in place under its row. */
  readonly openGroupIds: readonly string[]
  /** Whether the sidebar shows. */
  readonly isSidebarOpen: boolean
  /** What the last change did, in words, for the live region. */
  readonly message: string
}

/** What a reader can do to the sidebar. */
export type SidebarAction =
  | { readonly type: 'toggle-group'; readonly id: string }
  | {
      readonly type: 'select'
      readonly id: string
      readonly closesSidebar: boolean
    }
  | { readonly type: 'toggle-sidebar' }
  | { readonly type: 'close-sidebar' }
  | { readonly type: 'reveal-parent'; readonly id: string }
  | { readonly type: 'switch-workspace'; readonly id: string }

/**
 * Finds a page by its id among the groups' pages and the project rows.
 *
 * @param id - A page id.
 * @returns The page and the name of the level above it (its group's label, or "Projects"), or `undefined` for an unknown id.
 *
 * @example
 * ```ts
 * findPage('schedules') // => { page: { id: 'schedules', label: 'Schedules' }, parentId: 'pipelines', parentLabel: 'Pipelines' }
 * ```
 */
export function findPage(id: string):
  | {
      readonly page: SidebarPage
      readonly parentId: string
      readonly parentLabel: string
    }
  | undefined {
  // Each group is asked for the page
  for (const group of PLATFORM_GROUPS) {
    const page = group.pages.find((candidate) => candidate.id === id)
    // The first group that holds it is its parent
    if (page !== undefined) {
      return { page, parentId: group.id, parentLabel: group.label }
    }
  }
  const row = PROJECT_ROWS.find((candidate) => candidate.id === id)
  return row === undefined
    ? undefined
    : { page: row, parentId: 'projects', parentLabel: PROJECTS_LABEL }
}

/**
 * Builds the state the sidebar starts in: the first group open, one page current, and the sidebar shown unless the
 * window is too narrow to put it beside the page.
 *
 * @param isNarrow - Whether the window is under 768 px, where the sidebar lies over the page and starts shut.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSidebarState(true).isSidebarOpen // => false
 * ```
 */
export function initialSidebarState(isNarrow: boolean): SidebarState {
  return {
    workspaceId: 'tarnquoll',
    currentId: 'schedules',
    openGroupIds: ['pipelines'],
    isSidebarOpen: !isNarrow,
    message: 'Showing Schedules under Pipelines.',
  }
}

/**
 * Opens a group in place or folds it away.
 *
 * @param state - The state before.
 * @param id - The group's id.
 * @returns The state after, with the live region's words for it.
 */
function toggleGroup(state: SidebarState, id: string): SidebarState {
  const isOpen = state.openGroupIds.includes(id)
  const label = PLATFORM_GROUPS.find((group) => group.id === id)?.label ?? id
  return {
    ...state,
    openGroupIds: isOpen
      ? state.openGroupIds.filter((openId) => openId !== id)
      : [...state.openGroupIds, id],
    message: `${label} ${isOpen ? 'folded' : 'opened'}.`,
  }
}

/**
 * Makes a page current; on a narrow window the sidebar goes back over the page's edge.
 *
 * @param state - The state before.
 * @param id - The page's id.
 * @param closesSidebar - Whether the sidebar lies over the page, so that choosing a page puts it away.
 * @returns The state after; the same state for an id that is no page.
 */
function selectPage(
  state: SidebarState,
  id: string,
  closesSidebar: boolean,
): SidebarState {
  const found = findPage(id)
  return found === undefined
    ? state
    : {
        ...state,
        currentId: id,
        isSidebarOpen: closesSidebar ? false : state.isSidebarOpen,
        message: `Showing ${found.page.label} under ${found.parentLabel}.`,
      }
}

/**
 * Shows the sidebar again with the group of a breadcrumb level open.
 *
 * @param state - The state before.
 * @param id - The level's id: a group's, or `projects`.
 * @returns The state after.
 */
function revealParent(state: SidebarState, id: string): SidebarState {
  const needsOpening =
    PLATFORM_GROUPS.some((group) => group.id === id) &&
    !state.openGroupIds.includes(id)
  return {
    ...state,
    isSidebarOpen: true,
    openGroupIds: needsOpening
      ? [...state.openGroupIds, id]
      : state.openGroupIds,
    message: 'Sidebar shown at the current page.',
  }
}

/**
 * Applies what a reader did to the sidebar.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after, with the live region's words for it.
 *
 * @example
 * ```ts
 * sidebarReducer(initialSidebarState(false), { type: 'toggle-group', id: 'registry' }).openGroupIds // => ['pipelines', 'registry']
 * ```
 */
export function sidebarReducer(
  state: SidebarState,
  action: SidebarAction,
): SidebarState {
  // Each kind of action is one case, and a new kind that has none fails to compile
  switch (action.type) {
    case 'toggle-group':
      return toggleGroup(state, action.id)
    case 'select':
      return selectPage(state, action.id, action.closesSidebar)
    // The toggle in the top strip hides the sidebar or brings it back, and the page keeps its width
    case 'toggle-sidebar':
      return {
        ...state,
        isSidebarOpen: !state.isSidebarOpen,
        message: state.isSidebarOpen ? 'Sidebar hidden.' : 'Sidebar shown.',
      }
    case 'close-sidebar':
      return { ...state, isSidebarOpen: false, message: 'Sidebar hidden.' }
    case 'reveal-parent':
      return revealParent(state, action.id)
    case 'switch-workspace': {
      const workspace = WORKSPACES.find(
        (candidate) => candidate.id === action.id,
      )
      return workspace === undefined
        ? state
        : {
            ...state,
            workspaceId: workspace.id,
            message: `Switched to ${workspace.name}.`,
          }
    }
  }
}
