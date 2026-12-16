import { countWords } from '../../lib/count-words.ts'

/** How many items one load adds to the list. */
const BATCH_SIZE = 8

/** How long a load takes, in milliseconds: the wait a real request would have. */
export const LOAD_MS = 700

/** One row of the list: a made-up field note. */
interface ListItem {
  /** The item's number, unique and in the order of the list. */
  readonly id: number
  /** What the note is called. */
  readonly title: string
  /** The kind of note, a short word. */
  readonly kind: string
}

/** The two words every title is built from, so that a search has something to match. */
const TITLE_SUBJECTS = [
  'Harbour',
  'Orchard',
  'Quarry',
  'Meadow',
  'Canal',
  'Lantern',
  'Ridge',
  'Cellar',
] as const

/** The second word of a title. */
const TITLE_THINGS = ['survey', 'sketch', 'tally', 'recipe', 'map'] as const

/** The kinds a note can be. */
const KINDS = ['Draft', 'Photo', 'List', 'Sketch'] as const

/** How many items there are in all: five loads of {@link BATCH_SIZE}. */
const TOTAL_ITEMS = 40

/**
 * Builds the whole pool of notes the list draws from, in a fixed order, so that every run of the specimen shows the same
 * rows. Titles pair a subject with a thing and a number, so that a search such as "map" finds a handful.
 *
 * @returns The pool, `TOTAL_ITEMS` notes numbered from 1.
 */
function buildPool(): readonly ListItem[] {
  return Array.from({ length: TOTAL_ITEMS }, (_, index) => ({
    id: index + 1,
    title: `${TITLE_SUBJECTS[index % TITLE_SUBJECTS.length]} ${TITLE_THINGS[index % TITLE_THINGS.length]} ${index + 1}`,
    kind: KINDS[index % KINDS.length] ?? 'Draft',
  }))
}

/** Every note the list can ever show. */
const ITEM_POOL: readonly ListItem[] = buildPool()

/** What started a load: the reader pressing a button, or the end of the list coming into view. */
type LoadSource = 'button' | 'view'

/** The phases of the list. */
type ListPhase = 'idle' | 'loading' | 'error'

/** What the list remembers. */
export interface ListState {
  /** What the search box holds. */
  readonly query: string
  /** How many of the matching notes are on the page. */
  readonly shown: number
  /** Where the list is in a load. */
  readonly phase: ListPhase
  /** What started the load that is on its way, or `null` while none is. */
  readonly source: LoadSource | null
  /** Whether the next load fails, as the demo switch says. */
  readonly failNext: boolean
  /** Whether the end of the list loads the next batch by itself. */
  readonly isAutoLoad: boolean
  /** The sentence the live region says. */
  readonly announcement: string
  /** The note that takes focus after a load the reader asked for with a button, or `null`. */
  readonly focusId: number | null
}

/** What can happen to the list. */
export type ListAction =
  | { readonly type: 'query'; readonly query: string }
  | { readonly type: 'load'; readonly source: LoadSource }
  | { readonly type: 'settle' }
  | { readonly type: 'focused' }
  | { readonly type: 'toggle-failure' }
  | { readonly type: 'toggle-auto' }
  | { readonly type: 'restart' }

/**
 * Finds the notes whose title holds the query, ignoring case and the spaces around it.
 *
 * @param query - What the search box holds.
 * @returns The matching notes, in the order of the pool; every note for an empty query.
 *
 * @example
 * ```ts
 * matchesOf('map').length // => 8
 * ```
 */
export function matchesOf(query: string): readonly ListItem[] {
  const needle = query.trim().toLowerCase()
  // An empty search matches everything
  if (needle === '') {
    return ITEM_POOL
  }
  return ITEM_POOL.filter((item) => item.title.toLowerCase().includes(needle))
}

/**
 * Lists the notes that are on the page: the first `shown` of the matches.
 *
 * @param state - The list's state.
 * @returns The visible notes.
 *
 * @example
 * ```ts
 * visibleItems(initialListState()).length // => 8
 * ```
 */
export function visibleItems(state: ListState): readonly ListItem[] {
  return matchesOf(state.query).slice(0, state.shown)
}

/**
 * Tells whether more matching notes wait to be loaded.
 *
 * @param state - The list's state.
 * @returns Whether the matches outnumber what is shown.
 *
 * @example
 * ```ts
 * hasMore(initialListState()) // => true
 * ```
 */
export function hasMore(state: ListState): boolean {
  return state.shown < matchesOf(state.query).length
}

/**
 * Counts the notes the next load brings: a batch, or the fewer that are left to load (#1099). The words at the list's
 * end and the status line both take their count from here, so that one load never has two counts.
 *
 * The reducer calls it when a load starts, fails and ends, and the tail of `ListBody.tsx` while it draws the
 * placeholder rows and the words under them.
 *
 * @param state - The list's state, before the load adds its notes.
 * @returns How many notes the load adds: {@link BATCH_SIZE} at most, 0 when every match is on the page.
 *
 * @example
 * ```ts
 * nextLoadCount(initialListState()) // => 8
 * nextLoadCount(listReducer(initialListState(), { type: 'query', query: '1' })) // => 5 (13 match, 8 are shown)
 * ```
 */
export function nextLoadCount(state: ListState): number {
  return Math.min(BATCH_SIZE, matchesOf(state.query).length - state.shown)
}

