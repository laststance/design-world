import { countWords } from '../../lib/count-words.ts'

/**
 * The rules of a results region that loads in chunks, with no DOM and no clock in them: which rows have arrived, whether
 * the region is marked busy, what a screen reader says about the region in each way of marking it (a row at a time, once
 * when it is finished, or never because the flag was never taken down), and which of the four named states the page is
 * in. The specimen's component draws what these functions return and owns the timer.
 */

/** How the region is marked while it loads. */
export type Marking = 'none' | 'cleared' | 'stuck'

/** How the made-up request ends. */
export type Outcome = 'succeeds' | 'fails'

/** Where the load is. */
export type LoadPhase = 'idle' | 'loading' | 'done' | 'failed'

/** One of the four named states of the page. */
type BusyState = 'idle' | 'busy' | 'done' | 'stuck'

/** The name of each state, as the page shows it. */
export const STATE_NAMES: Readonly<Record<BusyState, string>> = {
  idle: 'Not busy',
  busy: 'Busy',
  done: 'Done',
  stuck: 'Stuck busy',
}

/** The words of the made-up rows, in the order they arrive. */
export const ROWS: readonly string[] = [
  'Harbour tour',
  'Lantern workshop',
  'Rope knots class',
  'Night market walk',
  'Tea tasting',
]

/** How many rows arrive before a failing request gives up. */
const ROWS_BEFORE_FAILURE = 3

/** How long a made-up chunk takes to arrive, in ms. */
export const ROW_DELAY_MS = 500

/** The sentence a failed request puts in the region. */
export const FAILURE_LINE = 'Could not load the rest of the results.'

/** Everything the page's rules know. */
export interface BusyModel {
  /** How the region is marked. */
  readonly marking: Marking
  /** How the request ends. */
  readonly outcome: Outcome
  /** Where the load is. */
  readonly phase: LoadPhase
  /** How many rows have arrived. */
  readonly arrived: number
  /** What a screen reader has said since the load began, in order. */
  readonly spoken: readonly string[]
}

/** What can happen to the page. */
export type BusyAction =
  | { readonly type: 'load' }
  | { readonly type: 'row' }
  | { readonly type: 'finish' }
  | { readonly type: 'marking'; readonly marking: Marking }
  | { readonly type: 'outcome'; readonly outcome: Outcome }

/**
 * Builds the state the page starts in: nothing loaded, the flag set and cleared properly, the request succeeding.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialBusyModel().phase // => 'idle'
 * ```
 */
export function initialBusyModel(): BusyModel {
  return {
    marking: 'cleared',
    outcome: 'succeeds',
    phase: 'idle',
    arrived: 0,
    spoken: [],
  }
}

/**
 * Tells whether the region carries `aria-busy="true"` right now: while it loads, when the flag is used, and for good
 * when the flag is never taken down.
 *
 * The component writes the attribute from it.
 *
 * @param model - The state.
 * @returns Whether the region is marked busy.
 *
 * @example
 * ```ts
 * isRegionBusy({ ...initialBusyModel(), phase: 'loading' }) // => true
 * ```
 */
export function isRegionBusy(model: BusyModel): boolean {
  // A page that does not use the flag is never busy
  if (model.marking === 'none') {
    return false
  }
  // A flag that is never taken down stays on once the load has begun
  if (model.marking === 'stuck') {
    return model.phase !== 'idle'
  }
  return model.phase === 'loading'
}

/** What the frame says before the first load, so that the box is never bare: the name of the list and what fills it. */
export const EMPTY_LINE =
  'Search results appear here after you press Load results.'

/**
 * Counts the rows of the region that are still to come: one for each of the rows the request has not brought yet while
 * it runs, none before a load, after it ends well and after it ends badly (the failure line stands where they were).
 *
 * The component draws one skeleton row for each, so that a list that is still arriving does not look like a finished one.
 *
 * @param model - The state.
 * @returns How many skeleton rows to draw.
 *
 * @example
 * ```ts
 * skeletonRowCount({ ...initialBusyModel(), phase: 'loading', arrived: 2 }) // => 3
 * ```
 */
export function skeletonRowCount(model: BusyModel): number {
  // Only a request that is running has rows still to come
  if (model.phase !== 'loading') {
    return 0
  }
  return ROWS.length - model.arrived
}

