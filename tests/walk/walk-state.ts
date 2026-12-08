/**
 * The walker's model of the entry pages: what a reader who follows a sequence of actions should find after each one.
 * The walker (`walk.spec.ts`) performs a sequence in a real browser and compares the page with this model, so the
 * model says what is right and reads nothing from the code it checks.
 */

/** The pages a walk can be on. */
export type PageId =
  'index' | 'drawer' | 'modal' | 'about' | 'agents' | 'changelog'

/** What the changelog filter holds on `/changelog`: pressed area, query, and whether Baseline's names are open. */
export interface ChangelogWalkState {
  readonly area: string
  readonly query: string
  readonly isBaselineOpen: boolean
  readonly isOpenedByFilter: boolean
}

/** Initial state of the changelog filter when a visit to `/changelog` starts. */
export const INITIAL_CHANGELOG: ChangelogWalkState = {
  area: '',
  query: '',
  isBaselineOpen: false,
  isOpenedByFilter: false,
}

/** A page of the walk: its address, its title and the variants its stage shows, the default first. */
interface WalkPage {
  readonly path: string
  readonly title: string
  readonly variants: readonly WalkVariant[]
}

/** A variant as a page's stage shows it. */
export interface WalkVariant {
  readonly id: string
  readonly title: string
}

/** The six pages, as the build has them. */
export const PAGES: Readonly<Record<PageId, WalkPage>> = {
  index: { path: '/atlas/components', title: 'Components', variants: [] },
  drawer: {
    path: '/atlas/components/drawer',
    title: 'Drawer',
    variants: [
      { id: 'drawer--overlay', title: 'Overlay' },
      { id: 'drawer--push', title: 'Push' },
      { id: 'drawer--inline', title: 'Inline' },
    ],
  },
  modal: {
    path: '/atlas/components/modal',
    title: 'Modal',
    variants: [{ id: 'modal--confirm', title: 'Confirmation' }],
  },
  about: { path: '/about', title: 'Principles', variants: [] },
  agents: { path: '/agents', title: 'For agents', variants: [] },
  changelog: { path: '/changelog', title: 'Changelog', variants: [] },
}

/** The ids of the six pages, as a list. */
const PAGE_IDS: readonly PageId[] = [
  'index',
  'drawer',
  'modal',
  'about',
  'agents',
  'changelog',
]

/** One entry of the browser's history: the page, the variant its address names, and the place on the page. */
export interface HistoryEntry {
  readonly page: PageId
  readonly variant: string | null
  readonly hash: string
}

/** Where a walk stands. */
export interface WalkState {
  readonly entries: readonly HistoryEntry[]
  readonly at: number
  /** Counts the visits of a page: a new visit may load the specimen again, a visit that goes on may not. */
  readonly visit: number
  /** Counts the stays: a new one starts whenever the page or the variant on the stage changes. */
  readonly stay: number
  readonly isEntered: boolean
  /** Whether the specimen's drawer, panel or dialog is open. */
  readonly isOverlayOpen: boolean
  /** Where focus is (`tab:Push`, `side`, `frame`, `operate`), or `null` when an action leaves it open. */
  readonly focus: string | null
  /**
   * Whether focus may have gone to the page itself: at a move through history to another place on the page the engine
   * decides, also on a page without any script (Firefox lets focus go on Forward to a place, where Chromium and
   * WebKit keep it; all three let it go on Back to a place that cannot take focus).
   */
  readonly mayFocusBeGone: boolean
  /** What the changelog filter holds while the walk is on `/changelog`; reset on every page change. */
  readonly changelog: ChangelogWalkState
}

/** A walk's start: the Components index, then the Drawer, on its first variant. */
export const START: WalkState = {
  entries: [
    { page: 'index', variant: null, hash: '' },
    { page: 'drawer', variant: null, hash: '' },
  ],
  at: 1,
  visit: 1,
  stay: 1,
  isEntered: false,
  isOverlayOpen: true,
  focus: null,
  mayFocusBeGone: false,
  changelog: INITIAL_CHANGELOG,
}

