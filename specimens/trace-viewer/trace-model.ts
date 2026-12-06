/** One box of the diagram: a call of the made-up program, with the line it stands on and how often it ran. */
interface Span {
  /** The span's id, which is the name of the function it ran. */
  readonly id: string
  /** The function's name, as the box and the code write it. */
  readonly fn: string
  /** The line of the source the call stands on (1 is the first line). */
  readonly line: number
  /** The lane the box stands in (1 is the leftmost). */
  readonly lane: number
  /** The step of the box, from 0 at the top: a box stands lower than the box it waited for. */
  readonly row: number
  /** How many times the call ran. */
  readonly runs: number
}

/** One column of the diagram. */
interface Lane {
  /** The lane's number, from 1. */
  readonly id: number
  /** The lane's name, written in its header so that colour never says it alone. */
  readonly label: string
}

/** A chain of calls that each started the next, which the tree lists. */
interface Chain {
  /** The chain's id. */
  readonly id: string
  /** The chain's name in the tree. */
  readonly label: string
  /** The spans of the chain, in the order they ran. */
  readonly spanIds: readonly string[]
}

/** A piece of a line of source: plain text, or the name of a function that a box stands for. */
interface CodeSegment {
  /** The text, with its own spaces. */
  readonly text: string
  /** The span's id when the piece is that function's name. */
  readonly fn?: string
}

/** The ways a key moves the selection. */
export type Direction = 'up' | 'down' | 'left' | 'right' | 'first' | 'last'

/** The pane a narrow window shows, one at a time. */
export type Pane = 'chains' | 'code' | 'lanes'

/** The size of the diagram's rows. */
type TraceZoom = 'in' | 'out'

/** The lanes of the made-up run. */
export const LANES: readonly Lane[] = [
  { id: 1, label: 'Lane 1 · main' },
  { id: 2, label: 'Lane 2 · covers' },
  { id: 3, label: 'Lane 3 · notes' },
]

/** The boxes of the made-up run of a shelf loader, in the order the run began them. */
export const SPANS: readonly Span[] = [
  { id: 'load', fn: 'load', line: 12, lane: 1, row: 0, runs: 1 },
  { id: 'getShelf', fn: 'getShelf', line: 2, lane: 1, row: 1, runs: 1 },
  { id: 'getCovers', fn: 'getCovers', line: 5, lane: 2, row: 2, runs: 1 },
  { id: 'resize', fn: 'resize', line: 6, lane: 2, row: 3, runs: 3 },
  { id: 'cache', fn: 'cache', line: 7, lane: 2, row: 4, runs: 3 },
  { id: 'getNotes', fn: 'getNotes', line: 8, lane: 3, row: 2, runs: 1 },
  { id: 'trim', fn: 'trim', line: 8, lane: 3, row: 3, runs: 2 },
  { id: 'publish', fn: 'publish', line: 10, lane: 1, row: 5, runs: 1 },
]

/** The chains the tree lists. */
export const CHAINS: readonly Chain[] = [
  {
    id: 'from-line-5',
    label: 'Chain from line 5',
    spanIds: ['getCovers', 'resize', 'cache'],
  },
  {
    id: 'from-line-8',
    label: 'Chain from line 8',
    spanIds: ['getNotes', 'trim'],
  },
  { id: 'to-line-10', label: 'Chain to line 10', spanIds: ['publish'] },
]

/** The source the boxes belong to, line by line. */
export const CODE: readonly (readonly CodeSegment[])[] = [
  [{ text: 'async function load() {' }],
  [
    { text: '  const shelf = await ' },
    { text: 'getShelf', fn: 'getShelf' },
    { text: '()' },
  ],
  [{ text: '  const [covers, notes] =' }],
  [{ text: '    await Promise.all([' }],
  [
    { text: '      ' },
    { text: 'getCovers', fn: 'getCovers' },
    { text: '(shelf)' },
  ],
  [{ text: '        .then(' }, { text: 'resize', fn: 'resize' }, { text: ')' }],
  [{ text: '        .then(' }, { text: 'cache', fn: 'cache' }, { text: '),' }],
  [
    { text: '      ' },
    { text: 'getNotes', fn: 'getNotes' },
    { text: '(shelf).then(' },
    { text: 'trim', fn: 'trim' },
    { text: '),' },
  ],
  [{ text: '    ])' }],
  [
    { text: '  await ' },
    { text: 'publish', fn: 'publish' },
    { text: '(covers, notes)' },
  ],
  [{ text: '}' }],
  [{ text: 'load', fn: 'load' }, { text: '()' }],
]

