// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { specimenMessage } from '../lib/specimen-messages.ts'

import {
  connectSpecimenFrame,
  hasOpenOverlay,
  holdFramedPage,
  startElementOf,
} from './frame-bridge.ts'

/**
 * A stand-in for the stage's window: it records what the specimen page posts to it, has a document of its own where
 * the reader's inputs land and which says whether focus is on the page that frames the specimen, and holds the page in
 * its frame, open, which the page finds as its own frame element (as it does in a page of its own origin) until the
 * test is over.
 *
 * @param isPageFocused - Whether the framing page has focus (`false`: another tab or application has it).
 * @returns The fake parent window, the messages it received with their target origins, and its frame.
 */
function fakeStage(isPageFocused = true): {
  readonly parentWindow: Window
  readonly posted: { message: unknown; targetOrigin: string }[]
  readonly frame: HTMLIFrameElement
} {
  const posted: { message: unknown; targetOrigin: string }[] = []
  // The framing page's own document, where the reader's press or key that enters the stage is made
  const framingDocument = document.implementation.createHTMLDocument('stage')
  Object.defineProperty(framingDocument, 'hasFocus', {
    value: (): boolean => isPageFocused,
  })
  const parentWindow: Window = Object.create(window, {
    postMessage: {
      value: (message: unknown, targetOrigin: string): void => {
        posted.push({ message, targetOrigin })
      },
    },
    document: { value: framingDocument },
  })
  // The frame belongs to the framing page's document, as a frame element does (it is not put in it: happy-dom would load it)
  const frame = framingDocument.createElement('iframe')
  Object.defineProperty(window, 'frameElement', {
    configurable: true,
    value: frame,
  })
  onTestFinished(() => {
    Reflect.deleteProperty(window, 'frameElement')
  })
  return { parentWindow, posted, frame }
}

/**
 * Takes focus away from the specimen page, as a press outside it or a switch of tabs does, and lets the task in which
 * the page looks where focus went run.
 */
async function loseFocus(): Promise<void> {
  Object.defineProperty(document, 'hasFocus', {
    configurable: true,
    value: () => false,
  })
  window.dispatchEvent(new Event('blur'))
  await new Promise((resolve) => setTimeout(resolve, 0))
  Reflect.deleteProperty(document, 'hasFocus')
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
        message: {
          source: 'design-world-specimen',
          type: 'ready',
          variantId: 'drawer--push',
          token: 'a1',
        },
        targetOrigin: window.location.origin,
      },
    ],
  ])
})

test('reports ready while a scroll-driven animation runs: it ends when the reader scrolls, never by itself', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<button type="button">Quarterly plan</button>'
  const stage = fakeStage()
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    // A highlight that a scroll timeline drives: its effect is finite, and it finishes only at the end of the scroll
    value: (): unknown[] => [
      {
        timeline: { source: document.body },
        effect: { getComputedTiming: () => ({ endTime: 1 }) },
        finished: new Promise(() => undefined),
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
  expect(document.documentElement.hasAttribute('data-specimen-ready')).toBe(
    true,
  )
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
        message: {
          source: 'design-world-specimen',
          type: 'ready',
          variantId: 'drawer--push',
          token: 'a1',
        },
        targetOrigin: window.location.origin,
      },
    ],
  ])
})

