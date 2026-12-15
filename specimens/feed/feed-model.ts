import { countWords } from '../../lib/count-words.ts'

/**
 * The rules of a feed, with no DOM in them: which articles are loaded, what `aria-setsize` says while more can load and
 * once the feed has ended, what each key does inside the feed, which of the five named states the feed is in and what a
 * screen reader would say. The specimen's component draws what these functions return.
 */

/** One article of the made-up bulletin. */
export interface Article {
  /** The article's id, unique in the feed. */
  readonly id: string
  /** The article's title. */
  readonly title: string
  /** The article's first lines. */
  readonly summary: string
}

/** The whole bulletin, in the order it loads. Every title and every line is made up for this page. */
export const ARTICLES: readonly Article[] = [
  {
    id: 'ferry-times',
    title: 'Ferry timetable changes from Monday',
    summary: 'The 7:40 sailing leaves at 7:55 while the east pier is repaired.',
  },
  {
    id: 'tide-pools',
    title: 'Tide pool walk this Saturday',
    summary: 'Meet at the lighthouse steps at nine. Bring boots, not sandals.',
  },
  {
    id: 'lanterns',
    title: 'Lantern workshop needs two more helpers',
    summary:
      'An hour of gluing paper on Thursday evening, with tea afterwards.',
  },
  {
    id: 'bike-racks',
    title: 'New bike racks by the fish market',
    summary:
      'Twelve racks stand where the old bench was. Locks are not provided.',
  },
  {
    id: 'thermos',
    title: 'Lost: a green thermos near Pier 3',
    summary:
      'It has a dented lid and a sticker of a puffin. Ask at the harbour desk.',
  },
  {
    id: 'library-hours',
    title: 'Library opens an hour longer all winter',
    summary: 'Doors now close at seven. The reading room stays warm.',
  },
  {
    id: 'seal',
    title: 'A seal was seen off the north breakwater',
    summary: 'It stayed for about ten minutes and left before the ferry came.',
  },
  {
    id: 'stall-draw',
    title: 'Spring market stall draw',
    summary: 'Names go into the jar on the last Friday of the month.',
  },
  {
    id: 'fog-horn',
    title: 'Fog horn test on Thursday',
    summary: 'Three long blasts at noon. It is only a test.',
  },
  {
    id: 'sailing-club',
    title: 'Sailing club open evening',
    summary: 'Come and see the boats. Nobody has to get wet.',
  },
]

/** How many articles the feed starts with. */
const FIRST_BATCH = 4

/** How many articles one load adds. */
const BATCH_SIZE = 3

/** How long a load takes, in ms. */
export const LOAD_MS = 900

/** The name of the feed, which a screen reader says first. */
export const FEED_NAME = 'Harbour notes'

/** One of the five named states of the feed, which the page says in words. */
export type FeedPhase = 'idle' | 'article-focused' | 'loading' | 'end' | 'error'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<FeedPhase, string>> = {
  idle: 'Idle',
  'article-focused': 'Article focused',
  loading: 'Loading more',
  end: 'End of feed',
  error: 'Error loading',
}

/** Everything the feed's rules know. */
export interface FeedState {
  /** How many articles are in the feed. */
  readonly loaded: number
  /** Whether a load is on its way: the feed is busy. */
  readonly isLoading: boolean
  /** Whether the last load failed, so that Retry is offered. */
  readonly hasFailed: boolean
  /** Whether the next load is made to fail, which the check box above the feed sets. */
  readonly failNext: boolean
  /** The place of the article that holds the focus, from 0; `null` while none does. */
  readonly focusedIndex: number | null
  /** The place of an article the page is asked to give the focus to, from 0; `null` for none. */
  readonly focusRequest: number | null
  /** Whether the load that is on its way was started by Page Down on the last article, so that the focus follows it. */
  readonly isFocusFollowing: boolean
  /** The sentence that says what the last key or press did. */
  readonly message: string
}

/** What can happen to the feed. */
export type FeedAction =
  | { readonly type: 'load'; readonly isFocusFollowing: boolean }
  | { readonly type: 'load-finished' }
  | { readonly type: 'focus-request'; readonly index: number }
  | { readonly type: 'focused'; readonly index: number }
  | { readonly type: 'blurred' }
  | { readonly type: 'note'; readonly message: string }
  | { readonly type: 'leave'; readonly direction: 'before' | 'after' }
  | { readonly type: 'toggle-fail' }
  | { readonly type: 'start-over' }

/** What the page holds about the feed at one moment. */
export interface FeedReport {
  /** The value of `aria-busy` on the feed. */
  readonly isBusy: boolean
  /** The value of `aria-setsize` on every article: -1 while more can load, else how many there are. */
  readonly setSize: number
  /** How many articles are in the DOM. */
  readonly loaded: number
  /** The `aria-posinset` of the focused article, `null` while none holds the focus. */
  readonly focusedPosition: number | null
  /** What a screen reader says, written out. */
  readonly announcement: string
}

/**
 * Builds the state the feed starts in: the first articles, nothing busy, nothing focused.
 *
 * The specimen's reducer starts from it, and Start over returns to it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFeedState().loaded // => 4
 * ```
 */
