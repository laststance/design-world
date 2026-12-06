/**
 * The Kanban board's data and its rules: which column each card stands in, what the board says out loud after each
 * move, and how a card moves by keyboard and by pointer. Pure TypeScript with no DOM, so that every move is tested
 * without a browser; the specimen's components only draw what {@link boardReducer} has decided.
 */

/** One place on the board: a column and the index a card has, or would have, in it. */
interface Position {
  /** The column's id. */
  readonly columnId: string
  /** The card's index in the column once it stands there: 0 is the top. */
  readonly index: number
}

/** A card of the sample board: fake work, with no real product and no real person. */
export interface Card {
  readonly id: string
  /** What the card says. */
  readonly title: string
  /** Whether the card is disabled: nothing picks it up, and it says so in words. */
  readonly locked: boolean
}

/** A column of the board and the cards in it, top to bottom. */
export interface Column {
  readonly id: string
  /** The column's name, which the board also says out loud. */
  readonly title: string
  readonly cardIds: readonly string[]
}

/** A card in hand by keyboard: the card itself moves with each arrow key. */
interface KeyboardHeld {
  readonly mode: 'keyboard'
  readonly cardId: string
  /** Where the card stood when it was picked up: Escape puts it back there. */
  readonly origin: Position
}

/** A card in hand by pointer: the card stays in its place while a copy follows the pointer. */
interface PointerHeld {
  readonly mode: 'pointer'
  readonly cardId: string
  /** Where the card stood when it was grabbed. */
  readonly origin: Position
  /** Where the card would land if released now, or `null` while the pointer is over no column. */
  readonly target: Position | null
}

/** A card in hand: by keyboard it has no target (it is already moving); by pointer it may have one. */
type Held = KeyboardHeld | PointerHeld

/** Everything the board's components draw from. */
export interface BoardState {
  readonly columns: readonly Column[]
  /** The card in hand, or `null` while nothing is. */
  readonly held: Held | null
  /** The card that was dropped last, kept until the next pick up so that the "after drop" state stays on screen. */
  readonly droppedCardId: string | null
  /** The sentence the live region says: what the last pick up, move, drop or cancel did. */
  readonly message: string
}

/** What the board is doing, in the words the page names the state with. */
type BoardPhase =
  'rest' | 'picked-up' | 'dragging' | 'drop-target' | 'after-drop'

/** The name the page gives each {@link BoardPhase}. */
export const PHASE_NAMES: Readonly<Record<BoardPhase, string>> = {
  rest: 'Rest',
  'picked-up': 'Picked up',
  dragging: 'Drag in progress',
  'drop-target': 'Drop target',
  'after-drop': 'After drop',
}

/** The five cards of the sample board: one of them locked. */
const CARDS: readonly Card[] = [
  { id: 'outline', title: 'Write the outline', locked: false },
  { id: 'palette', title: 'Pick the palette', locked: false },
  { id: 'checklist', title: 'Draft the checklist', locked: false },
  { id: 'layout', title: 'Sketch the layout', locked: false },
  { id: 'review', title: 'Wait for sign-off', locked: true },
]

/** The cards by id, for the title and the lock of a card the reducer is told about. */
const CARD_BY_ID: ReadonlyMap<string, Card> = new Map(
  CARDS.map((card) => [card.id, card]),
)

/** The words the live region says before anything has moved. */
const READY_MESSAGE =
  'Ready. Drag a card by its grip, or press Space or Enter on a card to pick it up.'

/** The keys that move a card in hand one step. */
type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

/** How far each arrow key moves a card: across columns, and within the column. */
const STEPS: Readonly<
  Record<ArrowKey, { readonly columns: number; readonly cards: number }>
> = {
  ArrowUp: { columns: 0, cards: -1 },
  ArrowDown: { columns: 0, cards: 1 },
  ArrowLeft: { columns: -1, cards: 0 },
  ArrowRight: { columns: 1, cards: 0 },
}

/**
 * Tells whether a key is one of the four that move a card in hand.
 *
 * @param key - A `KeyboardEvent.key`.
 * @returns Whether it is an arrow key.
 */
function isArrowKey(key: string): key is ArrowKey {
  return key in STEPS
}

