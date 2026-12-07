import {
  HOME_TILE_ID,
  ROW_IDS,
  SAFE_X,
  SCREEN_WIDTH,
  START_TILE_ID,
  TILES,
  placeOf,
  tileOf,
} from './tv-data.ts'
import type { RowId, TvTile } from './tv-data.ts'

/** The four ways a d-pad moves the focus. */
export type Direction = 'up' | 'down' | 'left' | 'right'

/** The name of each direction as a sentence says it. */
const DIRECTION_NAMES: Readonly<Record<Direction, string>> = {
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
}

/** How far each row of the screen is scrolled, in units. */
type RowScrolls = Readonly<Record<RowId, number>>

/** What the last press of the remote did. */
type Outcome =
  | 'rest'
  | 'moved'
  | 'edge'
  | 'pressed'
  | 'selected'
  | 'blocked'
  | 'back-to-top'
  | 'back-closed'
  | 'back-at-start'

/** The name of each outcome, as the page writes the state. */
export const OUTCOME_NAMES: Readonly<Record<Outcome, string>> = {
  rest: 'Rest',
  moved: 'Focus moved',
  edge: 'At an edge',
  pressed: 'Pressed',
  selected: 'Selected',
  blocked: 'Disabled tile',
  'back-to-top': 'Back',
  'back-closed': 'Back',
  'back-at-start': 'Back',
}

