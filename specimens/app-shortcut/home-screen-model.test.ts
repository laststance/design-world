import { expect, test } from 'vitest'

import {
  appOf,
  HOME_APPS,
  initialHomeScreenState,
  reduceHomeScreen,
  screenNameOf,
} from './home-screen-model.ts'

test('the home screen has six apps, four of them with three or four shortcuts, one with none and one that is updating', () => {
  // Arrange
  const apps = HOME_APPS

  // Act
  const counts = apps.map((app) => [
    app.id,
    app.actions.length,
    app.isUpdating === true,
  ])

  // Assert
  expect(counts).toEqual([
    ['fernnote', 4, false],
    ['tidewatch', 3, false],
    ['pocketbook', 3, false],
    ['beacon', 3, false],
    ['orchard', 0, false],
    ['sprout', 1, true],
  ])
})

test('the phone starts on the home screen with nothing opened', () => {
  // Arrange
  const state = initialHomeScreenState()

  // Act
  const name = screenNameOf(state)

  // Assert
  expect(name).toBe('Home screen')
  expect(state.message).toBe('Nothing opened yet.')
})

test('pressing an icon opens its app on the start screen', () => {
  // Arrange
  const state = initialHomeScreenState()

  // Act
  const after = reduceHomeScreen(state, { type: 'launch', appId: 'tidewatch' })

  // Assert
  expect(after.message).toBe('Tidewatch opened on its start screen.')
  expect(screenNameOf(after)).toBe('Tidewatch: start screen')
})

test('choosing a shortcut opens the app already inside that action and says its start screen was skipped', () => {
  // Arrange
  const state = initialHomeScreenState()

  // Act
  const after = reduceHomeScreen(state, {
    type: 'shortcut',
    appId: 'fernnote',
    actionId: 'new-note',
  })

  // Assert
  expect(after.message).toBe(
    'Fernnote opened straight on "New note". Its start screen was skipped.',
  )
  expect(screenNameOf(after)).toBe('Fernnote: New note')
})

test('an app that is updating cannot open, by press or by shortcut, and the screen stays as it was', () => {
  // Arrange
  const open = reduceHomeScreen(initialHomeScreenState(), {
    type: 'launch',
    appId: 'beacon',
  })

  // Act
  const byPress = reduceHomeScreen(open, { type: 'launch', appId: 'sprout' })
  const byShortcut = reduceHomeScreen(open, {
    type: 'shortcut',
    appId: 'sprout',
    actionId: 'new-plant',
  })

  // Assert
  expect(byPress.message).toBe('Sprout is still updating and cannot open yet.')
  expect(byShortcut.openAppId).toBe('beacon')
})

test('an app or a shortcut that does not exist changes nothing', () => {
  // Arrange
  const state = initialHomeScreenState()

  // Act
  const noApp = reduceHomeScreen(state, { type: 'launch', appId: 'missing' })
  const noShortcut = reduceHomeScreen(state, {
    type: 'shortcut',
    appId: 'fernnote',
    actionId: 'missing',
  })

  // Assert
  expect(noApp).toBe(state)
  expect(noShortcut).toBe(state)
  expect(appOf('missing')).toBeUndefined()
})

test('going back puts the home screen on again', () => {
  // Arrange
  const open = reduceHomeScreen(initialHomeScreenState(), {
    type: 'shortcut',
    appId: 'beacon',
    actionId: 'unread',
  })

  // Act
  const after = reduceHomeScreen(open, { type: 'home' })

  // Assert
  expect(after.openAppId).toBeNull()
  expect(after.message).toBe('Back on the home screen.')
  expect(screenNameOf(after)).toBe('Home screen')
})
