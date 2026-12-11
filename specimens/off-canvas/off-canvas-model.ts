/**
 * The rules of an off canvas panel, with no DOM in them: which of its named phases the panel is in, how a request to
 * open or close moves it from one phase to the next, and what the page says about each phase. The specimen's hook
 * turns the phases into timers, focus and key handling, and its components only draw them.
 */

/** How long the panel slides in or out, in ms. The style sheet's duration matches it. */
export const SLIDE_MS = 250

/** One of the panel's phases. A panel that is not `open` is either on its way or off the canvas. */
type OffCanvasPhase = 'closed' | 'opening' | 'open' | 'closing'

/** Where the keyboard focus has to go after a change, which the hook acts on once. */
type FocusRequest = 'panel' | 'trigger'

/** The layouts of the specimen: a narrow window, where the panel is off canvas, and a wide one, where it stands inline. */
export type OffCanvasLayout = 'phone' | 'desktop'

/** Everything the panel's rules know. */
export interface OffCanvasState {
  /** The phase the panel is in. */
  readonly phase: OffCanvasPhase
  /** Whether the person asked their system for less motion: the panel then moves at once. */
  readonly isMotionReduced: boolean
  /** Whether the panel was last closed by the reader, so that focus went back to the menu button. */
  readonly didFocusReturn: boolean
  /** Where focus has to go next, or `null` for nowhere. */
  readonly focusRequest: FocusRequest | null
  /** How many focus requests were made, so that two in a row for the same target are told apart. */
  readonly focusRequestCount: number
}

/** What can happen to the panel. */
export type OffCanvasAction =
  | { readonly type: 'open' }
  | { readonly type: 'close' }
  | { readonly type: 'settled' }

/**
 * Makes the state of a panel that has just been drawn.
 *
 * @param isOpen - Whether the panel starts open (a still of the open panel), not closed.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The first state: open or closed, with no focus request and no return of focus.
 *
 * @example
 * ```ts
 * initialOffCanvasState(false, false).phase // => 'closed'
 * ```
 */
export function initialOffCanvasState(
  isOpen: boolean,
  isMotionReduced: boolean,
): OffCanvasState {
  return {
    phase: isOpen ? 'open' : 'closed',
    isMotionReduced,
    didFocusReturn: false,
    focusRequest: null,
    focusRequestCount: 0,
  }
}

/**
 * Moves the panel on: a request to open or to close, or the end of a slide.
 *
 * The specimen's hook dispatches `open` and `close` from the menu button, the Close button, the scrim, a destination
 * and the Escape key, and `settled` when the slide's time is up.
 *
 * @param state - The state now.
 * @param action - What happened.
 * @returns
 * - `open`: `opening` (or `open` at once with less motion), and focus is asked for the panel; nothing when it is already open
 * - `close`: `closing` (or `closed` at once with less motion), and focus is asked for the menu button; nothing when it is already closed
 * - `settled`: `open` after `opening`, `closed` after `closing`; nothing otherwise
 *
 * @example
 * ```ts
 * offCanvasReducer(initialOffCanvasState(false, false), { type: 'open' }).phase // => 'opening'
 * ```
 */
export function offCanvasReducer(
  state: OffCanvasState,
  action: OffCanvasAction,
): OffCanvasState {
  // Branch on the request: each one has its own end state
  if (action.type === 'open') {
    // An open panel, or one on its way in, has nothing to open
    if (state.phase === 'open' || state.phase === 'opening') {
      return state
    }
    return {
      ...state,
      phase: state.isMotionReduced ? 'open' : 'opening',
      didFocusReturn: false,
      focusRequest: 'panel',
      focusRequestCount: state.focusRequestCount + 1,
    }
  }
  // A request to close: the panel slides out and focus goes back
  if (action.type === 'close') {
    // A closed panel, or one on its way out, has nothing to close
    if (state.phase === 'closed' || state.phase === 'closing') {
      return state
    }
    return {
      ...state,
      phase: state.isMotionReduced ? 'closed' : 'closing',
      didFocusReturn: true,
      focusRequest: 'trigger',
      focusRequestCount: state.focusRequestCount + 1,
    }
  }
  // The end of a slide: only a slide in progress ends
  if (state.phase === 'opening') {
    return { ...state, phase: 'open' }
  }
  // A slide out ends closed
  if (state.phase === 'closing') {
    return { ...state, phase: 'closed' }
  }
  return state
}

/**
 * Tells whether the panel is off the canvas, where it must be out of the keyboard's reach and the screen reader's.
 *
 * @param phase - The panel's phase.
 * @returns `true` only for `closed`: a panel sliding out is still in view, so it is still read.
 *
 * @example
 * ```ts
 * isPanelHidden('closed') // => true
 * isPanelHidden('closing') // => false
 * ```
 */
export function isPanelHidden(phase: OffCanvasPhase): boolean {
  return phase === 'closed'
}

