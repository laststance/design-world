// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, onTestFinished, test, vi } from 'vitest'

import {
  framedSpecimenAddress,
  specimenMessage,
} from '../../../lib/specimen-messages.ts'

import { EntryStage } from './EntryStage.tsx'
import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

// happy-dom's IntersectionObserver never reports. A browser reports where an observed part is once it has laid out the
// page, and the stage counts its eight seconds only from a report that its view is on the screen: here every observed
// part is on the screen from the moment it is observed
vi.stubGlobal(
  'IntersectionObserver',
  class {
    readonly #report: (entries: readonly object[]) => void

    constructor(report: (entries: readonly object[]) => void) {
      this.#report = report
    }

    observe(target: Element): void {
      this.#report([{ isIntersecting: true, target }])
    }

    disconnect(): void {
      // Nothing is watched beyond the one report
    }
  },
)

// happy-dom's ResizeObserver never reports either. A browser reports an observed box's size once it has laid out the
// page, and the stage makes its frame only once its view is measured: here every observed box is a laptop's view of
// 1024px from the moment it is observed
vi.stubGlobal(
  'ResizeObserver',
  class {
    readonly #report: (entries: readonly object[]) => void

    constructor(report: (entries: readonly object[]) => void) {
      this.#report = report
    }

    observe(target: Element): void {
      this.#report([{ contentRect: { width: 1024 }, target }])
    }

    disconnect(): void {
      // Nothing is watched beyond the one report
    }
  },
)

// happy-dom loads no frame: it prints one "Iframe page loading is disabled" line for each frame the stage creates, on a
// console of its own that these tests neither read nor judge
/** The roots the tests mounted, taken down after each test: a root left mounted keeps its listeners and timers. */
const mountedRoots: Root[] = []

afterEach(() => {
  act(() => {
    // Every root a test mounted goes with the test
    for (const root of mountedRoots.splice(0)) {
      root.unmount()
    }
  })
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-entry-variant')
  window.history.replaceState(null, '', '/')
})

/** Overlay as the stage shows it. */
const OVERLAY: StageVariantView = {
  id: 'drawer--overlay',
  title: 'Overlay',
  stillAddress: '/stills/drawer--overlay.png',
  narrowStill: {
    address: '/stills/drawer--overlay.narrow.png',
    window: { widthPx: 342, heightPx: 576 },
  },
  stillDescription: 'Drawer, the Overlay variant, in its open state',
  specimenAddress: '/specimens/drawer--overlay',
  frameTitle: 'Drawer, the Overlay variant, running',
  accessibilityTree: '- dialog "Release notes"\n',
  window: { widthPx: 1024, heightPx: 576 },
  movesByItself: false,
  choice: null,
}

/** Push as the stage shows it. */
const PUSH: StageVariantView = {
  ...OVERLAY,
  id: 'drawer--push',
  title: 'Push',
  stillAddress: '/stills/drawer--push.png',
  narrowStill: {
    address: '/stills/drawer--push.narrow.png',
    window: { widthPx: 342, heightPx: 576 },
  },
  specimenAddress: '/specimens/drawer--push',
  frameTitle: 'Drawer, the Push variant, running',
}

