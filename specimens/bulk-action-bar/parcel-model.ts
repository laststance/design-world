/** What a parcel's row says it is. */
type ParcelStatus = 'Packed' | 'Held' | 'Shipped' | 'Moved' | 'Archived'

/** One row of the list: a made-up parcel with a made-up content. */
interface Parcel {
  /** The parcel's id, unique in the list. */
  readonly id: string
  /** The parcel's name, as a row shows it. */
  readonly name: string
  /** What is in the parcel. */
  readonly content: string
  /** Where the parcel stands. */
  readonly status: ParcelStatus
}

/** The made-up parcels the specimen lists: no real shop, carrier, customer or address. */
const SAMPLE_PARCELS: readonly Parcel[] = [
  {
    id: 'p2041',
    name: 'Parcel 2041',
    content: 'Garden gate hinge',
    status: 'Packed',
  },
  {
    id: 'p2042',
    name: 'Parcel 2042',
    content: 'Seed tray set',
    status: 'Packed',
  },
  {
    id: 'p2043',
    name: 'Parcel 2043',
    content: 'Small clay pot',
    status: 'Held',
  },
  {
    id: 'p2044',
    name: 'Parcel 2044',
    content: 'Cedar plank',
    status: 'Shipped',
  },
  {
    id: 'p2045',
    name: 'Parcel 2045',
    content: 'Watering can',
    status: 'Packed',
  },
  {
    id: 'p2046',
    name: 'Parcel 2046',
    content: 'Trellis frame',
    status: 'Held',
  },
]

/** What the list and the bar hold. */
export interface ParcelState {
  /** The parcels that are still in the list, in order. */
  readonly parcels: readonly Parcel[]
  /** The ids of the ticked parcels. */
  readonly selectedIds: readonly string[]
  /** Whether the bar asks to confirm a delete instead of showing the actions. */
  readonly isConfirmingDelete: boolean
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a reader does to the list. */
export type ParcelAction =
  | { readonly type: 'toggle'; readonly id: string }
  | { readonly type: 'toggleAll' }
  | { readonly type: 'clear' }
  | { readonly type: 'archive' }
  | { readonly type: 'move' }
  | { readonly type: 'askDelete' }
  | { readonly type: 'cancelDelete' }
  | { readonly type: 'confirmDelete' }
  | { readonly type: 'details'; readonly id: string }
  | { readonly type: 'reset' }

/** How much of the list is ticked: nothing, some of it, or all of it. */
type SelectionLevel = 'none' | 'some' | 'all'

/**
 * The state the list starts in: every sample parcel, nothing ticked.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialParcelState().selectedIds // => []
 * ```
 */
export function initialParcelState(): ParcelState {
  return {
    parcels: SAMPLE_PARCELS,
    selectedIds: [],
    isConfirmingDelete: false,
    message: '',
  }
}

/**
 * Says how much of the list is ticked, which the check box of the header shows as empty, mixed or full.
 *
 * @param state - The state.
 * @returns `none` for an empty selection or an empty list, `all` when every parcel is ticked, else `some`.
 *
 * @example
 * ```ts
 * selectionLevelOf({ ...initialParcelState(), selectedIds: ['p2041'] }) // => 'some'
 * ```
 */
export function selectionLevelOf(state: ParcelState): SelectionLevel {
  // Nothing ticked, or nothing to tick
  if (state.selectedIds.length === 0 || state.parcels.length === 0) {
    return 'none'
  }
  return state.selectedIds.length === state.parcels.length ? 'all' : 'some'
}

/**
 * Says why Move is off, in words, or nothing when it is on: parcels that are held cannot move.
 *
 * @param state - The state.
 * @returns The reason, or `null` when every ticked parcel can move.
 *
 * @example
 * ```ts
 * moveBlockedReason({ ...initialParcelState(), selectedIds: ['p2043'] }) // => 'Held parcels cannot move.'
 * ```
 */
export function moveBlockedReason(state: ParcelState): string | null {
  const hasHeld = state.parcels.some(
    (parcel) =>
      state.selectedIds.includes(parcel.id) && parcel.status === 'Held',
  )
  return hasHeld ? 'Held parcels cannot move.' : null
}

/**
 * Writes how many parcels there are, with the right noun.
 *
 * @param count - How many.
 * @returns `1 parcel`, `3 parcels`.
 *
 * @example
 * ```ts
 * parcelsIn(3) // => '3 parcels'
 * ```
 */
export function parcelsIn(count: number): string {
  return `${String(count)} ${count === 1 ? 'parcel' : 'parcels'}`
}

/**
 * Says what is ticked, for the live region.
 *
 * @param state - The state.
 * @returns A sentence such as `2 of 6 parcels selected.`.
 */
function selectedSentence(state: ParcelState): string {
  return state.selectedIds.length === 0
    ? 'Selection cleared.'
    : `${String(state.selectedIds.length)} of ${parcelsIn(state.parcels.length)} selected.`
}

/**
 * Applies an action that the ticked parcels receive and then empties the selection: the parcels are kept with a new
 * status, or taken out of the list.
 *
 * @param state - The state before.
 * @param status - The status the ticked parcels take, or `null` to take them out of the list.
 * @param sentence - What the live region says, with the count where `{count}` stands.
 * @returns The state after, with nothing ticked and no delete to confirm.
 */
function applyToSelected(
  state: ParcelState,
  status: ParcelStatus | null,
  sentence: string,
): ParcelState {
  const count = state.selectedIds.length
  return {
    parcels:
      status === null
        ? state.parcels.filter(
            (parcel) => !state.selectedIds.includes(parcel.id),
          )
        : state.parcels.map((parcel) =>
            state.selectedIds.includes(parcel.id)
              ? { ...parcel, status }
              : parcel,
          ),
    selectedIds: [],
    isConfirmingDelete: false,
    message: sentence.replace('{count}', parcelsIn(count)),
  }
}

/**
 * Moves the list on one step.
 *
 * The specimen's component runs it for every tick, press and key.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * parcelReducer(initialParcelState(), { type: 'toggle', id: 'p2041' }).selectedIds // => ['p2041']
 * ```
 */
export function parcelReducer(
  state: ParcelState,
  action: ParcelAction,
): ParcelState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'toggle': {
      const selectedIds = state.selectedIds.includes(action.id)
        ? state.selectedIds.filter((id) => id !== action.id)
        : [...state.selectedIds, action.id]
      const next = {
        ...state,
        selectedIds,
        isConfirmingDelete: selectedIds.length > 0 && state.isConfirmingDelete,
      }
      return { ...next, message: selectedSentence(next) }
    }
    case 'toggleAll': {
      const selectedIds =
        selectionLevelOf(state) === 'all'
          ? []
          : state.parcels.map((parcel) => parcel.id)
      const next = { ...state, selectedIds, isConfirmingDelete: false }
      return { ...next, message: selectedSentence(next) }
    }
    case 'clear':
      return {
        ...state,
        selectedIds: [],
        isConfirmingDelete: false,
        message: 'Selection cleared.',
      }
    case 'archive':
      return applyToSelected(state, 'Archived', 'Archived {count}.')
    case 'move': {
      const reason = moveBlockedReason(state)
      // A held parcel in the selection keeps every parcel where it is, and the reader is told why
      return reason === null
        ? applyToSelected(state, 'Moved', 'Moved {count} to shelf B.')
        : { ...state, message: `Move is off. ${reason}` }
    }
    case 'askDelete':
      return {
        ...state,
        isConfirmingDelete: state.selectedIds.length > 0,
        message: `Delete ${parcelsIn(state.selectedIds.length)}? Confirm or cancel.`,
      }
    case 'cancelDelete':
      return {
        ...state,
        isConfirmingDelete: false,
        message: 'Delete cancelled.',
      }
    case 'confirmDelete':
      return applyToSelected(state, null, 'Deleted {count}.')
    case 'details':
      return {
        ...state,
        message: `Opened the details of ${
          state.parcels.find((parcel) => parcel.id === action.id)?.name ??
          'the parcel'
        }.`,
      }
    case 'reset':
      return { ...initialParcelState(), message: 'The sample list is back.' }
  }
}

