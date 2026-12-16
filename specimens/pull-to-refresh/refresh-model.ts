/**
 * The model of the pull to refresh specimen: a list of made-up workshop notices that a finger, a mouse or the Refresh
 * button refreshes. One reducer holds the gesture and the refresh, so that the pull, the button and the timer can only
 * move the list through the phases a reader sees named under it.
 */

/** How far the list must be pulled, in px of its own travel, before a release refreshes it. */
export const THRESHOLD_PX = 72

/** The farthest the list travels down, however far the finger goes. */
const MAX_PULL_PX = 120

/** The share of the finger's travel that the list follows: the pull resists, as the top edge of a list does. */
const RESISTANCE = 0.5

/** How long a refresh takes, as a request to a server would. */
export const REFRESH_MS = 1200

/**
 * Where the list stands: at rest, followed by a pull short of the threshold, past it and waiting for the release, asking
 * for new notices, or back at rest after a refresh that brought some, none, or failed.
 */
type RefreshPhase =
  | 'resting'
  | 'pulling'
  | 'armed'
  | 'refreshing'
  | 'refreshed'
  | 'nothing-new'
  | 'failed'

/** One made-up notice of the workshop's board. */
interface Notice {
  readonly id: string
  readonly title: string
  /** Who posted it: a team of the workshop, never a person. */
  readonly from: string
  /** When it was posted, as the board writes it. */
  readonly when: string
}

/** Everything the specimen shows. */
export interface RefreshState {
  readonly phase: RefreshPhase
  /** How far the list stands below its place, in px: follows the finger, holds the threshold while refreshing. */
  readonly pull: number
  /** The notices, newest first. */
  readonly notices: readonly Notice[]
  /** The ids of the notices the last refresh brought, which the list marks New in words. */
  readonly newIds: readonly string[]
  /** Which batch of {@link LATER_BATCHES} the next refresh brings. */
  readonly nextBatch: number
  /** Whether the next refresh fails: a demo switch, no part of the pattern. */
  readonly failNext: boolean
  /** What the live region says after a refresh starts or ends. */
  readonly announcement: string
}

/** What can happen to the list. */
export type RefreshAction =
  | {
      /** The finger or the mouse moved, `distance` px below where the pull started (negative above it). */
      readonly type: 'pull'
      readonly distance: number
    }
  | { readonly type: 'release' }
  | { readonly type: 'cancel' }
  | { readonly type: 'refresh' }
  | { readonly type: 'settle' }
  | { readonly type: 'toggle-failure' }
  | { readonly type: 'restart' }

/** The notices on the board when the specimen opens. */
const FIRST_NOTICES: readonly Notice[] = [
  {
    id: 'n8',
    title: 'Saw bench booked for Thursday evening',
    from: 'Wood room',
    when: '09:40',
  },
  {
    id: 'n7',
    title: 'New tin of wood glue in cupboard B',
    from: 'Stores',
    when: '09:12',
  },
  {
    id: 'n6',
    title: 'Kiln firing moved to Saturday',
    from: 'Clay room',
    when: 'Yesterday',
  },
  {
    id: 'n5',
    title: 'Lost: a blue tape measure near the lathe',
    from: 'Front desk',
    when: 'Yesterday',
  },
  {
    id: 'n4',
    title: 'Sharpening session for chisels, all welcome',
    from: 'Wood room',
    when: 'Monday',
  },
  {
    id: 'n3',
    title: 'Dust extractor filter replaced',
    from: 'Upkeep',
    when: 'Monday',
  },
  {
    id: 'n2',
    title: 'Spare offcuts free to take from the rack',
    from: 'Stores',
    when: 'Sunday',
  },
  {
    id: 'n1',
    title: 'Door code changes at the end of the month',
    from: 'Front desk',
    when: 'Saturday',
  },
]

/** What each refresh brings in turn: three notices, then two, then nothing new for every refresh after. */
const LATER_BATCHES: readonly (readonly Notice[])[] = [
  [
    {
      id: 'n11',
      title: 'Glaze test tiles are out of the kiln',
      from: 'Clay room',
      when: 'Now',
    },
    {
      id: 'n10',
      title: 'Band saw blade changed, ask before use',
      from: 'Upkeep',
      when: 'Now',
    },
    {
      id: 'n9',
      title: 'Free parking behind the hall this weekend',
      from: 'Front desk',
      when: 'Now',
    },
  ],
  [
    {
      id: 'n13',
      title: 'Clamps returned to the wall rack',
      from: 'Wood room',
      when: 'Now',
    },
    {
      id: 'n12',
      title: 'Sandpaper restocked, all grits',
      from: 'Stores',
      when: 'Now',
    },
  ],
]

/** The name of each phase, as the status panel and the key show it. */
const PHASE_NAMES: Readonly<Record<RefreshPhase, string>> = {
  resting: 'Resting',
  pulling: 'Pulling',
  armed: 'Ready to release',
  refreshing: 'Refreshing',
  refreshed: 'Refreshed',
  'nothing-new': 'Nothing new',
  failed: 'Failed',
}

/** What the indicator above the list says in each phase of a pull; nothing at rest. */
const INDICATOR_WORDS: Readonly<Record<RefreshPhase, string>> = {
  resting: '',
  pulling: 'Pull down to refresh',
  armed: 'Release to refresh',
  refreshing: 'Refreshing…',
  refreshed: '',
  'nothing-new': '',
  failed: '',
}

/** What the live region says as a refresh starts. */
const REFRESHING_ANNOUNCEMENT = 'Refreshing the notices.'

/**
 * Makes the state the specimen opens in, and the one Start over returns to.
 *
 * Called by `useReducer` in the specimen, and by the reducer on `restart`.
 *
 * @returns The board with its first notices, at rest.
 *
 * @example
 * ```ts
 * initialRefreshState().phase // => 'resting'
 * ```
 */
