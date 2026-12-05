/**
 * The rules of a log, with no DOM in them: which lines the log holds, which lines a screen reader is told about when new
 * ones arrive (the new ones, in order, and never the old ones again), when the view stops following the newest line,
 * which of the five named states the log is in, and what a screen reader would say with a log role and with a plain
 * container. The specimen's component draws what these functions return.
 */

/** How the container is marked: with the log role, which is a live region, or as a plain group, which is not. */
export type LogMode = 'log' | 'plain'

/** One line of the made-up build output. */
interface LogLine {
  /** The line's number, which grows by one for each line ever written and is its key. */
  readonly id: number
  /** The line's words. */
  readonly text: string
}

/** One of the five named states of the log, which the page says in words. */
export type LogPhase = 'empty' | 'appending' | 'burst' | 'paused' | 'cleared'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<LogPhase, string>> = {
  empty: 'Empty',
  appending: 'Appending',
  burst: 'Burst',
  paused: 'Paused',
  cleared: 'Cleared',
}

/** How many lines one burst adds. */
export const BURST_SIZE = 5

/** The most lines the log holds: older lines go, as the log role allows, so that the page stays small. */
const MOST_LINES = 40

/** How far from the bottom a scrolled box still counts as at the bottom, in px: a browser rounds its scroll position. */
const AT_BOTTOM_TOLERANCE_PX = 8

/** The name of the log, which a screen reader says first. */
export const LOG_NAME = 'Packing run output'

/** The words of the made-up lines, in the order they repeat. `{n}` is the crate's number. */
const LINE_TEMPLATES: readonly string[] = [
  'Sorting crate {n}: twelve lanterns',
  'Sealing crate {n} with blue tape',
  'Weighing crate {n}: 8.4 kg',
  'Labelling crate {n} for Pier 3',
  'Loading crate {n} onto the cart',
  'Cart {n} left the dock',
]

/** Everything the log's rules know. */
export interface LogState {
  /** How the container is marked. */
  readonly mode: LogMode
  /** The lines the log holds, oldest first. */
  readonly lines: readonly LogLine[]
  /** The number of the next line to write. */
  readonly nextId: number
  /** The lines the last press added: the new lines of a live region, the only ones it tells a screen reader about. */
  readonly latest: readonly LogLine[]
  /** Whether the view follows the newest line; it stops when the reader scrolls up. */
  readonly isFollowing: boolean
  /** How many lines arrived while the view was not following. */
  readonly unseen: number
  /** Whether the log was emptied by Clear, as against never having had a line. */
  readonly wasCleared: boolean
  /** The sentence that says what the last press did. */
  readonly message: string
}

/** What can happen to the log. */
export type LogAction =
  | { readonly type: 'append'; readonly count: number }
  | { readonly type: 'clear' }
  | { readonly type: 'mode'; readonly mode: LogMode }
  | { readonly type: 'scrolled'; readonly isAtBottom: boolean }
  | { readonly type: 'jump' }

/** What a screen reader says, as the report draws it. */
interface Announcement {
  /** The first line: who speaks and when. */
  readonly headline: string
  /** The lines read aloud, in order; none where nothing is read. */
  readonly spoken: readonly string[]
  /** The line under them: what is not read, or why. */
  readonly note: string
}

/** What the page holds about the container at one moment. */
export interface LogReport {
  /** The container's role. */
  readonly role: string
  /** The container's `aria-live`, as written or implied. */
  readonly live: string
  /** The container's `aria-atomic`, as written or implied. */
  readonly atomic: string
  /** What a screen reader says. */
  readonly announcement: Announcement
}

/**
 * Builds the state the log starts in: no lines, the role of a log, the view following.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialLogState().lines.length // => 0
 * ```
 */
export function initialLogState(): LogState {
  return {
    mode: 'log',
    lines: [],
    nextId: 1,
    latest: [],
    isFollowing: true,
    unseen: 0,
    wasCleared: false,
    message: 'The log is empty. Add a line, or a burst of five.',
  }
}

/**
 * Writes one made-up line.
 *
 * @param id - The line's number, from 1.
 * @returns The line.
 *
 * @example
 * ```ts
 * lineOf(2) // => { id: 2, text: 'Sealing crate 2 with blue tape' }
 * ```
 */
export function lineOf(id: number): LogLine {
  const template = LINE_TEMPLATES[(id - 1) % LINE_TEMPLATES.length] ?? ''
  return { id, text: template.replace('{n}', String(id)) }
}

/**
 * Names the state the log is in: without lines, Empty or Cleared; with lines, Paused while the view does not follow, else
 * by what the last press added, one line or a burst.
 *
 * The status panel and the key read it on every render.
 *
 * @param state - The log's state.
 * @returns One of the five named states.
 *
 * @example
 * ```ts
 * phaseOf(initialLogState()) // => 'empty'
 * ```
 */
export function phaseOf(state: LogState): LogPhase {
  // Without lines the log is Empty, or Cleared after a Clear
  if (state.lines.length === 0) {
    return state.wasCleared ? 'cleared' : 'empty'
  }
  // A view the reader scrolled up is Paused
  if (!state.isFollowing) {
    return 'paused'
  }
  return state.latest.length > 1 ? 'burst' : 'appending'
}

/**
 * Handles lines added: they join the log, the oldest go when the log is full, and the lines that arrive while the view is
 * paused are counted so that the reader can jump to them.
 *
 * @param state - The state before.
 * @param count - How many lines to add.
 * @returns The state after.
 */
