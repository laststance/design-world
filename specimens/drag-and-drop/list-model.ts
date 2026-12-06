/**
 * The model of the drag and drop specimen: one list of four tasks that a mouse, a finger and the keyboard reorder, the
 * item in hand, the sentence the status line says at each step, and the arithmetic that turns a pointer's height into the
 * place the item would land. It holds no React and no page, so that the order and the sentences are tested without a
 * browser.
 */

/** One task of the list. */
interface ListItem {
  /** The task's id, unique in the list. */
  readonly id: string
  /** The task's words, which its grip is named after. */
  readonly title: string
}

/** The four tasks of the made-up backlog, in the order the page starts with. */
const ITEMS: readonly ListItem[] = [
  { id: 'brief', title: 'Draft the brief' },
  { id: 'invoice', title: 'Send invoice' },
  { id: 'files', title: 'Review files' },
  { id: 'demo', title: 'Book the demo' },
]

/** What lifts an item: a pointer's drag or the keyboard's Space. */
type HeldBy = 'pointer' | 'keyboard'

/** An item in hand: where it came from, where it would land, and what holds it. */
export interface Held {
  /** The id of the item in hand. */
  readonly id: string
  /** The place it was lifted from, counting from 0. */
  readonly fromIndex: number
  /** The place it would land, counting from 0 in the list without it. */
  readonly targetIndex: number
  /** What holds it. */
  readonly by: HeldBy
}

/** What the page remembers: the order, the item in hand, the order before the last drop, and the status line. */
export interface ListState {
  /** The ids of the tasks, first to last. */
  readonly order: readonly string[]
  /** The item in hand, or `null` while none is. */
  readonly held: Held | null
  /** The id of the item that the last drop moved, while the page still shows it as dropped; `null` otherwise. */
  readonly droppedId: string | null
  /** The order before the last drop, which Undo puts back; `null` when there is nothing to undo. */
  readonly before: readonly string[] | null
  /** The sentence the status line shows. */
  readonly message: string
}

/** What a reader does: lifts an item, aims it, drops it, puts it back, or undoes the last drop. */
export type ListAction =
  | { readonly type: 'grab'; readonly id: string; readonly by: HeldBy }
  | { readonly type: 'aim'; readonly targetIndex: number }
  | { readonly type: 'drop' }
  | { readonly type: 'cancel' }
  | { readonly type: 'undo' }

/**
 * Gives the state the page starts in: the four tasks in their order, nothing in hand, nothing to undo.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialListState().order // => ['brief', 'invoice', 'files', 'demo']
 * ```
 */
export function initialListState(): ListState {
  return {
    order: ITEMS.map((item) => item.id),
    held: null,
    droppedId: null,
    before: null,
    message: 'Nothing moved yet.',
  }
}

/**
 * Finds the words of a task.
 *
 * @param id - The task's id.
 * @returns Its title, or the id itself for an id the list does not hold.
 *
 * @example
 * ```ts
 * titleOf('invoice') // => 'Send invoice'
 * ```
 */
export function titleOf(id: string): string {
  return ITEMS.find((item) => item.id === id)?.title ?? id
}

/**
 * Moves one id of a list to another place and leaves the rest in their order.
 *
 * @param order - The ids, first to last.
 * @param fromIndex - Where the id is now.
 * @param toIndex - Where it lands, counting in the list without it.
 * @returns A new list.
 *
 * @example
 * ```ts
 * moveId(['a', 'b', 'c'], 0, 2) // => ['b', 'c', 'a']
 * ```
 */
export function moveId(
  order: readonly string[],
  fromIndex: number,
  toIndex: number,
): string[] {
  const rest = order.filter((_, index) => index !== fromIndex)
  const moved = order[fromIndex]
  // An index outside the list moves nothing
  if (moved === undefined) {
    return [...order]
  }
  return [...rest.slice(0, toIndex), moved, ...rest.slice(toIndex)]
}

/**
 * Says where an item stands, as a status line says it.
 *
 * @param index - The place, counting from 0.
 * @param total - How many items the list has.
 * @returns The place in words, with the end it is at when it is at one.
 *
 * @example
 * ```ts
 * placeWords(0, 4) // => '1 of 4, the first place'
 * placeWords(3, 4) // => '4 of 4, the last place'
 * placeWords(1, 4) // => '2 of 4'
 * ```
 */
