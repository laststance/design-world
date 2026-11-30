// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { switchDirection, switchVariant } from './variant-switch.ts'

test('switches at once, with no view transition, for a reader who asked for reduced motion', () => {
  // Arrange
  const updates: string[] = []
  let transitions = 0
  const page = {
    documentElement: document.createElement('html'),
    startViewTransition: () => {
      transitions += 1
      return { finished: Promise.resolve() }
    },
  }

  // Act
  switchVariant(
    page,
    () => {
      updates.push('drawer--push')
    },
    false,
    'forward',
  )

  // Assert
  expect([updates, transitions]).toEqual([['drawer--push'], 0])
})

test('switches at once in a browser without view transitions', () => {
  // Arrange
  const updates: string[] = []
  const page = { documentElement: document.createElement('html') }

  // Act
  switchVariant(
    page,
    () => {
      updates.push('drawer--push')
    },
    true,
    'forward',
  )

  // Assert
  expect(updates).toEqual(['drawer--push'])
})

test('runs the switch in a view transition, marking <html> with the way the reader went only while it runs', async () => {
  // Arrange
  const marks: (string | null)[] = []
  const documentElement = document.createElement('html')
  let finish = (): void => undefined
  const page = {
    documentElement,
    startViewTransition: (update: () => void) => {
      update()
      return {
        finished: new Promise<void>((resolve) => {
          finish = resolve
        }),
      }
    },
  }

  // Act
  switchVariant(
    page,
    () => {
      marks.push(documentElement.getAttribute('data-stage-switch'))
    },
    true,
    'back',
  )
  finish()
  await Promise.resolve()
  await Promise.resolve()

  // Assert
  expect([marks, documentElement.hasAttribute('data-stage-switch')]).toEqual([
    ['back'],
    false,
  ])
})

test('goes forward to a later tab and back to an earlier one', () => {
  // Arrange
  const variantIds = ['drawer--overlay', 'drawer--push', 'drawer--inline']

  // Act
  const directions = [
    switchDirection(variantIds, 'drawer--overlay', 'drawer--inline'),
    switchDirection(variantIds, 'drawer--inline', 'drawer--push'),
    switchDirection(variantIds, 'drawer--push', 'drawer--overlay'),
  ]

  // Assert
  expect(directions).toEqual(['forward', 'back', 'back'])
})