/** Drawer's first screen with two variants. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [OVERLAY, PUSH],
  usedFor:
    'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place.',
  checks: ['Escape closes it.', 'Focus returns.'],
  checkCount: '2 checks',
  allVariantsAddress: '/variants',
}

test("renders every variant's still and the entry's Used for on the server, and no frame", () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes('src="/stills/drawer--overlay.png"'),
    html.includes('src="/stills/drawer--push.png"'),
    html.includes('A list of orders or a set of filters opens a panel'),
    html.includes('<iframe'),
  ]).toEqual([true, true, true, false])
})

test('selects the first variant on the server, the default the address can override', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes(
      'aria-selected="true" class="stage-tab pill" data-variant-tab="drawer--overlay"',
    ),
    html.includes(
      'aria-selected="false" class="stage-tab pill" data-variant-tab="drawer--push"',
    ),
  ]).toEqual([true, true])
})

test('renders no stage for an entry whose build shows no variant, only its Used for and its checks', () => {
  // Arrange
  const view = { ...VIEW, variants: [] }

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes('class="stage"'),
    html.includes('A list of orders or a set of filters opens a panel'),
    html.includes('Escape closes it.'),
  ]).toEqual([false, true, true])
})

test('opens on the variant the address names once it runs in the browser', async () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })

  // Assert
  expect(
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ).toBe('Push')
})

test('switches to the tab the reader presses, in the address and in the tab list', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })

  // Act
  await act(async () => {
    container
      .querySelector<HTMLButtonElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })

  // Assert
  expect([
    window.location.search,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ]).toEqual(['?variant=drawer--push', 'Push'])
})

test('moves the variant switch with the arrow keys, keeping focus on the selected tab', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const overlayTab = container.querySelector<HTMLButtonElement>(
    '[data-variant-tab="drawer--overlay"]',
  )
  overlayTab?.focus()

  // Act
  await act(async () => {
    overlayTab?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    )
  })

  // Assert
  expect([window.location.search, document.activeElement?.textContent]).toEqual(
    ['?variant=drawer--push', 'Push'],
  )
})

test('creates a frame for the variant on the stage, with a token in its address, once it runs in the browser', async () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })

  // Assert
  const frameAddress = new URL(
    container.querySelector('iframe')?.getAttribute('src') ?? '',
    'http://127.0.0.1:8822',
  )
  expect([
    frameAddress.pathname,
    frameAddress.searchParams.get('token')?.length,
    container.querySelector('iframe')?.hasAttribute('inert'),
    container.querySelector('iframe')?.getAttribute('title'),
  ]).toEqual([
    '/specimens/drawer--push',
    32,
    true,
    'Drawer, the Push variant, running',
  ])
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=a frame that gives no sign in 8 s leaves the still with "Could not load", and "Try again" loads a
// new frame with a new token; fails_when=the stage's time-out no longer fails the frame, or "Try again" no longer
// starts a new frame (its attempt left out of the frame's effect); why_new=StageView.test.tsx renders the notice from
// a given state and frame-readiness.test.ts covers the reducer, but no test runs the stage's timer and retry;
// seam=none; no_claim=happy-dom loads no frame, so no ready comes; fake timers stand in for the 8 s and a stubbed
// crypto for the random bytes of the tokens
test('says "Could not load" when the frame gives no sign in 8 seconds, and "Try again" loads a new frame with a new token', async () => {
  // Arrange
  vi.useFakeTimers()
  let framesMade = 0
  const randomBytes = vi
    .spyOn(crypto, 'getRandomValues')
    .mockImplementation((array) => {
      framesMade += 1
      // Every byte of a frame's token carries the frame's number, so that each token is known in advance
      if (array instanceof Uint8Array) {
        array.fill(framesMade)
      }
      return array
    })
  onTestFinished(() => {
    randomBytes.mockRestore()
    vi.useRealTimers()
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const firstFrameAddress = new URL(
    container.querySelector('iframe')?.getAttribute('src') ?? '',
    'http://127.0.0.1:8822',
  )
  await act(async () => {
    vi.advanceTimersByTime(8000)
  })
  const noticeAfterTheWait =
    container.querySelector('.stage-notice p')?.textContent

  // Act
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Try again')
      ?.click()
  })

  // Assert
  const secondFrameAddress = new URL(
    container.querySelector('iframe')?.getAttribute('src') ?? '',
    'http://127.0.0.1:8822',
  )
  expect([
    firstFrameAddress.pathname,
    firstFrameAddress.searchParams.get('token'),
    noticeAfterTheWait,
    secondFrameAddress.pathname,
    secondFrameAddress.searchParams.get('token'),
    container.querySelector('.stage-notice'),
  ]).toEqual([
    '/specimens/drawer--overlay',
    '01010101010101010101010101010101',
    'Could not load',
    '/specimens/drawer--overlay',
    '02020202020202020202020202020202',
    null,
  ])
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=for a reader who asked for reduced motion, a variant that moves by itself shows its still with "Play"
// and no frame, and pressing "Play" runs it; fails_when=the stage creates the frame before "Play", or "Play" no longer
// creates it (the wait left out of the frame's effect); why_new=StageView.test.tsx renders Play from a given flag and
// frame-readiness.test.ts covers waitsForPlay, but no test presses Play on the stage, and no variant moves by itself
// yet, so no e2e spec can; seam=none; no_claim=a stubbed matchMedia answers the reduced-motion query; happy-dom loads
// no frame, so the running specimen itself is not checked
test('waits for "Play" before running a variant that moves by itself for a reader who asked for reduced motion, and runs it once pressed', async () => {
  // Arrange
  const browserMatchMedia = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    // The reader asked for reduced motion; every other query gets the browser's own answer
    value: (query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }
        : browserMatchMedia.call(window, query),
  })
  onTestFinished(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: browserMatchMedia,
    })
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const view = {
    ...VIEW,
    variants: [{ ...OVERLAY, movesByItself: true }, PUSH],
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={view} />)
  })
  const playButton = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Play',
  )
  const frameBeforePlay = container.querySelector('iframe')

  // Act
  await act(async () => {
    playButton?.click()
  })

  // Assert
  expect([
    playButton?.textContent,
    frameBeforePlay,
    [...container.querySelectorAll('button')].some(
      (button) => button.textContent === 'Play',
    ),
    new URL(
      container.querySelector('iframe')?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).pathname,
  ]).toEqual(['Play', null, false, '/specimens/drawer--overlay'])
})

test('"Play" is pressed for one variant: another variant that moves by itself asks again, for a reader who asked for reduced motion', async () => {
  // Arrange
  const browserMatchMedia = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    // The reader asked for reduced motion; every other query gets the browser's own answer
    value: (query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }
        : browserMatchMedia.call(window, query),
  })
  onTestFinished(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: browserMatchMedia,
    })
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const view = {
    ...VIEW,
    variants: [
      { ...OVERLAY, movesByItself: true },
      { ...PUSH, movesByItself: true },
    ],
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={view} />)
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Play')
      ?.click()
  })
  const frameOfOverlayAfterPlay = new URL(
    container.querySelector('iframe')?.getAttribute('src') ?? '',
    'http://127.0.0.1:8822',
  ).pathname

  // Act
  await act(async () => {
    container
      .querySelector<HTMLElement>('[role="tab"][aria-selected="false"]')
      ?.click()
  })

  // Assert
  expect([
    frameOfOverlayAfterPlay,
    container
      .querySelector('[role="tab"][aria-selected="true"]')
      ?.textContent?.trim(),
    [...container.querySelectorAll('button')].some(
      (button) => button.textContent === 'Play',
    ),
    container.querySelector('iframe'),
  ]).toEqual(['/specimens/drawer--overlay', 'Push', true, null])
})

test('a stage in a hidden tab does not give up on its specimen: the 8 seconds count from when the tab is shown', async () => {
  // Arrange
  vi.useFakeTimers()
  let visibility: DocumentVisibilityState = 'hidden'
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'visibilityState')
    vi.useRealTimers()
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    vi.advanceTimersByTime(8000)
  })
  const noticeWhileHidden =
    container.querySelector('.stage-notice p')?.textContent ?? null

  // Act
  visibility = 'visible'
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(7999)
  })
  const noticeJustBeforeTheWaitEnds =
    container.querySelector('.stage-notice p')?.textContent ?? null
  await act(async () => {
    vi.advanceTimersByTime(1)
  })

  // Assert
  expect([
    noticeWhileHidden,
    noticeJustBeforeTheWaitEnds,
    container.querySelector('.stage-notice p')?.textContent,
  ]).toEqual([null, null, 'Could not load'])
})

test('a server-rendered variant that moves by itself is never loaded before "Play", not even for a moment while the page comes alive, for a reader who asked for reduced motion', async () => {
  // Arrange
  const browserMatchMedia = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    // The reader asked for reduced motion; every other query gets the browser's own answer
    value: (query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }
        : browserMatchMedia.call(window, query),
  })
  onTestFinished(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: browserMatchMedia,
    })
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const view = {
    ...VIEW,
    variants: [{ ...OVERLAY, movesByItself: true }, PUSH],
  }
  const container = document.body.appendChild(document.createElement('div'))
  container.append(
    ...new DOMParser().parseFromString(
      renderToString(<EntryStage view={view} />),
      'text/html',
    ).body.childNodes,
  )
  const framesAdded: Node[] = []
  const keepFrames = (records: readonly MutationRecord[]): void => {
    framesAdded.push(
      ...records
        .flatMap((record) => [...record.addedNodes])
        .filter((node) => node instanceof HTMLIFrameElement),
    )
  }
  const observer = new MutationObserver(keepFrames)
  observer.observe(container, { childList: true, subtree: true })

  // Act
  await act(async () => {
    mountedRoots.push(hydrateRoot(container, <EntryStage view={view} />))
  })
  keepFrames(observer.takeRecords())

  // Assert
  expect([
    framesAdded.length,
    container.querySelector('iframe'),
    [...container.querySelectorAll('button')].some(
      (button) => button.textContent === 'Play',
    ),
  ]).toEqual([0, null, true])
})

test('the accessibility tree is not covered by "Could not load" when its specimen fails, and the notice is there again with the picture', async () => {
  // Arrange
  vi.useFakeTimers()
  onTestFinished(() => {
    vi.useRealTimers()
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const pressTree = async (): Promise<void> =>
    act(async () => {
      ;[...container.querySelectorAll('button')]
        .find((button) => button.textContent === 'Accessibility tree')
        ?.click()
    })
  await pressTree()

  // Act
  await act(async () => {
    vi.advanceTimersByTime(8000)
  })
  const noticeOverTheTree = container.querySelector('.stage-notice')
  await pressTree()
  const noticeOverThePicture =
    container.querySelector('.stage-notice p')?.textContent

  // Assert
  expect([noticeOverTheTree, noticeOverThePicture]).toEqual([
    null,
    'Could not load',
  ])
})

test('the accessibility tree is not covered by "Play" while a variant waits for it', async () => {
  // Arrange
  const browserMatchMedia = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    // The reader asked for reduced motion; every other query gets the browser's own answer
    value: (query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }
        : browserMatchMedia.call(window, query),
  })
  onTestFinished(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: browserMatchMedia,
    })
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const view = {
    ...VIEW,
    variants: [{ ...OVERLAY, movesByItself: true }, PUSH],
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={view} />)
  })
  const isPlayThere = (): boolean =>
    [...container.querySelectorAll('button')].some(
      (button) => button.textContent === 'Play',
    )
  const overThePicture = isPlayThere()

  // Act
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Accessibility tree')
      ?.click()
  })

  // Assert
  expect([overThePicture, isPlayThere()]).toEqual([true, false])
})

test('a second key pressed before the first switch shows is not lost: the stage ends on the variant asked for last, where focus is', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  container
    .querySelector<HTMLElement>('[data-variant-tab="drawer--overlay"]')
    ?.focus()

  // Act
  await act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    )
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    )
  })
  const addressesShown: string[] = []
  // The browser runs both updates, the first one's too
  for (const update of updates) {
    await act(async () => {
      update()
    })
    addressesShown.push(window.location.search)
  }

  // Assert
  expect([
    updates.length,
    addressesShown,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
    document.activeElement?.textContent,
  ]).toEqual([2, ['', '?variant=drawer--overlay'], 'Overlay', 'Overlay'])
})

test('focus stays on the stage when "Try again" goes with the notice it was on', async () => {
  // Arrange
  vi.useFakeTimers()
  onTestFinished(() => {
    vi.useRealTimers()
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    vi.advanceTimersByTime(8000)
  })
  const tryAgain = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Try again',
  )
  tryAgain?.focus()

  // Act
  await act(async () => {
    tryAgain?.click()
  })

  // Assert
  expect([
    tryAgain?.isConnected,
    document.activeElement === container.querySelector('.stage-view'),
  ]).toEqual([false, true])
})

test('focus stays on the stage when "Play" goes once it is pressed', async () => {
  // Arrange
  const browserMatchMedia = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    // The reader asked for reduced motion; every other query gets the browser's own answer
    value: (query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }
        : browserMatchMedia.call(window, query),
  })
  onTestFinished(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: browserMatchMedia,
    })
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const view = {
    ...VIEW,
    variants: [{ ...OVERLAY, movesByItself: true }, PUSH],
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={view} />)
  })
  const play = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Play',
  )
  play?.focus()

  // Act
  await act(async () => {
    play?.click()
  })

  // Assert
  expect([
    play?.isConnected,
    document.activeElement === container.querySelector('.stage-view'),
  ]).toEqual([false, true])
})

// The two places the reader can be when the frame becomes ready after all
for (const { where, control, expected } of [
  {
    where: 'on "Try again"',
    control: 'Try again',
    expected: 'Operate the specimen',
  },
  {
    where: 'elsewhere on the page',
    control: 'Accessibility tree',
    expected: 'Accessibility tree',
  },
]) {
  test(`when a specimen becomes ready after "Could not load", a reader ${where} goes on from "${expected}"`, async () => {
    // Arrange
    vi.useFakeTimers()
    onTestFinished(() => {
      vi.useRealTimers()
    })
    window.history.replaceState(null, '', '/atlas/components/drawer')
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    mountedRoots.push(root)
    await act(async () => {
      root.render(<EntryStage view={VIEW} />)
    })
    const frame = container.querySelector('iframe')
    const token = new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token')
    // happy-dom loads no frame: the page's own window speaks for it
    Object.defineProperty(frame, 'contentWindow', { value: window })
    await act(async () => {
      vi.advanceTimersByTime(8000)
    })
    ;[...container.querySelectorAll('button')]
      .find((button) => button.textContent === control)
      ?.focus()

    // Act
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          source: window,
          origin: window.location.origin,
          data: specimenMessage('ready', 'drawer--overlay', token ?? ''),
        }),
      )
    })

    // Assert
    expect([
      container.querySelector('.stage-view')?.getAttribute('data-phase'),
      container.querySelector('.stage-notice'),
      document.activeElement?.textContent,
    ]).toEqual(['ready', null, expected])
  })
}

test('a reader who leaves the specimen with Escape goes on from "Operate the specimen"', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const token =
    new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token') ?? ''
  // happy-dom loads no frame: this window speaks for it, with a document of its own as a framed page has
  const frameWindow: Window = Object.create(window, {
    document: { value: document.implementation.createHTMLDocument('Overlay') },
    postMessage: { value: (): void => undefined },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--overlay', token),
      }),
    )
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.classList.contains('stage-operate'))
      ?.click()
  })
  const isFocusInFrame = document.activeElement === frame

  // Act
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('exit', 'drawer--overlay', token),
      }),
    )
  })

  // Assert
  expect([isFocusInFrame, document.activeElement?.textContent]).toEqual([
    true,
    'Operate the specimen',
  ])
})

test('a reader who went on to a control beyond the stage before the exit of their Escape came keeps focus there: the late exit takes nothing from them', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const token =
    new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token') ?? ''
  // happy-dom loads no frame: this window speaks for it, with a document of its own as a framed page has
  const frameWindow: Window = Object.create(window, {
    document: { value: document.implementation.createHTMLDocument('Overlay') },
    postMessage: { value: (): void => undefined },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--overlay', token),
      }),
    )
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.classList.contains('stage-operate'))
      ?.click()
  })
  // A control of the page beyond the stage, as the facts' links are
  const nextControl = container.appendChild(document.createElement('a'))
  nextControl.setAttribute('href', '/atlas/components/modal')
  await act(async () => {
    nextControl.focus()
  })

  // Act
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('exit', 'drawer--overlay', token),
      }),
    )
  })

  // Assert
  expect([
    document.activeElement === nextControl,
    container.querySelector('iframe')?.hasAttribute('inert'),
  ]).toEqual([true, true])
})

test('a reader inside the specimen who presses "Leave the specimen" leaves it and goes on from "Operate the specimen"', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const token =
    new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token') ?? ''
  // happy-dom loads no frame: this window speaks for it, with a document of its own as a framed page has
  const frameWindow: Window = Object.create(window, {
    document: { value: document.implementation.createHTMLDocument('Overlay') },
    postMessage: { value: (): void => undefined },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--overlay', token),
      }),
    )
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.classList.contains('stage-operate'))
      ?.click()
  })
  const leave = container.querySelector<HTMLElement>(
    '[role="button"].stage-leave-button',
  )

  // Act
  await act(async () => {
    leave?.click()
  })

  // Assert
  expect([
    leave === null,
    container.querySelector('.stage-view')?.hasAttribute('data-entered'),
    container.querySelector('iframe')?.hasAttribute('inert'),
    document.activeElement?.textContent,
  ]).toEqual([false, false, true, 'Operate the specimen'])
})

test('a press on "Leave the specimen", its words included, is no press outside the specimen and takes no focus from it: its way down leaves the reader inside, the specimen keeping the focus, with the control there to take its click', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const token =
    new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token') ?? ''
  // happy-dom loads no frame: this window speaks for it, with a document of its own as a framed page has
  const frameWindow: Window = Object.create(window, {
    document: { value: document.implementation.createHTMLDocument('Overlay') },
    postMessage: { value: (): void => undefined },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--overlay', token),
      }),
    )
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.classList.contains('stage-operate'))
      ?.click()
  })
  const leave = container.querySelector<HTMLElement>(
    '[role="button"].stage-leave-button',
  )
  const words = leave?.querySelector('.stage-leave-hint')
  // A browser moves the focus to what a press goes down on, unless the press's way down calls that off
  const wayDown = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
  })

  // Act
  // What a browser sends of a press before its click: the pointer goes down on the button's words
  await act(async () => {
    words?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    words?.dispatchEvent(wayDown)
  })

  // Assert
  expect([
    leave?.isConnected,
    container.querySelector('.stage-view')?.hasAttribute('data-entered'),
    container.querySelector('iframe')?.hasAttribute('inert'),
    wayDown.defaultPrevented,
    document.activeElement === frame,
  ]).toEqual([true, true, false, true, true])
})

test('a reader who leaves the specimen by "Leave the specimen" keeps their place: focus goes back to "Operate the specimen" without the page scrolling to it', async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const token =
    new URL(
      frame?.getAttribute('src') ?? '',
      'http://127.0.0.1:8822',
    ).searchParams.get('token') ?? ''
  // happy-dom loads no frame: this window speaks for it, with a document of its own as a framed page has
  const frameWindow: Window = Object.create(window, {
    document: { value: document.implementation.createHTMLDocument('Overlay') },
    postMessage: { value: (): void => undefined },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--overlay', token),
      }),
    )
  })
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find((button) => button.classList.contains('stage-operate'))
      ?.click()
  })
  const leave = container.querySelector<HTMLElement>(
    '[role="button"].stage-leave-button',
  )
  // happy-dom lays nothing out and scrolls nothing: what the stage asks of the focus is what a browser would do
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  onTestFinished(() => {
    focus.mockRestore()
  })

  // Act
  await act(async () => {
    leave?.click()
  })
  const operate = document.activeElement
  // How the focus was asked of "Operate the specimen"
  const askedOfOperate = focus.mock.calls.filter(
    (_call, index) => focus.mock.contexts[index] === operate,
  )

  // Assert
  expect([operate?.textContent, askedOfOperate]).toEqual([
    'Operate the specimen',
    [[{ preventScroll: true }]],
  ])
})

test("a frame that speaks with an earlier visit's token is given its own address, before it has loaded to its end", async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const loaded: (string | URL)[] = []
  // happy-dom loads no frame: this window speaks for the one the browser has brought back
  const frameWindow: Window = Object.create(window, {
    location: {
      value: {
        href: new URL(
          framedSpecimenAddress('/specimens/drawer--push', 'a1'),
          'http://127.0.0.1:8822',
        ).href,
        replace: (address: string | URL): void => {
          loaded.push(address)
        },
      },
    },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })

  // Act
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: frameWindow,
        origin: window.location.origin,
        data: specimenMessage('ready', 'drawer--push', 'a1'),
      }),
    )
  })

  // Assert
  expect(loaded).toEqual([frame?.src])
  expect(
    container.querySelector('.stage-view')?.getAttribute('data-phase'),
  ).toBe('loading')
})

test("a frame the browser has loaded with an earlier visit's address is given its own as soon as it has loaded, before its specimen speaks", async () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const frame = container.querySelector('iframe')
  const loaded: (string | URL)[] = []
  // happy-dom loads no frame: this window speaks for the one the browser has brought back
  const frameWindow: Window = Object.create(window, {
    location: {
      value: {
        href: new URL(
          framedSpecimenAddress('/specimens/drawer--push', 'a1'),
          'http://127.0.0.1:8822',
        ).href,
        replace: (address: string | URL): void => {
          loaded.push(address)
        },
      },
    },
  })
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })

  // Act
  await act(async () => {
    frame?.dispatchEvent(new Event('load'))
  })

  // Assert
  expect(loaded).toEqual([frame?.src])
})

test('a tab press switches again after Back went to the entry of another variant on this page', async () => {
  // Arrange
  window.history.replaceState({ index: 0 }, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const pressPush = async (): Promise<void> =>
    act(async () => {
      container
        .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
        ?.click()
    })
  await pressPush()
  // Back to the entry the page had before, on its first variant: the address first, then the move, as the inline head
  // line hands it on
  window.history.replaceState({ index: 0 }, '', '/atlas/components/drawer')
  await act(async () => {
    document.dispatchEvent(
      new CustomEvent('design-world:history-move', {
        detail: new PopStateEvent('popstate', { state: { index: 0 } }),
      }),
    )
  })
  const selectedAfterBack = container.querySelector(
    '[role="tab"][aria-selected="true"]',
  )?.textContent

  // Act
  await pressPush()

  // Assert
  expect([
    selectedAfterBack,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
    window.location.search,
  ]).toEqual(['Overlay', 'Push', '?variant=drawer--push'])
})

test('a switch still on its way when Back comes leaves the entry Back went to as it is, also on the variant already on the stage', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
  })
  window.history.replaceState(
    { index: 1 },
    '',
    '/atlas/components/drawer#check',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    container
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  // Back from the place on the page to the entry before it, on the first variant still on the stage: the address
  // first, then the move, as the inline head line hands it on
  window.history.replaceState({ index: 0 }, '', '/atlas/components/drawer')
  await act(async () => {
    document.dispatchEvent(
      new CustomEvent('design-world:history-move', {
        detail: new PopStateEvent('popstate', { state: { index: 0 } }),
      }),
    )
  })

  // Act
  await act(async () => {
    // The switch's update comes once the browser has its picture
    for (const update of updates.splice(0)) {
      update()
    }
  })

  // Assert
  expect([
    `${window.location.pathname}${window.location.search}`,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ]).toEqual(['/atlas/components/drawer', 'Overlay'])
})

test('a switch still on its way when a link to a place on the page is followed still comes, into the entry the link made', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
  })
  window.history.replaceState({ index: 0 }, '', '/atlas/components/drawer')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    container
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  // A link to a place on the page: the router asks first, the stage hands the link to the browser, and the browser
  // makes an entry without a state and tells of it as of a move, all in the one task of the press (the mark of the
  // hand-over ends with that task, so a test that let a task pass between them would end it before the move)
  await act(async () => {
    document.dispatchEvent(
      Object.assign(
        new Event('astro:before-preparation', { cancelable: true }),
        {
          to: new URL('/atlas/components/drawer#check', window.location.href),
        },
      ),
    )
    window.history.pushState(null, '', '/atlas/components/drawer#check')
    document.dispatchEvent(
      new CustomEvent('design-world:history-move', {
        detail: new PopStateEvent('popstate', { state: null }),
      }),
    )
  })

  // Act
  await act(async () => {
    // The switch's update comes once the browser has its picture
    for (const update of updates.splice(0)) {
      update()
    }
  })

  // Assert
  expect([
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ]).toEqual(['/atlas/components/drawer?variant=drawer--push#check', 'Push'])
})

test('a tab whose switch Back called off on its way switches when it is pressed again', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
  })
  window.history.replaceState(
    { index: 1 },
    '',
    '/atlas/components/drawer#check',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  const pressPush = async (): Promise<void> =>
    act(async () => {
      container
        .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
        ?.click()
    })
  const runUpdates = async (): Promise<void> =>
    act(async () => {
      // The switch's update comes once the browser has its picture
      for (const update of updates.splice(0)) {
        update()
      }
    })
  await pressPush()
  // Back to the entry before, on the variant still on the stage, before the switch's update runs
  window.history.replaceState({ index: 0 }, '', '/atlas/components/drawer')
  await act(async () => {
    document.dispatchEvent(
      new CustomEvent('design-world:history-move', {
        detail: new PopStateEvent('popstate', { state: { index: 0 } }),
      }),
    )
  })
  await runUpdates()

  // Act
  await pressPush()
  await runUpdates()

  // Assert
  expect([
    window.location.search,
    container.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ]).toEqual(['?variant=drawer--push', 'Push'])
})

test('a switch whose update runs once the stage is gone changes nothing, also on the same page put in place anew', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  document.documentElement.setAttribute('data-entry-variant', 'null')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    container
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  // The router puts the page in place anew, and the island that held the stage goes with the old one
  act(() => {
    root.unmount()
  })

  // Act
  for (const update of updates) {
    await act(async () => {
      update()
    })
  }

  // Assert
  expect([
    updates.length,
    window.location.search,
    document.documentElement.getAttribute('data-entry-variant'),
  ]).toEqual([1, '', 'null'])
})

test('a switch whose update runs once another page is on screen changes nothing there: neither its address nor its mark', async () => {
  // Arrange
  const updates: (() => void)[] = []
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    // As a browser does, the update runs a moment after the call, once the old picture is taken
    value: (update: () => void) => {
      updates.push(update)
      return { finished: Promise.resolve(), ready: Promise.resolve() }
    },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
    document.documentElement.removeAttribute('data-page-path')
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  document.documentElement.setAttribute(
    'data-page-path',
    '/atlas/components/drawer',
  )
  document.documentElement.setAttribute('data-entry-variant', 'null')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })
  await act(async () => {
    container
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  // The press took the router's transition, whose page is put in place first: the Modal's address and its mark
  window.history.replaceState(null, '', '/atlas/components/modal')
  document.documentElement.setAttribute(
    'data-page-path',
    '/atlas/components/modal',
  )

  // Act
  for (const update of updates) {
    await act(async () => {
      update()
    })
  }

  // Assert
  expect([
    updates.length,
    window.location.pathname + window.location.search,
    document.documentElement.getAttribute('data-entry-variant'),
  ]).toEqual([1, '/atlas/components/modal', 'null'])
})

test('replaces an unknown ?variant= address with the shown first variant once the stage mounts', async () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--nope',
  )
  document.documentElement.setAttribute('data-entry-variant', 'drawer--nope')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  await act(async () => {
    root.render(<EntryStage view={VIEW} />)
  })

  // Assert
  expect([
    window.location.pathname + window.location.search,
    document.documentElement.getAttribute('data-entry-variant'),
  ]).toEqual([
    '/atlas/components/drawer?variant=drawer--overlay',
    'drawer--overlay',
  ])
})
