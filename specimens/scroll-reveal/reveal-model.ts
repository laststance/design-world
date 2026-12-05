/**
 * The rules of a scroll reveal, with no DOM in them: which blocks wait, which fade up and which are shown, as blocks
 * cross the trigger line and as the person changes the switch, replays or asks for less motion. The specimen's hook
 * feeds the reducer from an IntersectionObserver and its components only draw the answer.
 */

/** How long the blocks that come into view together wait for one another, in ms: the stagger of a row of features. */
const STAGGER_MS = 90

/** How many steps of the stagger there are at most, so that a long run of blocks does not make the last one wait long. */
const MAX_STAGGER_STEPS = 3

/** The share of the scroll container's height, at its bottom, where a block has not come into view yet. */
const TRIGGER_MARGIN_RATIO = 0.12

/** The root margin the observer is given: the bottom of the container is cut by {@link TRIGGER_MARGIN_RATIO}. */
export const TRIGGER_ROOT_MARGIN = '0px 0px -12% 0px'

/** Where one block stands: waiting below the line, on its way up, or shown. */
export type RevealStatus = 'waiting' | 'revealing' | 'revealed'

/** One block's state: its status and how long its fade waits before it starts. */
export interface BlockState {
  /** Where the block stands. */
  readonly status: RevealStatus
  /** How long the fade waits to start, in ms, while the block is revealing. */
  readonly delayMs: number
}

/** The named states of the whole page, which the panel and the key say in words. */
type RevealPhase =
  'reduced-motion' | 'revealing' | 'waiting' | 'revealed'

/** The name of each state of the page, as it is shown. */
export const PHASE_NAMES: Readonly<Record<RevealPhase, string>> = {
  'reduced-motion': 'Reduced motion',
  revealing: 'Revealing',
  waiting: 'Waiting',
  revealed: 'Revealed',
}

/** Everything the reveal's rules know. */
export interface RevealState {
  /** The ids of the blocks, in the order they stand on the page. */
  readonly order: readonly string[]
  /** Each block's state, by id. */
  readonly blocks: Readonly<Record<string, BlockState>>
  /** Whether a block stays shown once it has been (the switch's on side). */
  readonly isOnce: boolean
  /** Whether the person asked their system for less motion: every block is then shown at once. */
  readonly isMotionReduced: boolean
  /** How many times Replay has been pressed, so that the observer starts again each time. */
  readonly replayCount: number
  /** The sentence that says what the last change did. */
  readonly message: string
}

/** What can happen to the page's blocks. */
export type RevealAction =
  | { readonly type: 'arm'; readonly waitingIds: readonly string[] }
  | { readonly type: 'enter'; readonly ids: readonly string[] }
  | { readonly type: 'leave'; readonly ids: readonly string[] }
  | { readonly type: 'settle'; readonly id: string }
  | { readonly type: 'once'; readonly isOnce: boolean }
  | { readonly type: 'motion'; readonly isReduced: boolean }
  | { readonly type: 'replay' }

/**
 * Builds the state of some blocks by id, in one pass.
 *
 * @param ids - The blocks.
 * @param build - Makes one block's state from its id and its place in the list.
 * @returns The states, by id.
 */
function statesOf(
  ids: readonly string[],
  build: (id: string, index: number) => BlockState,
): Record<string, BlockState> {
  return Object.fromEntries(
    ids.map((id, index): [string, BlockState] => [id, build(id, index)]),
  )
}

/**
 * Builds the state of every block when they all get the same status, with no wait.
 *
 * @param ids - The blocks.
 * @param status - The status they all get.
 * @returns The states, by id.
 */
function allWith(
  ids: readonly string[],
  status: RevealStatus,
): Record<string, BlockState> {
  return statesOf(ids, () => ({ status, delayMs: 0 }))
}

/**
 * Builds the state the page starts in: every block shown, so that a page whose script never runs loses nothing. The
 * hook arms the blocks below the fold once it has mounted.
 *
 * The specimen's reducer starts from it.
 *
 * @param order - The ids of the blocks in page order.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialRevealState(['a', 'b'], false).blocks.a.status // => 'revealed'
 * ```
 */
export function initialRevealState(
  order: readonly string[],
  isMotionReduced: boolean,
): RevealState {
  return {
    order,
    blocks: allWith(order, 'revealed'),
    isOnce: true,
    isMotionReduced,
    replayCount: 0,
    message:
      'Every block is shown until the script arms the ones below the fold.',
  }
}

