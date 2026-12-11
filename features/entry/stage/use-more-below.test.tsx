// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

import { isFootHeldByPinnedLayer } from './pinned-layer.ts'
import { useMoreBelow } from './use-more-below.ts'

// The read of the frame's pinned layers is `pinned-layer.test.ts`'s: here the test says what it finds
vi.mock('./pinned-layer.ts', () => ({
  isFootHeldByPinnedLayer: vi.fn(() => false),
}))

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The roots the tests mounted, taken down after each test. */
const mountedRoots: Root[] = []

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)
  act(() => {
    // Every root a test mounted goes with the test
    for (const root of mountedRoots.splice(0)) {
      root.unmount()
    }
  })
  document.body.replaceChildren()
})

/** The sizes the test gives the document in the frame, which happy-dom does not lay out. */
interface Sizes {
  scrollTop: number
  clientHeight: number
  scrollHeight: number
}

/** The sizes the test gives an app screen's inner `main` scroller. */
interface MainSizes extends Sizes {
  overflowY: string
  /** Whether a modal makes the app screen around it inert; left out, it is not. */
  isInert?: boolean
}

/** The listeners that the stage put on one target of the frame, by the type of event, while they stand. */
type Listeners = Map<string, () => void>

/**
 * Makes the part of a target of the frame (its window or its document) that the stage puts listeners on and takes them
 * off again: by `removeEventListener`, or by the signal it gave with the listener.
 *
 * @param listeners - Where the target keeps the listeners that stand.
 * @returns The target's `addEventListener` and `removeEventListener`.
 */
function listenerTarget(listeners: Listeners): {
  addEventListener: (
    type: string,
    listener: () => void,
    options?: { readonly signal?: AbortSignal },
  ) => void
  removeEventListener: (type: string) => void
} {
  return {
    addEventListener: (type, listener, options): void => {
      listeners.set(type, listener)
      // A listener given with a signal goes when the signal is aborted
      options?.signal?.addEventListener('abort', () => {
        listeners.delete(type)
      })
    },
    removeEventListener: (type): void => {
      listeners.delete(type)
    },
  }
}

/** What the stage reads of a change in the frame's document: its kind and, for an attribute, the attribute's name. */
interface FakeMutationRecord {
  readonly type: 'attributes' | 'childList'
  readonly attributeName: string | null
}

/**
 * Builds a frame whose document and window the stage can read, as the browser gives them for a specimen of the site: the
 * document's sizes, an optional app-screen `main` scroller, the listeners the stage puts on the window and the document,
 * the resize observer that the window makes and the mutation observer of the frame's own window.
 *
 * @param sizes - The document's sizes; the test changes them to move the document.
 * @param main - Optional `main` scroller sizes for an app screen whose document fits the window.
 * @returns The frame, and what it takes to move the document or `main`, resize it, change it or fire an event in it.
 */