export function initialFeedState(): FeedState {
  return {
    loaded: FIRST_BATCH,
    isLoading: false,
    hasFailed: false,
    failNext: false,
    focusedIndex: null,
    focusRequest: null,
    isFocusFollowing: false,
    message:
      'Press Tab to reach an article, then Page Down to move through the feed.',
  }
}

/**
 * Tells whether the bulletin has more articles to load.
 *
 * @param state - The feed's state.
 * @returns Whether `loaded` is below the number of articles.
 *
 * @example
 * ```ts
 * hasMore(initialFeedState()) // => true
 * ```
 */
export function hasMore(state: FeedState): boolean {
  return state.loaded < ARTICLES.length
}

/**
 * Gives the `aria-setsize` every article carries. While more can load the total is not known, and the feed says -1; once
 * it has ended the total is known, and it is the number of articles.
 *
 * The component sets it on each article, and the report shows it.
 *
 * @param state - The feed's state.
 * @returns -1, or the number of articles.
 *
 * @example
 * ```ts
 * setSizeOf(initialFeedState()) // => -1
 * ```
 */
export function setSizeOf(state: FeedState): number {
  return hasMore(state) ? -1 : state.loaded
}

/**
 * Names the state the feed is in. A failed load comes first, then a load on its way, then the end of the feed, then a
 * focused article.
 *
 * The status panel and the key read it on every render.
 *
 * @param state - The feed's state.
 * @returns One of the five named states.
 *
 * @example
 * ```ts
 * phaseOf(initialFeedState()) // => 'idle'
 * ```
 */
export function phaseOf(state: FeedState): FeedPhase {
  // A failed load comes first
  if (state.hasFailed) {
    return 'error'
  }
  // Then a load that is on its way
  if (state.isLoading) {
    return 'loading'
  }
  // Then the end of the feed
  if (!hasMore(state)) {
    return 'end'
  }
  return state.focusedIndex === null ? 'idle' : 'article-focused'
}

/**
 * Turns a key pressed on an article into what it does to the feed, or says that it does nothing there so that the
 * browser keeps the key. Page Down and Page Up move between articles, and Control+End and Control+Home leave the feed
 * for the first control after it and before it.
 *
 * Page Down on the last article starts a load when more can load, and the focus follows once the articles arrive.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param isControl - Whether Control is held.
 * @param index - The place of the article that holds the focus, from 0.
 * @param state - The feed's state.
 * @returns The action, or `null` for a key the feed leaves to the browser.
 *
 * @example
 * ```ts
 * actionForKey('PageDown', false, 0, initialFeedState()) // => { type: 'focus-request', index: 1 }
 * ```
 */
export function actionForKey(
  key: string,
  isControl: boolean,
  index: number,
  state: FeedState,
): FeedAction | null {
  // Control+End leaves the feed for the first control after it
  if (isControl && key === 'End') {
    return { type: 'leave', direction: 'after' }
  }
  // Control+Home leaves the feed for the first control before it
  if (isControl && key === 'Home') {
    return { type: 'leave', direction: 'before' }
  }
  // Any other key held with Control belongs to the browser
  if (isControl) {
    return null
  }
  // Page Down moves to the next article, or loads more from the last one
  if (key === 'PageDown') {
    return pageDownAction(index, state)
  }
  // Page Up moves to the previous article
  if (key === 'PageUp') {
    return index > 0
      ? { type: 'focus-request', index: index - 1 }
      : {
          type: 'note',
          message:
            'This is the first article, so Page Up stays here. Control+Home leaves the feed upward.',
        }
  }
  return null
}

/**
 * Says what Page Down does on an article: the next article, a load on the last one, or a sentence where there is nowhere
 * to go.
 *
 * @param index - The place of the article that holds the focus, from 0.
 * @param state - The feed's state.
 * @returns The action.
 */
function pageDownAction(index: number, state: FeedState): FeedAction {
  // Another article is loaded: the focus goes to it
  if (index < state.loaded - 1) {
    return { type: 'focus-request', index: index + 1 }
  }
  // The last article, and more can load: ask for them, and the focus follows
  if (hasMore(state) && !state.isLoading && !state.hasFailed) {
    return { type: 'load', isFocusFollowing: true }
  }
  return { type: 'note', message: stuckMessage(state) }
}

/**
 * Says why Page Down on the last article has nowhere to go: the feed has ended, the last load failed, or the next
 * articles have not arrived.
 *
 * @param state - The feed's state.
 * @returns The sentence.
 */
function stuckMessage(state: FeedState): string {
  // A feed that has ended has no articles left to wait for
  if (!hasMore(state)) {
    return 'This is the last article, so Page Down stays here. Control+End leaves the feed.'
  }
  return state.hasFailed
    ? 'The last load failed. Press Retry, then Page Down.'
    : 'The feed is still busy. Page Down moves on when the articles arrive.'
}

/**
 * Handles a load asked for, by a button or by Page Down on the last article: the feed turns busy.
 *
 * @param state - The state before.
 * @param isFocusFollowing - Whether the focus follows the new articles.
 * @returns The state after.
 */