/**
 * Says that a load is on its way and how many notes it brings, with the noun in the singular at one. The tail ends it
 * with an ellipsis and the status line with a full stop.
 *
 * @param count - How many notes the load brings, from {@link nextLoadCount}.
 * @returns The words, with no mark at their end.
 *
 * @example
 * ```ts
 * loadingWords(5) // => 'Loading 5 more items'
 * loadingWords(1) // => 'Loading 1 more item'
 * ```
 */
export function loadingWords(count: number): string {
  return `Loading ${countWords(count, 'more item', 'more items')}`
}

/**
 * Says that a load failed and how many notes it was to bring, with the noun in the singular at one: the tail's error
 * and the status line say the same sentence.
 *
 * @param count - How many notes the load was to bring, from {@link nextLoadCount}.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * failedLoadSentence(5) // => 'The next 5 items did not load.'
 * failedLoadSentence(1) // => 'The next 1 item did not load.'
 * ```
 */
export function failedLoadSentence(count: number): string {
  return `The next ${countWords(count, 'item', 'items')} did not load.`
}

/**
 * Names the list's state for the visible label: Empty, Loading, Error, End of results or Ready.
 *
 * @param state - The list's state.
 * @returns The name.
 *
 * @example
 * ```ts
 * stateNameOf(initialListState()) // => 'Ready'
 * ```
 */
export function stateNameOf(
  state: ListState,
): 'Empty' | 'Loading' | 'Error' | 'End of results' | 'Ready' {
  // No match at all is its own state, whatever else is true
  if (matchesOf(state.query).length === 0) {
    return 'Empty'
  }
  // A load on its way is the Loading state
  if (state.phase === 'loading') {
    return 'Loading'
  }
  // A load that failed is the Error state
  if (state.phase === 'error') {
    return 'Error'
  }
  return hasMore(state) ? 'Ready' : 'End of results'
}

/**
 * Says how many notes are on the page, for the live region.
 *
 * @param shown - How many notes are shown.
 * @param total - How many notes match.
 * @returns The sentence.
 */
function countSentence(shown: number, total: number): string {
  // One match says its noun in the singular (#957)
  return `${shown} of ${total} ${total === 1 ? 'item' : 'items'} shown.`
}

/**
 * Says that the list has reached its end and how many notes it holds, a note in the singular at one (#1032): the row
 * that stands where Load more stood once every match is on the page.
 *
 * The tail of `ListBody.tsx` calls it while it draws the end.
 *
 * @param total - How many notes match.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * endOfListSentence(1) // => 'You have reached the end: 1 item.'
 * endOfListSentence(40) // => 'You have reached the end: 40 items.'
 * ```
 */
export function endOfListSentence(total: number): string {
  return `You have reached the end: ${countWords(total, 'item', 'items')}.`
}

/**
 * Makes the list's first state: the first batch on the page, nothing loading, loading by view switched on.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialListState().shown // => 8
 * ```
 */
export function initialListState(): ListState {
  return {
    query: '',
    shown: BATCH_SIZE,
    phase: 'idle',
    source: null,
    failNext: false,
    isAutoLoad: true,
    announcement: countSentence(BATCH_SIZE, TOTAL_ITEMS),
    focusId: null,
  }
}

/**
 * Settles a load that was on its way: it fails once if the demo switch says so, and otherwise adds a batch.
 *
 * @param state - The state while loading.
 * @returns The state after the load ends.
 */
function settled(state: ListState): ListState {
  const added = nextLoadCount(state)
  // A load the switch marked to fail leaves the list as it was and says so
  if (state.failNext) {
    return {
      ...state,
      phase: 'error',
      source: null,
      failNext: false,
      announcement: failedLoadSentence(added),
    }
  }
  const matches = matchesOf(state.query)
  const total = matches.length
  const shown = state.shown + added
  const tail = shown === total ? ' That is the end of the results.' : ''
  return {
    ...state,
    phase: 'idle',
    shown,
    source: null,
    // Only a load the reader asked for by button moves focus: a load by view must not take it
    focusId:
      state.source === 'button' ? (matches[state.shown]?.id ?? null) : null,
    announcement: `${added} more ${added === 1 ? 'item' : 'items'} loaded. ${countSentence(shown, total)}${tail}`,
  }
}

/**
 * The list's reducer.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * listReducer(initialListState(), { type: 'toggle-failure' }).failNext // => true
 * ```
 */
export function listReducer(state: ListState, action: ListAction): ListState {
  // Each kind of action changes the list in its own way
  switch (action.type) {
    case 'query': {
      const total = matchesOf(action.query).length
      const shown = Math.min(BATCH_SIZE, total)
      return {
        ...state,
        query: action.query,
        shown,
        phase: 'idle',
        source: null,
        focusId: null,
        announcement:
          total === 0
            ? 'No items match.'
            : `${total === 1 ? '1 item matches' : `${total} items match`}. ${countSentence(shown, total)}`,
      }
    }
    case 'load':
      // A load starts only from rest or after an error, and only while there is more to load
      if (state.phase === 'loading' || !hasMore(state)) {
        return state
      }
      return {
        ...state,
        phase: 'loading',
        source: action.source,
        announcement: `${loadingWords(nextLoadCount(state))}.`,
      }
    case 'settle':
      // A timer that ends when nothing is loading changes nothing
      return state.phase === 'loading' ? settled(state) : state
    case 'focused':
      return { ...state, focusId: null }
    case 'toggle-failure':
      return { ...state, failNext: !state.failNext }
    case 'toggle-auto':
      return { ...state, isAutoLoad: !state.isAutoLoad }
    case 'restart':
      return {
        ...initialListState(),
        failNext: state.failNext,
        isAutoLoad: state.isAutoLoad,
      }
  }
}