/**
 * Gives the history entry a walk is on.
 *
 * The actions and the walker call it.
 *
 * @param state - Where the walk stands.
 * @returns The entry.
 * @throws When the walk stands on no entry, which no action leads to.
 *
 * @example
 * ```ts
 * entryOf(START).page // => 'drawer'
 * ```
 */
export function entryOf(state: WalkState): HistoryEntry {
  const entry = state.entries[state.at]
  // A walk that stands on no entry is a fault of the model, which no action of a reader leads to
  if (entry === undefined) {
    throw new Error('The walk stands on no history entry.')
  }
  return entry
}

/**
 * Gives the variant the stage shows at a history entry: the one its address names, else the page's first.
 *
 * @param entry - The history entry.
 * @returns The variant, or `undefined` on a page without a stage.
 *
 * @example
 * ```ts
 * variantAt({ page: 'drawer', variant: null, hash: '' })?.title // => 'Overlay'
 * ```
 */
export function variantAt(entry: HistoryEntry): WalkVariant | undefined {
  const { variants } = PAGES[entry.page]
  return variants.find((variant) => variant.id === entry.variant) ?? variants[0]
}

/**
 * Writes the address of a history entry, from the site's root.
 *
 * @param entry - The history entry.
 * @returns The address with its query and fragment.
 *
 * @example
 * ```ts
 * addressOf({ page: 'drawer', variant: 'drawer--push', hash: '' }) // => '/atlas/components/drawer?variant=drawer--push'
 * ```
 */
export function addressOf(entry: HistoryEntry): string {
  const query = entry.variant === null ? '' : `?variant=${entry.variant}`
  return `${PAGES[entry.page].path}${query}${entry.hash}`
}

/**
 * Reads the history entry an address is, the other way from {@link addressOf}.
 *
 * The walk of steps that cross each other calls it, to judge a page by its own address.
 *
 * @param address - The address from the site's root, with its query and fragment.
 * @returns The entry, or `null` for an address of none of the walk's pages.
 *
 * @example
 * ```ts
 * entryAtAddress('/atlas/components/drawer?variant=drawer--push') // => { page: 'drawer', variant: 'drawer--push', hash: '' }
 * ```
 */
export function entryAtAddress(address: string): HistoryEntry | null {
  const { pathname, searchParams, hash } = new URL(
    address,
    'http://walk.invalid',
  )
  const page = PAGE_IDS.find((id) => PAGES[id].path === pathname)
  return page === undefined
    ? null
    : { page, variant: searchParams.get('variant'), hash }
}

/** What only lasts while the reader stays on a page and a variant: gone with either. */
const NEW_STAY = { isOverlayOpen: true, isEntered: false }

/**
 * Moves a walk to another history entry and works out what that ends: another page starts a new visit and a new
 * stay; another variant on the same page starts a new stay; the same page on the same variant changes nothing else,
 * focus included.
 *
 * @param state - Where the walk stands.
 * @param entries - The history after the move.
 * @param at - The entry the walk stands on after it.
 * @returns Where the walk stands.
 *
 * @example
 * ```ts
 * moveTo(START, START.entries, 0).visit // => 2
 * ```
 */
export function moveTo(
  state: WalkState,
  entries: readonly HistoryEntry[],
  at: number,
): WalkState {
  const moved = { ...state, entries, at }
  const [before, after] = [entryOf(state), entryOf(moved)]
  const isOtherPage = before.page !== after.page
  // Another page: everything that belonged to the visit goes
  if (isOtherPage) {
    return {
      ...moved,
      ...NEW_STAY,
      visit: state.visit + 1,
      stay: state.stay + 1,
      focus: null,
      changelog: INITIAL_CHANGELOG,
    }
  }
  const isOtherVariant = variantAt(before)?.id !== variantAt(after)?.id
  // Another variant: what had focus inside the first one (its frame) is gone
  if (isOtherVariant) {
    return {
      ...moved,
      ...NEW_STAY,
      stay: state.stay + 1,
      focus: state.focus === 'frame' ? null : state.focus,
    }
  }
  return moved
}