test('reports ready a second later where the browser paints nothing of it, as Safari does with a frame scrolled out of sight', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const paint = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => 0)
  const { parentWindow, posted } = fakeStage()
  const disconnect = connectSpecimenFrame({
    view: window,
    parentWindow,
    variantId: 'drawer--push',
    token: 'a1b2',
  })
  onTestFinished(() => {
    disconnect()
    paint.mockRestore()
    vi.useRealTimers()
    document.documentElement.removeAttribute('data-specimen-ready')
  })

  // Act
  await vi.advanceTimersByTimeAsync(900)
  const postedBefore = posted.length
  await vi.advanceTimersByTimeAsync(200)

  // Assert
  expect([
    postedBefore,
    posted.map(({ message }) => message),
    document.documentElement.hasAttribute('data-specimen-ready'),
  ]).toEqual([
    0,
    [
      {
        source: 'design-world-specimen',
        type: 'ready',
        variantId: 'drawer--push',
        token: 'a1b2',
      },
    ],
    true,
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
      message: {
        source: 'design-world-specimen',
        type: 'exit',
        variantId: 'drawer--overlay',
        token: 'a1',
      },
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

// A press of the stage and a key on it, each with the ring the focus on entering should say
for (const { input, focusVisible, preventScroll } of [
  { input: 'press', focusVisible: false, preventScroll: true },
  { input: 'key', focusVisible: true, preventScroll: false },
] as const) {
  test(`moves focus to where the work starts ${preventScroll ? 'without scrolling' : 'scrolled into the entry page'} and with ${focusVisible ? 'the keyboard ring' : 'no ring'} when a ${input} on the framing page entered the stage`, async () => {
    // Arrange
    const start = document.createElement('button')
    start.type = 'button'
    start.dataset.specimenStart = ''
    start.textContent = 'Upgrade and pay'
    document.body.replaceChildren(start)
    const focusOfStart = vi.spyOn(start, 'focus')
    const stage = fakeStage()
    onTestFinished(
      connectSpecimenFrame({
        view: window,
        parentWindow: stage.parentWindow,
        variantId: 'choice-cards--billing-period-bar',
        token: 'a1',
      }),
    )
    stage.parentWindow.document.dispatchEvent(
      input === 'press'
        ? new Event('pointerdown')
        : new KeyboardEvent('keydown', { key: 'Enter' }),
    )

    // Act
    window.dispatchEvent(
      new MessageEvent('message', {
        data: specimenMessage(
          'enter',
          'choice-cards--billing-period-bar',
          'a1',
        ),
        origin: window.location.origin,
        source: stage.parentWindow,
      }),
    )

    // Assert
    expect(focusOfStart).toHaveBeenCalledWith({
      preventScroll,
      focusVisible,
    })
  })
}

test('lets go of the framing page once the stage takes the frame out, so a key there no longer reaches the gone page', async () => {
  // Arrange
  const start = document.createElement('button')
  start.type = 'button'
  start.dataset.specimenStart = ''
  document.body.replaceChildren(start)
  const focusOfStart = vi.spyOn(start, 'focus')
  const stage = fakeStage()
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow: stage.parentWindow,
      variantId: 'choice-cards--billing-period-bar',
      token: 'a1',
    }),
  )
  stage.parentWindow.document.dispatchEvent(new Event('pointerdown'))

  // Act
  window.dispatchEvent(new Event('pagehide'))
  stage.parentWindow.document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter' }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'choice-cards--billing-period-bar', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Assert
  // The page let go of every listener: the enter that follows finds no bridge, and nothing takes the focus
  expect(focusOfStart).not.toHaveBeenCalled()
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

test('lets nobody in on an enter that comes once the stage holds its frame inert again: a reader who left before the message came stays out, the page out of reach and the focus where it was', () => {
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
  // The stage let the reader in and posted its enter, then, in the same task, the reader left again and the stage made
  // its frame inert, all before this page got the message
  stage.frame.setAttribute('inert', '')

  // Act
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: stage.parentWindow,
    }),
  )

  // Assert
  expect([
    document.documentElement.hasAttribute('inert'),
    document.activeElement === document.body,
  ]).toEqual([true, true])
})

test('takes the page out of reach again when focus goes back to the page that frames it', async () => {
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
  await loseFocus()

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(true)
})