function frameWith(
  sizes: Sizes,
  main: MainSizes | null = null,
): {
  frame: HTMLIFrameElement
  scroll: () => void
  scrollMain: () => void
  resize: () => void
  /** Tells the stage that attributes changed in the frame: an `inert` as a modal opens or shuts, or a `style` alone. */
  changeAttribute: (attributeName: string) => void
  /** Tells the stage that an element was added to the frame's document: a layer that a portal mounts. */
  addElement: () => void
  /** Tells the stage that a part's `style` alone changed in the frame: a layer placed by its script, or a part that moves. */
  changeStyle: () => void
  /** Fires an event of the frame's window or document that the stage hears, if it still hears it. */
  fire: (target: 'window' | 'document', type: string) => void
  /** How many listeners of the stage still stand on the frame's window and document. */
  standingListeners: () => number
  /** Draws the frame's next frame: runs every callback the stage asked for. */
  drawFrame: () => void
  /** How many frames the stage has asked for and the test has not drawn. */
  framesAsked: () => number
} {
  const frame = document.createElement('iframe')
  const windowListeners: Listeners = new Map()
  const documentListeners: Listeners = new Map()
  let onResize: () => void = () => undefined
  let onMutation: (records: readonly FakeMutationRecord[]) => void = () =>
    undefined
  // The frames the stage asked the frame's window for, which the test draws when it says so
  const askedFrames = new Map<number, () => void>()
  let lastFrame = 0
  const frameWindow = {
    ...listenerTarget(windowListeners),
    getComputedStyle: (): { overflowY: string } => ({
      overflowY: main?.overflowY ?? 'visible',
    }),
    requestAnimationFrame: (callback: () => void): number => {
      lastFrame += 1
      askedFrames.set(lastFrame, callback)
      return lastFrame
    },
    cancelAnimationFrame: (frameId: number): void => {
      askedFrames.delete(frameId)
    },
  }
  // The page's own observer is the one that sees the frame's document: the test calls its listener when it resizes it
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(listener: () => void) {
        onResize = listener
      }

      observe(): void {
        // The test calls the listener itself, when it resizes the document
      }

      disconnect(): void {
        // Nothing is observed beyond what the test calls
      }
    },
  )
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow })
  Object.defineProperty(frame, 'contentDocument', {
    value: {
      // The frame's own observer hears what changes in its document: the test calls its listener
      defaultView: {
        MutationObserver: class {
          constructor(
            listener: (records: readonly FakeMutationRecord[]) => void,
          ) {
            onMutation = listener
          }

          observe(): void {
            // The test calls the listener itself, when it changes an attribute
          }

          disconnect(): void {
            onMutation = (): void => undefined
          }
        },
      },
      documentElement: sizes,
      body: {},
      querySelector: (
        selector: string,
      ): (MainSizes & { closest: () => object | null }) | null =>
        selector === 'main' && main !== null
          ? {
              ...main,
              closest: () => (main.isInert === true ? {} : null),
            }
          : null,
      ...listenerTarget(documentListeners),
    },
  })
  return {
    frame,
    standingListeners: (): number =>
      windowListeners.size + documentListeners.size,
    drawFrame: (): void => {
      act(() => {
        const callbacks = [...askedFrames.values()]
        askedFrames.clear()
        // Each callback asked for before this frame
        for (const callback of callbacks) {
          callback()
        }
      })
    },
    framesAsked: (): number => askedFrames.size,
    scroll: (): void => {
      act(() => {
        windowListeners.get('scroll')?.()
      })
    },
    scrollMain: (): void => {
      act(() => {
        documentListeners.get('scroll')?.()
      })
    },
    resize: (): void => {
      act(() => {
        onResize()
      })
    },
    changeAttribute: (attributeName: string): void => {
      act(() => {
        onMutation([{ type: 'attributes', attributeName }])
      })
    },
    addElement: (): void => {
      act(() => {
        onMutation([{ type: 'childList', attributeName: null }])
      })
    },
    changeStyle: (): void => {
      act(() => {
        onMutation([{ type: 'attributes', attributeName: 'style' }])
      })
    },
    fire: (target: 'window' | 'document', type: string): void => {
      act(() => {
        const listeners =
          target === 'window' ? windowListeners : documentListeners
        listeners.get(type)?.()
      })
    },
  }
}

/**
 * Mounts a part that shows what {@link useMoreBelow} says, and counts its renders.
 *
 * @param frame - The frame to follow.
 * @param isReady - Whether the frame is ready.
 * @returns What the part shows now, how often it rendered, and how to render it again with another readiness.
 */
function mountPart(
  frame: HTMLIFrameElement,
  isReady: boolean,
): {
  shown: () => string | null
  renders: () => number
  render: (isReady: boolean) => void
} {
  let renderCount = 0
  const frameRef = { current: frame }
  const Part = ({ ready }: { ready: boolean }): React.ReactElement => {
    renderCount += 1
    return (
      <output>
        {String(useMoreBelow(frameRef, ready, '/specimens/x?t=1'))}
      </output>
    )
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push(root)
  const render = (ready: boolean): void => {
    act(() => {
      root.render(<Part ready={ready} />)
    })
  }
  render(isReady)
  return {
    shown: () => container.querySelector('output')?.textContent ?? null,
    renders: () => renderCount,
    render,
  }
}

test('says nothing is below while the frame is not ready, whatever its document holds', () => {
  // Arrange
  const { frame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 4417,
  })

  // Act
  const part = mountPart(frame, false)

  // Assert
  expect(part.shown()).toBe('false')
})

