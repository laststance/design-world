// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

import { useMoreBelow } from './use-more-below.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The roots the tests mounted, taken down after each test. */
const mountedRoots: Root[] = []

afterEach(() => {
  vi.unstubAllGlobals()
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

/**
 * Builds a frame whose document and window the stage can read, as the browser gives them for a specimen of the site: the
 * document's sizes, an optional app-screen `main` scroller, the window's and document's scroll listeners and the resize
 * observer that the window makes.
 *
 * @param sizes - The document's sizes; the test changes them to move the document.
 * @param main - Optional `main` scroller sizes for an app screen whose document fits the window.
 * @returns The frame, and what it takes to move the document or `main`: scroll it, resize it.
 */
function frameWith(
  sizes: Sizes,
  main: MainSizes | null = null,
): {
  frame: HTMLIFrameElement
  scroll: () => void
  scrollMain: () => void
  resize: () => void
  /** Tells the stage that an `inert` attribute changed in the frame, as a modal that opens or shuts does. */
  changeInert: () => void
  /** How many listeners the stage took off the frame's window and document. */
  removed: () => number
} {
  const frame = document.createElement('iframe')
  let onWindowScroll: () => void = () => undefined
  let onDocumentScroll: () => void = () => undefined
  let onResize: () => void = () => undefined
  let onInertChange: () => void = () => undefined
  let removedCount = 0
  const frameWindow = {
    addEventListener: (_type: string, listener: () => void): void => {
      onWindowScroll = listener
    },
    removeEventListener: (): void => {
      removedCount += 1
    },
    getComputedStyle: (): { overflowY: string } => ({
      overflowY: main?.overflowY ?? 'visible',
    }),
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
      // The frame's own observer hears the `inert` attributes of its document: the test calls its listener
      defaultView: {
        MutationObserver: class {
          constructor(listener: () => void) {
            onInertChange = listener
          }

          observe(): void {
            // The test calls the listener itself, when it changes an `inert` attribute
          }

          disconnect(): void {
            // Nothing is observed beyond what the test calls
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
      addEventListener: (_type: string, listener: () => void): void => {
        onDocumentScroll = listener
      },
      removeEventListener: (): void => {
        removedCount += 1
      },
    },
  })
  return {
    frame,
    removed: (): number => removedCount,
    scroll: (): void => {
      act(() => {
        onWindowScroll()
      })
    },
    scrollMain: (): void => {
      act(() => {
        onDocumentScroll()
      })
    },
    resize: (): void => {
      act(() => {
        onResize()
      })
    },
    changeInert: (): void => {
      act(() => {
        onInertChange()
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

test('stops following the frame once the stage takes it away: its listener is off the frame and the view shows no fade', () => {
  // Arrange
  const { frame, removed } = frameWith({
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 4417,
  })
  const part = mountPart(frame, true)
  const before = [part.shown(), removed()]

  // Act
  part.render(false)

  // Assert
  expect([before, [part.shown(), removed()]]).toEqual([
    ['true', 0],
    ['false', 2],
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
  const { frame, changeInert } = frameWith(documentSizes, mainSizes)
  const part = mountPart(frame, true)
  const whileOpen = part.shown()

  // Act
  mainSizes.isInert = false
  changeInert()
  const onceAnswered = part.shown()

  // Assert
  expect([whileOpen, onceAnswered]).toEqual(['false', 'true'])
})
