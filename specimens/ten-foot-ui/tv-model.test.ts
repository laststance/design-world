import { expect, test } from 'vitest'

import {
  ROW_IDS,
  SAFE_X,
  SAFE_Y,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TILES,
  placeOf,
  tileOf,
} from './tv-data.ts'
import {
  initialTvState,
  neighbourOf,
  rowsOf,
  scrollFor,
  startingTvState,
  tvReducer,
} from './tv-model.ts'
import type { Direction, TvAction, TvState } from './tv-model.ts'

/**
 * Runs a list of presses from the TV at rest.
 *
 * @param actions - What was pressed, in order.
 * @returns The TV afterwards.
 */
function afterPresses(actions: readonly TvAction[]): TvState {
  return actions.reduce(tvReducer, initialTvState())
}

/**
 * Makes the action of a d-pad key.
 *
 * @param direction - The key.
 * @returns The action.
 */
function move(direction: Direction): TvAction {
  return { type: 'move', direction }
}

const NO_SCROLL = initialTvState().scrolls

test('the screen is 16 by 9 and its safe margin is 5 percent of each side', () => {
  // Arrange
  const ratio = SCREEN_WIDTH / SCREEN_HEIGHT

  // Act
  const margins = [SAFE_X, SAFE_Y]

  // Assert
  expect(ratio).toBeCloseTo(16 / 9, 5)
  expect(margins[0]).toBeCloseTo(9.6, 5)
  expect(margins[1]).toBeCloseTo(5.4, 5)
})

test('every tile of the screen stands inside the safe margin before any scrolling, except the posters that run on past the right edge', () => {
  // Arrange
  const tiles = TILES.filter(
    (tile) => tile.row === 'nav' || tile.row === 'hero',
  )

  // Act
  const outside = tiles.filter(
    (tile) =>
      tile.x < SAFE_X ||
      tile.y < SAFE_Y ||
      tile.x + tile.width > SCREEN_WIDTH - SAFE_X ||
      tile.y + tile.height > SCREEN_HEIGHT - SAFE_Y,
  )

  // Assert
  expect(outside).toEqual([])
})

test('the screen has the four rows in order and each holds its tiles', () => {
  // Arrange
  const rows = rowsOf()

  // Act
  const counts = rows.map((row) => [row.row, row.tiles.length])

  // Assert
  expect(ROW_IDS).toEqual(['nav', 'hero', 'continue', 'fresh'])
  expect(counts).toEqual([
    ['nav', 4],
    ['hero', 2],
    ['continue', 7],
    ['fresh', 8],
  ])
})

test('a tile says its place in its row in words', () => {
  // Arrange
  const tile = tileOf('continue-1')

  // Act
  const place = placeOf(tile)

  // Assert
  expect(place).toBe('Continue watching, 2 of 7')
})

test('the focus starts on Play with the rest state', () => {
  // Arrange
  const state = initialTvState()

  // Act
  const title = tileOf(state.focusedId).title

  // Assert
  expect(title).toBe('Play')
  expect(state.outcome).toBe('rest')
})

test('Right moves along a row to the next tile and says where it landed', () => {
  // Arrange
  const state = afterPresses([move('down')])

  // Act
  const next = tvReducer(state, move('right'))

  // Assert
  expect(next.focusedId).toBe('continue-1')
  expect(next.outcome).toBe('moved')
  expect(next.message).toBe('Right: Night Ferry, Continue watching, 2 of 7.')
})

test('Left from the first tile of a row is an edge: the focus stays and the edge is counted', () => {
  // Arrange
  const state = afterPresses([move('down')])

  // Act
  const next = tvReducer(state, move('left'))

  // Assert
  expect(next.focusedId).toBe('continue-0')
  expect(next.outcome).toBe('edge')
  expect(next.edgeCount).toBe(1)
  expect(next.message).toBe(
    'Left from Tide Tables: nothing there. The focus stays.',
  )
})

test('Up from the top bar is an edge too', () => {
  // Arrange
  const state = afterPresses([move('up')])

  // Act
  const next = tvReducer(state, move('up'))

  // Assert
  expect(state.focusedId).toBe('nav-0')
  expect(next.focusedId).toBe('nav-0')
  expect(next.outcome).toBe('edge')
})

