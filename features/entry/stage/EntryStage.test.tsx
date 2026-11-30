// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test } from 'vitest'

import { EntryStage } from './EntryStage.tsx'
import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

// happy-dom loads no frame: it prints one "Iframe page loading is disabled" line for each frame the stage creates, on a
// console of its own that these tests neither read nor judge
afterEach(() => {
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
