/** The ids of the four badges of the habit log, in the order the page lists them. */
export const BADGE_IDS = [
  'three-walks',
  'three-notes',
  'both-feet',
  'full-set',
] as const

/** The id of one badge. */
export type BadgeId = (typeof BADGE_IDS)[number]

/** The two things a person can do in the habit log. */
type HabitKind = 'walk' | 'note'

/** The pictures the badges draw: made for this site, each a plain shape. */
export type GlyphName = 'boots' | 'pen' | 'pair' | 'star'

/** One badge as the page describes it, before any progress. */
interface Badge {
  readonly id: BadgeId
  /** The badge's name, which the badge shows once it is not hidden. */
  readonly name: string
  /** The goal that unlocks it, written in words, so that a locked badge says what it is for. */
  readonly goal: string
  /** What earned it, said once it is unlocked: the reason a person can read later. */
  readonly earnedBy: string
  /** How much progress unlocks it: the badge is unlocked when its progress reaches this number. */
  readonly target: number
  /** Whether the badge hides its name and goal until it is earned, as a surprise does. */
  readonly isHidden: boolean
  /** The picture the badge draws. */
  readonly glyph: GlyphName
}

/** The four badges. The last one is hidden until earned, and asks for the other three. */
const BADGES: readonly Badge[] = [
  {
    id: 'three-walks',
    name: 'Three walks',
    goal: 'Log 3 walks',
    earnedBy: 'Earned by logging 3 walks',
    target: 3,
    isHidden: false,
    glyph: 'boots',
  },
  {
    id: 'three-notes',
    name: 'Three notes',
    goal: 'Write 3 notes',
    earnedBy: 'Earned by writing 3 notes',
    target: 3,
    isHidden: false,
    glyph: 'pen',
  },
  {
    id: 'both-feet',
    name: 'Both feet',
    goal: 'Log 2 walks and write 2 notes',
    earnedBy: 'Earned by logging 2 walks and writing 2 notes',
    target: 4,
    isHidden: false,
    glyph: 'pair',
  },
  {
    id: 'full-set',
    name: 'Full set',
    goal: 'Unlock the other three badges',
    earnedBy: 'Earned by unlocking the other three badges',
    target: 3,
    isHidden: true,
    glyph: 'star',
  },
]

/** What the habit log remembers. */
export interface HabitState {
  /** How many walks have been logged. */
  readonly walks: number
  /** How many notes have been written. */
  readonly notes: number
  /** The badges unlocked so far, in the order they were earned. */
  readonly unlocked: readonly BadgeId[]
  /** The badges the latest action unlocked: the next action clears them. */
  readonly justUnlocked: readonly BadgeId[]
  /** The sentence the announcement strip says: what the last action did. */
  readonly message: string
}

/** What a person can do in the habit log. */
export type HabitAction =
  | { readonly type: 'log'; readonly habit: HabitKind }
  | { readonly type: 'reset' }

/** The five looks a badge has. */
export type BadgeStatus =
  'locked' | 'in-progress' | 'unlocked' | 'just-unlocked' | 'hidden'

/** How far along a badge is. */
export interface BadgeProgress {
  readonly current: number
  readonly target: number
}

/** The sentence of a log with nothing done. */
const START_MESSAGE =
  'Nothing logged yet. Log a walk or write a note to fill the badges.'

/** The actions that `?state=open` plays before the page is shown: two walks and three notes, the last of which unlocks a badge. The page arrives without them. */
const SEED_ACTIONS: readonly HabitAction[] = [
  { type: 'log', habit: 'walk' },
  { type: 'log', habit: 'walk' },
  { type: 'log', habit: 'note' },
  { type: 'log', habit: 'note' },
  { type: 'log', habit: 'note' },
]

/**
 * Finds a badge by its id.
 *
 * Every function of this file that needs a badge's words or target calls it.
 *
 * @param id - The badge's id.
 * @returns The badge.
 * @throws When no badge has the id, which a typed caller cannot cause.
 *
 * @example
 * ```ts
 * badgeOf('three-walks').target // => 3
 * ```
 */
