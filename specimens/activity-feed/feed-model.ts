/**
 * The activity feed's data and rules: which events the feed holds, which of them a filter shows, how a load of older
 * events, a reload and a failed load go, when new events wait behind a banner, and what the feed says out loud after each
 * of them. Pure TypeScript with no DOM and no timer, so that every rule is tested without a browser; the specimen's
 * components only draw what {@link feedReducer} has decided, and the specimen's hook turns each pending request into a
 * timer that settles it.
 */

import { EARLIER_PAGES, FIRST_PAGE, INCOMING_PAIRS } from './feed-events.ts'
import type { EventKind, FeedEvent } from './feed-events.ts'

/** The chips that narrow the feed. */
export type FeedFilter = 'all' | 'mentions' | 'files'

/** One chip: the filter it sets and the word on it. */
interface FilterChip {
  /** The filter the chip sets. */
  readonly id: FeedFilter
  /** The word on the chip. */
  readonly label: string
}

/** The chips, in the order the page shows them. */
export const FILTER_CHIPS: readonly FilterChip[] = [
  { id: 'all', label: 'All' },
  { id: 'mentions', label: 'Mentions' },
  { id: 'files', label: 'Files' },
]

/** What a request does: start the feed over, or bring in the next page of older events. */
export type LoadKind = 'reload' | 'earlier'

/** A load that is on its way. */
export interface PendingRequest {
  /** The request's number, so that a timer that ends late for an older request is told apart. */
  readonly id: number
  /** What the request does. */
  readonly kind: LoadKind
}

/** A request to put keyboard focus on a row after the page has drawn it. A new object each time makes a new request. */
interface FocusRequest {
  /** The id of the event whose row takes focus. */
  readonly eventId: string
}

/** Everything the specimen's components draw from. */
export interface FeedState {
  /** The events the feed holds, newest first, whatever the filter hides. */
  readonly events: readonly FeedEvent[]
  /** How many pages the feed holds: 0 while it loads from nothing, 1 for the first page, and so on. */
  readonly loadedPages: number
  /** The chip that is on. */
  readonly filter: FeedFilter
  /** New events that have arrived and wait behind the banner, until the reader asks to see them. */
  readonly incoming: readonly FeedEvent[]
  /** How many pairs of new events have arrived, which makes the ids of the next pair. */
  readonly arrivals: number
  /** The load that is on its way, or `null`. */
  readonly pending: PendingRequest | null
  /** How many requests have started, which makes the id of the next. */
  readonly requestCount: number
  /** Whether the next load will fail: the demo control that lets the reader see the error state. */
  readonly failNext: boolean
  /** The load that failed and waits for a retry, or `null`. */
  readonly error: LoadKind | null
  /** The sentence the live region says: what the last press did. */
  readonly message: string
  /** The row to put keyboard focus on after the next draw, or `null`. */
  readonly focus: FocusRequest | null
}

/** What can happen to the feed. */
export type FeedAction =
  | { readonly type: 'filter'; readonly filter: FeedFilter }
  | { readonly type: 'toggle-read'; readonly id: string }
  | { readonly type: 'reload' }
  | { readonly type: 'load-earlier' }
  | { readonly type: 'retry' }
  | { readonly type: 'settle'; readonly requestId: number }
  | { readonly type: 'toggle-failure' }
  | { readonly type: 'arrive' }
  | { readonly type: 'show-new' }

/** What the feed is doing, in the words the page names the state with. */
type FeedPhase =
  | 'loading'
  | 'loaded'
  | 'filtered-empty'
  | 'loading-earlier'
  | 'end-of-feed'
  | 'new-items'
  | 'error'

/** The name the page gives each {@link FeedPhase}. */
export const PHASE_NAMES: Readonly<Record<FeedPhase, string>> = {
  loading: 'Loading',
  loaded: 'Loaded',
  'filtered-empty': 'Filtered empty',
  'loading-earlier': 'Loading earlier',
  'end-of-feed': 'End of feed',
  'new-items': 'New items',
  error: 'Error',
}

/** How long each kind of load takes, in ms: long enough to see the loading state, short enough not to wait. */
export const LOAD_MS: Readonly<Record<LoadKind, number>> = {
  reload: 900,
  earlier: 700,
}

/** How many events the first page holds: the number of rows the loading skeleton draws. */
export const SKELETON_ROWS = FIRST_PAGE.length