function startLoad(state: FeedState, isFocusFollowing: boolean): FeedState {
  // A load that is on its way, or nothing left to load, asks for nothing
  if (state.isLoading || !hasMore(state)) {
    return state
  }
  return {
    ...state,
    isLoading: true,
    hasFailed: false,
    isFocusFollowing,
    message: 'Loading more articles. aria-busy is true until they are in.',
  }
}

/**
 * Handles the end of a load: the articles come in, or the load fails once when the check box asked for it.
 *
 * @param state - The state before.
 * @returns The state after.
 */
function finishLoad(state: FeedState): FeedState {
  // The check box made this load fail: it fails once, so that Retry can succeed
  if (state.failNext) {
    return {
      ...state,
      isLoading: false,
      hasFailed: true,
      failNext: false,
      isFocusFollowing: false,
      message:
        'The load failed. The articles already read are untouched, and Retry is offered.',
    }
  }
  const loaded = Math.min(ARTICLES.length, state.loaded + BATCH_SIZE)
  const added = loaded - state.loaded
  const isEnd = loaded >= ARTICLES.length
  return {
    ...state,
    loaded,
    isLoading: false,
    hasFailed: false,
    focusRequest: state.isFocusFollowing ? state.loaded : state.focusRequest,
    isFocusFollowing: false,
    message: `${String(added)} more ${added === 1 ? 'article' : 'articles'} loaded. ${isEnd ? `The feed has ended, so aria-setsize is now ${String(loaded)}.` : 'aria-busy is false again.'}`,
  }
}

/**
 * The reducer of the feed: what each key, each press and each load does to its state.
 *
 * `useReducer` runs it for every action the component dispatches.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * feedReducer(initialFeedState(), { type: 'load', isFocusFollowing: false }).isLoading // => true
 * ```
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  // One answer for each kind of action
  switch (action.type) {
    case 'load':
      return startLoad(state, action.isFocusFollowing)
    case 'load-finished':
      return finishLoad(state)
    case 'focus-request':
      return { ...state, focusRequest: action.index }
    case 'focused':
      return { ...state, focusedIndex: action.index, focusRequest: null }
    case 'blurred':
      return { ...state, focusedIndex: null }
    case 'note':
      return { ...state, message: action.message }
    case 'leave':
      return {
        ...state,
        message:
          action.direction === 'after'
            ? 'Control+End moved the focus to the first control after the feed.'
            : 'Control+Home moved the focus to the first control before the feed.',
      }
    case 'toggle-fail':
      return { ...state, failNext: !state.failNext }
    case 'start-over':
      return {
        ...initialFeedState(),
        failNext: state.failNext,
        message: 'The feed starts over with four articles.',
      }
  }
}

/**
 * Says what the page and a screen reader hold about the feed now: whether it is busy, what `aria-setsize` says, which
 * article has the focus, and the words a screen reader says, written out. A real screen reader's words differ from one
 * program to another; this is the shape they share.
 *
 * The report panel draws it, and the component sets `aria-busy` and `aria-setsize` from the same values.
 *
 * @param state - The feed's state.
 * @returns The report.
 *
 * @example
 * ```ts
 * reportOf({ ...initialFeedState(), focusedIndex: 2 }).announcement // => 'Lantern workshop needs two more helpers. Article 3. The total is not known.'
 * ```
 */
export function reportOf(state: FeedState): FeedReport {
  const setSize = setSizeOf(state)
  const focused =
    state.focusedIndex === null ? undefined : ARTICLES[state.focusedIndex]
  return {
    isBusy: state.isLoading,
    setSize,
    loaded: state.loaded,
    focusedPosition:
      state.focusedIndex === null ? null : state.focusedIndex + 1,
    announcement: announcementOf(state, focused?.title, setSize),
  }
}

/**
 * Writes what a screen reader says: the alert of a failed load, the silence of a busy feed, the focused article with its
 * place, or the feed itself.
 *
 * @param state - The feed's state.
 * @param title - The focused article's title, `undefined` while none holds the focus.
 * @param setSize - What `aria-setsize` says.
 * @returns The words.
 */
function announcementOf(
  state: FeedState,
  title: string | undefined,
  setSize: number,
): string {
  // A failed load is told as an alert
  if (state.hasFailed) {
    return 'Alert: Could not load more articles.'
  }
  // A busy feed is silent until it is done
  if (state.isLoading) {
    return 'The feed is busy, so nothing new is read until aria-busy is false again.'
  }
  // A focused article is the news: its title, its kind and its place in the feed
  if (title !== undefined && state.focusedIndex !== null) {
    const place = state.focusedIndex + 1
    return setSize === -1
      ? `${title}. Article ${String(place)}. The total is not known.`
      : `${title}. Article ${String(place)} of ${String(setSize)}.`
  }
  const ended = setSize === -1 ? 'More can load.' : 'The feed has ended.'
  return `${FEED_NAME}. Feed. ${countWords(state.loaded, 'article', 'articles')} loaded. ${ended}`
}
