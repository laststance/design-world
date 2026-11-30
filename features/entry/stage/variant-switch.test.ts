// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { switchVariant } from './variant-switch.ts'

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
  )

  // Assert
  expect(updates).toEqual(['drawer--push'])
})

test('cross-fades the switch in a view transition, marking <html> only while it runs', async () => {
  // Arrange
  const marks: boolean[] = []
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
      marks.push(documentElement.hasAttribute('data-stage-switch'))
    },
    true,
  )
  finish()
  await Promise.resolve()
  await Promise.resolve()

  // Assert
  expect([marks, documentElement.hasAttribute('data-stage-switch')]).toEqual([
    [true],
    false,
  ])
})