export function placeWords(index: number, total: number): string {
  const place = `${String(index + 1)} of ${String(total)}`
  // The two ends are named, so that a reader who cannot see the list knows it can go no further
  if (index === 0) {
    return `${place}, the first place`
  }
  // The last place is named too
  if (index === total - 1) {
    return `${place}, the last place`
  }
  return place
}

/**
 * Turns a pointer's height into the place the item in hand would land: the number of the other items whose middle lies
 * above the pointer.
 *
 * @param middles - The vertical middles of the items other than the one in hand, first to last, in the page's units.
 * @param pointerY - The pointer's height in the same units.
 * @returns A place from 0 to the number of other items.
 *
 * @example
 * ```ts
 * targetIndexAt([20, 80, 140], 100) // => 2
 * targetIndexAt([20, 80, 140], 5) // => 0
 * ```
 */
export function targetIndexAt(
  middles: readonly number[],
  pointerY: number,
): number {
  return middles.filter((middle) => middle < pointerY).length
}

/**
 * Lifts an item. Lifting by the keyboard says how to move it; lifting by a pointer only says it is up.
 *
 * @param state - The state before.
 * @param id - The item lifted.
 * @param by - What lifts it.
 * @returns The state with the item in hand, or the same state for an id the list does not hold.
 */
function lift(state: ListState, id: string, by: HeldBy): ListState {
  const fromIndex = state.order.indexOf(id)
  // An id the list does not hold lifts nothing
  if (fromIndex < 0) {
    return state
  }
  const title = titleOf(id)
  const place = placeWords(fromIndex, state.order.length)
  return {
    ...state,
    droppedId: null,
    held: { id, fromIndex, targetIndex: fromIndex, by },
    message:
      by === 'keyboard'
        ? `${title} picked up at ${place}. Press the Up and Down arrows to move it, Space to drop it, Escape to put it back.`
        : `${title} picked up.`,
  }
}

/**
 * Aims the item in hand at a place. The keyboard's status line says where it would land; a pointer's does not talk
 * while it moves.
 *
 * @param state - The state before.
 * @param held - The item in hand.
 * @param targetIndex - The place asked for, which is held inside the list.
 * @returns The state with the new place.
 */
function aim(state: ListState, held: Held, targetIndex: number): ListState {
  const total = state.order.length
  const place = Math.min(Math.max(targetIndex, 0), total - 1)
  return {
    ...state,
    held: { ...held, targetIndex: place },
    message:
      held.by === 'keyboard'
        ? `${titleOf(held.id)} at ${placeWords(place, total)}. Press Space to drop it.`
        : state.message,
  }
}

/**
 * Puts the item in hand back where it was lifted from, and says so.
 *
 * @param state - The state before.
 * @param held - The item in hand.
 * @returns The state with nothing in hand.
 */
function putBack(state: ListState, held: Held): ListState {
  return {
    ...state,
    held: null,
    message: `${titleOf(held.id)} put back at ${placeWords(held.fromIndex, state.order.length)}.`,
  }
}

/**
 * Drops the item in hand at the place it is aimed at, keeps the order before it for Undo, and says where it landed. A
 * drop at the place the item came from changes nothing.
 *
 * @param state - The state before.
 * @param held - The item in hand.
 * @returns The state with nothing in hand.
 */
function drop(state: ListState, held: Held): ListState {
  const title = titleOf(held.id)
  // A drop at the place the item came from changes nothing
  if (held.targetIndex === held.fromIndex) {
    return {
      ...state,
      held: null,
      message: `${title} stays at ${placeWords(held.fromIndex, state.order.length)}.`,
    }
  }
  return {
    order: moveId(state.order, held.fromIndex, held.targetIndex),
    held: null,
    droppedId: held.id,
    before: state.order,
    message: `${title} moved to ${placeWords(held.targetIndex, state.order.length)}.`,
  }
}

/**
 * Puts the order before the last drop back. There is nothing to undo before a drop.
 *
 * @param state - The state before.
 * @returns The state with the earlier order, or the same state when there is none.
 */
function undo(state: ListState): ListState {
  // There is nothing to undo before a drop
  if (state.before === null) {
    return state
  }
  return {
    ...state,
    order: state.before,
    before: null,
    droppedId: null,
    message: 'Move undone.',
  }
}

