/** The ids of the scopes a flag can be overridden in. */
type ScopeId = 'main' | 'staging' | 'release-2'

/** The ids of the filters of the list. */
type FilterId = 'all' | 'draft' | 'recent' | 'overridden'

/** The ids of the ways to apply. */
type ApplyMode = 'tab' | 'reload' | 'session'

/** One flag of the made-up product: its name and the chip it carries. */
interface Flag {
  /** The flag's name, as it is written in the product and in the row. */
  readonly name: string
  /** What the chip says: a draft, a recently created flag, or none. */
  readonly status: 'draft' | 'recent' | 'settled'
}

/** The flags of the made-up product, in the order the rows keep. */
const FLAGS: readonly Flag[] = [
  { name: 'new-sidebar', status: 'draft' },
  { name: 'faster-search', status: 'recent' },
  { name: 'compact-rows', status: 'settled' },
  { name: 'export-csv', status: 'draft' },
]

/** The scopes of the select, with the words each shows. */
export const SCOPES: readonly {
  readonly id: ScopeId
  readonly label: string
}[] = [
  { id: 'main', label: 'main' },
  { id: 'staging', label: 'staging' },
  { id: 'release-2', label: 'release-2' },
]

/** The filters of the Filter menu, with the words each shows. */
export const FILTERS: readonly {
  readonly id: FilterId
  readonly label: string
}[] = [
  { id: 'all', label: 'All flags' },
  { id: 'draft', label: 'Drafts' },
  { id: 'recent', label: 'Recently created' },
  { id: 'overridden', label: 'Overridden' },
]

/** The ways the split button applies, with the words each shows and the sentence it leaves in the status line. */
export const APPLY_MODES: readonly {
  readonly id: ApplyMode
  readonly label: string
  readonly effect: string
}[] = [
  { id: 'tab', label: 'Apply to this tab', effect: 'for this tab only' },
  { id: 'reload', label: 'Apply and reload', effect: 'and the page reloaded' },
  {
    id: 'session',
    label: 'Apply for the session',
    effect: 'for the whole session',
  },
]

/** The overrides of each scope, by the names of the flags. */
type OverridesByScope = Readonly<Record<ScopeId, readonly string[]>>

/** What the panel remembers. */
export interface OverridesState {
  /** The scope the select shows. */
  readonly scope: ScopeId
  /** What the search field holds. */
  readonly query: string
  /** The filter in force. */
  readonly filter: FilterId
  /** The overrides the reader has chosen, which Apply makes real. */
  readonly pending: OverridesByScope
  /** The overrides that were applied. */
  readonly applied: OverridesByScope
  /** Whether the applied overrides are paused by the eye button. */
  readonly isPaused: boolean
  /** The sentence of the last action, for the live region; empty before any. */
  readonly note: string
}

/** What can happen to the panel, as the reducer {@link overridesReducer} takes it. */
export type OverridesEvent =
  | { readonly type: 'search'; readonly query: string }
  | { readonly type: 'scope'; readonly scope: ScopeId }
  | { readonly type: 'filter'; readonly filter: FilterId }
  | { readonly type: 'toggle'; readonly name: string }
  | { readonly type: 'apply'; readonly mode: ApplyMode }
  | { readonly type: 'share' }
  | { readonly type: 'pause' }

/** The no-override value of every scope. */
const NONE: OverridesByScope = { main: [], staging: [], 'release-2': [] }

/**
 * Gives the state the panel starts in: nothing overridden, nothing typed, every flag listed.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialOverrides().scope // => 'main'
 * ```
 */
export function initialOverrides(): OverridesState {
  return {
    scope: 'main',
    query: '',
    filter: 'all',
    pending: NONE,
    applied: NONE,
    isPaused: false,
    note: '',
  }
}

/**
 * Tells whether the chosen overrides of the current scope differ from the applied ones: the one thing that enables Apply.
 *
 * @param state - The state.
 * @returns Whether there is something to apply.
 *
 * @example
 * ```ts
 * hasChanges(initialOverrides()) // => false
 * ```
 */
export function hasChanges(state: OverridesState): boolean {
  const pending = state.pending[state.scope]
  const applied = state.applied[state.scope]
  return (
    pending.length !== applied.length ||
    pending.some((name) => !applied.includes(name))
  )
}

/**
 * Tells whether anything is applied in the current scope: the one thing that enables Share.
 *
 * @param state - The state.
 * @returns Whether there is an applied override to share.
 *
 * @example
 * ```ts
 * canShare(initialOverrides()) // => false
 * ```
 */
export function canShare(state: OverridesState): boolean {
  return state.applied[state.scope].length > 0
}