/** How many pages the whole history has: the first page and every page of older events. */
const TOTAL_PAGES = 1 + EARLIER_PAGES.length

/** The word of each kind of event, as the row shows it beside the time. */
export const KIND_LABELS: Readonly<Record<EventKind, string>> = {
  comment: 'Comment',
  mention: 'Mention',
  file: 'File',
  task: 'Task',
  invite: 'Invite',
}

/** What each chip is called inside a sentence about its matches. */
const FILTER_NOUNS: Readonly<Record<FeedFilter, string>> = {
  all: 'events',
  mentions: 'mentions',
  files: 'file events',
}

/** What the live region says before anything has been pressed. */
const READY_MESSAGE =
  'Ready. Six events are loaded. Mark one as read, pick a filter, or load earlier events.'

/**
 * Writes a count with its noun, so that 1 reads as "1 event" and 2 as "2 events".
 *
 * The messages of the reducer and the banner call it.
 *
 * @param count - The number.
 * @param noun - The singular noun.
 * @returns The count and the noun in the right number.
 *
 * @example
 * ```ts
 * countOf(1, 'event') // => '1 event'
 * countOf(3, 'event') // => '3 events'
 * ```
 */
export function countOf(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? '' : 's'}`
}

/**
 * Writes an event as one sentence of an actor, an action and a target, which is how a row reads and what a button's
 * name quotes.
 *
 * @param event - The event.
 * @returns The sentence, such as "Odalys Brandt commented on Launch checklist".
 *
 * @example
 * ```ts
 * sentenceOf(FIRST_PAGE[0]) // => 'Odalys Brandt commented on Launch checklist'
 * ```
 */
export function sentenceOf(event: FeedEvent): string {
  return `${event.actor} ${event.action} ${event.target}`
}

/**
 * Writes the initials of a person's name for the round picture beside a row: the first letter of the first two words.
 *
 * @param name - The person's name.
 * @returns One or two capital letters.
 *
 * @example
 * ```ts
 * initialsOf('Odalys Brandt') // => 'OB'
 * ```
 */
export function initialsOf(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}

/**
 * Writes the name of the button that flips an event between read and unread: what pressing it does, and which event.
 *
 * @param event - The event the button belongs to.
 * @returns The name, such as "Mark as read: Odalys Brandt commented on Launch checklist".
 *
 * @example
 * ```ts
 * readToggleNameOf(FIRST_PAGE[0]) // => 'Mark as read: Odalys Brandt commented on Launch checklist'
 * ```
 */
export function readToggleNameOf(event: FeedEvent): string {
  return `${event.isUnread ? 'Mark as read' : 'Mark as unread'}: ${sentenceOf(event)}`
}

/**
 * Makes the state the feed starts in: the first page loaded, nothing filtered, nothing waiting.
 *
 * The specimen calls it once, and the reload brings the same first page back.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFeedState().events.length // => 6
 * ```
 */
export function initialFeedState(): FeedState {
  return {
    events: FIRST_PAGE,
    loadedPages: 1,
    filter: 'all',
    incoming: [],
    arrivals: 0,
    pending: null,
    requestCount: 0,
    failNext: false,
    error: null,
    message: READY_MESSAGE,
    focus: null,
  }
}

/**
 * Tells whether the feed has older events that it has not loaded yet.
 *
 * @param state - The feed's state.
 * @returns `true` while a page of older events is left, and `false` before the first page and at the start of the
 * history.
 *
 * @example
 * ```ts
 * hasEarlier(initialFeedState()) // => true
 * ```
 */
export function hasEarlier(state: FeedState): boolean {
  return state.loadedPages > 0 && state.loadedPages < TOTAL_PAGES
}

/**
 * Tells whether the feed has reached the start of the history: every page is loaded.
 *
 * @param state - The feed's state.
 * @returns `true` once the last page of older events is in the feed.
 *
 * @example
 * ```ts
 * isAtStart(initialFeedState()) // => false
 * ```
 */
export function isAtStart(state: FeedState): boolean {
  return state.loadedPages === TOTAL_PAGES
}

/**
 * Lists the events the chip that is on lets through, newest first.
 *
 * @param state - The feed's state.
 * @returns Every event for All, the mentions for Mentions, and the file events for Files.
 *
 * @example
 * ```ts
 * visibleEvents({ ...initialFeedState(), filter: 'files' }).map((event) => event.id) // => ['e2', 'e4']
 * ```
 */