/** The height of a row of the diagram: 72px, and 48px zoomed out, so that a box keeps 44px of height with its 2px margins. */
export const ROW_HEIGHT_PX = { in: 72, out: 48 } as const

/** How many steps the diagram has: one more than the lowest box's row. */
export const ROW_COUNT: number = Math.max(...SPANS.map((span) => span.row)) + 1

/** What the specimen holds: the choice, the chains the tree shows open, the size of the rows and the pane of a narrow window. */
interface TraceState {
  /** The id of the chosen span, or `null` while nothing is chosen. */
  readonly selectedId: string | null
  /** The ids of the chains the tree shows open. */
  readonly openChains: readonly string[]
  /** The size of the diagram's rows. */
  readonly zoom: TraceZoom
  /** The pane a narrow window shows. */
  readonly pane: Pane
}

/** What a reader can do: choose a span or none, open or close a chain, change the zoom, change the pane. */
type TraceAction =
  | { readonly type: 'select'; readonly id: string | null }
  | { readonly type: 'toggleChain'; readonly id: string }
  | { readonly type: 'zoom'; readonly zoom: TraceZoom }
  | { readonly type: 'pane'; readonly pane: Pane }

/**
 * Gives the state the specimen starts in: the box resize chosen, so that the first screen shows a ring, a boxed line of the
 * source and an open chain, the rows large, and the diagram showing on a narrow window. Clear choice puts the choice away.
 *
 * Called by the specimen's reducer hook as its initial state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTraceState().selectedId // => 'resize'
 * ```
 */
export function initialTraceState(): TraceState {
  return {
    selectedId: 'resize',
    openChains: ['from-line-5'],
    zoom: 'in',
    pane: 'lanes',
  }
}

/**
 * Finds a span by its id.
 *
 * @param id - A span's id, or `null`.
 * @returns The span, or `undefined` when the id is `null` or names none.
 *
 * @example
 * ```ts
 * findSpan('resize')?.runs // => 3
 * ```
 */
export function findSpan(id: string | null): Span | undefined {
  return SPANS.find((span) => span.id === id)
}

/**
 * Finds the chain a span belongs to.
 *
 * @param spanId - A span's id.
 * @returns The chain's id, or `undefined` when no chain holds the span.
 *
 * @example
 * ```ts
 * chainOf('trim') // => 'from-line-8'
 * ```
 */
export function chainOf(spanId: string): string | undefined {
  return CHAINS.find((chain) => chain.spanIds.includes(spanId))?.id
}

/**
 * Lists the spans of one lane from the top down.
 *
 * @param lane - The lane's number.
 * @returns The lane's spans, ordered by their step.
 *
 * @example
 * ```ts
 * spansOfLane(3).map((span) => span.id) // => ['getNotes', 'trim']
 * ```
 */
export function spansOfLane(lane: number): Span[] {
  return SPANS.filter((span) => span.lane === lane).toSorted(
    (first, second) => first.row - second.row,
  )
}

/**
 * Works out which span a key moves the choice to. Up and Down walk the lane the choice is in, Left and Right go to the
 * neighbouring lane's span whose step is nearest, Home and End go to the first and last span of the lane. With no choice
 * yet every key lands on the first span of the first lane, and at an edge the choice stays where it is.
 *
 * Called when a key goes down on a box of the diagram.
 *
 * @param fromId - The id of the span that has the choice, or `null`.
 * @param direction - The key's direction.
 * @returns The id of the span the choice moves to.
 *
 * @example
 * ```ts
 * moveSelection('getShelf', 'right') // => 'getCovers'
 * moveSelection('cache', 'down') // => 'cache'
 * ```
 */
