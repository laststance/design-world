import { expect, test } from 'vitest'

import {
  appOf,
  initialWaffleState,
  phaseOf,
  statusFor,
  waffleReducer,
  WAFFLE_APPS,
} from './waffle-model.ts'
import type { WaffleState } from './waffle-model.ts'

/** A closed page on the Notes app, with the network answering at once. */
const CLOSED: WaffleState = initialWaffleState('closed')

test('the workspace has nine apps in the order the panel lists them, and only the Vault is locked', () => {
  // Arrange
  // Act
  const names = WAFFLE_APPS.map((app) => app.name)
  const locked = WAFFLE_APPS.filter((app) => app.isLocked).map(
    (app) => app.name,
  )

  // Assert
  expect(names).toEqual([
    'Notes',
    'Calendar',
    'Files',
    'Chat',
    'Tables',
    'Forms',
    'Tasks',
    'Photos',
    'Vault',
  ])
  expect(locked).toEqual(['Vault'])
})

test('an app is found by its id with its name and its lock', () => {
  // Arrange
  // Act
  const vault = appOf('vault')

  // Assert
  expect(vault).toEqual({
    id: 'vault',
    name: 'Vault',
    tone: 'slate',
    isLocked: true,
  })
})

test('a normal network shows the apps, a slow one shows placeholders and an empty workspace shows the empty message', () => {
  // Arrange
  // Act
  const normal = statusFor('normal')
  const slow = statusFor('slow')
  const empty = statusFor('empty')

  // Assert
  expect(normal).toBe('ready')
  expect(slow).toBe('loading')
  expect(empty).toBe('empty')
})

test('the page starts closed on Notes, or open when the specimen starts open, with a sentence that matches', () => {
  // Arrange
  // Act
  const closed = initialWaffleState('closed')
  const open = initialWaffleState('open')

  // Assert
  expect(closed).toEqual({
    isOpen: false,
    scenario: 'normal',
    status: 'ready',
    currentAppId: 'notes',
    message: 'Press the Apps button to open the panel.',
  })
  expect(open.isOpen).toBe(true)
  expect(open.message).toBe('Apps panel open.')
})

test('opening the panel shows what the network brings and says it in words', () => {
  // Arrange
  const slow = waffleReducer(CLOSED, { type: 'scenario', scenario: 'slow' })
  const empty = waffleReducer(CLOSED, { type: 'scenario', scenario: 'empty' })

  // Act
  const normalOpen = waffleReducer(CLOSED, {
    type: 'open-change',
    isOpen: true,
  })
  const slowOpen = waffleReducer(slow, { type: 'open-change', isOpen: true })
  const emptyOpen = waffleReducer(empty, { type: 'open-change', isOpen: true })

  // Assert
  expect([normalOpen.status, normalOpen.message]).toEqual([
    'ready',
    'Apps panel open.',
  ])
  expect([slowOpen.status, slowOpen.message]).toEqual([
    'loading',
    'Apps panel open. Loading apps.',
  ])
  expect([emptyOpen.status, emptyOpen.message]).toEqual([
    'empty',
    'Apps panel open. No apps yet.',
  ])
})

test('closing the panel says so and keeps the app that is current', () => {
  // Arrange
  const open = waffleReducer(CLOSED, { type: 'open-change', isOpen: true })

  // Act
  const closed = waffleReducer(open, { type: 'open-change', isOpen: false })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.message).toBe('Apps panel closed.')
  expect(closed.currentAppId).toBe('notes')
})

test('a change to the state the panel is already in leaves the page as it is', () => {
  // Arrange
  const open = waffleReducer(CLOSED, { type: 'open-change', isOpen: true })

  // Act
  const closedAgain = waffleReducer(CLOSED, {
    type: 'open-change',
    isOpen: false,
  })
  const openAgain = waffleReducer(open, { type: 'open-change', isOpen: true })

  // Assert
  expect(closedAgain).toBe(CLOSED)
  expect(openAgain).toBe(open)
})

test('changing the network while the panel is closed waits for the next opening, and while it is open changes it at once', () => {
  // Arrange
  const open = waffleReducer(CLOSED, { type: 'open-change', isOpen: true })

  // Act
  const whileClosed = waffleReducer(CLOSED, {
    type: 'scenario',
    scenario: 'empty',
  })
  const whileOpen = waffleReducer(open, { type: 'scenario', scenario: 'empty' })

  // Assert
  expect(whileClosed.status).toBe('ready')
  expect(whileClosed.scenario).toBe('empty')
  expect(whileClosed.message).toBe('The network now answers: no apps.')
  expect(whileOpen.status).toBe('empty')
})

test('the apps arrive only for a panel that is open and loading', () => {
  // Arrange
  const slow = waffleReducer(CLOSED, { type: 'scenario', scenario: 'slow' })
  const loading = waffleReducer(slow, { type: 'open-change', isOpen: true })
  const closedWhileLoading = waffleReducer(loading, {
    type: 'open-change',
    isOpen: false,
  })

  // Act
  const arrived = waffleReducer(loading, { type: 'loaded' })
  const arrivedAfterClose = waffleReducer(closedWhileLoading, {
    type: 'loaded',
  })
  const arrivedAgain = waffleReducer(arrived, { type: 'loaded' })

  // Assert
  expect(arrived.status).toBe('ready')
  expect(arrived.message).toBe('Apps loaded.')
  expect(arrivedAfterClose).toBe(closedWhileLoading)
  expect(arrivedAgain).toBe(arrived)
})

test('choosing an app makes it current, closes the panel and says it opened', () => {
  // Arrange
  const open = waffleReducer(CLOSED, { type: 'open-change', isOpen: true })

  // Act
  const chosen = waffleReducer(open, { type: 'choose', appId: 'calendar' })

  // Assert
  expect(chosen.currentAppId).toBe('calendar')
  expect(chosen.isOpen).toBe(false)
  expect(chosen.message).toBe('Opened Calendar.')
})

test('choosing the locked app says it is locked and leaves the panel open and the current app as it was', () => {
  // Arrange
  const open = waffleReducer(CLOSED, { type: 'open-change', isOpen: true })

  // Act
  const chosen = waffleReducer(open, { type: 'choose', appId: 'vault' })

  // Assert
  expect(chosen.isOpen).toBe(true)
  expect(chosen.currentAppId).toBe('notes')
  expect(chosen.message).toBe(
    'Vault is locked. Ask an administrator for access.',
  )
})

test('the page names its state: closed, open, loading or empty', () => {
  // Arrange
  const slow = waffleReducer(CLOSED, { type: 'scenario', scenario: 'slow' })
  const empty = waffleReducer(CLOSED, { type: 'scenario', scenario: 'empty' })

  // Act
  const closed = phaseOf(CLOSED)
  const open = phaseOf(
    waffleReducer(CLOSED, { type: 'open-change', isOpen: true }),
  )
  const loading = phaseOf(
    waffleReducer(slow, { type: 'open-change', isOpen: true }),
  )
  const emptyOpen = phaseOf(
    waffleReducer(empty, { type: 'open-change', isOpen: true }),
  )

  // Assert
  expect(closed).toBe('Closed')
  expect(open).toBe('Open')
  expect(loading).toBe('Loading')
  expect(emptyOpen).toBe('Empty')
})
