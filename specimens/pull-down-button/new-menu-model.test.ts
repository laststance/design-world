import { expect, test } from 'vitest'

import {
  FIRST_MESSAGE,
  initialNewMenuState,
  labelOfCommand,
  MOST_ITEMS,
  nameOfItem,
  newMenuReducer,
} from './new-menu-model.ts'

test('the window starts with an empty folder, unlocked, and a message that says the button keeps its label', () => {
  // Arrange
  const state = initialNewMenuState()

  // Act
  const summary = [state.items.length, state.isLocked, state.message]

  // Assert
  expect(summary).toEqual([0, false, FIRST_MESSAGE])
  expect(FIRST_MESSAGE).toBe(
    'No command has run yet. After one does, the button still says New.',
  )
})

test('New Folder makes the first untitled folder and the message says the button still says New', () => {
  // Arrange
  const start = initialNewMenuState()

  // Act
  const after = newMenuReducer(start, { type: 'run', id: 'folder' })

  // Assert
  expect(after.items).toEqual([{ number: 1, kind: 'folder' }])
  expect(after.message).toBe(
    'New Folder ran and made Untitled folder 1. The button still says New.',
  )
})

test('each command numbers its item on from the newest one', () => {
  // Arrange
  const first = newMenuReducer(initialNewMenuState(), {
    type: 'run',
    id: 'file',
  })

  // Act
  const second = newMenuReducer(first, { type: 'run', id: 'folder' })

  // Assert
  expect(second.items.map(nameOfItem)).toEqual([
    'Untitled file 1',
    'Untitled folder 2',
  ])
})

test('New Window makes no item in the list and says a window would open', () => {
  // Arrange
  const start = initialNewMenuState()

  // Act
  const after = newMenuReducer(start, { type: 'run', id: 'window' })

  // Assert
  expect(after.items).toEqual([])
  expect(after.message).toBe(
    'New Window ran: a window would open. The button still says New.',
  )
})

test('the list holds only the newest five items, and the numbering carries on past the ones that dropped off', () => {
  // Arrange
  let state = initialNewMenuState()

  // Act
  for (let run = 0; run < MOST_ITEMS + 2; run++) {
    state = newMenuReducer(state, { type: 'run', id: 'file' })
  }

  // Assert
  expect(state.items.map((item) => item.number)).toEqual([3, 4, 5, 6, 7])
})

test('the lock toggle turns the button off and on and says which', () => {
  // Arrange
  const start = initialNewMenuState()

  // Act
  const locked = newMenuReducer(start, { type: 'lock' })
  const unlocked = newMenuReducer(locked, { type: 'lock' })

  // Assert
  expect(locked.isLocked).toBe(true)
  expect(locked.message).toBe('The folder is locked, so the New button is off.')
  expect(unlocked.isLocked).toBe(false)
  expect(unlocked.message).toBe(
    'The folder is unlocked, so the New button is ready.',
  )
})

test('every command has its label, and an unknown id is refused', () => {
  // Arrange
  const ids = ['file', 'folder', 'window'] as const

  // Act
  const labels = ids.map(labelOfCommand)
  const askForUnknown = (): unknown =>
    Reflect.apply(labelOfCommand, undefined, ['tab'])

  // Assert
  expect(labels).toEqual(['New File', 'New Folder', 'New Window'])
  expect(askForUnknown).toThrow('The New menu has no command with the id tab.')
})
