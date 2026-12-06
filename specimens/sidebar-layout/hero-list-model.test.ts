import { expect, test } from 'vitest'

import {
  buttonWordsOf,
  destinationOf,
  heroReducer,
  initialHeroState,
} from './hero-list-model.ts'

test('starts on the Overview with nothing running and the words Scan on the round button', () => {
  // Arrange
  const state = initialHeroState()

  // Act
  const words = buttonWordsOf(state)

  // Assert
  expect(state).toEqual({ currentId: 'overview', phase: 'idle', percent: 0 })
  expect(words).toBe('Scan')
})

test('takes the words of the chosen destination for the round button and puts a run away when another is chosen', () => {
  // Arrange
  const running = heroReducer(initialHeroState(), { type: 'press' })

  // Act
  const chosen = heroReducer(running, { type: 'choose', id: 'privacy' })

  // Assert
  expect(running.phase).toBe('scanning')
  expect(chosen).toEqual({ currentId: 'privacy', phase: 'idle', percent: 0 })
  expect(buttonWordsOf(chosen)).toBe('Check')
})

test('moves a run on by 12 per cent a tick and finishes it at 100 with the words Again', () => {
  // Arrange
  let state = heroReducer(initialHeroState(), { type: 'press' })

  // Act
  const afterOne = heroReducer(state, { type: 'tick' })
  // Nine ticks take the run from 0 past its end
  for (let tick = 0; tick < 9; tick += 1) {
    state = heroReducer(state, { type: 'tick' })
  }

  // Assert
  expect(afterOne.percent).toBe(12)
  expect(state).toEqual({ currentId: 'overview', phase: 'done', percent: 100 })
  expect(buttonWordsOf(state)).toBe('Again')
})

test('stops a run that is pressed again and ignores a tick that arrives after it stopped', () => {
  // Arrange
  const running = heroReducer(initialHeroState(), { type: 'press' })

  // Act
  const stopped = heroReducer(running, { type: 'press' })
  const late = heroReducer(stopped, { type: 'tick' })

  // Assert
  expect(stopped.phase).toBe('idle')
  expect(late).toBe(stopped)
})

test("shows the Overview's hero for an id that is no destination", () => {
  // Arrange
  const id = 'nowhere'

  // Act
  const destination = destinationOf(id)

  // Assert
  expect(destination.heading).toBe('Ready when you are')
})