test('Down from Play lands on the poster under it, not at the start of the next row', () => {
  // Arrange
  const state = afterPresses([move('right')])

  // Act
  const next = tvReducer(state, move('down'))

  // Assert
  expect(state.focusedId).toBe('hero-1')
  expect(next.focusedId).toBe('continue-1')
})

test('Down from the last word of the top bar goes to the nearest row, the featured actions, and not past it', () => {
  // Arrange
  const toTop = afterPresses([
    move('up'),
    move('right'),
    move('right'),
    move('right'),
  ])

  // Act
  const down = tvReducer(toTop, move('down'))

  // Assert
  expect(toTop.focusedId).toBe('nav-3')
  expect(tileOf(down.focusedId).row).toBe('hero')
  expect(down.focusedId).toBe('hero-1')
})

test('moving right along a row of posters scrolls the row just enough to keep the focused poster inside the safe margin', () => {
  // Arrange
  const toFifth = afterPresses([
    move('down'),
    move('right'),
    move('right'),
    move('right'),
    move('right'),
  ])

  // Act
  const toSixth = tvReducer(toFifth, move('right'))

  // Assert
  expect(toFifth.scrolls.continue).toBe(0)
  expect(toSixth.focusedId).toBe('continue-5')
  expect(toSixth.scrolls.continue).toBeCloseTo(34.2, 5)
})

test('moving back left keeps the scroll until the focused poster would leave the left margin', () => {
  // Arrange
  const scrolled = startingTvState(true)

  // Act
  const back = tvReducer(scrolled, move('left'))
  const backFurther = [
    move('left'),
    move('left'),
    move('left'),
    move('left'),
  ].reduce(tvReducer, back)

  // Assert
  expect(back.focusedId).toBe('continue-4')
  expect(back.scrolls.continue).toBeCloseTo(34.2, 5)
  expect(backFurther.focusedId).toBe('continue-0')
  expect(backFurther.scrolls.continue).toBe(0)
})

test('Down from a scrolled row lands under the poster that is on screen under the focus, in the row below', () => {
  // Arrange
  const scrolled = startingTvState(true)

  // Act
  const next = tvReducer(scrolled, move('down'))

  // Assert
  expect(scrolled.focusedId).toBe('continue-5')
  expect(tileOf(next.focusedId).row).toBe('fresh')
  expect(next.focusedId).toBe('fresh-5')
})

test('a row scrolls only for a tile that would leave the safe margin', () => {
  // Arrange
  const first = tileOf('continue-0')
  const fifth = tileOf('continue-4')
  const sixth = tileOf('continue-5')

  // Act
  const scrolls = [
    scrollFor(first, 0),
    scrollFor(fifth, 0),
    scrollFor(sixth, 0),
    scrollFor(first, 34.2),
  ]

  // Assert
  expect(scrolls[0]).toBe(0)
  expect(scrolls[1]).toBe(0)
  expect(scrolls[2]).toBeCloseTo(34.2, 5)
  expect(scrolls[3]).toBe(0)
})

test('the neighbour of a poster to the left, with no row scrolled, is the poster before it', () => {
  // Arrange
  const from = 'fresh-3'

  // Act
  const neighbour = neighbourOf(from, 'left', NO_SCROLL)

  // Assert
  expect(neighbour).toBe('fresh-2')
})

test('OK held down on a poster marks it pressed, and letting go selects it', () => {
  // Arrange
  const down = afterPresses([move('down'), { type: 'press' }])

  // Act
  const up = tvReducer(down, { type: 'release' })

  // Assert
  expect(down.pressedId).toBe('continue-0')
  expect(down.outcome).toBe('pressed')
  expect(up.pressedId).toBeNull()
  expect(up.openedId).toBe('continue-0')
  expect(up.outcome).toBe('selected')
  expect(up.message).toBe(
    'OK on Tide Tables: selected. Press Back to close it.',
  )
})