export function badgeOf(id: BadgeId): Badge {
  const badge = BADGES.find((candidate) => candidate.id === id)
  // An id that no badge has is a mistake of the caller
  if (badge === undefined) {
    throw new Error(`No badge has the id ${id}.`)
  }
  return badge
}

/**
 * Measures how far along a badge is, from what the log holds.
 *
 * It reads the counts and the badges unlocked so far, so the hidden badge's progress is the number of the other
 * three that are unlocked.
 *
 * @param state - The habit log.
 * @param id - The badge.
 * @returns The progress, never above the badge's target.
 *
 * @example
 * ```ts
 * progressOf({ ...initialHabitState(), walks: 2 }, 'three-walks') // => { current: 2, target: 3 }
 * ```
 */
export function progressOf(state: HabitState, id: BadgeId): BadgeProgress {
  const { target } = badgeOf(id)
  const counts: Readonly<Record<BadgeId, number>> = {
    'three-walks': state.walks,
    'three-notes': state.notes,
    // Two walks and two notes each count, and no more than two of each
    'both-feet': Math.min(state.walks, 2) + Math.min(state.notes, 2),
    'full-set': state.unlocked.filter((own) => own !== 'full-set').length,
  }
  return { current: Math.min(counts[id], target), target }
}

/**
 * Names the look a badge has now.
 *
 * @param state - The habit log.
 * @param id - The badge.
 * @returns
 * - `just-unlocked` while the latest action is the one that unlocked it
 * - `unlocked` once it was earned by an earlier action
 * - `hidden` while a hidden badge is still locked
 * - `in-progress` while a visible badge has some progress
 * - `locked` while a visible badge has none
 *
 * @example
 * ```ts
 * statusOf(initialHabitState(), 'full-set') // => 'hidden'
 * statusOf(initialHabitState(), 'three-walks') // => 'locked'
 * ```
 */
export function statusOf(state: HabitState, id: BadgeId): BadgeStatus {
  // A badge the latest action unlocked is new
  if (state.justUnlocked.includes(id)) {
    return 'just-unlocked'
  }
  // A badge that an earlier action unlocked is plain unlocked
  if (state.unlocked.includes(id)) {
    return 'unlocked'
  }
  // A hidden badge shows no progress until it is earned
  if (badgeOf(id).isHidden) {
    return 'hidden'
  }
  return progressOf(state, id).current > 0 ? 'in-progress' : 'locked'
}

/**
 * Says a badge's status in words, with the count when there is one, so that no state is told by colour alone.
 *
 * @param status - The badge's status.
 * @param progress - How far along the badge is.
 * @returns The words, such as `In progress: 2 of 3`.
 *
 * @example
 * ```ts
 * statusWords('in-progress', { current: 2, target: 3 }) // => 'In progress: 2 of 3'
 * statusWords('hidden', { current: 0, target: 3 }) // => 'Hidden until earned'
 * ```
 */
export function statusWords(
  status: BadgeStatus,
  progress: BadgeProgress,
): string {
  const count = `${String(progress.current)} of ${String(progress.target)}`
  const words: Readonly<Record<BadgeStatus, string>> = {
    locked: `Locked: ${count}`,
    'in-progress': `In progress: ${count}`,
    unlocked: 'Unlocked',
    'just-unlocked': 'Just unlocked',
    hidden: 'Hidden until earned',
  }
  return words[status]
}

/**
 * Makes the log a person starts with: nothing done, every badge locked.
 *
 * @returns The empty habit log.
 *
 * @example
 * ```ts
 * initialHabitState().walks // => 0
 * ```
 */
export function initialHabitState(): HabitState {
  return {
    walks: 0,
    notes: 0,
    unlocked: [],
    justUnlocked: [],
    message: START_MESSAGE,
  }
}

