/**
 * The rules of two live regions that hold the same words and differ in one setting, with no DOM in them: what a
 * screen reader says about each when one part of the words changes, with `aria-atomic` false (only what changed) and
 * true (the whole region). The specimen's component draws what these functions return.
 */

/** The two examples the page offers: a board row, whose changed part means nothing alone, and a chat, whose lines do. */
export type ExampleId = 'board' | 'chat'

/** How much of a live region a screen reader reads when something in it changes. */
export type AtomicMode = 'partial' | 'atomic'

/** One part of a region: a fixed label and the value that changes, or a line of a chat that has no label. */
export interface Fragment {
  /** The words that never change, such as `Gate`; empty for a chat line. */
  readonly label: string
  /** The words that change, such as `B7`, or a whole chat line. */
  readonly value: string
}

/** What a screen reader said, newest first, for each of the two regions. */
interface Spoken {
  /** What the region with `aria-atomic="false"` said. */
  readonly partial: readonly string[]
  /** What the region with `aria-atomic="true"` said. */
  readonly atomic: readonly string[]
}

/** Everything the page's rules know. */
export interface RegionState {
  /** Which example is on. */
  readonly example: ExampleId
  /** The parts of the region, in order. */
  readonly fragments: readonly Fragment[]
  /** How many times a part has changed, which picks the next value. */
  readonly changes: number
  /** What each region has said so far. */
  readonly spoken: Spoken
}

/** What can happen to the page. */
export type RegionAction =
  | { readonly type: 'change' }
  | { readonly type: 'example'; readonly example: ExampleId }
  | { readonly type: 'reset' }

/** How many announcements each strip keeps. */
const MOST_SPOKEN = 4

/** The gates a flight is moved through, in order. The first is the one it starts with. */
const GATES: readonly string[] = ['B4', 'B7', 'C2', 'A9']

/** The lines a chat receives, in order. */
const CHAT_LINES: readonly string[] = [
  'Mara: I am at the gate',
  'Jon: Is the bus here yet',
  'Mara: Yes, at platform two',
  'Jon: See you there',
]

/**
 * Builds the parts of an example at its start: the flight row with its first gate, or a chat with its first line.
 *
 * The reducer calls it when the page starts, when an example is chosen and on Reset.
 *
 * @param example - The example.
 * @returns The parts.
 *
 * @example
 * ```ts
 * startingFragments('board')[1].value // => 'B4'
 * ```
 */
function startingFragments(example: ExampleId): readonly Fragment[] {
  // The board is one row of three parts, and the chat starts with one line
  if (example === 'board') {
    return [
      { label: 'Flight', value: 'AA21' },
      { label: 'Gate', value: GATES[0] ?? 'B4' },
      { label: 'Departs', value: '14:20' },
    ]
  }
  return [{ label: '', value: CHAT_LINES[0] ?? '' }]
}

/**
 * Builds the state the page starts in: the flight row, nothing said yet.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialRegionState().example // => 'board'
 * ```
 */
export function initialRegionState(): RegionState {
  return {
    example: 'board',
    fragments: startingFragments('board'),
    changes: 0,
    spoken: { partial: [], atomic: [] },
  }
}

/**
 * Writes the whole region as a screen reader reads it when it reads all of it: each part as its label and its value,
 * one after another.
 *
 * Both the page's text and the announcement of an atomic region use it.
 *
 * @param fragments - The parts of the region.
 * @returns The words, with a comma between parts.
 *
 * @example
 * ```ts
 * regionText([{ label: 'Gate', value: 'B7' }, { label: 'Departs', value: '14:20' }]) // => 'Gate B7, Departs 14:20'
 * ```
 */
export function regionText(fragments: readonly Fragment[]): string {
  return fragments
    .map((fragment) => `${fragment.label} ${fragment.value}`.trim())
    .join(', ')
}

/**
 * Says what a screen reader reads when a part of the region changes.
 *
 * @param mode - `partial` for `aria-atomic="false"`, `atomic` for `aria-atomic="true"`.
 * @param after - The parts of the region after the change.
 * @param changedIndex - Which part changed or was added.
 * @returns Only the changed value for `partial`, and the whole region for `atomic`.
 *
 * @example
 * ```ts
 * readAloud('partial', [{ label: 'Gate', value: 'B7' }], 0) // => 'B7'
 * ```
 */
export function readAloud(
  mode: AtomicMode,
  after: readonly Fragment[],
  changedIndex: number,
): string {
  // An atomic region is read whole, so a part never has to carry its own meaning
  if (mode === 'atomic') {
    return regionText(after)
  }
  return after[changedIndex]?.value ?? ''
}

/**
 * Makes the parts of the region after one change: the next gate of the board, or the next line of the chat.
 *
 * @param state - The state before the change.
 * @returns The parts after it, and which one changed or was added.
 *
 * @example
 * ```ts
 * nextFragments(initialRegionState()).changedIndex // => 1
 * ```
 */
function nextFragments(state: RegionState): {
  readonly fragments: readonly Fragment[]
  readonly changedIndex: number
} {
  const step = state.changes + 1
  // The board changes its gate and keeps the flight and the time
  if (state.example === 'board') {
    const gate = GATES[step % GATES.length] ?? 'B4'
    return {
      fragments: state.fragments.map((fragment) =>
        fragment.label === 'Gate' ? { ...fragment, value: gate } : fragment,
      ),
      changedIndex: 1,
    }
  }
  // The chat takes the next line at its end, and keeps the last four
  const line = CHAT_LINES[step % CHAT_LINES.length] ?? ''
  const fragments = [...state.fragments, { label: '', value: line }].slice(-4)
  return { fragments, changedIndex: fragments.length - 1 }
}

/**
 * The reducer of the page: one change of the region, a switch of example, or Reset.
 *
 * The specimen's component hands it to `useReducer`.
 *
 * @param state - The state before the press.
 * @param action - What was pressed.
 * @returns The state after it, with what each region said.
 *
 * @example
 * ```ts
 * regionReducer(initialRegionState(), { type: 'change' }).spoken.partial // => ['B7']
 * ```
 */
export function regionReducer(
  state: RegionState,
  action: RegionAction,
): RegionState {
  // Choosing an example, and Reset, start over with nothing said
  if (action.type === 'example') {
    return {
      example: action.example,
      fragments: startingFragments(action.example),
      changes: 0,
      spoken: { partial: [], atomic: [] },
    }
  }
  // Reset puts the example back to its start
  if (action.type === 'reset') {
    return regionReducer(state, { type: 'example', example: state.example })
  }
  const { fragments, changedIndex } = nextFragments(state)
  const remember = (said: readonly string[], mode: AtomicMode): string[] =>
    [readAloud(mode, fragments, changedIndex), ...said].slice(0, MOST_SPOKEN)
  return {
    ...state,
    fragments,
    changes: state.changes + 1,
    spoken: {
      partial: remember(state.spoken.partial, 'partial'),
      atomic: remember(state.spoken.atomic, 'atomic'),
    },
  }
}