test('keeps the reader in the specimen when focus goes to another tab or application', async () => {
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
  await loseFocus()

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('a page in a tab of its own stays within reach when its window loses focus', async () => {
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
  await loseFocus()

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('reads nothing of the page of another site that frames it when its window loses focus, so that no blur throws', async () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  let parentDocumentReads = 0
  // Another site's page: a script of this page that reads its document throws, as a browser has it do
  const parentWindow: Window = Object.create(window, {
    postMessage: { value: () => undefined },
    document: {
      get: (): never => {
        parentDocumentReads += 1
        throw new DOMException(
          'Blocked a frame from accessing a cross-origin frame.',
          'SecurityError',
        )
      },
    },
  })
  onTestFinished(holdFramedPage({ view: window, parentWindow, token: 'a1' }))
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )

  // Act
  await loseFocus()

  // Assert
  expect([
    parentDocumentReads,
    document.documentElement.hasAttribute('inert'),
  ]).toEqual([0, true])
})

test("takes the page out of reach also where the browser moves focus to the framing page only after the specimen page has lost it, as Safari's engine does", async () => {
  // Arrange
  document.body.innerHTML =
    '<button data-specimen-start type="button">Close</button>'
  let isPageFocused = false
  const parentWindow: Window = Object.create(window, {
    postMessage: { value: () => undefined },
    document: { value: { hasFocus: (): boolean => isPageFocused } },
  })
  // The stage's frame, open, which the page finds as its own frame element, as it does in a page of its own origin
  Object.defineProperty(window, 'frameElement', {
    configurable: true,
    value: document.createElement('iframe'),
  })
  onTestFinished(() => {
    Reflect.deleteProperty(window, 'frameElement')
  })
  onTestFinished(holdFramedPage({ view: window, parentWindow, token: 'a1' }))
  onTestFinished(
    connectSpecimenFrame({
      view: window,
      parentWindow,
      variantId: 'drawer--overlay',
      token: 'a1',
    }),
  )
  window.dispatchEvent(
    new MessageEvent('message', {
      data: specimenMessage('enter', 'drawer--overlay', 'a1'),
      origin: window.location.origin,
      source: parentWindow,
    }),
  )

  // Act
  const lost = loseFocus()
  isPageFocused = true
  await lost

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(true)
})

test('keeps the reader in the specimen when focus is back in it before the page has looked where it went', async () => {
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
  const lost = loseFocus()
  Object.defineProperty(document, 'hasFocus', {
    configurable: true,
    value: () => true,
  })
  await lost

  // Assert
  expect(document.documentElement.hasAttribute('inert')).toBe(false)
})

test('an Escape that only puts away what an input method is composing does not leave the specimen', () => {
  // Arrange
  document.body.innerHTML = '<textarea></textarea>'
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
    new KeyboardEvent('keydown', { key: 'Escape', isComposing: true }),
  )
  const postedWhileComposing = stage.posted.length
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

  // Assert
  expect([postedWhileComposing, stage.posted.length]).toEqual([0, 1])
})
test('reports ready without waiting on a finite animation of an element the browser skips, as the content of a closed details, a paused animation or a zero-rate animation', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<div class="hidden-panel"></div>'
  const hidden = document.querySelector('.hidden-panel')
  // The browser's own answer for content it does not render or skips
  Object.defineProperty(hidden, 'checkVisibility', {
    configurable: true,
    value: () => false,
  })
  const stage = fakeStage()
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: (): unknown[] => [
      {
        playState: 'running',
        playbackRate: 1,
        effect: {
          target: hidden,
          getComputedTiming: () => ({ endTime: 200 }),
        },
        finished: new Promise(() => undefined),
      },
      {
        playState: 'paused',
        playbackRate: 1,
        effect: { getComputedTiming: () => ({ endTime: 200 }) },
        finished: new Promise(() => undefined),
      },
      {
        playState: 'running',
        playbackRate: 0,
        effect: { getComputedTiming: () => ({ endTime: 200 }) },
        finished: new Promise(() => undefined),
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
      variantId: 'aperture--openings',
      token: 'h1',
    }),
  )
  await settle()

  // Assert
  expect(document.documentElement.hasAttribute('data-specimen-ready')).toBe(
    true,
  )
  expect(stage.posted).toHaveLength(1)
})

test('waits for an animation of an element that visibility: hidden hides, which is rendered and whose animation ends in every engine, and reports ready once it has ended', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<div class="invisible-panel"></div>'
  const invisible = document.querySelector('.invisible-panel')
  // Rendered, so the browser's own answer is yes; only the check of the visibility property says no
  Object.defineProperty(invisible, 'checkVisibility', {
    configurable: true,
    value: (options?: CheckVisibilityOptions) =>
      options?.visibilityProperty !== true,
  })
  let endFade = (): void => undefined
  const fadeEnded = new Promise<void>((resolve) => {
    endFade = resolve
  })
  const stage = fakeStage()
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: (): unknown[] => [
      {
        playState: 'running',
        playbackRate: 1,
        effect: {
          target: invisible,
          getComputedTiming: () => ({ endTime: 200 }),
        },
        finished: fadeEnded,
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
      variantId: 'aperture--openings',
      token: 'v1',
    }),
  )
  await settle()
  const isReadyWhileItRuns = document.documentElement.hasAttribute(
    'data-specimen-ready',
  )
  endFade()
  await settle()

  // Assert
  expect([
    isReadyWhileItRuns,
    document.documentElement.hasAttribute('data-specimen-ready'),
    stage.posted.length,
  ]).toEqual([false, true, 1])
})

test('reports ready without waiting on an animation in a part of content-visibility: auto below the screen, which Firefox and WebKit skip and never finish', async () => {
  // Arrange
  document.documentElement.removeAttribute('data-specimen-ready')
  document.body.innerHTML = '<div class="far-panel"></div>'
  const far = document.querySelector('.far-panel')
  // Drawn as far as the plain check goes; skipped while it is off the screen, as the browser's check of the part says
  Object.defineProperty(far, 'checkVisibility', {
    configurable: true,
    value: (options?: CheckVisibilityOptions) =>
      options?.contentVisibilityAuto !== true,
  })
  const stage = fakeStage()
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: (): unknown[] => [
      {
        playState: 'running',
        playbackRate: 1,
        effect: {
          target: far,
          getComputedTiming: () => ({ endTime: 200 }),
        },
        finished: new Promise(() => undefined),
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
      variantId: 'aperture--openings',
      token: 'c1',
    }),
  )
  await settle()

  // Assert
  expect([
    document.documentElement.hasAttribute('data-specimen-ready'),
    stage.posted.length,
  ]).toEqual([true, 1])
})