test('letting go of a key that was never pressed on this screen changes nothing', () => {
  // Arrange
  const state = initialTvState()

  // Act
  const next = tvReducer(state, { type: 'release' })

  // Assert
  expect(next).toBe(state)
})

test('OK on the poster that is not out yet opens nothing and says why', () => {
  // Arrange
  const onLast = afterPresses([
    move('down'),
    move('down'),
    move('right'),
    move('right'),
    move('right'),
    move('right'),
    move('right'),
    move('right'),
    move('right'),
  ])

  // Act
  const next = tvReducer(onLast, { type: 'select' })

  // Assert
  expect(tileOf(onLast.focusedId).title).toBe('Coming soon')
  expect(next.openedId).toBeNull()
  expect(next.outcome).toBe('blocked')
  expect(next.message).toBe(
    'Coming soon is not out yet, so OK opens nothing. The focus stays.',
  )
})

test('while a tile is selected the arrows wait and say so', () => {
  // Arrange
  const opened = afterPresses([{ type: 'select' }])

  // Act
  const next = tvReducer(opened, move('down'))

  // Assert
  expect(opened.openedId).toBe('hero-0')
  expect(next.focusedId).toBe('hero-0')
  expect(next.message).toBe(
    'Play is showing. Press Back to close it before you move.',
  )
})

test('Back closes the selected tile and leaves the focus where it was', () => {
  // Arrange
  const opened = afterPresses([move('down'), { type: 'select' }])

  // Act
  const closed = tvReducer(opened, { type: 'back' })

  // Assert
  expect(closed.openedId).toBeNull()
  expect(closed.focusedId).toBe('continue-0')
  expect(closed.outcome).toBe('back-closed')
  expect(closed.message).toBe(
    'Back closed Tide Tables. The focus is on its tile again.',
  )
})

test('Back from deep in a row takes the focus to Home and scrolls every row to its start', () => {
  // Arrange
  const deep = startingTvState(true)

  // Act
  const home = tvReducer(deep, { type: 'back' })

  // Assert
  expect(deep.scrolls.continue).toBeGreaterThan(0)
  expect(home.focusedId).toBe('nav-0')
  expect(home.scrolls).toEqual(NO_SCROLL)
  expect(home.outcome).toBe('back-to-top')
})

test('Back on Home would leave the app, and the demonstration says it stays', () => {
  // Arrange
  const home = afterPresses([move('up')])

  // Act
  const next = tvReducer(home, { type: 'back' })

  // Assert
  expect(next.focusedId).toBe('nav-0')
  expect(next.outcome).toBe('back-at-start')
  expect(next.message).toBe(
    'Back on Home would leave the app. In this demonstration it stays here.',
  )
})

test('the safe margin switch hides and draws the margin and says so', () => {
  // Arrange
  const shown = initialTvState()

  // Act
  const hidden = tvReducer(shown, { type: 'toggle-safe-area' })
  const again = tvReducer(hidden, { type: 'toggle-safe-area' })

  // Assert
  expect(shown.isSafeAreaShown).toBe(true)
  expect(hidden.isSafeAreaShown).toBe(false)
  expect(hidden.message).toBe('The safe margin is hidden.')
  expect(again.isSafeAreaShown).toBe(true)
})

test('reset returns the TV to rest on Play with every row unscrolled', () => {
  // Arrange
  const deep = startingTvState(true)

  // Act
  const next = tvReducer(deep, { type: 'reset' })

  // Assert
  expect(next).toEqual({
    focusedId: 'hero-0',
    scrolls: { nav: 0, hero: 0, continue: 0, fresh: 0 },
    pressedId: null,
    openedId: null,
    outcome: 'rest',
    lastKey: null,
    edgeCount: 0,
    isSafeAreaShown: true,
    message:
      'The focus is on Play. Press an arrow key, or a button of the remote below.',
  })
})

test('the open starting state is the focus on the sixth poster of the first row with that row scrolled', () => {
  // Arrange
  const state = startingTvState(true)

  // Act
  const title = tileOf(state.focusedId).title

  // Assert
  expect(title).toBe('Quiet Harbour')
  expect(state.scrolls.continue).toBeCloseTo(34.2, 5)
})