/**
 * Moves a walk through its history (Back, Forward). Where the place on the page changes and the page does not, the
 * engine decides whether focus stays.
 *
 * @param state - Where the walk stands.
 * @param at - The entry the walk goes to.
 * @returns Where the walk stands.
 *
 * @example
 * ```ts
 * travel(START, 0).visit // => 2
 * ```
 */
export function travel(state: WalkState, at: number): WalkState {
  const moved = moveTo(state, state.entries, at)
  const [before, after] = [entryOf(state), entryOf(moved)]
  const isOtherPlace = before.page === after.page && before.hash !== after.hash
  return isOtherPlace ? { ...moved, mayFocusBeGone: true } : moved
}

/**
 * Follows a link to another address: the entries ahead of the current one go, and a new one is added.
 *
 * @param state - Where the walk stands.
 * @param entry - The entry the link adds.
 * @returns Where the walk stands.
 *
 * @example
 * ```ts
 * follow(START, { page: 'modal', variant: null, hash: '' }).entries.length // => 3
 * ```
 */
export function follow(state: WalkState, entry: HistoryEntry): WalkState {
  const entries = [...state.entries.slice(0, state.at + 1), entry]
  return moveTo(state, entries, entries.length - 1)
}

/**
 * Replaces the address of the entry the walk is on, as the stage does when the reader switches variant.
 *
 * @param state - Where the walk stands.
 * @param variant - The id of the variant the address names from now on.
 * @returns Where the walk stands.
 *
 * @example
 * ```ts
 * entryOf(nameVariant(START, 'drawer--push')).variant // => 'drawer--push'
 * ```
 */
export function nameVariant(state: WalkState, variant: string): WalkState {
  const entries = state.entries.map((entry, index) =>
    index === state.at ? { ...entry, variant } : entry,
  )
  return moveTo(state, entries, state.at)
}

/**
 * Works out whether Baseline's names are open and whether the filter opened them after a filter change.
 *
 * @param isFiltering - Whether any changelog filter is active.
 * @param changelog - The previous changelog state.
 * @returns The updated open and filter-opened flags.
 */
function nextBaselineFlags(
  isFiltering: boolean,
  changelog: ChangelogWalkState,
): Pick<ChangelogWalkState, 'isBaselineOpen' | 'isOpenedByFilter'> {
  // Filtering opens a closed version and marks it as filter-opened so clearing closes it again
  if (isFiltering && !changelog.isBaselineOpen) {
    return { isBaselineOpen: true, isOpenedByFilter: true }
  }
  // Clearing closes only a version the filter opened, leaving reader-opened ones open
  if (!isFiltering && changelog.isOpenedByFilter) {
    return { isBaselineOpen: false, isOpenedByFilter: false }
  }
  return {
    isBaselineOpen: changelog.isBaselineOpen,
    isOpenedByFilter: changelog.isOpenedByFilter,
  }
}

/**
 * Updates the changelog filter in the walker's model, opening Baseline's names when a filter turns on and closing
 * filter-opened names when the filter clears.
 *
 * The changelog filter actions in `walk-actions.ts` call it.
 *
 * @param state - Where the walk stands.
 * @param change - The next area id or query string.
 * @returns Where the walk stands after the filter updates.
 *
 * @example
 * ```ts
 * withChangelogFilter(START, { area: 'components' }).changelog.area // => 'components'
 * ```
 */
export function withChangelogFilter(
  state: WalkState,
  change: { readonly area?: string; readonly query?: string },
): WalkState {
  const area = change.area ?? state.changelog.area
  const query = change.query ?? state.changelog.query
  const isFiltering = area !== '' || query.trim() !== ''
  const flags = nextBaselineFlags(isFiltering, state.changelog)
  return {
    ...state,
    isEntered: false,
    focus: null,
    mayFocusBeGone: false,
    changelog: { area, query, ...flags },
  }
}
