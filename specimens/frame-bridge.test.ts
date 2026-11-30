// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { specimenMessage } from '../lib/specimen-messages.ts'

import {
  connectSpecimenFrame,
  hasOpenOverlay,
  holdFramedPage,
  startElementOf,
} from './frame-bridge.ts'

/**
 * A stand-in for the stage's window: it records what the specimen page posts to it, and says whether focus is on
 * the page that frames the specimen.
 *
 * @param isPageFocused - Whether the framing page has focus (`false`: another tab or application has it).
 * @returns The fake parent window and the messages it received with their target origins.
 */
function fakeStage(isPageFocused = true): {
  readonly parentWindow: Window
  readonly posted: { message: unknown; targetOrigin: string }[]
} {
  const posted: { message: unknown; targetOrigin: string }[] = []
  const parentWindow: Window = Object.create(window, {
    postMessage: {
      value: (message: unknown, targetOrigin: string): void => {
        posted.push({ message, targetOrigin })
      },
    },
    document: { value: { hasFocus: (): boolean => isPageFocused } },
  })
  return { parentWindow, posted }
}

/**
 * Waits until the page has had time to settle: two animation frames and the fonts.
 */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 100))
}

// happy-dom has neither the font set nor the document's animations, which a browser has; the bridge waits on both
Object.defineProperty(document, 'fonts', {
  configurable: true,
  value: { ready: Promise.resolve() },
})
Object.defineProperty(document, 'getAnimations', {
  configurable: true,
  value: (): Animation[] => [],
})

test('knows an overlay is open while one marked as an overlay is marked open', () => {
  // Arrange
  document.body.innerHTML =
    '<div data-specimen-overlay data-open><button type="button">Close</button></div>'

  // Act
  const isOpen = hasOpenOverlay(document)

  // Assert
  expect(isOpen).toBe(true)
})

test('knows no overlay is open when the overlay is closed or absent', () => {
  // Arrange
  document.body.innerHTML = '<section data-specimen-overlay></section>'

  // Act
  const isOpen = hasOpenOverlay(document)

  // Assert
  expect(isOpen).toBe(false)
})

test("starts the reader's work in the open overlay rather than in the list", () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Quarterly plan</button><div data-specimen-overlay data-open><button data-specimen-start type="button">Close</button></div>'

  // Act
  const start = startElementOf(document)

  // Assert
  expect(start?.textContent).toBe('Close')
})

test('marks the page ready and posts ready with its token to the stage that framed it', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<button type="button">Quarterly plan</button>'
  const stage = fakeStage()

  // Act
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--push',
      token: 'a1',
    }),
  )
  await settle()

  // Assert
  expect([
    document.documentElement.hasAttribute('data-specimen-ready'),
    stage.posted,
  ]).toEqual([
    true,
    [
      {
        message: specimenMessage('ready', 'drawer--push', 'a1'),
        targetOrigin: window.location.origin,
      },
    ],
  ])
})

test('reports ready while an animation that repeats for ever runs: only animations that end are waited for', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<button type="button">Quarterly plan</button>'
  const stage = fakeStage()
  let hasWaitedForTheShortAnimation = false
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    // A spinner that never ends, and a fade that ends at once
    value: (): unknown[] => [
      {
        effect: { getComputedTiming: () => ({ endTime: Infinity }) },
        finished: new Promise(() => undefined),
      },
      {
        effect: { getComputedTiming: () => ({ endTime: 200 }) },
        get finished(): Promise<void> {
          hasWaitedForTheShortAnimation = true
          return Promise.resolve()
        },
      },
    ],
  })
  onTestFinished(() => {
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: (): Animation[] => [],
    })
  })

  // Act
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--push',
      token: 'a1',
    }),
  )
  await settle()

  // Assert
  expect([
    document.documentElement.hasAttribute('data-specimen-ready'),
    hasWaitedForTheShortAnimation,
    stage.posted,
  ]).toEqual([
    true,
    true,
    [
      {
        message: specimenMessage('ready', 'drawer--push', 'a1'),
        targetOrigin: window.location.origin,
      },
    ],
  ])
})

test('posts nothing from a page opened in a tab of its own, which has no token', async () => {
  // Arrange
  document.body.innerHTML = '<button type="button">Quarterly plan</button>'
  const stage = fakeStage()

  // Act
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--push',
      token: null,
    }),
  )
  await settle()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

  // Assert
  expect(stage.posted).toEqual([])
})