/**
 * Lists every sentence the list's message line can say about the sample, each at its widest count (all the parcels),
 * read from {@link parcelReducer} itself so that no sentence is written twice. The line keeps the room of the longest
 * from the start: in a phone's stage "Opened the details of Parcel 2041." took a second line and pushed the table and
 * the pressed Details 28px down (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their room
 * from the start"; issue #657).
 *
 * The parcel table lays them out, unseen, under the line it shows.
 *
 * @returns The sentences, each once.
 *
 * @example
 * ```ts
 * everyParcelMessage().includes('Archived 6 parcels.') // => true
 * ```
 */
export function everyParcelMessage(): string[] {
  const start = initialParcelState()
  const all = parcelReducer(start, { type: 'toggleAll' })
  const movable = {
    ...all,
    selectedIds: all.parcels
      .filter((parcel) => parcel.status !== 'Held')
      .map((parcel) => parcel.id),
  }
  const steps: readonly (readonly [ParcelState, ParcelAction])[] = [
    [start, { type: 'toggleAll' }],
    [all, { type: 'clear' }],
    [all, { type: 'archive' }],
    [all, { type: 'move' }],
    [movable, { type: 'move' }],
    [all, { type: 'askDelete' }],
    [all, { type: 'cancelDelete' }],
    [all, { type: 'confirmDelete' }],
    [start, { type: 'reset' }],
    ...start.parcels.map(
      (parcel) => [start, { type: 'details', id: parcel.id }] as const,
    ),
  ]
  return [
    ...new Set(
      steps.map(([state, action]) => parcelReducer(state, action).message),
    ),
  ]
}