/**
 * Works out the next state after a reader's step: lifting, aiming, dropping, putting back or undoing.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * const lifted = listReducer(initialListState(), { type: 'grab', id: 'invoice', by: 'keyboard' })
 * listReducer(listReducer(lifted, { type: 'aim', targetIndex: 0 }), { type: 'drop' }).order
 * // => ['invoice', 'brief', 'files', 'demo']
 * ```
 */
export function listReducer(state: ListState, action: ListAction): ListState {
  // Lifting needs no item in hand
  if (action.type === 'grab') {
    return lift(state, action.id, action.by)
  }
  // Undo needs no item in hand either
  if (action.type === 'undo') {
    return undo(state)
  }
  const held = state.held
  // The other steps are about an item in hand
  if (held === null) {
    return state
  }
  // Aiming moves the line of the item in hand
  if (action.type === 'aim') {
    return aim(state, held, action.targetIndex)
  }
  // Putting back ends the hold without a drop
  if (action.type === 'cancel') {
    return putBack(state, held)
  }
  return drop(state, held)
}

/**
 * Says what a key press does to the grip of an item: Space or Enter lifts it, and with it lifted the Up and Down arrows
 * (and Home and End) aim it, Space or Enter drops it and Escape puts it back. Any other key, and any key on the grip of
 * another item while one is in hand, does nothing.
 *
 * The grips' key handler asks it for every key pressed on a grip.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param held - The item in hand, or `null`.
 * @param id - The item whose grip has the focus.
 * @param total - How many items the list has.
 * @returns The step to take, or `null` when the key is not one of the list's.
 *
 * @example
 * ```ts
 * keyActionFor(' ', null, 'invoice', 4) // => { type: 'grab', id: 'invoice', by: 'keyboard' }
 * keyActionFor('ArrowDown', { id: 'invoice', fromIndex: 1, targetIndex: 1, by: 'keyboard' }, 'invoice', 4) // => { type: 'aim', targetIndex: 2 }
 * ```
 */
export function keyActionFor(
  key: string,
  held: Held | null,
  id: string,
  total: number,
): ListAction | null {
  const isPress = key === ' ' || key === 'Enter'
  // With nothing in hand the press lifts the item
  if (held === null) {
    return isPress ? { type: 'grab', id, by: 'keyboard' } : null
  }
  // An item in hand by a pointer, or another item in hand, is not the keyboard's to move
  if (held.by !== 'keyboard' || held.id !== id) {
    return null
  }
  const aims: Readonly<Record<string, number>> = {
    ArrowUp: held.targetIndex - 1,
    ArrowDown: held.targetIndex + 1,
    Home: 0,
    End: total - 1,
  }
  const aimed = aims[key]
  // The arrows and the two ends aim; the others drop or put back
  if (aimed !== undefined) {
    return { type: 'aim', targetIndex: aimed }
  }
  // Space and Enter drop the item in hand
  if (isPress) {
    return { type: 'drop' }
  }
  return key === 'Escape' ? { type: 'cancel' } : null
}

/**
 * Lists every sentence the status line can ever say, so that the line keeps the room of the longest one from the start.
 *
 * @returns Each sentence once.
 *
 * @example
 * ```ts
 * possibleMessages().includes('Move undone.') // => true
 * ```
 */
export function possibleMessages(): string[] {
  const total = ITEMS.length
  const sentences = new Set<string>(['Nothing moved yet.', 'Move undone.'])
  // Each item at each place: lifted, aimed, put back, stayed and moved
  for (const item of ITEMS) {
    sentences.add(`${item.title} picked up.`)
    // Each place of the list
    for (let index = 0; index < total; index += 1) {
      const place = placeWords(index, total)
      sentences.add(
        `${item.title} picked up at ${place}. Press the Up and Down arrows to move it, Space to drop it, Escape to put it back.`,
      )
      sentences.add(`${item.title} at ${place}. Press Space to drop it.`)
      sentences.add(`${item.title} put back at ${place}.`)
      sentences.add(`${item.title} stays at ${place}.`)
      sentences.add(`${item.title} moved to ${place}.`)
    }
  }
  return [...sentences]
}