/**
 * Lists the badges that the counts now earn and the log does not yet hold, in the page's order. The hidden badge is
 * judged last, so that it sees the badges this same action unlocked.
 *
 * @param state - The habit log with its counts already raised.
 * @returns The ids newly earned.
 */
function newlyEarned(state: HabitState): BadgeId[] {
  const earned: BadgeId[] = []
  // Each badge in the page's order; the hidden one comes last and counts the ones just earned
  for (const { id } of BADGES) {
    const holds = [...state.unlocked, ...earned]
    const { current, target } = progressOf({ ...state, unlocked: holds }, id)
    // A badge that reached its target and is not yet held is earned now
    if (current >= target && !holds.includes(id)) {
      earned.push(id)
    }
  }
  return earned
}

/**
 * Joins names into a sentence: `A`, `A and B`, or `A, B and C`.
 *
 * @param names - The names.
 * @returns The names as words.
 */
function listOf(names: readonly string[]): string {
  const head = names.slice(0, -1)
  const last = names.at(-1) ?? ''
  return head.length === 0 ? last : `${head.join(', ')} and ${last}`
}

/**
 * Says what a log action did, for the announcement strip: the unlock when there is one, else the count and the
 * progress of the badge that habit feeds.
 *
 * @param next - The log after the action.
 * @param habit - What was done.
 * @param earned - The badges the action unlocked.
 * @returns The sentence.
 */
function messageAfterLog(
  next: HabitState,
  habit: HabitKind,
  earned: readonly BadgeId[],
): string {
  const count = habit === 'walk' ? next.walks : next.notes
  const noun = habit === 'walk' ? 'Walk' : 'Note'
  // An unlock is said first
  if (earned.length > 0) {
    const names = listOf(earned.map((id) => badgeOf(id).name))
    return `${noun} ${String(count)} logged. Unlocked: ${names}.`
  }
  const own = habit === 'walk' ? 'three-walks' : 'three-notes'
  const { current, target } = progressOf(next, own)
  // The badge of this habit is already earned: only the count is news
  if (next.unlocked.includes(own)) {
    return `${noun} ${String(count)} logged.`
  }
  return `${noun} ${String(count)} logged. ${badgeOf(own).name} is ${String(current)} of ${String(target)}.`
}

/**
 * The reducer of the habit log: a walk or a note raises its count and may unlock badges; a reset locks everything.
 *
 * `useReducer` in the specimen calls it for every press.
 *
 * @param state - The habit log.
 * @param action - What the person did.
 * @returns The log after the action.
 *
 * @example
 * ```ts
 * habitReducer(initialHabitState(), { type: 'log', habit: 'walk' }).walks // => 1
 * ```
 */
export function habitReducer(
  state: HabitState,
  action: HabitAction,
): HabitState {
  // A reset forgets everything, badges included
  if (action.type === 'reset') {
    return {
      ...initialHabitState(),
      message: 'Progress reset. Every badge is locked again.',
    }
  }
  const raised: HabitState = {
    ...state,
    walks: action.habit === 'walk' ? state.walks + 1 : state.walks,
    notes: action.habit === 'note' ? state.notes + 1 : state.notes,
    justUnlocked: [],
  }
  const earned = newlyEarned(raised)
  const next: HabitState = {
    ...raised,
    unlocked: [...raised.unlocked, ...earned],
    justUnlocked: earned,
  }
  return { ...next, message: messageAfterLog(next, action.habit, earned) }
}

/**
 * Makes the log that a specimen starts in: empty for the closed state, and after {@link SEED_ACTIONS} for the open one.
 *
 * The specimen calls it once, with the state the host gives it.
 *
 * @param isSeeded - Whether to start with some progress made.
 * @returns The habit log.
 *
 * @example
 * ```ts
 * startingHabitState(true).notes // => 3
 * ```
 */
export function startingHabitState(isSeeded: boolean): HabitState {
  // The open state replays the actions, so the log holds what those actions would have left
  return isSeeded
    ? SEED_ACTIONS.reduce(habitReducer, initialHabitState())
    : initialHabitState()
}
