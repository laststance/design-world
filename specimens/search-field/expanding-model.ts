/** The sections of the made-up header, in the order its tabs stand. */
export const SECTIONS = ['Guides', 'Journal', 'Plots'] as const

/** The name of one section of the header. */
type SectionName = (typeof SECTIONS)[number]

/** What the header remembers: whether the field is grown, what it holds, which section is current and what was opened. */
interface ExpandingState {
  /** Whether the field has grown across the header. */
  readonly isOpen: boolean
  /** What the field holds. */
  readonly query: string
  /** The section whose tab is current. */
  readonly section: SectionName
  /** The title of the page a result opened last, or `null` before any. */
  readonly openedTitle: string | null
  /** The place of the result the arrow keys made current, which Enter opens, or `null` before an arrow. */
  readonly current: number | null
}

/** What can happen to the header, as the reducer {@link expandingReducer} takes it. */
type ExpandingEvent =
  | { readonly type: 'open' }
  | { readonly type: 'type'; readonly query: string }
  | { readonly type: 'close' }
  | { readonly type: 'leave' }
  | { readonly type: 'choose'; readonly title: string }
  | { readonly type: 'section'; readonly section: SectionName }
  | { readonly type: 'move'; readonly step: 1 | -1; readonly count: number }

/**
 * Gives the state the header starts in.
 *
 * @param isOpen - Whether the field starts grown across the header.
 * @returns The state: an open field holds the word begun for the still, a closed one holds nothing.
 *
 * @example
 * ```ts
 * initialExpanding(false) // => { isOpen: false, query: '', section: 'Guides', openedTitle: null, current: null }
 * ```
 */
export function initialExpanding(isOpen: boolean): ExpandingState {
  return {
    isOpen,
    query: isOpen ? 'se' : '',
    section: 'Guides',
    openedTitle: null,
    current: null,
  }
}

/**
 * Works out the state after something happens to the header. The field grows on a press and shrinks back on Escape, on
 * its Close button, on choosing a result, and when the focus leaves it while it holds nothing; a field that holds a
 * query keeps its place when the focus leaves, so that a reader who looks away finds the results still there. ArrowDown
 * and ArrowUp move a current result through the matches, and typing starts the walk over.
 *
 * The header calls it for every press, key and change of focus.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * expandingReducer(initialExpanding(true), { type: 'close' }).isOpen // => false
 * ```
 */
export function expandingReducer(
  state: ExpandingState,
  event: ExpandingEvent,
): ExpandingState {
  // Each kind of event has its own rule
  switch (event.type) {
    case 'open':
      return { ...state, isOpen: true }
    case 'type':
      return { ...state, query: event.query, current: null }
    case 'close':
      return { ...state, isOpen: false, query: '', current: null }
    case 'leave':
      return state.query.trim() === ''
        ? { ...state, isOpen: false, query: '', current: null }
        : state
    case 'choose':
      return {
        ...state,
        isOpen: false,
        query: '',
        openedTitle: event.title,
        current: null,
      }
    case 'section':
      return { ...state, section: event.section }
    case 'move':
      return { ...state, current: nextRow(state.current, event) }
  }
}

/**
 * Finds the result an arrow key makes current: the next or the previous one, wrapping at the ends of the list; from no
 * current result, ArrowDown makes the first current and ArrowUp the last.
 *
 * @param current - The place of the current result, or `null` before an arrow.
 * @param move - The step (1 for ArrowDown, -1 for ArrowUp) and how many results are listed.
 * @returns The place of the result that becomes current, or `null` when nothing is listed.
 */
function nextRow(
  current: number | null,
  { step, count }: { readonly step: 1 | -1; readonly count: number },
): number | null {
  // Nothing is listed: no row can be current
  if (count === 0) {
    return null
  }
  // No row is current yet: the walk enters the list from just above its first row (Down) or just below its last (Up)
  const from = current ?? (step === 1 ? -1 : count)
  return (from + step + count) % count
}

/** The arrow keys that move the current result, each with its step. */
const ARROW_STEPS: Readonly<Partial<Record<string, 1 | -1>>> = {
  ArrowDown: 1,
  ArrowUp: -1,
}

/**
 * Tells what a key pressed in the grown field does: ArrowDown and ArrowUp move the current result through the matches,
 * Enter opens the current result, and any other key, or an arrow or Enter with nothing to act on, is the field's own.
 *
 * The field asks it at each key press, and cancels the browser's own work of a key it takes (the caret's move, the
 * form's submission).
 *
 * @param key - The key, as `KeyboardEvent.key` names it.
 * @param results - The titles of the matches listed under the field, in order.
 * @param current - The place of the current result, or `null` before an arrow.
 * @returns The event the header's reducer takes, or `null` when the key is left to the field.
 *
 * @example
 * ```ts
 * fieldKeyEvent('ArrowDown', [{ title: 'Seed storage' }], null) // => { type: 'move', step: 1, count: 1 }
 * fieldKeyEvent('Enter', [{ title: 'Seed storage' }], 0) // => { type: 'choose', title: 'Seed storage' }
 * ```
 */
export function fieldKeyEvent(
  key: string,
  results: readonly { readonly title: string }[],
  current: number | null,
): ExpandingEvent | null {
  const step = ARROW_STEPS[key]
  // An arrow moves the current result while anything is listed
  if (step !== undefined && results.length > 0) {
    return { type: 'move', step, count: results.length }
  }
  const chosen = current === null ? undefined : results[current]
  // Enter opens the current result, as a press on it does
  return key === 'Enter' && chosen !== undefined
    ? { type: 'choose', title: chosen.title }
    : null
}
