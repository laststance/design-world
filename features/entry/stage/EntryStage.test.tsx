// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, onTestFinished, test, vi } from 'vitest'

import { EntryStage } from './EntryStage.tsx'
import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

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
  window.history.replaceState(null, '', '/')
})

/** Overlay as the stage shows it. */
const OVERLAY: StageVariantView = {
  id: 'drawer--overlay',
  title: 'Overlay',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The page stays in view but dimmed.',
  prompt: 'Open the details in a drawer that dims the rest.',
  copyLabel: 'Copy prompt for Overlay + 2 checks',
  copyText:
    'Open the details in a drawer that dims the rest.\n\nChecks:\n- Escape closes it.\n- Focus returns.',
  copiedAnnouncement: 'Copied the Prompt for Overlay and 2 checks.',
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
}

/** Push as the stage shows it. */
const PUSH: StageVariantView = {
  ...OVERLAY,
  id: 'drawer--push',
  title: 'Push',
  prompt: 'Open the details in a drawer that pushes the list.',
  copyLabel: 'Copy prompt for Push + 2 checks',
  copyText:
    'Open the details in a drawer that pushes the list.\n\nChecks:\n- Escape closes it.\n- Focus returns.',
  copiedAnnouncement: 'Copied the Prompt for Push and 2 checks.',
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
  entryId: 'drawer',
  entryTitle: 'Drawer',
  variants: [OVERLAY, PUSH],
  prompt: 'Open the details in a drawer anchored to the right edge.',
  copyLabel: 'Copy prompt + 2 checks',
  copyText: 'Open the details in a drawer anchored to the right edge.',
  copiedAnnouncement: 'Copied the Prompt and 2 checks.',
  checks: ['Escape closes it.', 'Focus returns.'],
  checkCount: '2 checks',
  moreChecks: null,
  checksAddress: '#check',
}

test("renders every variant's still, Prompt and copy label on the server, and no frame", () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes('src="/stills/drawer--overlay.png"'),
    html.includes('src="/stills/drawer--push.png"'),
    html.includes('Open the details in a drawer that dims the rest.'),
    html.includes('Open the details in a drawer that pushes the list.'),
    html.includes('Copy prompt for Overlay + 2 checks'),
    html.includes('Copy prompt for Push + 2 checks'),
    html.includes('<iframe'),
  ]).toEqual([true, true, true, true, true, true, false])
})

test('selects the first variant on the server, the default the address can override', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes(
      'aria-selected="true" class="stage-tab" data-variant-tab="drawer--overlay"',
    ),
    html.includes(
      'aria-selected="false" class="stage-tab" data-variant-tab="drawer--push"',
    ),
  ]).toEqual([true, true])
})

test('renders no stage for an entry whose build shows no variant, only its own Prompt and copy control', () => {
  // Arrange
  const view = { ...VIEW, variants: [] }

  // Act
  const html = renderToString(<EntryStage view={view} />)

  // Assert
  expect([
    html.includes('class="stage"'),
    html.includes('Open the details in a drawer anchored to the right edge.'),
    html.includes('Copy prompt + 2 checks'),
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