export function initialRefreshState(): RefreshState {
  return {
    phase: 'resting',
    pull: 0,
    notices: FIRST_NOTICES,
    newIds: [],
    nextBatch: 0,
    failNext: false,
    announcement: '',
  }
}

/**
 * Turns the finger's travel into the list's: half of it, from no travel up to {@link MAX_PULL_PX}, so that the list
 * resists the pull and never leaves the window.
 *
 * Called by the reducer on each `pull`.
 *
 * @param distance - How far the finger is below where the pull started, in px.
 * @returns How far the list stands below its place, in px.
 *
 * @example
 * ```ts
 * listTravelOf(100) // => 50
 * listTravelOf(-20) // => 0
 * ```
 */
export function listTravelOf(distance: number): number {
  return Math.min(MAX_PULL_PX, Math.max(0, distance * RESISTANCE))
}

/**
 * Names the phase as the status panel shows it.
 *
 * Called by the specimen's status panel.
 *
 * @param phase - The phase.
 * @returns Its name.
 *
 * @example
 * ```ts
 * phaseNameOf('armed') // => 'Ready to release'
 * ```
 */
export function phaseNameOf(phase: RefreshPhase): string {
  return PHASE_NAMES[phase]
}

/**
 * Says what the indicator above the list says in a phase.
 *
 * Called by the specimen's indicator.
 *
 * @param phase - The phase.
 * @returns The words, empty at rest.
 *
 * @example
 * ```ts
 * indicatorWordsOf('pulling') // => 'Pull down to refresh'
 * ```
 */
export function indicatorWordsOf(phase: RefreshPhase): string {
  return INDICATOR_WORDS[phase]
}

/**
 * Starts a refresh: the list holds at the threshold while the request is on its way.
 *
 * @param state - The state before.
 * @returns The refreshing state.
 */
function startRefresh(state: RefreshState): RefreshState {
  return {
    ...state,
    phase: 'refreshing',
    pull: THRESHOLD_PX,
    announcement: REFRESHING_ANNOUNCEMENT,
  }
}

/**
 * Ends a refresh: it failed (the demo switch asked for it), brought the next batch, or found nothing new. The switch asks
 * for the next refresh alone to fail, so the failure turns it off and Try again succeeds (`v1-vl-107`).
 *
 * @param state - The refreshing state.
 * @returns The state at rest with its outcome.
 */
function settleRefresh(state: RefreshState): RefreshState {
  // A refresh asked to fail keeps the notices as they were, says so and turns the switch off
  if (state.failNext) {
    return {
      ...state,
      phase: 'failed',
      pull: 0,
      failNext: false,
      newIds: [],
      announcement:
        'The refresh failed. The notices below are as they were. Try again.',
    }
  }
  const batch = LATER_BATCHES[state.nextBatch] ?? []
  // No batch left: the board is up to date
  if (batch.length === 0) {
    return {
      ...state,
      phase: 'nothing-new',
      pull: 0,
      newIds: [],
      announcement: 'No new notices since the last refresh.',
    }
  }
  return {
    ...state,
    phase: 'refreshed',
    pull: 0,
    notices: [...batch, ...state.notices],
    newIds: batch.map((notice) => notice.id),
    nextBatch: state.nextBatch + 1,
    announcement: `${String(batch.length)} new ${batch.length === 1 ? 'notice' : 'notices'} at the top.`,
  }
}

/**
 * Moves the list with the finger: no travel puts it back at rest, travel short of the threshold is a pull, and travel
 * past it waits for the release.
 *
 * @param state - The state before.
 * @param distance - How far the finger is below where the pull started.
 * @returns The state during the pull.
 */
function followPull(state: RefreshState, distance: number): RefreshState {
  const pull = listTravelOf(distance)
  // A finger back at its start, or above it, leaves the list where it rests
  if (pull === 0) {
    return { ...state, phase: 'resting', pull: 0 }
  }
  return { ...state, phase: pull >= THRESHOLD_PX ? 'armed' : 'pulling', pull }
}

/**
 * Moves the board from one state to the next. A pull or a press during a refresh changes nothing, a release past the
 * threshold refreshes, and a release short of it, or a gesture the browser takes back, springs the list back.
 *
 * Called by `useReducer` in the specimen, for the pointer's events, the Refresh and Try again buttons, the timer of a
 * refresh and the demo controls.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * refreshReducer(initialRefreshState(), { type: 'refresh' }).phase // => 'refreshing'
 * ```
 */
export function refreshReducer(
  state: RefreshState,
  action: RefreshAction,
): RefreshState {
  // Each kind of action moves the board its own way
  switch (action.type) {
    case 'pull':
      // A refresh on its way holds the list where it is
      return state.phase === 'refreshing'
        ? state
        : followPull(state, action.distance)
    case 'release':
      // Past the threshold the release refreshes; short of it the list springs back
      if (state.phase === 'armed') {
        return startRefresh(state)
      }
      return state.phase === 'pulling'
        ? { ...state, phase: 'resting', pull: 0 }
        : state
    case 'cancel':
      // The browser took the gesture back: the list springs back unrefreshed
      return state.phase === 'pulling' || state.phase === 'armed'
        ? { ...state, phase: 'resting', pull: 0 }
        : state
    case 'refresh':
      // A second press while the first refresh runs asks for nothing more
      return state.phase === 'refreshing' ? state : startRefresh(state)
    case 'settle':
      // Only a refresh on its way has anything to settle
      return state.phase === 'refreshing' ? settleRefresh(state) : state
    case 'toggle-failure':
      return { ...state, failNext: !state.failNext }
    case 'restart':
      return initialRefreshState()
  }
}
