// @vitest-environment happy-dom
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'

import { framedSpecimenAddress } from '../../../lib/specimen-messages.ts'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import type { FrameState } from './frame-readiness.ts'
import { StageView } from './StageView.tsx'

/** Overlay as the stage shows it. */
const OVERLAY: StageVariantView = {
  id: 'drawer--overlay',
  title: 'Overlay',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The page stays in view but dimmed.',
  prompt: 'Open the details in a drawer that dims the rest.',
  copyLabel: 'Copy prompt for Overlay + 2 checks',
  copyText: 'Open the details in a drawer that dims the rest.',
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

/** Drawer's first screen with one variant. */
const VIEW: FirstScreenView = {
  entryId: 'drawer',
  entryTitle: 'Drawer',
  variants: [OVERLAY],
  prompt: 'Open the details in a drawer.',
  copyLabel: 'Copy prompt + 2 checks',
  copyText: 'Open the details in a drawer.',
  copiedAnnouncement: 'Copied the Prompt and 2 checks.',
  checks: ['Escape closes it.', 'Focus returns.'],
  checkCount: '2 checks',
  moreChecks: null,
  checksAddress: '#check',
}

/**
 * Renders the stage's view as the stage would with a frame in one state.
 *
 * @param state - Where the frame stands.
 * @param options - Whether the reader is in the frame, whether the tree shows, and whether the stage waits for Play.
 * @returns The view's HTML.
 */
function viewHtml(
  state: FrameState,
  options: {
    entered?: boolean
    isTreeShown?: boolean
    isWaitingForPlay?: boolean
  } = {},
): string {
  return renderToString(
    <StageView
      frame={{
        state,
        address:
          state.phase === 'idle'
            ? null
            : framedSpecimenAddress('/specimens/drawer--overlay', state.token),
        entered: options.entered ?? false,
        enter: () => undefined,
        leave: () => undefined,
        leaveToOperate: () => undefined,
        retry: () => undefined,
      }}
      frameRef={createRef()}
      isTreeShown={options.isTreeShown ?? false}
      isWaitingForPlay={options.isWaitingForPlay ?? false}
      layout={{ mode: 'scaled', scale: 0.625 }}
      measure={() => () => undefined}
      onPlay={() => undefined}
      onRetry={() => undefined}
      operateRef={createRef()}
      selected={OVERLAY}
      view={VIEW}
    />,
  )
}

test('shows the still alone, and no frame, before a frame exists', () => {
  // Arrange
  const state: FrameState = { phase: 'idle' }

  // Act
  const html = viewHtml(state)

  // Assert
  expect([
    html.includes('alt="Drawer, the Overlay variant, in its open state"'),
    html.includes('<iframe'),
    html.includes('Operate the specimen'),
  ]).toEqual([true, false, false])
})

test('loads the frame inert, scaled to the stage, with a title naming the variant', () => {
  // Arrange
  const state: FrameState = {
    phase: 'loading',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = viewHtml(state)

  // Assert
  expect([
    html.includes('title="Drawer, the Overlay variant, running"'),
    html.includes('inert=""'),
    html.includes('transform:scale(0.625)'),
    html.includes('data-phase="loading"'),
  ]).toEqual([true, true, true, true])
})

test('offers "Operate the specimen" once the frame is ready, and not while the reader is inside', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const outside = viewHtml(state)
  const inside = viewHtml(state, { entered: true })

  // Assert
  expect([
    outside.includes('Operate the specimen'),
    inside.includes('Operate the specimen'),
    inside.includes('inert'),
  ]).toEqual([true, false, false])
})

test('says how to leave the specimen while the reader is inside it, with a button named "Leave the specimen" and words that say a press outside leaves too, and nothing of leaving while they are outside', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const outside = viewHtml(state)
  const inside = viewHtml(state, { entered: true })

  // Assert
  expect([
    outside.includes('Leave the specimen'),
    outside.includes('or press outside it'),
    inside.includes(
      '<div class="stage-leave"><button class="stage-leave-button" tabindex="-1" type="button"><span class="stage-pill">Leave the specimen</span><span aria-hidden="true" class="stage-leave-hint">or press outside it</span></button></div>',
    ),
  ]).toEqual([false, false, true])
})

test('keeps "Leave the specimen" out of the Tab key\'s order, where a reader with a keyboard never needs it, while a touch, a screen reader and voice control still reach it by its name', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const inside = viewHtml(state, { entered: true })
  const openingTag = /<button class="stage-leave-button"[^>]*>/u.exec(
    inside,
  )?.[0]

  // Assert
  // Out of the Tab key's order and not hidden from assistive technology, which names it by its label
  expect([
    openingTag,
    inside.includes(`${openingTag}<span class="stage-pill">Leave the specimen`),
  ]).toEqual([
    '<button class="stage-leave-button" tabindex="-1" type="button">',
    true,
  ])
})

test('keeps the still and says "Could not load", with "Try again" and the variant\'s own page, when the frame failed', () => {
  // Arrange
  const state: FrameState = {
    phase: 'failed',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = viewHtml(state)

  // Assert
  expect([
    html.includes('Could not load'),
    html.includes('Try again'),
    html.includes('href="/specimens/drawer--overlay"'),
    html.includes('alt="Drawer, the Overlay variant, in its open state"'),
  ]).toEqual([true, true, true, true])
})

test('shows "Play" and no frame while the stage waits for the reader to play a moving variant', () => {
  // Arrange
  const state: FrameState = { phase: 'idle' }

  // Act
  const html = viewHtml(state, { isWaitingForPlay: true })

  // Assert
  expect([html.includes('>Play</button>'), html.includes('<iframe')]).toEqual([
    true,
    false,
  ])
})

test("swaps the picture for the variant's committed accessibility tree while the lens is on", () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = viewHtml(state, { isTreeShown: true })

  // Assert
  expect([
    html.includes('aria-label="Accessibility tree of Overlay"'),
    html.includes('- dialog &quot;Release notes&quot;'),
    html.includes('data-tree=""'),
    html.includes('Operate the specimen'),
  ]).toEqual([true, true, true, false])
})

test("says above the accessibility tree that it was recorded in the variant's own window and in the still's state, not as the specimen runs since", () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = viewHtml(state, { isTreeShown: true })

  // Assert
  expect(
    html.includes(
      'Recorded in a window of 1024 by 576 pixels, in the still&#x27;s state: Drawer, the Overlay variant, in its open state. It does not follow the running specimen.',
    ),
  ).toBe(true)
})

test('says only that no accessibility tree is recorded yet for a variant that has none, and nothing of how one was recorded', () => {
  // Arrange
  const unrecorded: StageVariantView = { ...OVERLAY, accessibilityTree: null }
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = renderToString(
    <StageView
      frame={{
        state,
        address: framedSpecimenAddress('/specimens/drawer--overlay', 'a1'),
        entered: false,
        enter: () => undefined,
        leave: () => undefined,
        leaveToOperate: () => undefined,
        retry: () => undefined,
      }}
      frameRef={createRef()}
      isTreeShown
      isWaitingForPlay={false}
      layout={{ mode: 'scaled', scale: 0.625 }}
      measure={() => () => undefined}
      onPlay={() => undefined}
      onRetry={() => undefined}
      operateRef={createRef()}
      selected={unrecorded}
      view={{ ...VIEW, variants: [unrecorded] }}
    />,
  )

  // Assert
  expect([
    html.includes('No accessibility tree is recorded yet.'),
    html.includes('Recorded in a window'),
    html.includes('stage-tree-note'),
  ]).toEqual([true, false, false])
})