export function moveSelection(
  fromId: string | null,
  direction: Direction,
): string {
  const from = findSpan(fromId)
  // With no choice yet, any key lands on the first span of the first lane
  if (from === undefined) {
    return spansOfLane(1)[0]?.id ?? SPANS[0]?.id ?? ''
  }
  const inLane = spansOfLane(from.lane)
  const place = inLane.findIndex((span) => span.id === from.id)
  // Home goes to the top of the lane
  if (direction === 'first') {
    return inLane[0]?.id ?? from.id
  }
  // End goes to the bottom of the lane
  if (direction === 'last') {
    return inLane.at(-1)?.id ?? from.id
  }
  // Up and Down walk the lane and stop at its ends
  if (direction === 'up' || direction === 'down') {
    const next = inLane[place + (direction === 'up' ? -1 : 1)]
    return next?.id ?? from.id
  }
  const neighbour = spansOfLane(from.lane + (direction === 'left' ? -1 : 1))
  // A neighbouring lane with no span, or none at all, leaves the choice where it is
  const nearest = neighbour.toSorted(
    (first, second) =>
      Math.abs(first.row - from.row) - Math.abs(second.row - from.row) ||
      first.row - second.row,
  )[0]
  return nearest?.id ?? from.id
}

/**
 * Says in words how often a span ran and in which lane, which a box adds to its name for a screen reader.
 *
 * @param span - The span.
 * @returns For example `ran 3 times, lane 2`.
 *
 * @example
 * ```ts
 * describeRun({ id: 'resize', fn: 'resize', line: 6, lane: 2, row: 3, runs: 3 }) // => 'ran 3 times, lane 2'
 * ```
 */
export function describeRun(span: Span): string {
  return `ran ${String(span.runs)} ${span.runs === 1 ? 'time' : 'times'}, lane ${String(span.lane)}`
}

/**
 * Says in words what a span is, for the status line.
 *
 * @param span - The span.
 * @returns For example `resize, line 6, ran 3 times, lane 2`.
 *
 * @example
 * ```ts
 * describeSpan({ id: 'cache', fn: 'cache', line: 7, lane: 2, row: 4, runs: 1 }) // => 'cache, line 7, ran 1 time, lane 2'
 * ```
 */
export function describeSpan(span: Span): string {
  return `${span.fn}, line ${String(span.line)}, ${describeRun(span)}`
}

/**
 * Writes the line of the status that tells the choice in words, so that the outline is never the only sign.
 *
 * @param selectedId - The id of the chosen span, or `null`.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * statusLine(null) // => 'Nothing is chosen. Choose a box in the lanes.'
 * ```
 */
export function statusLine(selectedId: string | null): string {
  const span = findSpan(selectedId)
  // Nothing chosen says so and says where to start
  if (span === undefined) {
    return 'Nothing is chosen. Choose a box in the lanes.'
  }
  return `Chosen: ${describeSpan(span)}.`
}

/**
 * Applies what a reader did to the state. Choosing a span also opens the chain it belongs to, so that the tree shows
 * where the box sits.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * traceReducer(initialTraceState(), { type: 'select', id: 'trim' }).openChains // => ['from-line-8']
 * ```
 */
export function traceReducer(
  state: TraceState,
  action: TraceAction,
): TraceState {
  // Each kind of action changes one part of the state
  switch (action.type) {
    case 'select': {
      const chain = action.id === null ? undefined : chainOf(action.id)
      const isNew = chain !== undefined && !state.openChains.includes(chain)
      return {
        ...state,
        selectedId: action.id,
        openChains: isNew ? [...state.openChains, chain] : state.openChains,
      }
    }
    case 'toggleChain': {
      return {
        ...state,
        openChains: state.openChains.includes(action.id)
          ? state.openChains.filter((id) => id !== action.id)
          : [...state.openChains, action.id],
      }
    }
    case 'zoom': {
      return { ...state, zoom: action.zoom }
    }
    case 'pane': {
      return { ...state, pane: action.pane }
    }
  }
}