export function visibleEvents(state: FeedState): readonly FeedEvent[] {
  // Each chip lets through one kind of event, and All lets through every one
  const wantedKind: Partial<Record<FeedFilter, EventKind>> = {
    mentions: 'mention',
    files: 'file',
  }
  const kind = wantedKind[state.filter]
  return kind === undefined
    ? state.events
    : state.events.filter((event) => event.kind === kind)
}

/** One day of the feed: its heading and its events. */
export interface DayGroup {
  /** The heading of the day. */
  readonly dayLabel: string
  /** The day's events, newest first. */
  readonly events: readonly FeedEvent[]
}

/**
 * Groups the events under their days, keeping the order: a day starts where its label first appears and ends where the
 * label changes.
 *
 * The feed's list calls it for the events the filter lets through.
 *
 * @param events - The events, newest first.
 * @returns The day groups, newest day first.
 *
 * @example
 * ```ts
 * groupByDay(FIRST_PAGE).map((group) => group.dayLabel) // => ['Today', 'Yesterday']
 * ```
 */
export function groupByDay(events: readonly FeedEvent[]): readonly DayGroup[] {
  const groups: { dayLabel: string; events: FeedEvent[] }[] = []
  // A new group opens where the label changes, and the event joins the group at the end
  events.forEach((event) => {
    const last = groups.at(-1)
    // The same day label joins the group at the end
    if (last?.dayLabel === event.dayLabel) {
      last.events.push(event)
    } else {
      groups.push({ dayLabel: event.dayLabel, events: [event] })
    }
  })
  return groups
}

/**
 * Counts the events that have a dot: the ones the reader has not marked read.
 *
 * @param state - The feed's state.
 * @returns The number of unread events the feed holds, whatever the filter hides.
 *
 * @example
 * ```ts
 * unreadCountOf(initialFeedState()) // => 3
 * ```
 */
export function unreadCountOf(state: FeedState): number {
  return state.events.filter((event) => event.isUnread).length
}

/**
 * Writes what the feed says when a filter lets nothing through: what it looked in, and what the reader can do next.
 * While older events are left it points at Load earlier; at the start of the history it says there is nothing more.
 *
 * @param state - The feed's state, with a filter that matches nothing.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * filteredEmptyTextOf({ ...initialFeedState(), filter: 'mentions' })
 * // => 'No mentions in the 6 events loaded so far. Load earlier events to look further back.'
 * ```
 */
export function filteredEmptyTextOf(state: FeedState): string {
  const noun = FILTER_NOUNS[state.filter]
  // Older events may still hold a match, so the sentence sends the reader on
  if (hasEarlier(state)) {
    return `No ${noun} in the ${countOf(state.events.length, 'event')} loaded so far. Load earlier events to look further back.`
  }
  return `No ${noun} anywhere in this workspace's history.`
}

/**
 * Tells which of the named states the feed is in.
 *
 * Loading and an error come first because they replace the list; filtered empty, new items and the end of the feed
 * follow, in the order in which the reader most needs to hear of them.
 *
 * @param state - The feed's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialFeedState()) // => 'loaded'
 * ```
 */
export function phaseOf(state: FeedState): FeedPhase {
  // A reload shows the skeleton in place of everything
  if (state.pending?.kind === 'reload') {
    return 'loading'
  }
  // A failed load shows the error
  if (state.error !== null) {
    return 'error'
  }
  // A load of older events keeps the list and changes its foot
  if (state.pending?.kind === 'earlier') {
    return 'loading-earlier'
  }
  // A filter that matches nothing leaves the panel that says so
  if (state.loadedPages > 0 && visibleEvents(state).length === 0) {
    return 'filtered-empty'
  }
  // New events wait behind the banner
  if (state.incoming.length > 0) {
    return 'new-items'
  }
  return isAtStart(state) ? 'end-of-feed' : 'loaded'
}

/**
 * Writes the sentence that names what the filter now shows.
 *
 * @param state - The feed's state, with the new filter on.
 * @returns The sentence.
 */
function filterMessageOf(state: FeedState): string {
  const shown = visibleEvents(state)
  // A filter that matches nothing says so and says what to do
  if (shown.length === 0) {
    return filteredEmptyTextOf(state)
  }
  return state.filter === 'all'
    ? `Showing all ${countOf(shown.length, 'event')}.`
    : `Showing ${String(shown.length)} of ${countOf(state.events.length, 'loaded event')}: ${FILTER_NOUNS[state.filter]}.`
}