/**
 * Gives one block's state; a block the state does not know is shown, as every block is before the script runs.
 *
 * The specimen asks it for each block it draws.
 *
 * @param state - The page's state.
 * @param id - The block's id.
 * @returns The block's status and wait.
 *
 * @example
 * ```ts
 * blockStateOf(initialRevealState(['a'], false), 'a') // => { status: 'revealed', delayMs: 0 }
 * ```
 */
export function blockStateOf(state: RevealState, id: string): BlockState {
  return state.blocks[id] ?? { status: 'revealed', delayMs: 0 }
}

/**
 * Says how many blocks there are in each status.
 *
 * The status panel prints the three numbers, and {@link phaseOf} reads them.
 *
 * @param state - The page's state.
 * @returns How many blocks wait, are revealing and are revealed.
 *
 * @example
 * ```ts
 * countsOf(initialRevealState(['a', 'b'], false)) // => { waiting: 0, revealing: 0, revealed: 2 }
 * ```
 */
export function countsOf(state: RevealState): Record<RevealStatus, number> {
  const counts: Record<RevealStatus, number> = {
    waiting: 0,
    revealing: 0,
    revealed: 0,
  }
  // One count for each block
  for (const block of Object.values(state.blocks)) {
    counts[block.status] += 1
  }
  return counts
}

/**
 * Names the state of the whole page: less motion first, then a fade on its way, then blocks still waiting, else all shown.
 *
 * The status panel reads it on every render.
 *
 * @param state - The page's state.
 * @returns One of the four named states.
 *
 * @example
 * ```ts
 * phaseOf(initialRevealState(['a'], false)) // => 'revealed'
 * ```
 */
export function phaseOf(state: RevealState): RevealPhase {
  const counts = countsOf(state)
  // A person who asked for less motion sees every block at once, whatever the counts say
  if (state.isMotionReduced) {
    return 'reduced-motion'
  }
  // A fade on its way names the page, even while other blocks wait
  if (counts.revealing > 0) {
    return 'revealing'
  }
  return counts.waiting > 0 ? 'waiting' : 'revealed'
}

/**
 * Picks the blocks that stand below the trigger line: those whose top edge is lower than the line.
 *
 * The hook calls it once the page has mounted, to know which blocks to hide, with the position of each block and the line.
 *
 * @param tops - Each block's id and the y of its top edge, in the page's px.
 * @param lineY - The y of the trigger line, in the page's px.
 * @returns The ids of the blocks below the line, in the order given.
 *
 * @example
 * ```ts
 * blocksBelowLine([{ id: 'a', top: 10 }, { id: 'b', top: 500 }], 400) // => ['b']
 * ```
 */
export function blocksBelowLine(
  tops: readonly { readonly id: string; readonly top: number }[],
  lineY: number,
): string[] {
  return tops.filter(({ top }) => top > lineY).map(({ id }) => id)
}

/**
 * Gives where the trigger line stands for a container: its bottom edge raised by {@link TRIGGER_MARGIN_RATIO} of its height.
 *
 * @param container - The container's top and bottom edges, in the page's px.
 * @returns The y of the line.
 *
 * @example
 * ```ts
 * triggerLineOf({ top: 100, bottom: 500 }) // => 452
 * ```
 */
export function triggerLineOf(container: {
  readonly top: number
  readonly bottom: number
}): number {
  const height = container.bottom - container.top
  return container.bottom - height * TRIGGER_MARGIN_RATIO
}

/**
 * Sets the state of some blocks, and leaves the others as they are.
 *
 * @param state - The state before.
 * @param changes - The new state of each block to change, by id.
 * @param message - What the change says.
 * @returns The state after, or the same object when nothing changes.
 */
function withBlocks(
  state: RevealState,
  changes: Readonly<Record<string, BlockState>>,
  message: string,
): RevealState {
  // Nothing changed, nothing to say
  if (Object.keys(changes).length === 0) {
    return state
  }
  return { ...state, blocks: { ...state.blocks, ...changes }, message }
}

/**
 * Says the sentence for a number of blocks: `Revealing 1 block.`, `Hid 3 blocks again.`
 *
 * @param verb - What was done, such as `Revealing`.
 * @param count - How many blocks.
 * @param ending - What follows the noun, such as ` again`, or nothing.
 * @returns The sentence.
 */
function sentenceOf(verb: string, count: number, ending = ''): string {
  return `${verb} ${String(count)} ${count === 1 ? 'block' : 'blocks'}${ending}.`
}

/**
 * Applies blocks coming into view: the waiting ones among them fade up, each after its place in the stagger, or at once
 * when motion is reduced. A block that is not waiting does nothing.
 *
 * @param state - The state before.
 * @param ids - The blocks that came into view together.
 * @returns The state after.
 */
