import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** One category of the rail. */
interface CatalogueCategory {
  /** The category's id; `all` shows every item. */
  readonly id: string
  /** Its name in the rail. */
  readonly label: string
}

/** One card of the made-up catalogue of connectors. */
export interface Connector {
  /** The item's id, unique in the catalogue. */
  readonly id: string
  /** The category it belongs to. */
  readonly categoryId: string
  /** Its name. */
  readonly title: string
  /** Its description, which the card clamps to three lines. */
  readonly description: string
  /** The drawing in the card's round tile. */
  readonly icon: ScreenIconName
  /** The index of the tile's tint, 0 to 7. */
  readonly tint: number
}

/** The rail's categories: "All" first, then the eight made-up ones. */
export const CATEGORIES: readonly CatalogueCategory[] = [
  { id: 'all', label: 'All' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'payments', label: 'Payments' },
  { id: 'storage', label: 'Storage' },
  { id: 'calendars', label: 'Calendars' },
  { id: 'security', label: 'Security' },
  { id: 'design', label: 'Design' },
  { id: 'support', label: 'Support' },
]

/**
 * How many cards one page holds: 24, four rows of six at a laptop's 1280px, so that the grid is taller than the window it
 * stands in and is the one box that scrolls, as the page says (twelve cards ended 246px above the grid's foot at 1280 by
 * 800px and the grid never scrolled, `pr279-wd-102`).
 */
const PAGE_SIZE = 24

/** The first words of a connector's name, which come round after sixteen. */
const NAME_STARTS = [
  'Amber',
  'Birch',
  'Cinder',
  'Dune',
  'Ember',
  'Fjord',
  'Gale',
  'Heron',
  'Iris',
  'Juniper',
  'Kiln',
  'Lumen',
  'Moss',
  'Nettle',
  'Opal',
  'Pewter',
] as const

/** The last word of a connector's name, four for each category. */
const NAME_ENDS: Readonly<Record<string, readonly string[]>> = {
  analytics: ['Counter', 'Funnel', 'Trends', 'Cohorts'],
  messaging: ['Relay', 'Inbox', 'Pager', 'Digest'],
  payments: ['Ledger', 'Invoice', 'Payout', 'Terminal'],
  storage: ['Vault', 'Drive', 'Archive', 'Bucket'],
  calendars: ['Planner', 'Booker', 'Agenda', 'Reminder'],
  security: ['Guard', 'Keyring', 'Audit', 'Shield'],
  design: ['Palette', 'Canvas', 'Specs', 'Handoff'],
  support: ['Desk', 'Queue', 'Helpline', 'Survey'],
}

/** The first half of a description: what the connector does. */
const DOES = [
  'Sends a short note to the right channel each time something changes',
  'Copies every new record into your workspace as soon as it appears',
  'Keeps a running tally and shows how it moved since the week before',
  'Collects the pieces that belong together and files them in one place',
  'Watches a folder and tells you when a file is added, moved or removed',
  'Turns a long list into a tidy summary that you can read in a minute',
] as const

/** The second half of a description: what it keeps or lets you do. */
const KEEPS = [
  'It keeps a short log of each run, so that a failed one can be sent again.',
  'You choose which fields travel, and nothing else leaves your workspace.',
  'It pauses by itself when something looks wrong and says why.',
  'Set it up once, with no code, and change it later from the same screen.',
  'Every change is dated, so you can see who switched it on and when.',
] as const

/** The drawings of the tiles, in the order they are dealt. */
const ICONS: readonly ScreenIconName[] = [
  'globe',
  'mail',
  'bolt',
  'heart',
  'chart',
  'calendar',
  'chip',
  'cloud',
  'chat',
  'bell',
  'book',
  'layers',
]

/** How many connectors each category holds. */
const PER_CATEGORY = 14

/**
 * Makes the whole catalogue: 112 connectors, the same on every run, so that a page and a test always agree.
 *
 * @returns The connectors, category by category.
 */
