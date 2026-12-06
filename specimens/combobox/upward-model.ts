/** One token the panel can add: its name and what it does, which a row of the list previews. */
interface StyleToken {
  /** The token's name, as it is typed and as the chip shows it. */
  readonly name: string
  /** What the token does, written as a declaration. */
  readonly effect: string
}

/**
 * Makes the tokens of one family: a name, a number, and the effect that number gives.
 *
 * @param family - The family's name, the start of every token's name.
 * @param property - The CSS property the family sets.
 * @param values - The value of each token, the number in its name first.
 * @returns The tokens, in the order of the values.
 *
 * @example
 * ```ts
 * familyOf('pad', 'padding', [['1', '0.25rem']]) // => [{ name: 'pad-1', effect: 'padding: 0.25rem;' }]
 * ```
 */
function familyOf(
  family: string,
  property: string,
  values: readonly (readonly [string, string])[],
): readonly StyleToken[] {
  return values.map(([step, value]) => ({
    name: `${family}-${step}`,
    effect: `${property}: ${value};`,
  }))
}

/** The tokens of the made-up tool, in the order the list keeps: made up for this site, with names of its own. */
const TOKENS: readonly StyleToken[] = [
  ...familyOf('pad', 'padding', [
    ['1', '0.25rem'],
    ['2', '0.5rem'],
    ['3', '0.75rem'],
    ['4', '1rem'],
    ['5', '1.25rem'],
    ['6', '1.5rem'],
    ['7', '1.75rem'],
    ['8', '2rem'],
    ['9', '2.25rem'],
  ]),
  ...familyOf('gap', 'gap', [
    ['1', '0.25rem'],
    ['2', '0.5rem'],
    ['3', '0.75rem'],
    ['4', '1rem'],
    ['6', '1.5rem'],
    ['8', '2rem'],
  ]),
  ...familyOf('round', 'border-radius', [
    ['sm', '0.125rem'],
    ['md', '0.375rem'],
    ['lg', '0.5rem'],
    ['full', '9999px'],
  ]),
  ...familyOf('fade', 'opacity', [
    ['25', '0.25'],
    ['50', '0.5'],
    ['75', '0.75'],
  ]),
  ...familyOf('lift', 'box-shadow', [
    ['1', '0 1px 2px'],
    ['2', '0 4px 8px'],
    ['3', '0 12px 24px'],
  ]),
]

/** A name the panel accepts: lowercase letters, digits and hyphens, starting with a letter. */
const VALID_NAME = /^[a-z][a-z0-9-]*$/u

/** One chip of the panel: a name and whether it is on. */
interface Chip {
  /** The chip's name. */
  readonly name: string
  /** Whether the item is on; an off chip stays in the panel. */
  readonly isOn: boolean
}

/** What the panel remembers. */
interface UpwardState {
  /** The chips, in the order they were added. */
  readonly chips: readonly Chip[]
  /** What the input holds. */
  readonly query: string
  /** Whether the list is open. */
  readonly isOpen: boolean
  /** The row highlighted in the list. */
  readonly highlight: number
  /** The sentence for the live region: what the last action did. */
  readonly note: string
}

/** What can happen to the panel, as the reducer {@link upwardReducer} takes it. */
type UpwardEvent =
  | { readonly type: 'type'; readonly query: string }
  | { readonly type: 'move'; readonly step: 1 | -1 | 'first' | 'last' }
  | { readonly type: 'close' }
  | { readonly type: 'hover'; readonly index: number }
  | { readonly type: 'add-highlighted' }
  | { readonly type: 'add-row'; readonly index: number }
  | { readonly type: 'add-typed' }
  | { readonly type: 'toggle'; readonly name: string }
  | { readonly type: 'remove'; readonly name: string }

/**
 * Finds the tokens a query matches: the names that begin with it first, then the ones that hold it, each group in the
 * list's order.
 *
 * The panel calls it on every change of the input, and the reducer calls it for the keys.
 *
 * @param query - What the reader typed.
 * @returns The matching tokens, none for an empty query.
 *
 * @example
 * ```ts
 * matchTokens('fa').map((token) => token.name) // => ['fade-25', 'fade-50', 'fade-75']
 * ```
 */
export function matchTokens(query: string): readonly StyleToken[] {
  const lowered = query.trim().toLowerCase()
  // Nothing typed lists nothing: the list opens on the first letter
  if (lowered === '') {
    return []
  }
  const beginning = TOKENS.filter((token) => token.name.startsWith(lowered))
  const holding = TOKENS.filter(
    (token) => !token.name.startsWith(lowered) && token.name.includes(lowered),
  )
  return [...beginning, ...holding]
}

/**
 * Gives the state the panel starts in.
 *
 * @param isOpen - Whether the panel starts with its list open, as the still shows it.
 * @returns The state: two chips, and an open list narrowed to `pad` or a closed one with an empty input.
 *
 * @example
 * ```ts
 * initialUpward(false).chips.map((chip) => chip.name) // => ['gap-2', 'round-md']
 * ```
 */
export function initialUpward(isOpen: boolean): UpwardState {
  return {
    chips: [
      { name: 'gap-2', isOn: true },
      { name: 'round-md', isOn: true },
    ],
    query: isOpen ? 'pad' : '',
    isOpen,
    highlight: 0,
    note: '',
  }
}

/**
 * Adds a name as a chip, or says why it cannot be added: a name that is already there, or one that is not a name.
 *
 * @param state - The state before.
 * @param name - The name to add.
 * @returns The state after: the chip added, the input empty and the list shut, or the same state with a note.
 */
