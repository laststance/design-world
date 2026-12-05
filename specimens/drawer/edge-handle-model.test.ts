import { expect, test } from 'vitest'

import {
  filterGames,
  gameById,
  GAMES,
  initialDrawerState,
  nextDrawerState,
  nextPickIndex,
  toggleInstalled,
} from './edge-handle-model.ts'

test('starts with the drawer out in the open state, on the first game', () => {
  // Arrange
  const start = 'open'

  // Act
  const state = initialDrawerState(start)

  // Assert
  expect(state).toEqual({ isOpen: true, gameId: 'marble-mill' })
})

test('starts with the drawer back in the closed state', () => {
  // Arrange
  const start = 'closed'

  // Act
  const state = initialDrawerState(start)

  // Assert
  expect(state).toEqual({ isOpen: false, gameId: 'marble-mill' })
})

test('brings the drawer out on the game of the tile that was pressed', () => {
  // Arrange
  const closed = { isOpen: false, gameId: 'marble-mill' }

  // Act
  const state = nextDrawerState(closed, { type: 'choose', id: 'cloud-hop' })

  // Assert
  expect(state).toEqual({ isOpen: true, gameId: 'cloud-hop' })
})

test('keeps the drawer out and changes its game when another tile is pressed', () => {
  // Arrange
  const open = { isOpen: true, gameId: 'marble-mill' }

  // Act
  const state = nextDrawerState(open, { type: 'choose', id: 'bead-slide' })

  // Assert
  expect(state).toEqual({ isOpen: true, gameId: 'bead-slide' })
})

test('flips the drawer with the handle and keeps the game it describes', () => {
  // Arrange
  const closed = { isOpen: false, gameId: 'cloud-hop' }

  // Act
  const out = nextDrawerState(closed, { type: 'toggle' })
  const back = nextDrawerState(out, { type: 'toggle' })

  // Assert
  expect(out).toEqual({ isOpen: true, gameId: 'cloud-hop' })
  expect(back).toEqual({ isOpen: false, gameId: 'cloud-hop' })
})

test('puts the drawer back on close and keeps the game it described', () => {
  // Arrange
  const open = { isOpen: true, gameId: 'kite-circuit' }

  // Act
  const state = nextDrawerState(open, { type: 'close' })

  // Assert
  expect(state).toEqual({ isOpen: false, gameId: 'kite-circuit' })
})

test('finds a game by its id and falls back to the first for an id the hub does not hold', () => {
  // Arrange
  const known = 'lantern-run'
  const unknown = 'no-such-game'

  // Act
  const found = gameById(known)
  const fallback = gameById(unknown)

  // Assert
  expect(found.title).toBe('Lantern Run')
  expect(fallback.title).toBe('Marble Mill')
})

test('lists every game for an empty search and no genre', () => {
  // Arrange
  const query = ''

  // Act
  const games = filterGames(query, null)

  // Assert
  expect(games).toHaveLength(GAMES.length)
})

test('keeps only the games of the genre whose chip is on', () => {
  // Arrange
  const genre = 'racing'

  // Act
  const ids = filterGames('', genre).map((game) => game.id)

  // Assert
  expect(ids).toEqual(['lantern-run', 'kite-circuit'])
})

test('finds a game by a word of its title in any case, and by a word of its tags', () => {
  // Arrange
  const byTitle = 'HOP'
  const byTag = 'words'

  // Act
  const titled = filterGames(byTitle, null).map((game) => game.id)
  const tagged = filterGames(byTag, null).map((game) => game.id)

  // Assert
  expect(titled).toEqual(['cloud-hop'])
  expect(tagged).toEqual(['word-orchard'])
})

test('lists nothing when the words and the genre have no game in common', () => {
  // Arrange
  const query = 'hop'

  // Act
  const games = filterGames(query, 'racing')

  // Assert
  expect(games).toEqual([])
})

test('steps the staff pick on and goes round to the first after the last', () => {
  // Arrange
  const indexes = [0, 1, 2]

  // Act
  const next = indexes.map(nextPickIndex)

  // Assert
  expect(next).toEqual([1, 2, 0])
})

test('installs a game that is not installed and takes off one that is', () => {
  // Arrange
  const installed = ['cloud-hop']

  // Act
  const added = toggleInstalled(installed, 'bead-slide')
  const removed = toggleInstalled(installed, 'cloud-hop')

  // Assert
  expect(added).toEqual(['cloud-hop', 'bead-slide'])
  expect(removed).toEqual([])
})