/**
 * Lists the rows the list shows: the flags whose name holds what is typed and that pass the filter in force.
 *
 * @param state - The state.
 * @returns The flags, in the list's order.
 *
 * @example
 * ```ts
 * visibleFlags({ ...initialOverrides(), query: 'search' }).map((flag) => flag.name) // => ['faster-search']
 * ```
 */
export function visibleFlags(state: OverridesState): readonly Flag[] {
  const lowered = state.query.trim().toLowerCase()
  return FLAGS.filter((flag) => {
    const passes =
      state.filter === 'all' ||
      state.filter === flag.status ||
      (state.filter === 'overridden' &&
        state.pending[state.scope].includes(flag.name))
    return passes && flag.name.includes(lowered)
  })
}

/**
 * Says how one row stands: nothing set, chosen but not applied, or applied.
 *
 * @param state - The state.
 * @param name - The flag's name.
 * @returns `none`, `pending` or `applied`.
 *
 * @example
 * ```ts
 * overrideOf(initialOverrides(), 'new-sidebar') // => 'none'
 * ```
 */
export function overrideOf(
  state: OverridesState,
  name: string,
): 'none' | 'pending' | 'applied' {
  // A flag that is not chosen has nothing set, whatever was applied before
  if (!state.pending[state.scope].includes(name)) {
    return 'none'
  }
  return state.applied[state.scope].includes(name) ? 'applied' : 'pending'
}

/**
 * Says in one sentence how many flags show, for the live region when no action has spoken.
 *
 * @param state - The state.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * countSentence(initialOverrides()) // => '4 of 4 flags on main.'
 * ```
 */
export function countSentence(state: OverridesState): string {
  return `${String(visibleFlags(state).length)} of ${String(FLAGS.length)} flags on ${state.scope}.`
}

/**
 * Makes one scope's list of overrides different from the others', without touching them.
 *
 * @param byScope - All scopes' overrides.
 * @param scope - The scope to change.
 * @param names - The new overrides of that scope.
 * @returns A copy with the one scope changed.
 */
function withScope(
  byScope: OverridesByScope,
  scope: ScopeId,
  names: readonly string[],
): OverridesByScope {
  return { ...byScope, [scope]: names }
}

/**
 * Works out the state after something happens to the panel. A press on a row's dashed button chooses the override and
 * a second press takes it back; Apply makes the chosen overrides real, and does nothing but say so while there is nothing
 * new to apply; Share does the same while nothing is applied; the scope keeps its own overrides.
 *
 * The panel calls it for every press, change and menu choice.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * overridesReducer(initialOverrides(), { type: 'toggle', name: 'new-sidebar' }).pending.main // => ['new-sidebar']
 * ```
 */
export function overridesReducer(
  state: OverridesState,
  event: OverridesEvent,
): OverridesState {
  // Each kind of event has its own rule
  switch (event.type) {
    case 'search':
      return { ...state, query: event.query, note: '' }
    case 'scope':
      return { ...state, scope: event.scope, note: '' }
    case 'filter':
      return { ...state, filter: event.filter, note: '' }
    case 'toggle': {
      const chosen = state.pending[state.scope]
      const isChosen = chosen.includes(event.name)
      return {
        ...state,
        pending: withScope(
          state.pending,
          state.scope,
          isChosen
            ? chosen.filter((name) => name !== event.name)
            : [...chosen, event.name],
        ),
        note: isChosen
          ? `${event.name} is no longer overridden.`
          : `${event.name} is set to be overridden. Apply to make it real.`,
      }
    }
    case 'apply': {
      // Nothing new to apply is said in words, not by a dead button
      if (!hasChanges(state)) {
        return {
          ...state,
          note: 'Nothing to apply yet. Set an override on a flag first.',
        }
      }
      const mode = APPLY_MODES.find((candidate) => candidate.id === event.mode)
      const count = state.pending[state.scope].length
      return {
        ...state,
        applied: withScope(
          state.applied,
          state.scope,
          state.pending[state.scope],
        ),
        isPaused: false,
        note: `Applied ${String(count)} ${count === 1 ? 'override' : 'overrides'} on ${state.scope}, ${mode?.effect ?? ''}.`,
      }
    }
    case 'share':
      return {
        ...state,
        note: canShare(state)
          ? `A link to the overrides on ${state.scope} is ready. A specimen copies nothing.`
          : 'Nothing to share yet. Apply an override first.',
      }
    case 'pause':
      return {
        ...state,
        isPaused: !state.isPaused,
        note: state.isPaused
          ? 'Overrides are on again.'
          : 'Overrides are paused. The product shows its own values.',
      }
  }
}