/**
 * Starts a load: puts a request on its way, and clears the error of an earlier try.
 *
 * @param state - The feed's state.
 * @param kind - What the request does.
 * @returns The state with the request pending, and an empty feed for a reload.
 */
function startedLoad(state: FeedState, kind: LoadKind): FeedState {
  const requestId = state.requestCount + 1
  const pending: PendingRequest = { id: requestId, kind }
  // A reload empties the feed to start over, and a load of older events keeps what is on the page
  return kind === 'reload'
    ? {
        ...state,
        events: [],
        loadedPages: 0,
        incoming: [],
        pending,
        requestCount: requestId,
        error: null,
        focus: null,
        message: 'Loading the feed.',
      }
    : {
        ...state,
        pending,
        requestCount: requestId,
        error: null,
        focus: null,
        message: 'Loading earlier events.',
      }
}

/**
 * Ends a load that went well: puts the first page back for a reload, or adds the next page of older events.
 *
 * @param state - The feed's state, with the request pending.
 * @param kind - What the request did.
 * @returns The state with the events, a message that counts them, and a focus request for the first older row.
 */
function succeededLoad(state: FeedState, kind: LoadKind): FeedState {
  // A reload brings the first page back, with the dots it had
  if (kind === 'reload') {
    return {
      ...state,
      events: FIRST_PAGE,
      loadedPages: 1,
      pending: null,
      message: `Feed loaded: ${countOf(FIRST_PAGE.length, 'event')}.`,
    }
  }
  const page = EARLIER_PAGES[state.loadedPages - 1] ?? []
  const loadedPages = state.loadedPages + 1
  const first = page[0]
  const next = {
    ...state,
    events: [...state.events, ...page],
    loadedPages,
    pending: null,
    focus: first === undefined ? null : { eventId: first.id },
  }
  return {
    ...next,
    message: `Loaded ${countOf(page.length, 'earlier event')}.${isAtStart(next) ? ' This is the start of the history.' : ''}`,
  }
}

/** What the status line says while the feed's first load has failed: the list is gone, so no filter has anything to say. */
const RELOAD_FAILED_MESSAGE =
  'Could not load the feed. Press Try again to ask once more.'

/**
 * Ends a load that failed: keeps what the page holds and names what went wrong.
 *
 * @param state - The feed's state, with the request pending.
 * @param kind - What the request did.
 * @returns The state with the error set, and the demo's failure switched off so that a retry works.
 */
function failedLoad(state: FeedState, kind: LoadKind): FeedState {
  return {
    ...state,
    pending: null,
    failNext: false,
    error: kind,
    message:
      kind === 'reload'
        ? RELOAD_FAILED_MESSAGE
        : 'Could not load earlier events. The events above are still here. Press Try again to ask once more.',
  }
}

/**
 * Makes the pair of new events that arrives next, with ids that no event of the feed has.
 *
 * @param arrivals - How many pairs have arrived before.
 * @returns The two new events, unread.
 */
function arrivedPair(arrivals: number): readonly FeedEvent[] {
  const pair = INCOMING_PAIRS[arrivals % INCOMING_PAIRS.length] ?? []
  return pair.map((event, index) => ({
    ...event,
    id: `n${String(arrivals + 1)}-${String(index + 1)}`,
  }))
}

/**
 * Flips an event between read and unread, and says which way it went.
 *
 * @param state - The feed's state.
 * @param id - The id of the event whose dot was pressed.
 * @returns The state with the event flipped, or the same state for an id that no event has.
 */
function toggledRead(state: FeedState, id: string): FeedState {
  const target = state.events.find((event) => event.id === id)
  // An id that no event has changes nothing
  if (target === undefined) {
    return state
  }
  return {
    ...state,
    events: state.events.map((event) =>
      event.id === id ? { ...event, isUnread: !event.isUnread } : event,
    ),
    focus: null,
    message: `${target.isUnread ? 'Marked as read' : 'Marked as unread'}: ${sentenceOf(target)}.`,
  }
}

/**
 * Ends the request the timer named, as a success or as the failure the demo switch asked for.
 *
 * @param state - The feed's state.
 * @param requestId - The id of the request whose timer ended.
 * @returns The state after the request, or the same state for a timer that is no longer the pending one.
 */