/**
 * Tells whether a key picks a card up or drops it: Space and Enter.
 *
 * @param key - A `KeyboardEvent.key`.
 * @returns Whether it is Space or Enter.
 */
function isPickKey(key: string): boolean {
  return key === ' ' || key === 'Enter'
}

/**
 * Keeps a number within a range.
 *
 * @param value - The number.
 * @param least - The smallest it may be.
 * @param most - The largest it may be.
 * @returns The number, or the nearer end of the range.
 */
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

/**
 * Gives the board a specimen starts on: three columns, the third one empty, and a locked card in the second.
 *
 * The specimen's reducer calls it once when it mounts, and the tests call it for a board they know.
 *
 * @returns A board with nothing in hand and nothing dropped.
 *
 * @example
 * ```ts
 * initialBoardState().columns.map((column) => column.cardIds.length) // => [3, 2, 0]
 * ```
 */
export function initialBoardState(): BoardState {
  return {
    columns: [
      {
        id: 'todo',
        title: 'To do',
        cardIds: ['outline', 'palette', 'checklist'],
      },
      { id: 'doing', title: 'In progress', cardIds: ['layout', 'review'] },
      { id: 'done', title: 'Done', cardIds: [] },
    ],
    held: null,
    droppedCardId: null,
    message: READY_MESSAGE,
  }
}

/**
 * Gives a card's data by its id, for the components that draw it.
 *
 * @param cardId - The card's id.
 * @returns The card, or `undefined` for an id the board does not have.
 *
 * @example
 * ```ts
 * cardOf('review')?.locked // => true
 * ```
 */
export function cardOf(cardId: string): Card | undefined {
  return CARD_BY_ID.get(cardId)
}

/**
 * Finds where a card stands.
 *
 * @param columns - The columns.
 * @param cardId - The card's id.
 * @returns The card's column and index, or `null` when no column holds it.
 *
 * @example
 * ```ts
 * locate(initialBoardState().columns, 'review') // => { columnId: 'doing', index: 1 }
 * ```
 */
function locate(columns: readonly Column[], cardId: string): Position | null {
  // The first column that holds the card is where it stands
  for (const column of columns) {
    const index = column.cardIds.indexOf(cardId)
    // The first column that holds the card is where it stands
    if (index >= 0) {
      return { columnId: column.id, index }
    }
  }
  return null
}

/**
 * Moves a card to a column and an index, whether the column is another one or its own.
 *
 * The index is the one the card has in its new column: 0 puts it on top, and an index past the end puts it last. The
 * reducer calls it for every move, and for the way back when a pick up is cancelled.
 *
 * @param columns - The columns before the move.
 * @param cardId - The card to move.
 * @param to - The column and the index the card is to have.
 * @returns The columns after the move: the same array when the card or the column does not exist.
 *
 * @example
 * ```ts
 * moveCard(initialBoardState().columns, 'outline', { columnId: 'done', index: 0 })[2]?.cardIds // => ['outline']
 * ```
 */
export function moveCard(
  columns: readonly Column[],
  cardId: string,
  to: Position,
): readonly Column[] {
  // A card or a column the board does not have moves nothing
  if (
    locate(columns, cardId) === null ||
    !columns.some((column) => column.id === to.columnId)
  ) {
    return columns
  }
  return columns.map((column) => {
    const others = column.cardIds.filter((id) => id !== cardId)
    // Every column but the destination only loses the card, if it held it
    if (column.id !== to.columnId) {
      return { ...column, cardIds: others }
    }
    const index = clamp(to.index, 0, others.length)
    return {
      ...column,
      cardIds: [...others.slice(0, index), cardId, ...others.slice(index)],
    }
  })
}

/**
 * Works out where one arrow key takes a card: up or down in its column, or sideways to the next column, keeping its
 * index as far as the next column allows. At the edge of the board the card stays where it is.
 *
 * The reducer calls it for each arrow key while a card is in hand by keyboard.
 *
 * @param columns - The columns, with the card in its column.
 * @param position - Where the card stands now.
 * @param key - The arrow key.
 * @returns Where the card stands after the step: `position` itself at an edge.
 *
 * @example
 * ```ts
 * stepPosition(initialBoardState().columns, { columnId: 'todo', index: 2 }, 'ArrowRight') // => { columnId: 'doing', index: 2 }
 * ```
 */
