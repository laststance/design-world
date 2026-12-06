import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** One destination of the source list, with what the hero says while it is chosen. */
interface Destination {
  /** The destination's id. */
  readonly id: string
  /** Its name in the list. */
  readonly label: string
  /** The drawing beside its name. */
  readonly icon: ScreenIconName
  /** The greeting the hero shows. */
  readonly heading: string
  /** The one line under the greeting. */
  readonly line: string
  /** The words of the round button at rest. */
  readonly action: string
  /** What the hero says once the run has finished. */
  readonly result: string
}

/** The made-up destinations of the tidy-up utility. */
export const DESTINATIONS: readonly Destination[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'sparkle',
    heading: 'Ready when you are',
    line: 'Look through the whole machine for what can go.',
    action: 'Scan',
    result: '3.2 GB can go',
  },
  {
    id: 'caches',
    label: 'Caches',
    icon: 'broom',
    heading: 'Old caches pile up',
    line: 'Find the temporary files that apps left behind.',
    action: 'Scan',
    result: '1.4 GB of caches found',
  },
  {
    id: 'privacy',
    label: 'Privacy',
    icon: 'shield',
    heading: 'Keep traces short',
    line: 'Look for histories and sign-ins that stay behind.',
    action: 'Check',
    result: '12 traces found',
  },
  {
    id: 'startup',
    label: 'Startup',
    icon: 'rocket',
    heading: 'A calmer start',
    line: 'See which helpers open when the machine starts.',
    action: 'List',
    result: '5 helpers open at start',
  },
  {
    id: 'apps',
    label: 'Apps',
    icon: 'grid',
    heading: 'Apps you forgot',
    line: 'Spot the apps that have not opened for months.',
    action: 'Scan',
    result: '7 apps unused for months',
  },
  {
    id: 'large',
    label: 'Large files',
    icon: 'file',
    heading: 'The heavy files',
    line: 'Sort the big files by what they weigh.',
    action: 'Scan',
    result: '9 files over 1 GB',
  },
  {
    id: 'duplicates',
    label: 'Duplicates',
    icon: 'copy',
    heading: 'Two of the same',
    line: 'Match the files that exist twice over.',
    action: 'Scan',
    result: '420 MB in copies',
  },
]

/** The Overview, which stands for an id that has no destination. */
const FIRST_DESTINATION: Destination = {
  id: 'overview',
  label: 'Overview',
  icon: 'sparkle',
  heading: 'Ready when you are',
  line: 'Look through the whole machine for what can go.',
  action: 'Scan',
  result: '3.2 GB can go',
}

/** How far one tick moves a run, in per cent. */
const TICK_STEP_PERCENT = 12

/** How far a run goes when it is finished. */
const FULL_PERCENT = 100

/** Where a run stands. */
type RunPhase = 'idle' | 'scanning' | 'done'

/** What the screen remembers. */
interface HeroState {
  /** The destination that is chosen. */
  readonly currentId: string
  /** Where the run stands. */
  readonly phase: RunPhase
  /** How far the run has gone, 0 to 100. */
  readonly percent: number
}

/** What a reader or the clock can do. */
type HeroAction =
  | { readonly type: 'choose'; readonly id: string }
  | { readonly type: 'press' }
  | { readonly type: 'tick' }

/**
 * Builds the state the utility starts in: the Overview chosen and nothing running.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialHeroState().phase // => 'idle'
 * ```
 */
export function initialHeroState(): HeroState {
  return { currentId: 'overview', phase: 'idle', percent: 0 }
}

/**
 * Finds the destination that is chosen; the helper has none, so the hero shows the Overview for it.
 *
 * @param id - The chosen id.
 * @returns The destination whose hero shows.
 *
 * @example
 * ```ts
 * destinationOf('caches').heading // => 'Old caches pile up'
 * ```
 */
export function destinationOf(id: string): Destination {
  return (
    DESTINATIONS.find((destination) => destination.id === id) ??
    FIRST_DESTINATION
  )
}

/**
 * Applies what a reader or the clock did. Choosing a destination puts a run away; the round button starts a run, stops
 * one that is running and starts again after a finished one; a tick moves a run on until it is whole.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * heroReducer({ currentId: 'overview', phase: 'idle', percent: 0 }, { type: 'press' }).phase // => 'scanning'
 * ```
 */
export function heroReducer(state: HeroState, action: HeroAction): HeroState {
  // Each kind of action is one case
  switch (action.type) {
    case 'choose':
      return { currentId: action.id, phase: 'idle', percent: 0 }
    // The round button: idle starts, scanning stops, done starts again
    case 'press':
      return state.phase === 'scanning'
        ? { ...state, phase: 'idle', percent: 0 }
        : { ...state, phase: 'scanning', percent: 0 }
    case 'tick': {
      // A tick that comes after the run ended changes nothing
      if (state.phase !== 'scanning') {
        return state
      }
      const percent = Math.min(FULL_PERCENT, state.percent + TICK_STEP_PERCENT)
      return percent >= FULL_PERCENT
        ? { ...state, phase: 'done', percent }
        : { ...state, percent }
    }
  }
}

/**
 * Says what the round button's words are for a state.
 *
 * @param state - The state.
 * @returns The destination's action at rest, "Stop" while it runs and "Again" once it is done.
 *
 * @example
 * ```ts
 * buttonWordsOf({ currentId: 'caches', phase: 'scanning', percent: 24 }) // => 'Stop'
 * ```
 */
export function buttonWordsOf(state: HeroState): string {
  // The words follow where the run stands
  if (state.phase === 'scanning') {
    return 'Stop'
  }
  return state.phase === 'done'
    ? 'Again'
    : destinationOf(state.currentId).action
}
