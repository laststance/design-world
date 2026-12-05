import { expect, test } from 'vitest'

import { postcardById } from './postcards.ts'
import {
  choosePath,
  describePath,
  initialViewTransitionState,
  phaseOf,
  viewTransitionReducer,
} from './view-transition-model.ts'

test('a browser that has the API and no request for less motion runs the view transition', () => {
  // Arrange
  const facts = { hasApi: true, isMotionReduced: false } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'none' })

  // Assert
  expect(path).toBe('view-transition')
})

test('a reader who asked for less motion gets a plain swap even where the browser has the API', () => {
  // Arrange
  const facts = { hasApi: true, isMotionReduced: true } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'none' })

  // Assert
  expect(path).toBe('plain-reduced')
})

test('a browser without the API gets a plain swap that names the missing API', () => {
  // Arrange
  const facts = { hasApi: false, isMotionReduced: false } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'none' })

  // Assert
  expect(path).toBe('plain-unsupported')
})

test('pretending the API is missing gives the plain swap in a browser that has it', () => {
  // Arrange
  const facts = { hasApi: true, isMotionReduced: false } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'no-api' })

  // Assert
  expect(path).toBe('plain-unsupported')
})

test('pretending to ask for less motion gives the reduced swap in a browser that would animate', () => {
  // Arrange
  const facts = { hasApi: true, isMotionReduced: false } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'reduced' })

  // Assert
  expect(path).toBe('plain-reduced')
})

test('less motion wins over a missing API, so a reader who asked for it is told that, not that the browser lacks the method', () => {
  // Arrange
  const facts = { hasApi: false, isMotionReduced: true } as const

  // Act
  const path = choosePath({ ...facts, simulation: 'none' })

  // Assert
  expect(path).toBe('plain-reduced')
})

test('the gallery starts on the list with nothing open and no change made', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const state = initialViewTransitionState()

  // Assert
  expect(state.view).toBe('list')
  expect(state.openId).toBeNull()
  expect(state.lastPath).toBeNull()
  expect(state.changeId).toBe(0)
  expect(phaseOf(state)).toBe('list')
})

test('sharing a card gives the shared name to its tile before the view changes', () => {
  // Arrange
  const state = initialViewTransitionState()

  // Act
  const next = viewTransitionReducer(state, { type: 'share', id: 'birch-row' })

  // Assert
  expect(next.sharedId).toBe('birch-row')
  expect(next.view).toBe('list')
})

test('opening a card by the view transition shows the detail view, marks the transition as running and says the browser animated it', () => {
  // Arrange
  const state = initialViewTransitionState()

  // Act
  const next = viewTransitionReducer(state, {
    type: 'go',
    to: 'detail',
    id: 'lantern-bay',
    path: 'view-transition',
  })

  // Assert
  expect(next.view).toBe('detail')
  expect(next.openId).toBe('lantern-bay')
  expect(next.isRunning).toBe(true)
  expect(phaseOf(next)).toBe('running')
  expect(next.lastPath).toBe('view-transition')
  expect(next.message).toBe(
    'Opened Lantern Bay. The browser animated it: the tile moved and grew into the picture at the top of the detail view.',
  )
})

test('opening a card by a plain swap is never running, and the message names why there was no animation', () => {
  // Arrange
  const state = initialViewTransitionState()

  // Act
  const next = viewTransitionReducer(state, {
    type: 'go',
    to: 'detail',
    id: 'plum-hollow',
    path: 'plain-reduced',
  })

  // Assert
  expect(next.isRunning).toBe(false)
  expect(phaseOf(next)).toBe('detail')
  expect(next.message).toBe(
    'Opened Plum Hollow. Reduced motion is asked for, so the detail view came at once.',
  )
})

test('going back shows the list, forgets the open card and keeps the shared tile so that the list can name it', () => {
  // Arrange
  const opened = viewTransitionReducer(initialViewTransitionState(), {
    type: 'go',
    to: 'detail',
    id: 'saffron-dunes',
    path: 'plain-unsupported',
  })

  // Act
  const next = viewTransitionReducer(opened, {
    type: 'go',
    to: 'list',
    id: 'saffron-dunes',
    path: 'plain-unsupported',
  })

  // Assert
  expect(next.view).toBe('list')
  expect(next.openId).toBeNull()
  expect(next.sharedId).toBe('saffron-dunes')
  expect(next.changeId).toBe(2)
  expect(next.message).toBe(
    'Closed Saffron Dunes. The browser has no startViewTransition, so the list came back at once.',
  )
})

test('a press that arrives while a transition runs changes nothing', () => {
  // Arrange
  const running = viewTransitionReducer(initialViewTransitionState(), {
    type: 'go',
    to: 'detail',
    id: 'harbor-mist',
    path: 'view-transition',
  })

  // Act
  const next = viewTransitionReducer(running, {
    type: 'go',
    to: 'list',
    id: 'harbor-mist',
    path: 'view-transition',
  })

  // Assert
  expect(next).toBe(running)
})

test('the end of the transition on its way lets presses through again', () => {
  // Arrange
  const running = viewTransitionReducer(initialViewTransitionState(), {
    type: 'go',
    to: 'detail',
    id: 'birch-row',
    path: 'view-transition',
  })

  // Act
  const next = viewTransitionReducer(running, { type: 'finished', changeId: 1 })

  // Assert
  expect(next.isRunning).toBe(false)
  expect(phaseOf(next)).toBe('detail')
})

test('the end of an older transition does not release the one that is running now', () => {
  // Arrange
  const running = viewTransitionReducer(initialViewTransitionState(), {
    type: 'go',
    to: 'detail',
    id: 'birch-row',
    path: 'view-transition',
  })

  // Act
  const next = viewTransitionReducer(running, { type: 'finished', changeId: 0 })

  // Assert
  expect(next.isRunning).toBe(true)
})

test('choosing what to pretend is kept, and leaves the view alone', () => {
  // Arrange
  const state = initialViewTransitionState()

  // Act
  const next = viewTransitionReducer(state, {
    type: 'simulate',
    simulation: 'no-api',
  })

  // Assert
  expect(next.simulation).toBe('no-api')
  expect(next.view).toBe('list')
})

test('each path of a change has its words for the status panel', () => {
  // Arrange
  const paths = [
    null,
    'view-transition',
    'plain-unsupported',
    'plain-reduced',
  ] as const

  // Act
  const words = paths.map(describePath)

  // Assert
  expect(words).toEqual([
    'no change yet',
    'animated by startViewTransition',
    'plain swap, the browser has no startViewTransition',
    'plain swap, reduced motion',
  ])
})

test('a postcard is found by its id, and an id the gallery lacks is a mistake that stops', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const found = postcardById('cedar-ridge')

  // Assert
  expect(found.name).toBe('Cedar Ridge')
  expect(() => postcardById('no-such-card')).toThrow(
    'The gallery has no postcard with the id no-such-card.',
  )
})
