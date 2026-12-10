// @vitest-environment happy-dom
import { act, createRef } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, onTestFinished, test } from 'vitest'

import { framedSpecimenAddress } from '../../../lib/specimen-messages.ts'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import type { FrameState } from './frame-readiness.ts'
import type { SpecimenReach } from './specimen-reach.ts'
import { StageView } from './StageView.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The server's HTML of the notice of a stage whose own script could not start, which every stage holds. */
const SCRIPT_NOTICE_HTML =
  '<div class="stage-script-notice" role="alert"><p>This specimen could not load. Reload the page to fetch the latest version.</p><div class="stage-notice-actions"><button class="stage-pill pill" data-reload-page="" type="button">Reload page</button></div></div>'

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

/** Drawer's first screen with one variant. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [OVERLAY],
  usedFor: null,
  checks: ['Escape closes it.', 'Focus returns.'],
  checkCount: '2 checks',
  allVariantsAddress: '/variants',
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
    reach?: SpecimenReach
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
        reach: options.reach ?? 'operate',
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

// protects=the stage lets a reader in only where there is something to do inside, and says what (#636: "Operate the
// specimen" let a reader into drawings where Tab found nothing); fails_when=a specimen with nothing to focus is offered to
// be operated, one that only scrolls is not offered to be scrolled, or one with neither is offered anything or not said
// to have nothing; no_claim=how the stage reads the specimen's page, which specimen-reach.test.ts holds
test('offers to operate a ready specimen with something to focus, to scroll one that only scrolls, and says there is nothing to operate in one with neither', () => {
  // Arrange
  const state: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const offers = (['operate', 'scroll', 'nothing'] as const).map((reach) => {
    const html = viewHtml(state, { reach })
    return [
      html.includes('>Operate the specimen<'),
      html.includes('>Scroll the specimen<'),
      html.includes('>Nothing to operate in this variant<'),
    ]
  })

  // Assert
  expect(offers).toEqual([
    [true, false, false],
    [false, true, false],
    [false, false, true],
  ])
})

// protects=a stage whose own script never starts can still say so and be reloaded, since the server's HTML holds the
// words and a button that the line in the page's head answers (#467); fails_when=the notice is missing from the server's
// HTML, its words differ from a specimen page's, or its button is not marked for the head line; no_claim=when the page's
// CSS shows it, which tests/site/stage.spec.ts reads
test("holds, in the server's HTML, the words of a stage whose script could not start and a button that the page's head line answers by loading the page again", () => {
  // Arrange
  const state: FrameState = { phase: 'idle' }

  // Act
  const html = viewHtml(state)

  // Assert
  expect(html.includes(SCRIPT_NOTICE_HTML)).toBe(true)
})

// protects=a stage whose script runs holds no words of a failure (a page that searches its text for "could not load", as
// the walker does, finds none; #467); fails_when=the notice stays in the page once the stage's script runs;
// no_claim=the server's HTML, which the test above reads
test('takes the notice of a stage whose script could not start out of the page once the stage runs', async () => {
  // Arrange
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
          state: { phase: 'idle' },
          address: null,
          entered: false,
          reach: 'operate',
          enter: () => undefined,
          leave: () => undefined,
          leaveToOperate: () => undefined,
          retry: () => undefined,
        }}
        frameRef={createRef()}
        hasMoreBelow={false}
        isTreeShown={false}
        isWaitingForPlay={false}
        layout={null}
        measure={() => () => undefined}
        onPlay={() => undefined}
        onRetry={() => undefined}
        operateRef={createRef()}
        selected={OVERLAY}
        view={VIEW}
      />,
    )
  })

  // Assert
  expect(container.querySelector('.stage-script-notice')).toBeNull()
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
    // The notice of a stage whose script did not start shows only then (the page's CSS): no control of a running stage
    withMore.replace(SCRIPT_NOTICE_HTML, '').match(/<button/gu)?.length,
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
        reach: 'operate',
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
          reach: 'operate',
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
        reach: 'operate',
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
          reach: 'operate',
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