export function stepPosition(
  columns: readonly Column[],
  position: Position,
  key: ArrowKey,
): Position {
  const step = STEPS[key]
  const from = columns.findIndex((column) => column.id === position.columnId)
  const column = columns[from + step.columns]
  // Past the first or the last column there is nowhere to go
  if (from < 0 || column === undefined) {
    return position
  }
  // A card that arrives from the side has a slot below the last card too; within its own column it has none
  const last =
    step.columns === 0 ? column.cardIds.length - 1 : column.cardIds.length
  return {
    columnId: column.id,
    index: clamp(position.index + step.cards, 0, last),
  }
}

/** The edges of a rectangle on the page, in the units of `getBoundingClientRect`. */
export interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** A column's rectangle and the rectangles of the cards in it that are not in hand. */
export interface ColumnBox extends Box {
  readonly columnId: string
  readonly cards: readonly Box[]
}

/**
 * Finds the drop target of a pointer: the column under it, and how many of that column's cards are above it. A card
 * is above the pointer when the pointer is below the card's middle.
 *
 * The pointer drag calls it on every pointer move, and again when the board scrolls under a finger held still.
 *
 * @param columns - The columns' rectangles, without the card in hand among each one's cards.
 * @param point - The pointer's place.
 * @returns The column and the index the card would have there, or `null` when the pointer is over no column.
 *
 * @example
 * ```ts
 * targetAt([{ columnId: 'todo', left: 0, top: 0, right: 100, bottom: 200, cards: [] }], { x: 50, y: 20 }) // => { columnId: 'todo', index: 0 }
 * ```
 */
export function targetAt(
  columns: readonly ColumnBox[],
  point: { readonly x: number; readonly y: number },
): Position | null {
  const column = columns.find(
    (candidate) =>
      point.x >= candidate.left &&
      point.x <= candidate.right &&
      point.y >= candidate.top &&
      point.y <= candidate.bottom,
  )
  // Over the gap between columns, or outside the board, nothing takes the card
  if (column === undefined) {
    return null
  }
  return {
    columnId: column.columnId,
    index: column.cards.filter((card) => (card.top + card.bottom) / 2 < point.y)
      .length,
  }
}

/**
 * Says where a column draws the line that shows where a dragged card would land: in front of which of the column's
 * cards, counted from the top, or after the last one. The cards themselves never change their order while a pointer
 * drags one, so that no card's element is moved in the page and the pointer stays captured by the card in hand.
 *
 * Each column's view calls it on every render.
 *
 * @param column - The column.
 * @param heldCardId - The card in hand, which does not count among the cards the line is placed by.
 * @param target - The drop target of the pointer, or `null` while there is none.
 * @returns The index of the card the line goes in front of, the number of cards when it goes last (also in an empty
 * column), or `null` when the pointer is over another column or none.
 *
 * @example
 * ```ts
 * gapAt({ id: 'todo', title: 'To do', cardIds: ['outline', 'palette', 'checklist'] }, 'outline', { columnId: 'todo', index: 1 }) // => 2
 * ```
 */
export function gapAt(
  column: Column,
  heldCardId: string,
  target: Position | null,
): number | null {
  // Only the column under the pointer shows a line
  if (target?.columnId !== column.id) {
    return null
  }
  // The line goes in front of the card that would stand right below the dropped one, or last when none does
  const below = column.cardIds.filter((id) => id !== heldCardId)[target.index]
  return below === undefined
    ? column.cardIds.length
    : column.cardIds.indexOf(below)
}

/**
 * Says where a place is in words: the place among the cards of a column, and the column.
 *
 * @param place - The 1-based place of the card.
 * @param count - How many cards the column holds.
 * @param columnTitle - The column's name.
 * @returns For example `position 2 of 3 in To do`.
 */
function placeWords(place: number, count: number, columnTitle: string): string {
  return `position ${String(place)} of ${String(count)} in ${columnTitle}`
}

/**
 * Tells where a card stands in words: its place among its column's cards, and the column.
 *
 * @param columns - The columns.
 * @param cardId - The card.
 * @returns For example `position 2 of 3 in To do`, or an empty string for a card no column holds.
 */