function entered(state: RevealState, ids: readonly string[]): RevealState {
  const waiting = state.order.filter(
    (id) => ids.includes(id) && state.blocks[id]?.status === 'waiting',
  )
  const changes = statesOf(waiting, (_id, index) =>
    state.isMotionReduced
      ? { status: 'revealed', delayMs: 0 }
      : {
          status: 'revealing',
          delayMs: Math.min(index, MAX_STAGGER_STEPS) * STAGGER_MS,
        },
  )
  const verb = state.isMotionReduced ? 'Showing' : 'Revealing'
  return withBlocks(state, changes, sentenceOf(verb, waiting.length))
}

/**
 * Applies blocks leaving the view: with the switch on once, or with less motion, nothing happens; otherwise a block that
 * was shown waits again, to fade up the next time it comes in.
 *
 * @param state - The state before.
 * @param ids - The blocks that left the view.
 * @returns The state after.
 */
function left(state: RevealState, ids: readonly string[]): RevealState {
  // Once means a block stays shown, and less motion means no block ever hides
  if (state.isOnce || state.isMotionReduced) {
    return state
  }
  const shown = state.order.filter(
    (id) => ids.includes(id) && state.blocks[id]?.status !== 'waiting',
  )
  return withBlocks(
    state,
    allWith(shown, 'waiting'),
    sentenceOf('Hid', shown.length, ' again'),
  )
}

/**
 * Applies the replay: every block waits again and the count goes up, so that the observer starts again and the blocks
 * in view fade up from the top. With less motion nothing hides.
 *
 * @param state - The state before.
 * @returns The state after.
 */
function replayed(state: RevealState): RevealState {
  const replayCount = state.replayCount + 1
  // Less motion: a replay would only blink, so every block stays shown
  if (state.isMotionReduced) {
    return {
      ...state,
      replayCount,
      message:
        'Replay changes nothing with less motion: every block stays shown.',
    }
  }
  return {
    ...state,
    replayCount,
    blocks: allWith(state.order, 'waiting'),
    message:
      'Replay: every block waits again, and the first ones fade up from the top.',
  }
}

/**
 * Applies a person's change of motion setting: with less motion every block is shown at once; with motion back, the
 * blocks stay as they are and the next blocks to come in fade up.
 *
 * @param state - The state before.
 * @param isReduced - Whether the person now asks for less motion.
 * @returns The state after.
 */
function motionChanged(state: RevealState, isReduced: boolean): RevealState {
  // Motion back leaves the blocks as they are
  if (!isReduced) {
    return { ...state, isMotionReduced: false }
  }
  return {
    ...state,
    isMotionReduced: true,
    blocks: allWith(state.order, 'revealed'),
    message: 'Less motion: every block is shown at once.',
  }
}

/**
 * Applies the end of a block's fade: a block that was revealing is shown. Any other block is left as it is, because a
 * fade that was cut short by the block hiding again ends with an event too.
 *
 * @param state - The state before.
 * @param id - The block whose fade ended.
 * @returns The state after.
 */
function settled(state: RevealState, id: string): RevealState {
  // Only a block on its way up becomes shown
  if (state.blocks[id]?.status !== 'revealing') {
    return state
  }
  return { ...state, blocks: { ...state.blocks, ...allWith([id], 'revealed') } }
}

/**
 * The reveal's reducer: applies what happened to the page's blocks.
 *
 * The specimen's hook runs it with every arming, every crossing of the trigger line, every end of a fade and every change
 * of the switch, the replay and the motion setting.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * revealReducer(armed, { type: 'enter', ids: ['a'] }).blocks.a.status // => 'revealing'
 * ```
 */
export function revealReducer(
  state: RevealState,
  action: RevealAction,
): RevealState {
  // One case for each thing that can happen to the blocks
  switch (action.type) {
    case 'arm':
      // Less motion shows every block and hides none
      return state.isMotionReduced
        ? state
        : withBlocks(
            state,
            allWith(action.waitingIds, 'waiting'),
            sentenceOf('Waiting:', action.waitingIds.length, ' below the fold'),
          )
    case 'enter':
      return entered(state, action.ids)
    case 'leave':
      return left(state, action.ids)
    case 'settle':
      return settled(state, action.id)
    case 'once':
      return {
        ...state,
        isOnce: action.isOnce,
        message: action.isOnce
          ? 'Reveal once: a block stays shown after it has come in.'
          : 'Reveal every time: a block hides when it leaves and fades up when it comes back.',
      }
    case 'motion':
      return motionChanged(state, action.isReduced)
    case 'replay':
      return replayed(state)
  }
}
