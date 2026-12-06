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
}

/** What can happen to the header, as the reducer {@link expandingReducer} takes it. */
type ExpandingEvent =
  | { readonly type: 'open' }
  | { readonly type: 'type'; readonly query: string }
  | { readonly type: 'close' }
  | { readonly type: 'leave' }
  | { readonly type: 'choose'; readonly title: string }
  | { readonly type: 'section'; readonly section: SectionName }

/**
 * Gives the state the header starts in.
 *
 * @param isOpen - Whether the field starts grown across the header.
 * @returns The state: an open field holds the word begun for the still, a closed one holds nothing.
 *
 * @example
 * ```ts
 * initialExpanding(false) // => { isOpen: false, query: '', section: 'Guides', openedTitle: null }
 * ```
 */
export function initialExpanding(isOpen: boolean): ExpandingState {
  return {
    isOpen,
    query: isOpen ? 'se' : '',
    section: 'Guides',
    openedTitle: null,
  }
}

/**
 * Works out the state after something happens to the header. The field grows on a press and shrinks back on Escape, on
 * its Close button, on choosing a result, and when the focus leaves it while it holds nothing; a field that holds a
 * query keeps its place when the focus leaves, so that a reader who looks away finds the results still there.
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
      return { ...state, query: event.query }
    case 'close':
      return { ...state, isOpen: false, query: '' }
    case 'leave':
      return state.query.trim() === ''
        ? { ...state, isOpen: false, query: '' }
        : state
    case 'choose':
      return {
        ...state,
        isOpen: false,
        query: '',
        openedTitle: event.title,
      }
    case 'section':
      return { ...state, section: event.section }
  }
}