function settled(state: FeedState, requestId: number): FeedState {
  // A timer for a request that is no longer the pending one is ignored
  if (state.pending?.id !== requestId) {
    return state
  }
  return state.failNext
    ? failedLoad(state, state.pending.kind)
    : succeededLoad(state, state.pending.kind)
}

/**
 * Flips the demo switch that makes the next load fail.
 *
 * @param state - The feed's state.
 * @returns The state with the switch flipped and a sentence that says which way it is.
 */
function failureToggled(state: FeedState): FeedState {
  return {
    ...state,
    failNext: !state.failNext,
    focus: null,
    message: state.failNext
      ? 'The next load will work.'
      : 'The next load will fail, so that you can see the error state.',
  }
}

/**
 * Says whether new events may arrive behind the banner now: none wait already, no load is on its way, and the first load
 * did not fail. A failed first load draws its error alone and no list, so a banner over it would show nothing, and its
 * Show would hand the focus to a row that is never drawn: in WebKit on Linux the pressed banner went and left the focus
 * on the page body (#850).
 *
 * The reducer's arrival asks it, and the demo control "Simulate 2 new items" says by it whether it waits.
 *
 * @param state - The feed's state.
 * @returns Whether a pair of new events may arrive.
 *
 * @example
 * ```ts
 * canArrive(initialFeedState()) // => true
 * ```
 */
export function canArrive(state: FeedState): boolean {
  return (
    state.incoming.length === 0 &&
    state.pending === null &&
    state.error !== 'reload'
  )
}

/**
 * Lets two new events arrive behind the banner, unless {@link canArrive} says they may not.
 *
 * @param state - The feed's state.
 * @returns The state with the pair waiting, or the same state when a pair may not arrive now.
 */
function arrived(state: FeedState): FeedState {
  // New events already wait, a load is on its way, or a failed first load has no list to show them in
  if (!canArrive(state)) {
    return state
  }
  return {
    ...state,
    incoming: arrivedPair(state.arrivals),
    arrivals: state.arrivals + 1,
    focus: null,
    message: '2 new items arrived. Press the banner to show them.',
  }
}

/**
 * Puts the waiting events at the top of the feed and sends focus to the first of them.
 *
 * @param state - The feed's state.
 * @returns The state with the events in, or the same state for a banner with nothing behind it.
 */
function newShown(state: FeedState): FeedState {
  const first = state.incoming[0]
  // A banner with nothing behind it changes nothing
  if (first === undefined) {
    return state
  }
  return {
    ...state,
    events: [...state.incoming, ...state.events],
    incoming: [],
    focus: { eventId: first.id },
    message: `Showed ${countOf(state.incoming.length, 'new item')} at the top of the feed.`,
  }
}

/**
 * Applies one action to the feed.
 *
 * The specimen's `useReducer` calls it for every press and for every timer that settles a request. A press that has
 * nothing to do (a load while one is on its way, a second banner) leaves the state as it was.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after, with the sentence the live region says in `message`.
 *
 * @example
 * ```ts
 * feedReducer(initialFeedState(), { type: 'filter', filter: 'files' }).message
 * // => 'Showing 2 of 6 loaded events: file events.'
 * ```
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  // Each kind of action changes the feed its own way
  switch (action.type) {
    case 'filter': {
      const next = { ...state, filter: action.filter, focus: null }
      // A failed first load left no list for the filter to look in: the line goes on saying why (the review of #220, `pr220-vl-101`)
      if (next.error === 'reload') {
        return { ...next, message: RELOAD_FAILED_MESSAGE }
      }
      return { ...next, message: filterMessageOf(next) }
    }
    case 'toggle-read':
      return toggledRead(state, action.id)
    case 'reload':
      // One request at a time
      return state.pending === null ? startedLoad(state, 'reload') : state
    case 'load-earlier':
      // One request at a time, and nothing to ask for at the start of the history
      return state.pending === null && hasEarlier(state)
        ? startedLoad(state, 'earlier')
        : state
    case 'retry':
      // Only a failed load has something to try again
      return state.error === null || state.pending !== null
        ? state
        : startedLoad(state, state.error)
    case 'settle':
      return settled(state, action.requestId)
    case 'toggle-failure':
      return failureToggled(state)
    case 'arrive':
      return arrived(state)
    case 'show-new':
      // The banner waits for a load that is on its way, as the other buttons do
      return state.pending === null ? newShown(state) : state
  }
}