function describeCard(columns: readonly Column[], cardId: string): string {
  const position = locate(columns, cardId)
  const column = columns.find(
    (candidate) => candidate.id === position?.columnId,
  )
  // A card no column holds has no place to name
  if (position === null || column === undefined) {
    return ''
  }
  return placeWords(position.index + 1, column.cardIds.length, column.title)
}

/**
 * Gives a card's title for a sentence the board says.
 *
 * @param cardId - The card.
 * @returns The title, or the id for a card the board does not have.
 */
function titleOf(cardId: string): string {
  return CARD_BY_ID.get(cardId)?.title ?? cardId
}

/**
 * Builds the sentence the board says when a card is picked up by keyboard, the longest of the sentences it says.
 *
 * @param title - The card's title.
 * @param place - Where the card stands, from {@link placeWords}.
 * @returns The sentence.
 */
function pickedUpMessage(title: string, place: string): string {
  return `Picked up ${title}, ${place}. Arrow keys move it, Space or Enter drops it, Escape cancels.`
}

/**
 * Gives the longest of a list of words.
 *
 * @param words - The words; the list holds at least one.
 * @returns The one with the most characters, the first of equals.
 */
function longestOf(words: readonly string[]): string {
  return words.reduce((longest, word) =>
    word.length > longest.length ? word : longest,
  )
}

/**
 * Gives the longest sentence the live region can say: the pick up of the longest title that can be picked up, for the
 * last place of the fullest column, in the column with the longest name.
 *
 * The status panel draws it, unseen, in a copy of the panel that shares its cell, so that the room under the panel is
 * as tall as the longest message needs at the width it has, and a message that wraps never moves the columns under a
 * dragging pointer. `board-model.test.ts` holds that no sentence the board says is longer.
 *
 * @returns The sentence.
 *
 * @example
 * ```ts
 * longestMessage() // => 'Picked up Draft the checklist, position 5 of 5 in In progress. Arrow keys move it, Space or Enter drops it, Escape cancels.'
 * ```
 */
export function longestMessage(): string {
  const title = longestOf(
    CARDS.filter((card) => !card.locked).map((card) => card.title),
  )
  const column = longestOf(
    initialBoardState().columns.map((candidate) => candidate.title),
  )
  return pickedUpMessage(title, placeWords(CARDS.length, CARDS.length, column))
}

/** What the board is told: a key press on a card, a pointer grabbing, aiming and releasing, or a drag called off. */
export type BoardAction =
  | { readonly type: 'key'; readonly key: string; readonly cardId: string }
  | { readonly type: 'grab'; readonly cardId: string }
  | { readonly type: 'aim'; readonly target: Position | null }
  | { readonly type: 'release' }
  | { readonly type: 'cancel' }

/**
 * Tells whether the board takes a key, so that the page's own use of it (Space and the arrows scroll, Escape leaves
 * the stage) is held back. Space and Enter are the board's always; the arrows and Escape only while a card is in hand.
 *
 * Each card's key handler calls it before it prevents the default and dispatches the key.
 *
 * @param state - The board.
 * @param key - A `KeyboardEvent.key`.
 * @returns Whether the board acts on the key.
 *
 * @example
 * ```ts
 * isKeyHandled(initialBoardState(), 'Escape') // => false
 * ```
 */
export function isKeyHandled(state: BoardState, key: string): boolean {
  // Space and Enter pick a card up, or drop the one in hand
  if (isPickKey(key)) {
    return true
  }
  return state.held !== null && (key === 'Escape' || isArrowKey(key))
}

/**
 * Names what the board is doing, for the line that says which state it is in.
 *
 * @param state - The board.
 * @returns The phase: rest, picked up by keyboard, dragging, over a drop target, or just after a drop.
 *
 * @example
 * ```ts
 * phaseOf(initialBoardState()) // => 'rest'
 * ```
 */
export function phaseOf(state: BoardState): BoardPhase {
  const { held } = state
  // Nothing in hand: a dropped card is what is left of the last move
  if (held === null) {
    return state.droppedCardId === null ? 'rest' : 'after-drop'
  }
  // A card picked up by keyboard is held in hand, a dragged one has no hand yet
  if (held.mode === 'keyboard') {
    return 'picked-up'
  }
  return held.target === null ? 'dragging' : 'drop-target'
}