test('says that more lies below once the frame is ready and its document is taller than its window', () => {
  // Arrange
  const { frame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 4417,
  })

  // Act
  const part = mountPart(frame, true)

  // Assert
  expect(part.shown()).toBe('true')
})

test('says that nothing lies below a specimen that fits its window', () => {
  // Arrange
  const { frame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 576,
  })

  // Act
  const part = mountPart(frame, true)

  // Assert
  expect(part.shown()).toBe('false')
})

test('follows the reader to the end of the specimen and back to its top', () => {
  // Arrange
  const sizes = { scrollTop: 0, clientHeight: 576, scrollHeight: 4417 }
  const { frame, scroll } = frameWith(sizes)
  const part = mountPart(frame, true)

  // Act
  sizes.scrollTop = 3841
  scroll()
  const atTheEnd = part.shown()
  sizes.scrollTop = 0
  scroll()
  const atTheTop = part.shown()

  // Assert
  expect([atTheEnd, atTheTop]).toEqual(['false', 'true'])
})

test('follows a document that grows when the specimen opens a section', () => {
  // Arrange
  const sizes = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }
  const { frame, resize } = frameWith(sizes)
  const part = mountPart(frame, true)
  const before = part.shown()

  // Act
  sizes.scrollHeight = 900
  resize()

  // Assert
  expect([before, part.shown()]).toEqual(['false', 'true'])
})

test('renders the stage again only when the answer flips, not on each scroll event', () => {
  // Arrange
  const sizes = { scrollTop: 0, clientHeight: 576, scrollHeight: 4417 }
  const { frame, scroll } = frameWith(sizes)
  const part = mountPart(frame, true)
  const rendersAtTheTop = part.renders()

  // Act
  // Three scrolls that keep more below, then one to the end
  for (const scrollTop of [10, 400, 1200]) {
    sizes.scrollTop = scrollTop
    scroll()
  }
  const rendersWhileMoreRemains = part.renders()
  sizes.scrollTop = 3841
  scroll()

  // Assert
  expect([
    rendersWhileMoreRemains - rendersAtTheTop,
    part.renders() - rendersWhileMoreRemains,
  ]).toEqual([0, 1])
})

test('stops following the frame once the stage takes it away: none of its listeners stays on the frame and the view shows no fade', () => {
  // Arrange
  const { frame, standingListeners } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 4417,
  })
  const part = mountPart(frame, true)
  const before = [part.shown(), standingListeners()]

  // Act
  part.render(false)

  // Assert
  // Scroll on the window and the document, toggle, the ends of transitions and animations, and the fragment's change
  expect([before, [part.shown(), standingListeners()]]).toEqual([
    ['true', 6],
    ['false', 0],
  ])
})

test('follows an app screen’s scrolling main to its end and back to its top', () => {
  // Arrange
  const documentSizes = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }
  const mainSizes = {
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 1477,
    overflowY: 'auto',
  }
  const { frame, scrollMain } = frameWith(documentSizes, mainSizes)
  const part = mountPart(frame, true)
  const atStart = part.shown()

  // Act
  mainSizes.scrollTop = 901
  scrollMain()
  const atEnd = part.shown()
  mainSizes.scrollTop = 0
  scrollMain()
  const backAtTop = part.shown()

  // Assert
  expect([atStart, atEnd, backAtTop]).toEqual(['true', 'false', 'true'])
})

test('says that nothing lies below while a modal holds the app screen back, and that more does once it is answered', () => {
  // Arrange
  const documentSizes = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }
  const mainSizes = {
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 1477,
    overflowY: 'auto',
    isInert: true,
  }
  const { frame, changeAttribute } = frameWith(documentSizes, mainSizes)
  const part = mountPart(frame, true)
  const whileOpen = part.shown()

  // Act
  mainSizes.isInert = false
  changeAttribute('inert')
  const onceAnswered = part.shown()

  // Assert
  expect([whileOpen, onceAnswered]).toEqual(['false', 'true'])
})

test('says that nothing lies below while a layer pinned to the window’s foot stands under the fade, and that more does once it shuts', () => {
  // Arrange
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(true)
  const { frame, changeAttribute } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  const whileDocked = part.shown()

  // Act
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)
  changeAttribute('data-closed')

  // Assert
  expect([whileDocked, part.shown()]).toEqual(['false', 'true'])
})