/**
 * Tells whether the loading request should end now rather than bring another row: it ends after the last row, or after
 * the third when it is going to fail.
 *
 * The component asks it at each tick of the timer.
 *
 * @param model - The state.
 * @returns Whether the next event is the end of the request.
 *
 * @example
 * ```ts
 * shouldFinish({ ...initialBusyModel(), phase: 'loading', arrived: 5 }) // => true
 * ```
 */
export function shouldFinish(model: BusyModel): boolean {
  const last = model.outcome === 'fails' ? ROWS_BEFORE_FAILURE : ROWS.length
  return model.arrived >= last
}

/**
 * Names the state the page is in, from the four the page names.
 *
 * The component writes it on the page as a data attribute, and the key of states names each one.
 *
 * @param model - The state.
 * @returns `stuck` when the flag is on after the load is over, `busy` while it loads under the flag, `done` after a
 * load, else `idle`.
 *
 * @example
 * ```ts
 * stateOf(initialBusyModel()) // => 'idle'
 * ```
 */
export function stateOf(model: BusyModel): BusyState {
  // A flag still on after the load is over is the fault the page shows
  if (isRegionBusy(model) && model.phase !== 'loading') {
    return 'stuck'
  }
  // While the request runs under the flag the region is busy, as it should be
  if (model.phase === 'loading') {
    return 'busy'
  }
  return model.phase === 'idle' ? 'idle' : 'done'
}

/**
 * Says what a screen reader reads for one new row, which depends on the marking: a region with no flag is read a row at
 * a time as the chunks arrive, and one that is busy is not read until it is finished.
 *
 * @param model - The state before the row arrives.
 * @param row - The row's words.
 * @returns The sentence read now, or none while the region is busy.
 *
 * @example
 * ```ts
 * rowAnnouncement(initialBusyModel(), 'Tea tasting') // => []
 * ```
 */
function rowAnnouncement(model: BusyModel, row: string): readonly string[] {
  // Under the flag nothing is read until the region is finished
  if (model.marking !== 'none') {
    return []
  }
  return [row]
}

/**
 * Says what a screen reader reads when the request ends. A region whose flag was taken down is read once, as one result;
 * one that had no flag only has its error to add; one whose flag is stuck says nothing, not even the error.
 *
 * @param model - The state when the request ends.
 * @returns The sentences read now.
 *
 * @example
 * ```ts
 * finishAnnouncement({ ...initialBusyModel(), arrived: 5 }) // => ['5 results: Harbour tour, Lantern workshop, Rope knots class, Night market walk, Tea tasting']
 * ```
 */
function finishAnnouncement(model: BusyModel): readonly string[] {
  // A flag that stays up keeps the whole region silent
  if (model.marking === 'stuck') {
    return []
  }
  const names = ROWS.slice(0, model.arrived)
  const failure = model.outcome === 'fails' ? [FAILURE_LINE] : []
  // With the flag taken down the region is read once, as it stands
  if (model.marking === 'cleared') {
    return [
      `${countWords(model.arrived, 'result', 'results')}: ${names.join(', ')}`,
      ...failure,
    ]
  }
  return failure
}

/**
 * The reducer of the page: starting a load, a row arriving, the end of the request, and the two settings.
 *
 * The specimen's component hands it to `useReducer`.
 *
 * @param model - The state before the event.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * busyReducer(initialBusyModel(), { type: 'load' }).phase // => 'loading'
 * ```
 */
export function busyReducer(model: BusyModel, action: BusyAction): BusyModel {
  // Each event moves the page one step
  switch (action.type) {
    // A new load clears the rows and what was said
    case 'load':
      return { ...model, phase: 'loading', arrived: 0, spoken: [] }
    // A chunk arrived, and is read at once only where the region is not busy
    case 'row':
      return {
        ...model,
        arrived: model.arrived + 1,
        spoken: [
          ...model.spoken,
          ...rowAnnouncement(model, ROWS[model.arrived] ?? ''),
        ],
      }
    // The request ended, well or badly; the flag comes down unless it was never taken down
    case 'finish':
      return {
        ...model,
        phase: model.outcome === 'fails' ? 'failed' : 'done',
        spoken: [...model.spoken, ...finishAnnouncement(model)],
      }
    // A setting changes the next load, and puts the page back to its start
    case 'marking':
      return {
        ...initialBusyModel(),
        marking: action.marking,
        outcome: model.outcome,
      }
    case 'outcome':
      return {
        ...initialBusyModel(),
        marking: model.marking,
        outcome: action.outcome,
      }
  }
}