/** The card where the reader's work starts when the stage lets them into the specimen: the first card of the board. */
export const START_CARD_ID = 'outline'

/**
 * Gives the place a dragged card would land if it were released now.
 *
 * Each column's view calls it to know whether it is the drop target.
 *
 * @param state - The board: only its card in hand is read.
 * @returns The place under the pointer, or `null` when no card is dragged or the pointer is over no column.
 *
 * @example
 * ```ts
 * dropTargetOf(initialBoardState()) // => null
 * ```
 */
export function dropTargetOf(state: Pick<BoardState, 'held'>): Position | null {
  return state.held?.mode === 'pointer' ? state.held.target : null
}

/** What a card is in: at rest, locked, in hand by keyboard, dragged by a pointer, or just dropped. */
export type CardStatus =
  'rest' | 'locked' | 'picked-up' | 'dragging' | 'dropped'

/** The word a card shows for its status, or `null` at rest: a state is named in words, never by colour alone. */
export const CARD_STATUS_WORDS: Readonly<Record<CardStatus, string | null>> = {
  rest: null,
  locked: 'Locked',
  'picked-up': 'In hand',
  dragging: 'Dragging',
  dropped: 'Dropped',
}

/**
 * Tells what a card is in, for the word and the look it shows.
 *
 * Each card's view calls it on every render.
 *
 * @param card - The card.
 * @param state - The board: its card in hand and its card dropped last.
 * @returns The card's status: the card in hand is picked up or dragging, the card dropped last is dropped, a locked
 * card is locked, any other is at rest.
 *
 * @example
 * ```ts
 * cardStatusOf({ id: 'review', title: 'Wait for sign-off', locked: true }, initialBoardState()) // => 'locked'
 * ```
 */
export function cardStatusOf(
  card: Card,
  state: Pick<BoardState, 'held' | 'droppedCardId'>,
): CardStatus {
  // The card in hand shows how it is held
  if (state.held?.cardId === card.id) {
    return state.held.mode === 'keyboard' ? 'picked-up' : 'dragging'
  }
  // The card dropped last keeps its mark until the next pick up
  if (state.droppedCardId === card.id) {
    return 'dropped'
  }
  return card.locked ? 'locked' : 'rest'
}

/** How close to the board's edge a dragging pointer must come before the board scrolls sideways. */
const EDGE_SCROLL_ZONE_PX = 56

/** The most the board scrolls in one frame, with the pointer at or beyond its edge. */
const EDGE_SCROLL_MAX_STEP_PX = 18

/**
 * Says how far the board scrolls sideways for a pointer that is dragging a card near its edge, so that a column
 * beyond the edge can be reached on a phone, where the columns do not all fit.
 *
 * The pointer drag asks it once per frame while a card is dragged.
 *
 * @param pointerX - The pointer's horizontal place.
 * @param board - The board's visible rectangle (only its left and right edges are read).
 * @returns Pixels to scroll this frame: negative towards the start, positive towards the end, 0 away from the edges.
 *
 * @example
 * ```ts
 * scrollStepAt(300, { left: 0, right: 400 }) // => 0
 * ```
 */
export function scrollStepAt(
  pointerX: number,
  board: Pick<Box, 'left' | 'right'>,
): number {
  const distanceFromStart = pointerX - board.left
  const distanceFromEnd = board.right - pointerX
  // Near the start edge: the closer, the faster, and at least one pixel
  if (distanceFromStart < EDGE_SCROLL_ZONE_PX) {
    return -scrollSpeedAt(distanceFromStart)
  }
  // Near the end edge
  if (distanceFromEnd < EDGE_SCROLL_ZONE_PX) {
    return scrollSpeedAt(distanceFromEnd)
  }
  return 0
}

/**
 * Turns a distance from an edge, inside the scroll zone, into a speed: the closer to the edge, the faster.
 *
 * @param distancePx - How far the pointer is from the edge; below 0 counts as 0.
 * @returns Pixels per frame, at least 1.
 */
