import { expect, test } from 'vitest'

import {
  PANELS,
  SAMPLE_MENU,
  actionForKey,
  currentPanelId,
  findItem,
  frameHeight,
  initialMenuState,
  menuReducer,
  panelOffset,
  panelsOf,
} from './menu-model.ts'

test('lays the menu out as one panel for the first level and one for each item that opens a next level', () => {
  // Arrange
  const expected = [
    'root',
    'brushes',
    'round-brushes',
    'flat-brushes',
    'paper',
    'watercolour-pads',
    'sketchbooks',
    'easels',
  ]

  // Act
  const ids = PANELS.map((panel) => panel.id)

  // Assert
  expect(ids).toEqual(expected)
  expect(PANELS.find((panel) => panel.id === 'round-brushes')?.backTitle).toBe(
    'Brushes',
  )
  expect(PANELS[0]?.backTitle).toBeNull()
})

test('builds the panels of a small menu depth first', () => {
  // Arrange
  const items = [{ id: 'a', label: 'A', children: [{ id: 'b', label: 'B' }] }]

  // Act
  const panels = panelsOf(items, { id: 'top', title: 'Top', backTitle: null })

  // Assert
  expect(
    panels.map((panel) => [panel.id, panel.title, panel.backTitle]),
  ).toEqual([
    ['top', 'Top', null],
    ['a', 'A', 'Top'],
  ])
})

test('finds an item by its id at any depth, and none for an id the menu lacks', () => {
  // Arrange
  const deepId = 'angled-flat'

  // Act
  const deep = findItem(SAMPLE_MENU, deepId)
  const missing = findItem(SAMPLE_MENU, 'nowhere')

  // Assert
  expect(deep?.label).toBe('Angled flat')
  expect(missing).toBeUndefined()
})

test('keeps the frame as tall as the tallest level, six rows of 44 px, and its two 1 px borders, so that the last row is not cut', () => {
  // Arrange
  const sixRowsAndTwoBorders = 'calc(16.5rem + 2px)'

  // Act
  const height = frameHeight()

  // Assert
  expect(height).toBe(sixRowsAndTwoBorders)
})

test('names the panel that shows and sets each panel to show, to wait at the left or to wait at the right', () => {
  // Arrange
  const trail = ['brushes', 'round-brushes']

  // Act
  const showing = currentPanelId(trail)
  const offsets = ['round-brushes', 'brushes', 'root', 'paper'].map((id) =>
    panelOffset(id, trail),
  )

  // Assert
  expect(showing).toBe('round-brushes')
  expect(offsets).toEqual([0, -100, -100, 100])
  expect(currentPanelId([])).toBe('root')
})

test('opening an item with a next level slides that level in and gives the keyboard to its first item that can be chosen', () => {
  // Arrange
  const state = initialMenuState()

  // Act
  const opened = menuReducer(state, { type: 'activate', id: 'brushes' })

  // Assert
  expect(opened.trail).toEqual(['brushes'])
  expect(opened.focusId).toBe('round-brushes')
  expect(opened.focusSerial).toBe(1)
  expect(opened.message).toBe('Brushes, 2 items.')
})

test('choosing a leaf marks it chosen, says so, and keeps the level', () => {
  // Arrange
  const inRound = menuReducer(
    menuReducer(initialMenuState(), { type: 'activate', id: 'brushes' }),
    { type: 'activate', id: 'round-brushes' },
  )

  // Act
  const chosen = menuReducer(inRound, { type: 'activate', id: 'size-6' })

  // Assert
  expect(chosen.chosenId).toBe('size-6')
  expect(chosen.trail).toEqual(['brushes', 'round-brushes'])
  expect(chosen.message).toBe('Chosen: Size 6.')
})

test('a disabled item opens and chooses nothing and says it is unavailable', () => {
  // Arrange
  const state = initialMenuState()

  // Act
  const refused = menuReducer(state, { type: 'activate', id: 'gift-cards' })

  // Assert
  expect(refused.trail).toEqual([])
  expect(refused.chosenId).toBeNull()
  expect(refused.focusId).toBe('gift-cards')
  expect(refused.message).toBe('Gift cards is unavailable.')
})