function appendLines(state: LogState, count: number): LogState {
  const added = Array.from({ length: count }, (_, offset) =>
    lineOf(state.nextId + offset),
  )
  const unseen = state.isFollowing ? 0 : state.unseen + count
  return {
    ...state,
    lines: [...state.lines, ...added].slice(-MOST_LINES),
    nextId: state.nextId + count,
    latest: added,
    unseen,
    message:
      count === 1
        ? `Added line ${String(state.nextId)}.`
        : `Added ${String(count)} lines at once, ${String(state.nextId)} to ${String(state.nextId + count - 1)}.`,
  }
}

/**
 * The reducer of the log: what each press and each scroll does to its state.
 *
 * `useReducer` runs it for every action the component dispatches.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * logReducer(initialLogState(), { type: 'append', count: 1 }).lines.length // => 1
 * ```
 */
export function logReducer(state: LogState, action: LogAction): LogState {
  // One answer for each kind of action
  switch (action.type) {
    case 'append':
      return appendLines(state, action.count)
    case 'clear':
      return {
        ...state,
        lines: [],
        nextId: 1,
        latest: [],
        isFollowing: true,
        unseen: 0,
        wasCleared: true,
        message: 'Cleared every line. Taking lines away is not announced.',
      }
    case 'mode':
      return {
        ...state,
        mode: action.mode,
        latest: [],
        message:
          action.mode === 'log'
            ? 'The container has the log role again: new lines are announced.'
            : 'The container is a plain group: nothing that arrives is announced.',
      }
    case 'scrolled':
      // A view at the bottom follows again; a view above the bottom stops following
      return state.isFollowing === action.isAtBottom
        ? state
        : {
            ...state,
            isFollowing: action.isAtBottom,
            unseen: action.isAtBottom ? 0 : state.unseen,
            message: action.isAtBottom
              ? 'The view is at the newest line, so it follows new lines again.'
              : 'The reader scrolled up, so the view stops following new lines.',
          }
    case 'jump':
      return {
        ...state,
        isFollowing: true,
        unseen: 0,
        message: 'Jumped to the newest line. The view follows again.',
      }
  }
}

/**
 * Writes what a screen reader says: with the log role, the new lines in order when the reader is idle, and never the old
 * lines again; with a plain container, nothing.
 *
 * @param state - The log's state.
 * @returns The announcement.
 */
function announcementOf(state: LogState): Announcement {
  // A plain container is no live region: lines that arrive are on the page and nobody is told
  if (state.mode === 'plain') {
    return {
      headline: 'Nothing is read.',
      spoken: [],
      note: 'The lines arrive on the page, but a screen reader user is not told. They would have to go and look.',
    }
  }
  // Nothing new since the last press: a log with no lines, or one just taken up again
  if (state.latest.length === 0) {
    return {
      headline: `${LOG_NAME}. Log.`,
      spoken: [],
      note:
        state.lines.length === 0
          ? 'No lines yet. Taking lines away, as Clear does, is not read.'
          : 'Nothing new to read.',
    }
  }
  const oldCount = state.lines.length - state.latest.length
  // A reader who scrolled up still hears the new lines: scrolling changes the screen, not the announcement
  const pausedNote = state.isFollowing
    ? ''
    : ' Scrolling up changes what is on screen, not what is announced.'
  return {
    headline:
      state.latest.length === 1
        ? 'Read aloud when the reader is idle (polite):'
        : `Read aloud when the reader is idle (polite), ${String(state.latest.length)} lines in order:`,
    spoken: state.latest.map((line) => line.text),
    note: `${
      oldCount > 0
        ? `Not read again: the ${String(oldCount)} older ${oldCount === 1 ? 'line' : 'lines'} already there.`
        : 'These are the first lines, so there are no older lines to skip.'
    }${pausedNote}`,
  }
}

/**
 * Says what the page and a screen reader hold about the container now: its role, its `aria-live` and `aria-atomic` as
 * written or implied, and the words a screen reader says. A real screen reader's words differ from one program to
 * another; this is the shape they share.
 *
 * The report panel draws it, and the component sets the role from the same state.
 *
 * @param state - The log's state.
 * @returns The report.
 *
 * @example
 * ```ts
 * reportOf(initialLogState()).live // => 'polite (implied by the log role)'
 * ```
 */
export function reportOf(state: LogState): LogReport {
  const isLog = state.mode === 'log'
  return {
    role: isLog ? 'log' : 'group',
    live: isLog ? 'polite (implied by the log role)' : '(not set)',
    atomic: isLog ? 'false (implied: only what changed)' : '(not set)',
    announcement: announcementOf(state),
  }
}

/**
 * Tells whether a scrollable box is at its bottom, within a few pixels, which is where a view that follows new lines
 * stays.
 *
 * The component asks it on every scroll of the log.
 *
 * @param box - The box's scroll position and sizes: how far it is scrolled, its whole height and its visible height.
 * @returns Whether the visible part reaches the end of the content.
 *
 * @example
 * ```ts
 * isAtBottom({ scrollTop: 100, scrollHeight: 400, clientHeight: 300 }) // => true
 * ```
 */
export function isAtBottom(box: {
  readonly scrollTop: number
  readonly scrollHeight: number
  readonly clientHeight: number
}): boolean {
  return (
    box.scrollHeight - box.scrollTop - box.clientHeight <=
    AT_BOTTOM_TOLERANCE_PX
  )
}