function scrollSpeedAt(distancePx: number): number {
  const depthPx = EDGE_SCROLL_ZONE_PX - Math.max(distancePx, 0)
  return Math.ceil((EDGE_SCROLL_MAX_STEP_PX * depthPx) / EDGE_SCROLL_ZONE_PX)
}

/**
 * Picks a card up, by keyboard or by pointer, or says why it cannot be: a locked card stays where it is.
 *
 * @param state - The board.
 * @param cardId - The card.
 * @param mode - How the card is picked up.
 * @returns The board with the card in hand, or with the reason in the message.
 */
function pickUp(
  state: BoardState,
  cardId: string,
  mode: Held['mode'],
): BoardState {
  const origin = locate(state.columns, cardId)
  // A card the board does not have is no card to pick up
  if (origin === null) {
    return state
  }
  // A locked card never moves, and the board says so in words
  if (CARD_BY_ID.get(cardId)?.locked === true) {
    return {
      ...state,
      droppedCardId: null,
      message: `${titleOf(cardId)} is locked and cannot be moved.`,
    }
  }
  // A pointer drags a copy and leaves the card, a keyboard moves the card itself
  if (mode === 'pointer') {
    return {
      ...state,
      held: { mode, cardId, origin, target: null },
      droppedCardId: null,
      message: `Dragging ${titleOf(cardId)}. Release over a column to drop it.`,
    }
  }
  return {
    ...state,
    held: { mode, cardId, origin },
    droppedCardId: null,
    message: pickedUpMessage(
      titleOf(cardId),
      describeCard(state.columns, cardId),
    ),
  }
}

/**
 * Puts the card in hand down at the place it stands (keyboard) or aims at (pointer).
 *
 * @param state - The board.
 * @param columns - The columns with the card where it lands.
 * @param cardId - The card.
 * @returns The board with nothing in hand and the card marked as dropped.
 */
function dropAt(
  state: BoardState,
  columns: readonly Column[],
  cardId: string,
): BoardState {
  return {
    ...state,
    columns,
    held: null,
    droppedCardId: cardId,
    message: `Dropped ${titleOf(cardId)} at ${describeCard(columns, cardId)}.`,
  }
}

/**
 * Moves the card in hand one step by an arrow key, or says that it cannot go further.
 *
 * @param state - The board.
 * @param held - The card in hand.
 * @param key - The arrow key.
 * @returns The board with the card moved, or with the card where it was and the reason in the message.
 */
function step(state: BoardState, held: Held, key: ArrowKey): BoardState {
  const from = locate(state.columns, held.cardId)
  // A card in hand that no column holds cannot happen; the board stays as it is
  if (from === null) {
    return state
  }
  const to = stepPosition(state.columns, from, key)
  // At the edge of the board the card stays in hand where it is
  if (to.columnId === from.columnId && to.index === from.index) {
    return {
      ...state,
      message: `${titleOf(held.cardId)} cannot move further. It stays at ${describeCard(state.columns, held.cardId)}.`,
    }
  }
  const columns = moveCard(state.columns, held.cardId, to)
  return {
    ...state,
    columns,
    message: `Moved ${titleOf(held.cardId)} to ${describeCard(columns, held.cardId)}.`,
  }
}

/**
 * Calls off the card in hand: a card moved by keyboard goes back where it was picked up, a dragged one never left.
 *
 * @param state - The board.
 * @returns The board with nothing in hand and the card in its first place.
 */
function cancel(state: BoardState): BoardState {
  const { held } = state
  // Nothing in hand, nothing to call off
  if (held === null) {
    return state
  }
  const columns = moveCard(state.columns, held.cardId, held.origin)
  return {
    ...state,
    columns,
    held: null,
    droppedCardId: null,
    message: `Cancelled. ${titleOf(held.cardId)} is back at ${describeCard(columns, held.cardId)}.`,
  }
}

/**
 * Drops a card a pointer drags, where it was aimed; released over no column it stays where it was.
 *
 * @param state - The board.
 * @returns The board with nothing in hand.
 */