test('reads the frame again when a popover opens, a link shows a panel by its fragment, or a layer ends its move into the foot', () => {
  // Arrange
  const { frame, fire, drawFrame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  const shown: (string | null)[] = [part.shown()]

  // Act
  // Each change that sets no attribute and changes no size: the layer stands under the fade after it, and is gone again
  for (const [target, type] of [
    ['document', 'toggle'],
    ['window', 'hashchange'],
    ['document', 'transitionend'],
    ['document', 'animationend'],
  ] as const) {
    vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(true)
    fire(target, type)
    drawFrame()
    shown.push(part.shown())
    vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)
    fire(target, type)
    drawFrame()
    shown.push(part.shown())
  }

  // Assert
  expect(shown).toEqual([
    'true',
    'false',
    'true',
    'false',
    'true',
    'false',
    'true',
    'false',
    'true',
  ])
})

test('does not read the frame again for a change of `style` alone, which a part that moves on every frame makes', () => {
  // Arrange
  const { frame, changeAttribute } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  vi.mocked(isFootHeldByPinnedLayer).mockClear()

  // Act
  changeAttribute('style')

  // Assert
  expect(vi.mocked(isFootHeldByPinnedLayer)).not.toHaveBeenCalled()
  expect(part.shown()).toBe('true')
})

test('reads the frame once at the next frame for every transition that ends before it, and not at all once the stage lets the frame go', () => {
  // Arrange
  const { frame, fire, drawFrame, framesAsked } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  vi.mocked(isFootHeldByPinnedLayer).mockClear()

  // Act
  // A row of nine checkboxes that change their colours: nine ends in one frame
  for (let row = 0; row < 9; row += 1) {
    fire('document', 'transitionend')
  }
  const readsBeforeTheFrame = vi.mocked(isFootHeldByPinnedLayer).mock.calls
    .length
  drawFrame()
  const readsAfterTheFrame = vi.mocked(isFootHeldByPinnedLayer).mock.calls
    .length
  fire('document', 'animationend')
  part.render(false)

  // Assert
  expect([readsBeforeTheFrame, readsAfterTheFrame, framesAsked()]).toEqual([
    0, 1, 0,
  ])
})

// protects=the fade leaves a layer that a portal mounts into the window's foot in the frame the layer is placed, though its
// positioner places it a moment after the mount by its style alone (#775: Base UI's menu stood under the fade for two
// frames in WebKit on the Linux runner); fails_when=the stage reads the mount alone, before the layer stands in its place,
// and asks for no read at the next frame; no_claim=the frames a browser draws, which tests/site/stage-more-below.spec.ts reads
test('reads the frame again at the next frame once an element is added, where a mounted layer stands in its place', () => {
  // Arrange
  const { frame, addElement, drawFrame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  // The menu is mounted at the window's top, and its positioner moves it into the foot before the next frame
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)

  // Act
  addElement()
  const shownAtTheMount = part.shown()
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(true)
  drawFrame()

  // Assert
  expect([shownAtTheMount, part.shown()]).toEqual(['true', 'false'])
})

// protects=the fade leaves a layer that a portal mounts in the task its positioner places it, by its style alone, before
// the page draws it there (#775); fails_when=a change of style right after a mount is not heard, or one at any other time
// is (a part that moves on every frame would have the stage read the frame on every frame); no_claim=the browser's frames
test('hears a change of `style` alone between an element added and the next frame, where a layer is placed, and not after it', () => {
  // Arrange
  const { frame, addElement, changeStyle, drawFrame } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 3039,
  })
  const part = mountPart(frame, true)
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)
  addElement()

  // Act
  // The positioner places the menu in the window's foot in the task that mounted it
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(true)
  changeStyle()
  const shownOncePlaced = part.shown()
  drawFrame()
  // After the frame, the menu shuts by its style alone, as a part that moves would: nothing is read
  vi.mocked(isFootHeldByPinnedLayer).mockReturnValue(false)
  changeStyle()

  // Assert
  expect([shownOncePlaced, part.shown()]).toEqual(['false', 'false'])
})