/**
 * Tells whether the page behind the panel must be out of reach: the panel is a modal one from the moment it starts
 * to slide in until it starts to slide out. The page wakes up as the panel leaves, so that focus can go back to the
 * menu button at once.
 *
 * @param phase - The panel's phase.
 * @returns `true` for `opening` and `open`, `false` otherwise.
 *
 * @example
 * ```ts
 * isPageBehindInert('open') // => true
 * isPageBehindInert('closing') // => false
 * ```
 */
export function isPageBehindInert(phase: OffCanvasPhase): boolean {
  return phase === 'opening' || phase === 'open'
}

/** The name of each state of the page, as the status line shows it. */
export const STATE_NAMES = {
  closed: 'Closed',
  opening: 'Opening',
  open: 'Open',
  closing: 'Closing',
  focusReturned: 'Focus returned',
  inline: 'Desktop inline',
} as const

/** The key of a state in {@link STATE_NAMES}. */
export type StateKey = keyof typeof STATE_NAMES

/**
 * Names the state the page is in, for its status line and its key.
 *
 * @param state - The panel's state.
 * @param layout - The layout the specimen draws.
 * @returns `inline` in the wide layout, where the panel never moves; else `focusReturned` for a panel the reader has
 * closed, or the phase itself.
 *
 * @example
 * ```ts
 * stateKeyOf(initialOffCanvasState(false, false), 'desktop') // => 'inline'
 * ```
 */
export function stateKeyOf(
  state: OffCanvasState,
  layout: OffCanvasLayout,
): StateKey {
  // The wide layout has one state: the panel stands beside the content
  if (layout === 'desktop') {
    return 'inline'
  }
  // A panel the reader closed has given focus back to the menu button
  if (state.phase === 'closed' && state.didFocusReturn) {
    return 'focusReturned'
  }
  return state.phase
}

/** What the page says about each state, in one sentence. */
export const STATE_SENTENCES: Readonly<Record<StateKey, string>> = {
  closed:
    'The menu sits off the left edge. It is hidden from the keyboard and from the screen reader, not only from sight.',
  opening:
    'The panel slides in over the page, the scrim fades up, and focus moves into the panel.',
  open: 'Focus is inside the panel and the page behind it is out of reach. Escape, the scrim and Close shut it.',
  closing: 'The panel slides back out and the scrim fades away.',
  focusReturned:
    'The panel is closed and focus is back on the menu button, where the reader left off.',
  inline:
    'The same menu stands beside the content. There is no menu button, no scrim and no trap, so Tab goes straight through.',
}

/** The states each layout can be in, as {@link stateKeyOf} names them. */
const STATE_KEYS_OF_LAYOUT: Readonly<
  Record<OffCanvasLayout, readonly StateKey[]>
> = {
  phone: ['closed', 'opening', 'open', 'closing', 'focusReturned'],
  desktop: ['inline'],
}

/**
 * Lists every sentence the status line of a layout can say, so that the line keeps the room of the longest from the
 * start: the closed phone's sentence took three lines where the open one takes two, and the phone with its Menu button
 * went 20px up under the pointer as the panel opened (`DESIGN.md`, "A line that a press writes, and a row that a press
 * moves, keep their room from the start"; issue #657).
 *
 * {@link OffCanvas} lays them out, unseen, under the line it shows.
 *
 * @param layout - The layout the specimen draws.
 * @returns The sentences, in the order of the states.
 *
 * @example
 * ```ts
 * sentencesOfLayout('desktop') // => ['The same menu stands beside the content. …']
 * ```
 */
export function sentencesOfLayout(layout: OffCanvasLayout): string[] {
  return STATE_KEYS_OF_LAYOUT[layout].map((key) => STATE_SENTENCES[key])
}

/**
 * Finds where Tab goes inside a panel that traps it: round to the other end at the last control (or the first, with
 * Shift), and nowhere else.
 *
 * The panel's key handler asks it on every Tab press while the panel is open.
 *
 * @param focusedIndex - The index of the control that has focus among the panel's controls, or `-1` for none of them.
 * @param controlCount - How many controls the panel holds.
 * @param isShiftHeld - Whether Shift is held, so that Tab goes backwards.
 * @returns
 * - the index to focus, when Tab would leave the panel
 * - `null`, when the browser's own move stays inside
 *
 * @example
 * ```ts
 * wrapTabIndex(3, 4, false) // => 0
 * wrapTabIndex(0, 4, true) // => 3
 * wrapTabIndex(1, 4, false) // => null
 * ```
 */
export function wrapTabIndex(
  focusedIndex: number,
  controlCount: number,
  isShiftHeld: boolean,
): number | null {
  // A panel with no control has nowhere to wrap to
  if (controlCount === 0) {
    return null
  }
  const lastIndex = controlCount - 1
  // Shift and Tab at the first control, or on nothing in the panel, go to the last
  if (isShiftHeld && focusedIndex <= 0) {
    return lastIndex
  }
  // Tab at the last control goes to the first
  if (!isShiftHeld && focusedIndex === lastIndex) {
    return 0
  }
  return null
}