test('an id the menu lacks changes nothing', () => {
  // Arrange
  const state = initialMenuState()

  // Act
  const same = menuReducer(state, { type: 'activate', id: 'nowhere' })

  // Assert
  expect(same).toBe(state)
})

test('going back removes the level, returns the keyboard to the item that opened it and says the level it is back at', () => {
  // Arrange
  const deep = menuReducer(
    menuReducer(initialMenuState(), { type: 'activate', id: 'paper' }),
    { type: 'activate', id: 'sketchbooks' },
  )

  // Act
  const back = menuReducer(deep, { type: 'back' })
  const backAgain = menuReducer(back, { type: 'back' })
  const atTheFirst = menuReducer(backAgain, { type: 'back' })

  // Assert
  expect(back.trail).toEqual(['paper'])
  expect(back.focusId).toBe('sketchbooks')
  expect(back.message).toBe('Paper.')
  expect(backAgain.trail).toEqual([])
  expect(backAgain.focusId).toBe('paper')
  expect(backAgain.message).toBe('Studio supplies.')
  expect(atTheFirst).toBe(backAgain)
})

test('moving the keyboard to a row records it and asks the menu to move the focus', () => {
  // Arrange
  const state = initialMenuState()

  // Act
  const moved = menuReducer(state, { type: 'focus', id: 'inks' })

  // Assert
  expect(moved.focusId).toBe('inks')
  expect(moved.focusSerial).toBe(state.focusSerial + 1)
})

test('the arrow keys move within a level and stop at its ends, and Home and End go to them', () => {
  // Arrange
  const down = actionForKey('ArrowDown', SAMPLE_MENU, 'brushes', 0)
  const upAtTop = actionForKey('ArrowUp', SAMPLE_MENU, 'brushes', 0)
  const downAtEnd = actionForKey('ArrowDown', SAMPLE_MENU, 'gift-cards', 0)

  // Act
  const home = actionForKey('Home', SAMPLE_MENU, 'inks', 0)
  const end = actionForKey('End', SAMPLE_MENU, 'inks', 0)

  // Assert
  expect(down).toEqual({ type: 'focus', id: 'paper' })
  expect(upAtTop).toEqual({ type: 'focus', id: 'brushes' })
  expect(downAtEnd).toEqual({ type: 'focus', id: 'gift-cards' })
  expect(home).toEqual({ type: 'focus', id: 'brushes' })
  expect(end).toEqual({ type: 'focus', id: 'gift-cards' })
})

test('Right opens an item that has a next level and does nothing on a leaf', () => {
  // Arrange
  const group = actionForKey('ArrowRight', SAMPLE_MENU, 'paper', 0)

  // Act
  const leaf = actionForKey('ArrowRight', SAMPLE_MENU, 'inks', 0)

  // Assert
  expect(group).toEqual({ type: 'activate', id: 'paper' })
  expect(leaf).toBeNull()
})

test('Left and Backspace go back from the second level on, and nothing from the first level', () => {
  // Arrange
  const items = findItem(SAMPLE_MENU, 'brushes')?.children ?? []

  // Act
  const left = actionForKey('ArrowLeft', items, 'round-brushes', 1)
  const backspace = actionForKey('Backspace', items, 'round-brushes', 1)
  const atTheFirst = actionForKey('ArrowLeft', SAMPLE_MENU, 'brushes', 0)

  // Assert
  expect(left).toEqual({ type: 'back' })
  expect(backspace).toEqual({ type: 'back' })
  expect(atTheFirst).toBeNull()
})

test('a key the menu does not take is left to the browser', () => {
  // Arrange
  const key = 'Tab'

  // Act
  const action = actionForKey(key, SAMPLE_MENU, 'brushes', 0)

  // Assert
  expect(action).toBeNull()
})