/** What the TV remembers. */
export interface TvState {
  /** The id of the tile that has the focus. */
  readonly focusedId: string
  /** How far each row is scrolled. */
  readonly scrolls: RowScrolls
  /** The tile the OK button is held down on, or `null`. */
  readonly pressedId: string | null
  /** The tile that was selected and now shows its screen, or `null`. */
  readonly openedId: string | null
  /** What the last press did. */
  readonly outcome: Outcome
  /** The remote button that was last pressed, as a word, or `null` before any. */
  readonly lastKey: string | null
  /** How many times the focus hit an edge: the focus ring nudges once for each. */
  readonly edgeCount: number
  /** Whether the safe margin is drawn on the screen. */
  readonly isSafeAreaShown: boolean
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** What a press of the remote, or of the page around the screen, does. */
export type TvAction =
  | { readonly type: 'move'; readonly direction: Direction }
  | { readonly type: 'press' }
  | { readonly type: 'release' }
  | { readonly type: 'select' }
  | { readonly type: 'back' }
  | { readonly type: 'toggle-safe-area' }
  | { readonly type: 'reset' }

/** A rectangle on the screen, in units, with its sides. */
interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** The distance in units under which two edges count as one line. */
const SAME_LINE_UNITS = 1

/** The scroll of every row at the start: none. */
const NO_SCROLL: RowScrolls = { nav: 0, hero: 0, continue: 0, fresh: 0 }

/**
 * Finds where a tile stands on the screen now: its place in its row less the row's scroll.
 *
 * @param tile - The tile.
 * @param scrolls - How far each row is scrolled.
 * @returns The tile's box in units.
 */
function boxOf(tile: TvTile, scrolls: RowScrolls): Box {
  const left = tile.x - scrolls[tile.row]
  return {
    left,
    top: tile.y,
    right: left + tile.width,
    bottom: tile.y + tile.height,
  }
}

/**
 * Finds the horizontal middle of a box.
 *
 * @param box - The box in units.
 * @returns The x of its centre.
 */
function centreXOf(box: Box): number {
  return (box.left + box.right) / 2
}

/**
 * Finds the tile the focus moves to when a d-pad key is pressed: the nearest tile in that direction.
 *
 * Left and Right stay in the focused tile's row and take the tile whose centre is nearest on that side. Up and Down go to
 * the nearest row on that side and take the tile in it whose centre is nearest across, so that moving down from a wide
 * button lands under it and not at the start of the next row. A direction with nothing on that side gives `null`.
 *
 * The reducer calls it for every Up, Down, Left and Right.
 *
 * @param fromId - The id of the tile that has the focus.
 * @param direction - The key.
 * @param scrolls - How far each row is scrolled, which decides where its tiles stand on the screen.
 * @returns The id of the tile to focus, or `null` at an edge.
 *
 * @example
 * ```ts
 * neighbourOf('continue-0', 'right', initialTvState().scrolls) // => 'continue-1'
 * neighbourOf('continue-0', 'left', initialTvState().scrolls) // => null
 * ```
 */
export function neighbourOf(
  fromId: string,
  direction: Direction,
  scrolls: RowScrolls,
): string | null {
  const from = tileOf(fromId)
  const fromBox = boxOf(from, scrolls)
  const fromCentreX = centreXOf(fromBox)
  const others = TILES.filter((tile) => tile.id !== fromId)
  // Left and Right never leave the row
  if (direction === 'left' || direction === 'right') {
    const sign = direction === 'right' ? 1 : -1
    const ahead = others
      .filter((tile) => tile.row === from.row)
      .map((tile) => ({
        tile,
        distance: sign * (centreXOf(boxOf(tile, scrolls)) - fromCentreX),
      }))
      // Only tiles on that side of the focused one
      .filter(({ distance }) => distance > 0)
      .sort((first, second) => first.distance - second.distance)
    // The nearest on that side is the first after sorting by distance
    return ahead[0]?.tile.id ?? null
  }
  const sign = direction === 'down' ? 1 : -1
  // Rows on that side of the focused tile, each with its distance from it
  const rows = others
    .map((tile) => ({ tile, box: boxOf(tile, scrolls) }))
    .filter(({ box }) =>
      sign === 1 ? box.top >= fromBox.bottom : box.bottom <= fromBox.top,
    )
    .map((entry) => ({
      ...entry,
      gap:
        sign === 1
          ? entry.box.top - fromBox.bottom
          : fromBox.top - entry.box.bottom,
    }))
  const nearestGap = Math.min(...rows.map((entry) => entry.gap))
  const nearestRow = rows.filter(
    (entry) => entry.gap - nearestGap < SAME_LINE_UNITS,
  )
  // Across the nearest row, the tile whose centre is nearest to the focused tile's centre
  const across = nearestRow.sort(
    (first, second) =>
      Math.abs(centreXOf(first.box) - fromCentreX) -
      Math.abs(centreXOf(second.box) - fromCentreX),
  )
  return across[0]?.tile.id ?? null
}

/**
 * Finds how far a row must scroll to keep a tile fully inside the safe margin: not at all when it already is, just far
 * enough when it is not.
 *
 * The reducer calls it for the tile that has just taken the focus.
 *
 * @param tile - The tile that takes the focus.
 * @param currentScroll - How far its row is scrolled now.
 * @returns The scroll that keeps the tile in view, never below zero.
 *
 * @example
 * ```ts
 * scrollFor(tileOf('continue-5'), 0) // => 34.2
 * scrollFor(tileOf('continue-0'), 35) // => 0
 * ```
 */
export function scrollFor(tile: TvTile, currentScroll: number): number {
  const safeRight = SCREEN_WIDTH - SAFE_X
  // A tile left of the safe margin pulls the row back; one past the right margin pushes it on
  if (tile.x - currentScroll < SAFE_X) {
    return Math.max(0, tile.x - SAFE_X)
  }
  // A tile past the right margin pushes the row on
  if (tile.x + tile.width - currentScroll > safeRight) {
    return Math.max(0, tile.x + tile.width - safeRight)
  }
  return currentScroll
}

/**
 * Makes the TV in the state a specimen starts in: the focus on Play with nothing pressed, and the safe margin drawn.
 *
 * @returns The TV's state.
 *
 * @example
 * ```ts
 * initialTvState().focusedId // => 'hero-0'
 * ```
 */
export function initialTvState(): TvState {
  return {
    focusedId: START_TILE_ID,
    scrolls: NO_SCROLL,
    pressedId: null,
    openedId: null,
    outcome: 'rest',
    lastKey: null,
    edgeCount: 0,
    isSafeAreaShown: true,
    message:
      'The focus is on Play. Press an arrow key, or a button of the remote below.',
  }
}

/** The presses that `?state=open` plays before the page is shown: down to the first poster, then right to a poster past the edge. The page arrives without them. */
const OPEN_PRESSES: readonly TvAction[] = [
  { type: 'move', direction: 'down' },
  { type: 'move', direction: 'right' },
  { type: 'move', direction: 'right' },
  { type: 'move', direction: 'right' },
  { type: 'move', direction: 'right' },
  { type: 'move', direction: 'right' },
]

/**
 * Makes the TV that a specimen starts in: at rest for the closed state, and for the open one after the presses that take
 * the focus down to the Continue watching row and along it until the row has scrolled.
 *
 * @param isOpen - Whether to start after those presses.
 * @returns The TV's state.
 *
 * @example
 * ```ts
 * startingTvState(true).focusedId // => 'continue-5'
 * ```
 */
export function startingTvState(isOpen: boolean): TvState {
  return isOpen
    ? OPEN_PRESSES.reduce(tvReducer, initialTvState())
    : initialTvState()
}

/**
 * Moves the focus one step in a direction: to the neighbour, scrolling its row to keep it in view, or nowhere at an edge.
 *
 * @param state - The TV.
 * @param direction - The key.
 * @returns The TV after the key.
 */
function moveFocus(state: TvState, direction: Direction): TvState {
  const name = DIRECTION_NAMES[direction]
  const from = tileOf(state.focusedId)
  // A selected tile shows its own screen: the arrows wait for Back
  if (state.openedId !== null) {
    return {
      ...state,
      lastKey: name,
      message: `${tileOf(state.openedId).title} is showing. Press Back to close it before you move.`,
    }
  }
  const neighbourId = neighbourOf(state.focusedId, direction, state.scrolls)
  // Nothing on that side: the focus stays, and the ring nudges to say so
  if (neighbourId === null) {
    return {
      ...state,
      lastKey: name,
      pressedId: null,
      outcome: 'edge',
      edgeCount: state.edgeCount + 1,
      message: `${name} from ${from.title}: nothing there. The focus stays.`,
    }
  }
  const neighbour = tileOf(neighbourId)
  return {
    ...state,
    focusedId: neighbourId,
    scrolls: {
      ...state.scrolls,
      [neighbour.row]: scrollFor(neighbour, state.scrolls[neighbour.row]),
    },
    pressedId: null,
    outcome: 'moved',
    lastKey: name,
    message: `${name}: ${neighbour.title}, ${placeOf(neighbour)}.`,
  }
}

/**
 * Selects the focused tile: its screen opens, or a disabled tile says why nothing opens.
 *
 * @param state - The TV.
 * @param key - The word for the button that did it.
 * @returns The TV after OK.
 */
function selectFocused(state: TvState, key: string): TvState {
  const tile = tileOf(state.focusedId)
  // A screen is already showing: OK has nothing more to open
  if (state.openedId !== null) {
    return { ...state, pressedId: null, lastKey: key }
  }
  // A tile that is not ready is reached and does nothing
  if (tile.isDisabled) {
    return {
      ...state,
      pressedId: null,
      outcome: 'blocked',
      lastKey: key,
      message: `${tile.title} is not out yet, so OK opens nothing. The focus stays.`,
    }
  }
  return {
    ...state,
    pressedId: null,
    openedId: tile.id,
    outcome: 'selected',
    lastKey: key,
    message: `OK on ${tile.title}: selected. Press Back to close it.`,
  }
}

/**
 * Handles Back: it closes what is showing, else takes the focus to the top bar's first word and scrolls the rows to their
 * start, else, on the first word, leaves the app.
 *
 * @param state - The TV.
 * @returns The TV after Back.
 */
function goBack(state: TvState): TvState {
  // A screen is showing: Back closes it, and the focus is where it was
  if (state.openedId !== null) {
    const tile = tileOf(state.openedId)
    return {
      ...state,
      openedId: null,
      pressedId: null,
      outcome: 'back-closed',
      lastKey: 'Back',
      message: `Back closed ${tile.title}. The focus is on its tile again.`,
    }
  }
  // Already on the first word of the top bar: the next Back would leave the app
  if (state.focusedId === HOME_TILE_ID) {
    return {
      ...state,
      pressedId: null,
      outcome: 'back-at-start',
      lastKey: 'Back',
      message:
        'Back on Home would leave the app. In this demonstration it stays here.',
    }
  }
  return {
    ...state,
    focusedId: HOME_TILE_ID,
    scrolls: NO_SCROLL,
    pressedId: null,
    outcome: 'back-to-top',
    lastKey: 'Back',
    message:
      'Back took the focus to Home in the top bar and scrolled the rows to their start.',
  }
}

/**
 * The reducer of the TV: the four directions, OK (held, then released, or at once), Back, the safe margin's switch and a
 * reset.
 *
 * `useReducer` in the remote variant calls it for every press of a key or of the remote's buttons.
 *
 * @param state - The TV.
 * @param action - What was pressed.
 * @returns The TV after the press.
 *
 * @example
 * ```ts
 * tvReducer(initialTvState(), { type: 'move', direction: 'down' }).focusedId // => 'continue-0'
 * ```
 */
export function tvReducer(state: TvState, action: TvAction): TvState {
  // One branch for each kind of press
  switch (action.type) {
    case 'move':
      return moveFocus(state, action.direction)
    case 'press': {
      const tile = tileOf(state.focusedId)
      // OK held on a disabled tile or over a screen that is showing presses nothing
      if (tile.isDisabled || state.openedId !== null) {
        return selectFocused(state, 'OK')
      }
      return {
        ...state,
        pressedId: tile.id,
        outcome: 'pressed',
        lastKey: 'OK',
        message: `OK is down on ${tile.title}. Let go to select it.`,
      }
    }
    case 'release':
      // Only a press that was down is let go of
      return state.pressedId === null ? state : selectFocused(state, 'OK')
    case 'select':
      return selectFocused(state, 'OK')
    case 'back':
      return goBack(state)
    case 'toggle-safe-area':
      return {
        ...state,
        isSafeAreaShown: !state.isSafeAreaShown,
        message: state.isSafeAreaShown
          ? 'The safe margin is hidden.'
          : 'The safe margin is drawn: keep what matters inside the dashed line.',
      }
    case 'reset':
      return initialTvState()
  }
}

/**
 * Lists the rows with the tiles each holds, in order, for drawing and for tests.
 *
 * @returns One entry for each row.
 *
 * @example
 * ```ts
 * rowsOf()[0]?.row // => 'nav'
 * ```
 */
export function rowsOf(): ReadonlyArray<{
  readonly row: RowId
  readonly tiles: readonly TvTile[]
}> {
  return ROW_IDS.map((row) => ({
    row,
    tiles: TILES.filter((tile) => tile.row === row),
  }))
}