test('lets the first Escape close an open overlay without leaving the specimen', async () => {
  // Arrange
  document.body.innerHTML =
    '<div data-specimen-overlay data-open><button type="button">Close</button></div>'
  const stage = fakeStage()
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  await settle()
  stage.posted.length = 0

  // Act
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

  // Assert
  expect(stage.posted).toEqual([])
})

test('posts exit on an Escape that no open overlay takes', async () => {
  // Arrange
  document.body.innerHTML = '<section data-specimen-overlay></section>'
  const stage = fakeStage()
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  await settle()
  stage.posted.length = 0

  // Act
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))

  // Assert
  expect(stage.posted).toEqual([
    {
      message: specimenMessage('exit', 'drawer--overlay', 'a1'),
      targetOrigin: window.location.origin,
    },
  ])
})

test("moves focus to where the reader's work starts when the stage lets the reader in", async () => {
  // Arrange
  document.body.innerHTML =
    '<div data-specimen-overlay data-open><button data-specimen-start type="button">Close</button></div>'
  const stage = fakeStage()
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )

  // Act
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Assert
  expect(document.activeElement?.textContent).toBe('Close')
})

test('ignores an enter from another window, another origin or with another token', async () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  const stage = fakeStage()
  const stranger = fakeStage()
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  const enter = specimenMessage('enter', 'drawer--overlay', 'a1')

  // Act
  window.dispatchEvent(
    new MessageEvent('message', {
      data: enter,
      origin: window.location.origin,
      source: stranger.parentWindow,
    }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: enter,
      origin: 'https://elsewhere.example',
      source: stage.parentWindow,
    }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'other-token'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('announces nothing once disconnected before it settled', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  const stage = fakeStage()
  const disconnect = connectSpecimenFrame({
    view: window,
    parentWindow: stage.parentWindow,
    variantId: 'drawer--overlay',
    token: 'a1',
  })

  // Act
  disconnect()
  await settle()

  // Assert
  expect([
    document.documentElement.hasAttribute('data-specimen-ready'),
    stage.posted,
  ]).toEqual([false, []])
})

test('holds a framed page out of reach, so that nothing in it takes focus before the reader enters', () => {
  // Arrange
  const stage = fakeStage()

  // Act
  onTestFinished(
    holdFramedPage({
      view: window,
      parentWindow: stage.parentWindow,
      token: 'a1',
    }),
  )

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(true)
})

test('leaves a page opened in a tab of its own within reach, with or without a token in its address', () => {
  // Arrange
  const stage = fakeStage()

  // Act
  onTestFinished(
    holdFramedPage({ view: window, parentWindow: window, token: 'a1' }),
  )
  onTestFinished(
    holdFramedPage({
      view: window,
      parentWindow: stage.parentWindow,
      token: null,
    }),
  )

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('puts a held page back within reach when the host lets go of it', () => {
  // Arrange
  const stage = fakeStage()
  const release = holdFramedPage({
    view: window,
    parentWindow: stage.parentWindow,
    token: 'a1',
  })

  // Act
  release()

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('puts the held page within reach when the stage lets the reader in', () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  const stage = fakeStage()
  onTestFinished(
    holdFramedPage({
      view: window,
      parentWindow: stage.parentWindow,
      token: 'a1',
    }),
  )
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )

  // Act
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('takes the page out of reach again when focus goes back to the page that frames it', () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  const stage = fakeStage(true)
  onTestFinished(
    holdFramedPage({
      view: window,
      parentWindow: stage.parentWindow,
      token: 'a1',
    }),
  )
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Act
  window.dispatchEvent(new Event('blur'))

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(true)
})

test('keeps the reader in the specimen when focus goes to another tab or application', () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  const stage = fakeStage(false)
  onTestFinished(
    holdFramedPage({
      view: window,
      parentWindow: stage.parentWindow,
      token: 'a1',
    }),
  )
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Act
  window.dispatchEvent(new Event('blur'))

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('a page in a tab of its own stays within reach when its window loses focus', () => {
  // Arrange
  document.body.innerHTML = '<button type="button">Quarterly plan</button>'
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: window,
      variantId: 'drawer--overlay',
      token: null,
    }),
  )

  // Act
  window.dispatchEvent(new Event('blur'))

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})
