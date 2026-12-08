// @vitest-environment happy-dom
import { act, createRef } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, onTestFinished, test } from 'vitest'

import { framedSpecimenAddress } from '../../../lib/specimen-messages.ts'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import type { FrameState } from './frame-readiness.ts'
import { StageView } from './StageView.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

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
}

/** Drawer's first screen with one variant. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [OVERLAY],
  usedFor: null,
  checks: ['Escape closes it.', 'Focus returns.'],
  checkCount: '2 checks',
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
    hasMoreBelow?: boolean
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
      hasMoreBelow={options.hasMoreBelow ?? false}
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

test('marks the view as a part of the specimen while more of it lies below, and does not while nothing does', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const withMore = viewHtml(state, { hasMoreBelow: true })
  const without = viewHtml(state, { hasMoreBelow: false })

  // Assert
  expect([
    withMore.includes('data-more-below=""'),
    without.includes('data-more-below'),
  ]).toEqual([true, false])
})

test('says how to see the rest at the cut while more lies below: words that "Operate the specimen" has as its description, and no second control', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const withMore = viewHtml(state, { hasMoreBelow: true })
  const without = viewHtml(state, { hasMoreBelow: false })

  // Assert
  // The words stand in the page either way (the page's CSS shows them with the fade), but only the fade's state makes
  // them the button's description, and they are a picture: no button, link or tab stop of their own
  expect([
    withMore.includes(
      '<span aria-hidden="true" class="stage-more" id="drawer-stage-more">',
    ),
    withMore.includes('Press the stage to scroll it'),
    withMore.includes('aria-describedby="drawer-stage-more"'),
    without.includes('aria-describedby'),
    withMore.match(/<button/gu)?.length,
  ]).toEqual([true, true, true, false, 1])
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

test('says how to leave the specimen while the reader is inside it, with a control named "Leave the specimen" and words that say a press outside leaves too, and nothing of leaving while they are outside', async () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })
  // The view in a document, as the stage renders it with the reader outside or inside (happy-dom loads no frame, and
  // prints a line saying so on a console of its own, which this test neither reads nor judges)
  const view = (entered: boolean): ReactElement => (
    <StageView
      frame={{
        state,
        address: framedSpecimenAddress('/specimens/drawer--overlay', 'a1'),
        entered,
        enter: () => undefined,
        leave: () => undefined,
        leaveToOperate: () => undefined,
        retry: () => undefined,
      }}
      frameRef={createRef()}
      hasMoreBelow={false}
      isTreeShown={false}
      isWaitingForPlay={false}
      layout={{ mode: 'scaled', scale: 0.625 }}
      measure={() => () => undefined}
      onPlay={() => undefined}
      onRetry={() => undefined}
      operateRef={createRef()}
      selected={OVERLAY}
      view={VIEW}
    />
  )
  // The words of a part as assistive technology reads them for a name: a part hidden from it gives none
  const wordsOf = (part: Node): string =>
    part instanceof Element
      ? part.getAttribute('aria-hidden') === 'true'
        ? ''
        : [...part.childNodes].map(wordsOf).join('')
      : (part.textContent ?? '')
  // The view's controls by their names, and whether the words beside the strip's label are in the document
  const strip = (): { controls: string[]; words: boolean } => ({
    controls: [...container.querySelectorAll('button, [role="button"]')].map(
      (control) => wordsOf(control).trim(),
    ),
    words: container.textContent.includes('or press outside it'),
  })

  // Act
  await act(async () => {
    root.render(view(false))
  })
  const outside = strip()
  await act(async () => {
    root.render(view(true))
  })
  const inside = strip()

  // Assert
  expect({ outside, inside }).toEqual({
    outside: { controls: ['Operate the specimen'], words: false },
    inside: { controls: ['Leave the specimen'], words: true },
  })
})

test('keeps "Leave the specimen" out of the Tab key\'s order and out of the reach of the focus altogether, so that the focus in the specimen stays the one sign of being inside, while a touch, a screen reader and voice control still reach it as a button by its name', async () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  // Act
  // The view in a document, as the stage renders it while the reader is inside (happy-dom loads no frame, and prints a
  // line saying so on a console of its own, which this test neither reads nor judges)
  await act(async () => {
    root.render(
      <StageView
        frame={{
          state,
          address: framedSpecimenAddress('/specimens/drawer--overlay', 'a1'),
          entered: true,
          enter: () => undefined,
          leave: () => undefined,
          leaveToOperate: () => undefined,
          retry: () => undefined,
        }}
        frameRef={createRef()}
        hasMoreBelow={false}
        isTreeShown={false}
        isWaitingForPlay={false}
        layout={{ mode: 'scaled', scale: 0.625 }}
        measure={() => () => undefined}
        onPlay={() => undefined}
        onRetry={() => undefined}
        operateRef={createRef()}
        selected={OVERLAY}
        view={VIEW}
      />,
    )
  })
  const leave = container.querySelector('.stage-leave-button')
  // The words of a part as assistive technology reads them for a name: a part hidden from it gives none
  const wordsOf = (part: Node): string =>
    part instanceof Element
      ? part.getAttribute('aria-hidden') === 'true'
        ? ''
        : [...part.childNodes].map(wordsOf).join('')
      : (part.textContent ?? '')

  // Assert
  // A button by its role, but no element a browser gives the focus to (by the Tab key or a script), out of the Tab key's
  // order, in no part that is inert or hidden from assistive technology, named by no label but its own words
  expect({
    role: leave?.getAttribute('role'),
    takesFocus: leave?.matches(
      'a[href], area[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]',
    ),
    tabIndex: leave instanceof HTMLElement ? leave.tabIndex : null,
    inertPart: leave?.closest('[inert]'),
    hiddenPart: leave?.closest('[aria-hidden="true"]'),
    label: leave?.getAttribute('aria-label'),
    labelledBy: leave?.getAttribute('aria-labelledby'),
    name: wordsOf(leave ?? container).trim(),
  }).toEqual({
    role: 'button',
    takesFocus: false,
    tabIndex: -1,
    inertPart: null,
    hiddenPart: null,
    label: null,
    labelledBy: null,
    name: 'Leave the specimen',
  })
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

test('says above the accessibility tree, in one line, that it is Chromium’s computed tree and that other browsers and screen readers can differ', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const html = viewHtml(state, { isTreeShown: true })
  const note = /<span class="stage-tree-note">(?<words>[^<]*)<\/span>/u.exec(
    html,
  )?.groups?.words

  // Assert
  expect(note?.split('. ')[0]).toBe(
    'Chromium&#x27;s computed tree: other browsers and screen readers can differ',
  )
})

test('shows no accessibility tree, and no note on how one was recorded, for a variant that has none while the lens is on', () => {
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
      hasMoreBelow={false}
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
    html.includes('aria-label="Accessibility tree of Overlay"'),
    html.includes('class="stage-tree"'),
    html.includes('stage-tree-note'),
    html.includes('Recorded in a window'),
    html.includes('data-tree=""'),
  ]).toEqual([false, false, false, false, true])
})

test('marks hidden variant stills as lazy-loaded while keeping the selected variant still eager', async () => {
  // Arrange
  const push: StageVariantView = {
    ...OVERLAY,
    id: 'drawer--push',
    title: 'Push',
    stillAddress: '/stills/drawer--push.png',
    stillDescription: 'Drawer, the Push variant, in its open state',
  }
  const state: FrameState = { phase: 'idle' }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  onTestFinished(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  // Act
  await act(async () => {
    root.render(
      <StageView
        frame={{
          state,
          address: null,
          entered: false,
          enter: () => undefined,
          leave: () => undefined,
          leaveToOperate: () => undefined,
          retry: () => undefined,
        }}
        frameRef={createRef()}
        hasMoreBelow={false}
        isTreeShown={false}
        isWaitingForPlay={false}
        layout={{ mode: 'scaled', scale: 0.625 }}
        measure={() => () => undefined}
        onPlay={() => undefined}
        onRetry={() => undefined}
        operateRef={createRef()}
        selected={OVERLAY}
        view={{ ...VIEW, variants: [OVERLAY, push] }}
      />,
    )
  })
  const overlayImg = container.querySelector(
    'img[data-variant-part="drawer--overlay"]',
  )
  const pushImg = container.querySelector(
    'img[data-variant-part="drawer--push"]',
  )

  // Assert
  expect(overlayImg?.getAttribute('loading')).toBeNull()
  expect(pushImg?.getAttribute('loading')).toBe('lazy')
})