function release(state: BoardState): BoardState {
  const { held } = state
  // Only a pointer drag ends with a release
  if (held?.mode !== 'pointer') {
    return state
  }
  // Released over no column: the card stays where it was
  if (held.target === null) {
    return {
      ...state,
      held: null,
      droppedCardId: null,
      message: `${titleOf(held.cardId)} was not moved. It stays at ${describeCard(state.columns, held.cardId)}.`,
    }
  }
  return dropAt(
    state,
    moveCard(state.columns, held.cardId, held.target),
    held.cardId,
  )
}

/**
 * Tells whether two places are the same place, or both are none.
 *
 * @param first - A place, or `null` for none.
 * @param second - Another place, or `null` for none.
 * @returns Whether they name the same column and index, or are both `null`.
 */
function isSamePlace(first: Position | null, second: Position | null): boolean {
  // Either none: they are the same only when both are none
  if (first === null || second === null) {
    return first === second
  }
  return first.columnId === second.columnId && first.index === second.index
}

/**
 * Says where a dragged card would land, or that it is over no column.
 *
 * @param columns - The columns.
 * @param cardId - The dragged card.
 * @param target - The place under the pointer, or `null` over no column.
 * @returns The sentence the live region says.
 */
function aimMessage(
  columns: readonly Column[],
  cardId: string,
  target: Position | null,
): string {
  const column = columns.find((candidate) => candidate.id === target?.columnId)
  // Over no column, or over one the board does not have
  if (target === null || column === undefined) {
    return `${titleOf(cardId)} is outside the columns. Release over a column to drop it.`
  }
  return `Drop target: ${column.title}, position ${String(target.index + 1)}.`
}

/**
 * Aims a dragged card at a place, and says where it would land. Aiming at the place it already aims at changes
 * nothing, so that a pointer move that stays over one place renders nothing.
 *
 * @param state - The board.
 * @param target - The place under the pointer, or `null` over no column.
 * @returns The board with the new target.
 */
function aim(state: BoardState, target: Position | null): BoardState {
  const { held } = state
  // Only a card dragged by pointer has a target
  if (held?.mode !== 'pointer') {
    return state
  }
  // The same place again: the board is the same board
  if (isSamePlace(held.target, target)) {
    return state
  }
  return {
    ...state,
    held: { ...held, target },
    message: aimMessage(state.columns, held.cardId, target),
  }
}

/**
 * Works out what a key press does to the board: it picks a card up, moves the card in hand, drops it or calls it off.
 *
 * @param state - The board.
 * @param key - A `KeyboardEvent.key`.
 * @param cardId - The card that had the key press.
 * @returns The board after the key.
 */
function onKey(state: BoardState, key: string, cardId: string): BoardState {
  const { held } = state
  // Nothing in hand: only Space and Enter on a card do anything
  if (held === null) {
    return isPickKey(key) ? pickUp(state, cardId, 'keyboard') : state
  }
  // Escape calls off a card in hand, however it was picked up
  if (key === 'Escape') {
    return cancel(state)
  }
  // A card a pointer drags answers to the pointer alone
  if (held.mode !== 'keyboard') {
    return state
  }
  // Space or Enter on the card in hand drops it where it stands
  if (isPickKey(key)) {
    return dropAt(state, state.columns, held.cardId)
  }
  return isArrowKey(key) ? step(state, held, key) : state
}

/**
 * Works out the board after something happened to it. It is the one place that knows the rules: the specimen's
 * components dispatch what the reader did, and draw the state it returns, with its message in the live region.
 *
 * The specimen passes it to `useReducer`.
 *
 * @param state - The board before.
 * @param action - A key press on a card, or a grab, an aim, a release or a cancel of a pointer drag.
 * @returns The board after: the same object when the action changes nothing.
 *
 * @example
 * ```ts
 * boardReducer(initialBoardState(), { type: 'key', key: ' ', cardId: 'palette' }).held?.cardId // => 'palette'
 * ```
 */
export function boardReducer(
  state: BoardState,
  action: BoardAction,
): BoardState {
  // One case for each thing that can happen to the board
  switch (action.type) {
    case 'key':
      return onKey(state, action.key, action.cardId)
    case 'grab':
      // A drag begins with nothing else in hand
      return state.held === null
        ? pickUp(state, action.cardId, 'pointer')
        : state
    case 'aim':
      return aim(state, action.target)
    case 'release':
      return release(state)
    case 'cancel':
      return cancel(state)
  }
}