function makeConnectors(): readonly Connector[] {
  return CATEGORIES.filter((category) => category.id !== 'all').flatMap(
    (category, categoryIndex) =>
      Array.from({ length: PER_CATEGORY }, (_, position): Connector => {
        const serial = categoryIndex * PER_CATEGORY + position
        const ends = NAME_ENDS[category.id] ?? []
        return {
          id: `${category.id}-${String(position + 1)}`,
          categoryId: category.id,
          title: `${NAME_STARTS[(categoryIndex * 3 + position) % NAME_STARTS.length] ?? ''} ${ends[position % ends.length] ?? ''}`,
          description: `${DOES[serial % DOES.length] ?? ''}. ${KEEPS[(serial * 3) % KEEPS.length] ?? ''}`,
          icon: ICONS[serial % ICONS.length] ?? 'globe',
          tint: serial % 8,
        }
      }),
  )
}

/** The catalogue: every connector of every category. */
export const CONNECTORS: readonly Connector[] = makeConnectors()

/** What the catalogue remembers. */
interface CatalogueState {
  /** The chosen category's id. */
  readonly categoryId: string
  /** What the search field holds. */
  readonly query: string
  /** The page on screen, counted from 1. */
  readonly page: number
}

/** What a reader can do. */
export type CatalogueAction =
  | { readonly type: 'category'; readonly id: string }
  | { readonly type: 'search'; readonly query: string }
  | { readonly type: 'step'; readonly by: 1 | -1 }

/**
 * Builds the first state: every category, no search, the first page.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialCatalogueState() // => { categoryId: 'all', query: '', page: 1 }
 * ```
 */
export function initialCatalogueState(): CatalogueState {
  return { categoryId: 'all', query: '', page: 1 }
}

/**
 * Lists the connectors of a category whose name or description holds every word of a search, ignoring case.
 *
 * @param categoryId - The chosen category; `all` keeps every one.
 * @param query - What the search field holds.
 * @returns The matching connectors, in catalogue order.
 *
 * @example
 * ```ts
 * filterConnectors('storage', 'vault').map((item) => item.title) // => ['Birch Vault', ...]
 * ```
 */
export function filterConnectors(
  categoryId: string,
  query: string,
): readonly Connector[] {
  const words = query
    .toLowerCase()
    .split(/\s+/u)
    .filter((word) => word !== '')
  return CONNECTORS.filter((item) => {
    const text = `${item.title} ${item.description}`.toLowerCase()
    return (
      (categoryId === 'all' || item.categoryId === categoryId) &&
      words.every((word) => text.includes(word))
    )
  })
}

/**
 * Counts the pages a number of items fills; an empty result still has one page, which says nothing matched.
 *
 * @param count - How many items.
 * @returns The number of pages, at least 1.
 *
 * @example
 * ```ts
 * pageCountOf(25) // => 2
 * ```
 */
export function pageCountOf(count: number): number {
  return Math.max(1, Math.ceil(count / PAGE_SIZE))
}

/**
 * Applies what a reader did. A new category or a new search starts again at the first page; a step moves one page and
 * stops at the first and the last.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * catalogueReducer({ categoryId: 'all', query: '', page: 1 }, { type: 'step', by: 1 }).page // => 2
 * ```
 */
export function catalogueReducer(
  state: CatalogueState,
  action: CatalogueAction,
): CatalogueState {
  // Each kind of action is one case
  switch (action.type) {
    case 'category':
      return { ...state, categoryId: action.id, page: 1 }
    case 'search':
      return { ...state, query: action.query, page: 1 }
    case 'step': {
      const last = pageCountOf(
        filterConnectors(state.categoryId, state.query).length,
      )
      return {
        ...state,
        page: Math.min(last, Math.max(1, state.page + action.by)),
      }
    }
  }
}

/**
 * Cuts the page on screen out of the matching connectors.
 *
 * @param state - The state.
 * @returns The connectors of the page, at most {@link PAGE_SIZE}.
 *
 * @example
 * ```ts
 * pageOf(initialCatalogueState()).length // => 12
 * ```
 */
export function pageOf(state: CatalogueState): readonly Connector[] {
  const start = (state.page - 1) * PAGE_SIZE
  return filterConnectors(state.categoryId, state.query).slice(
    start,
    start + PAGE_SIZE,
  )
}
