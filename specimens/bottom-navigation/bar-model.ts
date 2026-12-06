/** The id of one destination of a bottom navigation bar. */
export type DestinationId = 'home' | 'tasks' | 'files' | 'team' | 'more'

/** The id of one of the three bars the page shows. */
type BarId = 'three' | 'five' | 'badges'

/** The badge of a destination: nothing, a count of what is new, or a dot that says something is new with no count. */
export type Badge =
  | { readonly kind: 'none' }
  | { readonly kind: 'count'; readonly count: number }
  | { readonly kind: 'dot' }

/** One destination: its words and its icon, drawn on a 24 by 24 grid. */
export interface Destination {
  /** The destination's id. */
  readonly id: DestinationId
  /** The words under the icon, which are also the name of the item. */
  readonly label: string
  /** The path of the icon, a stroke on a 24 by 24 grid. */
  readonly iconPath: string
  /** The icon's stroke width: the three dots of "More" are drawn heavier so that they read as dots. */
  readonly strokeWidth: 2 | 3
}

/** The five destinations of the made-up task app, by id. */
export const DESTINATIONS: Readonly<Record<DestinationId, Destination>> = {
  home: {
    id: 'home',
    label: 'Home',
    iconPath: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',
    strokeWidth: 2,
  },
  tasks: {
    id: 'tasks',
    label: 'Tasks',
    iconPath: 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5',
    strokeWidth: 2,
  },
  files: {
    id: 'files',
    label: 'Files',
    iconPath: 'M7 3h7l4 4v14H7zM14 3v4h4',
    strokeWidth: 2,
  },
  team: {
    id: 'team',
    label: 'Team',
    iconPath:
      'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M18 15c2 1 3 3 3 5',
    strokeWidth: 2,
  },
  more: {
    id: 'more',
    label: 'More',
    iconPath: 'M5 12h.01M12 12h.01M19 12h.01',
    strokeWidth: 3,
  },
}

/** One bar of the page: its words, its destinations in order, the one it starts on and the badges it carries. */
export interface Bar {
  /** The bar's id. */
  readonly id: BarId
  /** The heading of the bar's card. */
  readonly heading: string
  /** The sentence under the heading. */
  readonly note: string
  /** The bar's name for assistive technology. */
  readonly label: string
  /** The destinations, in the order the bar shows them: three to five is what a bottom bar holds. */
  readonly destinations: readonly DestinationId[]
  /** The destination the bar starts on, which is marked as the current one. */
  readonly start: DestinationId
  /** The badges, by destination; a destination with none has no entry. */
  readonly badges: Readonly<Partial<Record<DestinationId, Badge>>>
}

/** The three bars, in the order the page shows them. */
export const BARS: readonly Bar[] = [
  {
    id: 'three',
    heading: '3 items',
    note: 'Three top-level places. The current one has a filled pill, a bold label and aria-current.',
    label: 'Main, 3 items',
    destinations: ['home', 'tasks', 'files'],
    start: 'home',
    badges: {},
  },
  {
    id: 'five',
    heading: '5 items',
    note: 'Five is the most that fits. Labels stay visible under each icon.',
    label: 'Main, 5 items',
    destinations: ['home', 'tasks', 'files', 'team', 'more'],
    start: 'files',
    badges: {},
  },
  {
    id: 'badges',
    heading: 'Badge',
    note: 'A count shows new work. A dot shows something new with no count. Both carry hidden words for a screen reader.',
    label: 'Main, with badges',
    destinations: ['home', 'tasks', 'files'],
    start: 'tasks',
    badges: {
      tasks: { kind: 'count', count: 3 },
      files: { kind: 'dot' },
    },
  },
]

/** The current destination of each bar, and what the last press did. */
interface BarsState {
  /** The destination marked as current, for each bar. */
  readonly current: Readonly<Record<BarId, DestinationId>>
  /** What the last press did, in words, for the status line. */
  readonly message: string
}

/** What a reader can do to the bars: press an item. */
interface PressAction {
  /** The kind of the action. */
  readonly type: 'press'
  /** The bar the item stands in. */
  readonly bar: BarId
  /** The destination the item leads to. */
  readonly destination: DestinationId
}

/**
 * Gives the bars their first state: each on its own start destination, with nothing pressed yet.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialBarsState().current.five // => 'files'
 * ```
 */
export function initialBarsState(): BarsState {
  return {
    current: { three: 'home', five: 'files', badges: 'tasks' },
    message: 'Nothing pressed yet.',
  }
}

/**
 * Finds a bar by its id.
 *
 * @param id - The bar's id.
 * @returns The bar.
 * @throws When no bar has that id, which a caller that passes a {@link BarId} never meets.
 *
 * @example
 * ```ts
 * barOf('five').destinations.length // => 5
 * ```
 */
export function barOf(id: BarId): Bar {
  const bar = BARS.find((candidate) => candidate.id === id)
  // The ids are a closed set, so a miss is a mistake of the caller
  if (bar === undefined) {
    throw new Error(`No bar has the id ${id}`)
  }
  return bar
}

/**
 * Moves the current mark of one bar to the destination that was pressed. A press on the destination that is current
 * changes nothing, as a real bar would not reload the screen it is on.
 *
 * @param state - The state before the press.
 * @param action - The press.
 * @returns The state after it: the same object when the press changed nothing.
 *
 * @example
 * ```ts
 * barsReducer(initialBarsState(), { type: 'press', bar: 'three', destination: 'tasks' }).current.three // => 'tasks'
 * ```
 */
export function barsReducer(state: BarsState, action: PressAction): BarsState {
  // Pressing the item that is already current is no move
  if (state.current[action.bar] === action.destination) {
    return state
  }
  const label = DESTINATIONS[action.destination].label
  return {
    current: { ...state.current, [action.bar]: action.destination },
    message: `${label} is now the current place of the "${barOf(action.bar).heading}" bar.`,
  }
}

/**
 * Gives the badge of a destination in a bar.
 *
 * @param bar - The bar.
 * @param id - The destination.
 * @returns The badge, or `none` when the destination has none.
 *
 * @example
 * ```ts
 * badgeOf(barOf('badges'), 'tasks') // => { kind: 'count', count: 3 }
 * ```
 */
export function badgeOf(bar: Bar, id: DestinationId): Badge {
  return bar.badges[id] ?? { kind: 'none' }
}

/**
 * Gives the words a badge adds to its item for a screen reader: the count says "new", a dot says "New".
 *
 * @param badge - The badge.
 * @returns The hidden words, or an empty string for no badge.
 *
 * @example
 * ```ts
 * badgeWords({ kind: 'count', count: 3 }) // => ' new'
 * ```
 */
export function badgeWords(badge: Badge): string {
  // A count is read after its number, a dot has no number
  switch (badge.kind) {
    case 'count':
      return ' new'
    case 'dot':
      return 'New'
    case 'none':
      return ''
  }
}