function withChip(state: UpwardState, name: string): UpwardState {
  // Only a lowercase name made of letters, digits and hyphens is a token
  if (!VALID_NAME.test(name)) {
    return {
      ...state,
      note: `${name} is not a token name. Use lowercase letters, digits and hyphens.`,
    }
  }
  // A name already in the panel is never added twice
  if (state.chips.some((chip) => chip.name === name)) {
    return { ...state, note: `${name} is already in the panel.` }
  }
  return {
    ...state,
    chips: [...state.chips, { name, isOn: true }],
    query: '',
    isOpen: false,
    highlight: 0,
    note: `Added ${name}.`,
  }
}

/**
 * Works out where the highlight goes for a key, wrapping at both ends.
 *
 * @param step - 1 for Down, -1 for Up, or the first or last row.
 * @param highlight - The row highlighted now.
 * @param total - How many rows the list has.
 * @returns The row highlighted after the key.
 */
function movedHighlight(
  step: 1 | -1 | 'first' | 'last',
  highlight: number,
  total: number,
): number {
  // Home and End go to the ends of the list
  if (step === 'first' || step === 'last') {
    return step === 'first' ? 0 : total - 1
  }
  return (highlight + step + total) % total
}

/**
 * Works out the state after something happens to the panel. Typing opens the list at its first row; the arrows move the
 * highlight and open a shut list; Enter or a press on a row adds that token; the plus button adds exactly what is typed,
 * a free name that no token has; a chip's check box turns its item on and off and its remove button takes it away.
 *
 * The panel calls it for every change, key and press.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * upwardReducer(initialUpward(false), { type: 'type', query: 'fa' }).isOpen // => true
 * ```
 */
export function upwardReducer(
  state: UpwardState,
  event: UpwardEvent,
): UpwardState {
  const matches = matchTokens(state.query)
  // Each kind of event has its own rule
  switch (event.type) {
    case 'type':
      return {
        ...state,
        query: event.query,
        isOpen: event.query.trim() !== '',
        highlight: 0,
        note: '',
      }
    case 'move': {
      // A query that matches nothing has no list to move in
      if (matches.length === 0) {
        return state
      }
      return {
        ...state,
        isOpen: true,
        highlight: movedHighlight(event.step, state.highlight, matches.length),
      }
    }
    case 'close':
      return { ...state, isOpen: false }
    case 'hover':
      return { ...state, highlight: event.index }
    case 'add-highlighted': {
      const row = state.isOpen ? matches[state.highlight] : undefined
      // With no row to take, Enter adds what is typed, as the plus button does
      return withChip(state, row === undefined ? state.query.trim() : row.name)
    }
    case 'add-row': {
      const row = matches[event.index]
      return row === undefined ? state : withChip(state, row.name)
    }
    case 'add-typed':
      return withChip(state, state.query.trim())
    case 'toggle':
      return {
        ...state,
        chips: state.chips.map((chip) =>
          chip.name === event.name ? { ...chip, isOn: !chip.isOn } : chip,
        ),
        note: `${event.name} is ${state.chips.find((chip) => chip.name === event.name)?.isOn === true ? 'off' : 'on'}.`,
      }
    case 'remove':
      return {
        ...state,
        chips: state.chips.filter((chip) => chip.name !== event.name),
        note: `Removed ${event.name}.`,
      }
  }
}

/**
 * Says in words how many chips are on, for the readout beside the input.
 *
 * @param chips - The panel's chips.
 * @returns The readout.
 *
 * @example
 * ```ts
 * readoutOf([{ name: 'a', isOn: true }, { name: 'b', isOn: false }]) // => '1 on, 1 off'
 * ```
 */
export function readoutOf(chips: readonly Chip[]): string {
  const on = chips.filter((chip) => chip.isOn).length
  return `${String(on)} on, ${String(chips.length - on)} off`
}

/**
 * Works out where a scrolling list's top must go to keep one row in sight, moving it as little as it can.
 *
 * The panel calls it when the highlight moves, so that a row reached by the arrow keys is never out of the capped list.
 *
 * @param rowTop - The row's distance from the top of the list's content.
 * @param rowHeight - The row's height.
 * @param scrollTop - How far the list is scrolled now.
 * @param viewHeight - The height of the list's window.
 * @returns The scroll distance to set: the same when the row is already in sight.
 *
 * @example
 * ```ts
 * scrollTopFor(400, 40, 0, 240) // => 200
 * ```
 */
export function scrollTopFor(
  rowTop: number,
  rowHeight: number,
  scrollTop: number,
  viewHeight: number,
): number {
  // A row above the window brings its top to the window's top
  if (rowTop < scrollTop) {
    return rowTop
  }
  // A row below the window brings its foot to the window's foot
  if (rowTop + rowHeight > scrollTop + viewHeight) {
    return rowTop + rowHeight - viewHeight
  }
  return scrollTop
}

/**
 * Tells what a key does in the input, when it does something here: Down, Up, Home and End move the highlight (Home and
 * End only while the list is open, since they move the caret otherwise), Enter adds, Escape shuts the list.
 *
 * @param key - The key's name.
 * @param isOpen - Whether the list is open.
 * @returns The event for the reducer, or `null` when the key is the page's.
 *
 * @example
 * ```ts
 * keyEventOf('ArrowDown', false) // => { type: 'move', step: 1 }
 * ```
 */
export function keyEventOf(key: string, isOpen: boolean): UpwardEvent | null {
  // Each key the input answers
  switch (key) {
    case 'ArrowDown':
      return { type: 'move', step: 1 }
    case 'ArrowUp':
      return { type: 'move', step: -1 }
    case 'Home':
      return isOpen ? { type: 'move', step: 'first' } : null
    case 'End':
      return isOpen ? { type: 'move', step: 'last' } : null
    case 'Enter':
      return { type: 'add-highlighted' }
    case 'Escape':
      return isOpen ? { type: 'close' } : null
    default:
      return null
  }
}
