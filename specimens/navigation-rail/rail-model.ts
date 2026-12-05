/** The id of one destination of the rail. */
export type DestinationId =
  'inbox' | 'calendar' | 'files' | 'people' | 'reports'

/** The badge of a destination: nothing, a count of what is new, or a dot that says something is new with no count. */
export type Badge =
  | { readonly kind: 'none' }
  | { readonly kind: 'count'; readonly count: number }
  | { readonly kind: 'dot' }

/** One destination of the rail: where it goes, what it is called, its badge and whether it can be chosen. */
export interface Destination {
  /** The destination's id, which the content pane is chosen by. */
  readonly id: DestinationId
  /** The words under (or beside) the icon. */
  readonly label: string
  /** The badge on the icon. */
  readonly badge: Badge
  /** Whether the destination cannot be chosen now: its item is dimmed and says why when it is pressed. */
  readonly isDisabled: boolean
}

/** The five destinations of the made-up workspace app, in the order the rail shows them: three to seven is what a rail holds. */
export const DESTINATIONS: readonly Destination[] = [
  {
    id: 'inbox',
    label: 'Inbox',
    badge: { kind: 'count', count: 3 },
    isDisabled: false,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    badge: { kind: 'none' },
    isDisabled: false,
  },
  { id: 'files', label: 'Files', badge: { kind: 'dot' }, isDisabled: false },
  { id: 'people', label: 'People', badge: { kind: 'none' }, isDisabled: false },
  {
    id: 'reports',
    label: 'Reports',
    badge: { kind: 'none' },
    isDisabled: true,
  },
]

/** What the content pane shows for one destination: a heading and a short list of made-up rows. */
interface Pane {
  /** The pane's heading. */
  readonly heading: string
  /** The rows of the list. */
  readonly rows: readonly string[]
}

/** The content pane of each destination. */
const PANES: Readonly<Record<DestinationId, Pane>> = {
  inbox: {
    heading: 'Inbox',
    rows: ['Welcome note', 'Harbour newsletter', 'Receipt 4F2'],
  },
  calendar: {
    heading: 'Calendar',
    rows: ['Standup, 09:30', 'Tide walk, 14:20', 'Dinner, 19:00'],
  },
  files: {
    heading: 'Files',
    rows: ['Harbour notes.txt', 'Tide chart.csv', 'Bread recipe.md'],
  },
  people: {
    heading: 'People',
    rows: ['Ines Marlow', 'Tomas Reed', 'Aiko Fenn'],
  },
  reports: {
    heading: 'Reports',
    rows: ['Weekly summary', 'Monthly summary'],
  },
}

/**
 * Gives the content pane of a destination.
 *
 * The specimen calls it on every render, so that choosing a destination changes something a reader can see.
 *
 * @param id - The destination.
 * @returns The pane's heading and rows.
 *
 * @example
 * ```ts
 * paneFor('calendar').heading // => 'Calendar'
 * ```
 */
export function paneFor(id: DestinationId): Pane {
  return PANES[id]
}

/**
 * Says what a badge means in words, for a screen reader that cannot see the number or the dot.
 *
 * @param badge - The badge.
 * @returns The words, or `null` when the destination has no badge.
 *
 * @example
 * ```ts
 * badgeWords({ kind: 'count', count: 3 }) // => '3 new'
 * badgeWords({ kind: 'dot' }) // => 'New activity'
 * badgeWords({ kind: 'none' }) // => null
 * ```
 */
export function badgeWords(badge: Badge): string | null {
  // A count says how many are new
  if (badge.kind === 'count') {
    return `${String(badge.count)} new`
  }
  // A dot says only that something is new
  if (badge.kind === 'dot') {
    return 'New activity'
  }
  return null
}

/** What the rail remembers. */
interface RailState {
  /** The destination whose pane is on show. */
  readonly selected: DestinationId
  /** Whether the rail is expanded (labels beside the icons) and not collapsed (labels under them). */
  readonly isExpanded: boolean
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** What a reader can do. */
type RailEvent =
  | { readonly type: 'select'; readonly id: DestinationId }
  | { readonly type: 'toggle' }
  | { readonly type: 'compose' }

/** The sentence the live region starts with, before anything is pressed. */
const FIRST_MESSAGE = 'Nothing pressed yet.'

/**
 * Gives the state the specimen starts in.
 *
 * @param isExpanded - Whether the rail starts expanded.
 * @returns The Inbox on show, the rail as asked, and the first message.
 *
 * @example
 * ```ts
 * initialRailState(true).selected // => 'inbox'
 * ```
 */
export function initialRailState(isExpanded: boolean): RailState {
  return { selected: 'inbox', isExpanded, message: FIRST_MESSAGE }
}

/**
 * Finds a destination by its id.
 *
 * The reducer finds the destination a press names, and the samples of the state key find the ones they draw.
 *
 * @param id - The destination's id.
 * @returns The destination.
 * @throws When the list holds no destination with the id, which a typed id cannot be.
 *
 * @example
 * ```ts
 * destinationOf('inbox').badge // => { kind: 'count', count: 3 }
 * ```
 */
export function destinationOf(id: DestinationId): Destination {
  const found = DESTINATIONS.find((destination) => destination.id === id)
  // An id the list does not hold is a mistake of the code, not of the reader
  if (found === undefined) {
    throw new Error(`The rail has no destination ${id}.`)
  }
  return found
}

/**
 * Applies what a reader did to the rail's state.
 *
 * The specimen runs it for every press. A destination that is off is not chosen: the pane stays and the message says
 * why, so that a press on it is never silent.
 *
 * @param state - The state before.
 * @param event - What was done.
 * @returns The state after.
 *
 * @example
 * ```ts
 * railReducer(initialRailState(false), { type: 'select', id: 'files' }).selected // => 'files'
 * railReducer(initialRailState(false), { type: 'select', id: 'reports' }).selected // => 'inbox'
 * ```
 */
export function railReducer(state: RailState, event: RailEvent): RailState {
  // A toggle swaps the labels between beside the icons and under them
  if (event.type === 'toggle') {
    return {
      ...state,
      isExpanded: !state.isExpanded,
      message: state.isExpanded
        ? 'Rail collapsed: labels are under the icons.'
        : 'Rail expanded: labels are beside the icons.',
    }
  }
  // The compose button is the rail's one action, which sends nothing here
  if (event.type === 'compose') {
    return { ...state, message: 'Compose pressed. Nothing is sent.' }
  }
  const destination = destinationOf(event.id)
  // A destination that is off keeps the pane and says why
  if (destination.isDisabled) {
    return {
      ...state,
      message: `${destination.label} is unavailable on this plan.`,
    }
  }
  return {
    ...state,
    selected: destination.id,
    message: `Showing ${destination.label}.`,
  }
}
