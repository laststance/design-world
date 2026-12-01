// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { switchDirection, switchVariant } from './variant-switch.ts'

test('switches at once, with no view transition, for a reader who asked for reduced motion', () => {
  // Arrange
  const updates: string[] = []
  let transitions = 0
  const page = {
    documentElement: document.createElement('html'),
    querySelector: () => null,
    startViewTransition: () => {
      transitions += 1
      return { finished: Promise.resolve(), ready: Promise.resolve() }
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
  const page = {
    documentElement: document.createElement('html'),
    querySelector: () => null,
  }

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

test("switches at once while another page is on its way, so that no view transition of the stage's ends the router's", () => {
  // Arrange
  const updates: string[] = []
  let transitions = 0
  const documentElement = document.createElement('html')
  // The inline head line marks <html> from the press on a link, or Back to another page, until that page is there
  documentElement.setAttribute('data-page-asked', '')
  const page = {
    documentElement,
    querySelector: () => null,
    startViewTransition: () => {
      transitions += 1
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  }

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
  expect([
    updates,
    transitions,
    documentElement.hasAttribute('data-stage-switch'),
  ]).toEqual([['drawer--push'], 0, false])
})

test('runs the switch in a view transition, marking <html> with the way the reader went only while it runs', async () => {
  // Arrange
  const marks: (string | null)[] = []
  const documentElement = document.createElement('html')
  let finish = (): void => undefined
  const page = {
    documentElement,
    querySelector: () => null,
    startViewTransition: (update: () => void) => {
      update()
      return {
        ready: Promise.resolve(),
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

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=a switch made while another one moves keeps <html> marked with its own way until its own transition
// ends, so the stage still slides; fails_when=the end of the transition it cut short removes the mark the new switch
// set, which turns the quick second switch into a plain cross-fade; why_new=the test above runs one switch alone and
// motion.spec.ts waits 700 ms between switches, so no test overlaps two; seam=none; no_claim=the browser's skipping of
// the running transition is played by a fake startViewTransition (happy-dom has none); no slide is measured
test('a quick second switch keeps <html> marked with its own way until its own transition ends, though it cut the first one short', async () => {
  // Arrange
  const documentElement = document.createElement('html')
  const endsOfTransitions: (() => void)[] = []
  const page = {
    documentElement,
    querySelector: () => null,
    // As a browser does, a transition started while another one runs skips that one, whose end then comes at once
    startViewTransition: (update: () => void) => {
      endsOfTransitions.at(-1)?.()
      update()
      return {
        ready: Promise.resolve(),
        finished: new Promise<void>((resolve) => {
          endsOfTransitions.push(resolve)
        }),
      }
    },
  }
  switchVariant(page, () => undefined, true, 'forward')

  // Act
  switchVariant(page, () => undefined, true, 'back')
  await Promise.resolve()
  await Promise.resolve()
  const markWhileSecondSwitchRuns =
    documentElement.getAttribute('data-stage-switch')
  endsOfTransitions.at(-1)?.()
  await Promise.resolve()
  await Promise.resolve()

  // Assert
  expect([
    markWhileSecondSwitchRuns,
    documentElement.hasAttribute('data-stage-switch'),
  ]).toEqual(['back', false])
})

test('two quick switches the same way: the second keeps its mark until its own transition ends, not until the first one does', async () => {
  // Arrange
  const documentElement = document.createElement('html')
  const endsOfTransitions: (() => void)[] = []
  const page = {
    documentElement,
    querySelector: () => null,
    // As a browser does, a transition started while another one runs skips that one, whose end then comes at once
    startViewTransition: (update: () => void) => {
      endsOfTransitions.at(-1)?.()
      update()
      return {
        ready: Promise.resolve(),
        finished: new Promise<void>((resolve) => {
          endsOfTransitions.push(resolve)
        }),
      }
    },
  }
  switchVariant(page, () => undefined, true, 'forward')

  // Act
  switchVariant(page, () => undefined, true, 'forward')
  await Promise.resolve()
  await Promise.resolve()
  const markWhileSecondSwitchRuns =
    documentElement.getAttribute('data-stage-switch')
  endsOfTransitions.at(-1)?.()
  await Promise.resolve()
  await Promise.resolve()

  // Assert
  expect([
    markWhileSecondSwitchRuns,
    documentElement.hasAttribute('data-stage-switch'),
  ]).toEqual(['forward', false])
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

test('a switch that a newer one skips leaves no rejected promise behind', async () => {
  // Arrange
  const unhandled: unknown[] = []
  const keepUnhandled = (reason: unknown): void => {
    unhandled.push(reason)
  }
  process.on('unhandledRejection', keepUnhandled)
  onTestFinished(() => {
    process.off('unhandledRejection', keepUnhandled)
  })
  const page = {
    documentElement: document.createElement('html'),
    querySelector: () => null,
    // As a browser does with a transition it skips: its end comes at once, and it is never ready
    startViewTransition: (update: () => void) => {
      update()
      return {
        finished: Promise.resolve(),
        ready: Promise.reject(
          new DOMException('Transition was skipped', 'AbortError'),
        ),
      }
    },
  }

  // Act
  switchVariant(page, () => undefined, true, 'forward')
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })

  // Assert
  expect(unhandled).toEqual([])
})
