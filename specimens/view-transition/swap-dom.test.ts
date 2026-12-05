// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { hasViewTransitions, swapView } from './swap-dom.ts'

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
})

test('a document with startViewTransition is told to have view transitions, and one without is not', () => {
  // Arrange
  const before = hasViewTransitions(document)
  Reflect.set(document, 'startViewTransition', vi.fn())

  // Act
  const after = hasViewTransitions(document)

  // Assert
  expect(before).toBe(false)
  expect(after).toBe(true)
})

test('a plain swap runs the update at once and never asks the browser for a transition', async () => {
  // Arrange
  const startViewTransition = vi.fn()
  Reflect.set(document, 'startViewTransition', startViewTransition)
  const update = vi.fn()

  // Act
  await swapView(document, 'plain-reduced', update, 'open')

  // Assert
  expect(update).toHaveBeenCalledTimes(1)
  expect(startViewTransition).not.toHaveBeenCalled()
})

test('a change by the view transition hands the update to the browser and waits for the transition to end', async () => {
  // Arrange
  const { promise, resolve } = Promise.withResolvers<undefined>()
  const startViewTransition = vi.fn((update: () => void) => {
    update()
    return { finished: promise }
  })
  Reflect.set(document, 'startViewTransition', startViewTransition)
  const update = vi.fn()
  let hasEnded = false

  // Act
  const swapped = swapView(document, 'view-transition', update, 'open').then(
    () => {
      hasEnded = true
    },
  )
  await Promise.resolve()
  const endedBefore = hasEnded
  resolve(undefined)
  await swapped

  // Assert
  expect(startViewTransition).toHaveBeenCalledTimes(1)
  expect(update).toHaveBeenCalledTimes(1)
  expect(endedBefore).toBe(false)
  expect(hasEnded).toBe(true)
})

test('a transition that is skipped still ends the swap without an error', async () => {
  // Arrange
  const startViewTransition = vi.fn(() => ({
    finished: Promise.reject(new Error('skipped')),
  }))
  Reflect.set(document, 'startViewTransition', startViewTransition)

  // Act
  const swapped = swapView(document, 'view-transition', () => undefined, 'back')

  // Assert
  await expect(swapped).resolves.toBeUndefined()
})

test('a view transition has its direction on the root while it runs, so that Back can take less time than opening, and none once it has ended', async () => {
  // Arrange
  const { promise, resolve } = Promise.withResolvers<undefined>()
  const startViewTransition = vi.fn(() => ({ finished: promise }))
  Reflect.set(document, 'startViewTransition', startViewTransition)

  // Act
  const swapped = swapView(document, 'view-transition', () => undefined, 'back')
  await Promise.resolve()
  const whileRunning = document.documentElement.dataset.vtDirection
  resolve(undefined)
  await swapped

  // Assert
  expect(whileRunning).toBe('back')
  expect(document.documentElement.dataset.vtDirection).toBeUndefined()
})
