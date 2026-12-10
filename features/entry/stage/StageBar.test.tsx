// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test, vi } from 'vitest'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { StageBar } from './StageBar.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The roots the tests mounted, taken down after each test. */
const mountedRoots: Root[] = []

afterEach(() => {
  act(() => {
    // Every root a test mounted goes with the test
    for (const root of mountedRoots.splice(0)) {
      root.unmount()
    }
  })
  document.body.replaceChildren()
})

/**
 * A variant as the stage's bar shows it: a tab and, among the tools, a link to its page.
 *
 * @param id - The variant's id.
 * @param title - The variant's name, which its tab carries.
 * @returns The variant.
 */
function variantNamed(id: string, title: string): StageVariantView {
  return {
    id,
    title,
    stillAddress: `/stills/${id}.png`,
    narrowStill: null,
    stillDescription: `${title}, in its open state`,
    specimenAddress: `/specimens/${id}`,
    frameTitle: `${title}, running`,
    accessibilityTree: null,
    window: { widthPx: 1024, heightPx: 576 },
    movesByItself: false,
    choice: null,
  }
}

const COMPACT = variantNamed('layout--compact', 'Compact window')
const MEDIUM = variantNamed('layout--medium', 'Medium window')
const EXPANDED = variantNamed('layout--expanded', 'Expanded window')

/** An entry with three variants, whose tab names are too wide for a phone's stage together. */
const VIEW: FirstScreenView = {
  subjectId: 'layout',
  subjectTitle: 'Adaptive layout',
  variants: [COMPACT, MEDIUM, EXPANDED],
  usedFor: 'A layout that changes with the window.',
  checks: [],
  checkCount: '0 checks',
  allVariantsAddress: '/variants',
}

/**
 * Mounts the bar on the page and returns its tab list.
 *
 * @param selected - The variant on the stage.
 * @param onSelect - What a press on a tab does.
 * @returns The root to render again with another variant, and the tab list.
 */
function mountBar(
  selected: StageVariantView,
  onSelect: () => void = vi.fn(),
): {
  render: (selected: StageVariantView) => void
  list: HTMLElement
} {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push(root)
  const render = (variant: StageVariantView): void => {
    act(() => {
      root.render(
        <StageBar
          isFrameLoading={false}
          isTreeShown={false}
          onSelect={onSelect}
          onToggleTree={vi.fn()}
          selected={variant}
          view={VIEW}
        />,
      )
    })
  }
  render(selected)
  const list = container.querySelector<HTMLElement>('[role="tablist"]')
  // The bar of an entry with three variants has a tab list
  if (list === null) {
    throw new Error('The bar has no tab list.')
  }
  return { render, list }
}

/**
 * Gives a track the sizes that a phone's layout would: happy-dom lays nothing out. Each tab keeps its place in the
 * track's content, and the box it reports follows the scroll position, as a browser's does.
 *
 * @param list - The tab list.
 * @param sizes - How wide the track and its content are, how far it is scrolled, and where each tab starts.
 */
function sizeTrack(
  list: HTMLElement,
  sizes: {
    clientWidth: number
    scrollWidth: number
    scrollLeft: number
    tabLefts: readonly number[]
  },
): void {
  Object.defineProperty(list, 'clientWidth', {
    configurable: true,
    value: sizes.clientWidth,
  })
  Object.defineProperty(list, 'scrollWidth', {
    configurable: true,
    value: sizes.scrollWidth,
  })
  Object.defineProperty(list, 'scrollLeft', {
    configurable: true,
    writable: true,
    value: sizes.scrollLeft,
  })
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, sizes.clientWidth, 52),
  )
  list.querySelectorAll('[role="tab"]').forEach((tab, index) => {
    vi.spyOn(tab, 'getBoundingClientRect').mockImplementation(
      () =>
        new DOMRect(
          (sizes.tabLefts[index] ?? 0) - Number(list.scrollLeft),
          4,
          120,
          44,
        ),
    )
  })
}

/** Where three tabs of 120 px start in a track of 342 px: the last is cut by the edge, and 30 px are left to scroll. */
const THREE_TABS = {
  clientWidth: 342,
  scrollWidth: 372,
  tabLefts: [4, 126, 248],
}

/**
 * Gives the step at one end of the track.
 *
 * @param list - The tab list, whose frame holds the steps.
 * @param side - Which end.
 * @returns The step's button.
 */
function stepAt(list: HTMLElement, side: 'before' | 'after'): HTMLElement {
  const step = list.parentElement?.querySelector<HTMLElement>(
    `[data-tab-step="${side}"]`,
  )
  // The bar of an entry with three variants has a step at each end
  if (!step) {
    throw new Error(`The bar has no ${side} step.`)
  }
  return step
}

test('marks the tab list on the side that holds tabs out of sight as it scrolls, so that its fade and its step say the row scrolls', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })

  // Act
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const atTheStart = [
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ]
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const atTheEnd = [
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ]

  // Assert
  expect([atTheStart, atTheEnd]).toEqual([
    [false, true],
    [true, false],
  ])
})

// protects=a step comes in with the number of tabs out of sight on its side, in the very frame its mark shows it (#645:
// the earlier step showed "0" for a frame when the row first moved, the mark set at once and the number a render later);
// fails_when=the mark of a side is set while its step still shows another number; no_claim=how the step fades in, which
// tests/site/stage.spec.ts reads
test('draws the number on the earlier step before the mark that shows it, so that a step never comes in saying 0', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  // A scroll is the browser's event, which React does not wait for: what the page shows when the mark is set is read at once
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false)
  onTestFinished(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  })

  // Act
  list.dispatchEvent(new Event('scroll'))
  const asTheMarkComes = {
    isMarked: list.hasAttribute('data-more-before'),
    number: stepAt(list, 'before').querySelector('[data-numerals]')
      ?.textContent,
  }

  // Assert
  expect(asTheMarkComes).toEqual({ isMarked: true, number: '1' })
})

test('marks neither side of a tab list whose tabs all fit', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, {
    clientWidth: 420,
    scrollWidth: 380,
    scrollLeft: 0,
    tabLefts: [4, 126, 248],
  })

  // Act
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Assert
  expect([
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ]).toEqual([false, false])
})

test('leaves a tab that the page does not draw out of the count: it is neither in sight nor out of it, so no step stands for it', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, {
    clientWidth: 342,
    scrollWidth: 380,
    scrollLeft: 0,
    tabLefts: [4, 126, 248],
  })
  // The track stands 100 px from the window's left, and its last tab has no box at all: a tab with `display: none`
  // reports every edge as 0 from the window's left, which is left of the track
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(100, 0, 342, 52),
  )
  const boxes = [new DOMRect(104, 4, 120, 44), new DOMRect(226, 4, 120, 44)]
  const tabs = [...list.querySelectorAll('[role="tab"]')]
  tabs.forEach((tab, index) => {
    vi.spyOn(tab, 'getBoundingClientRect').mockReturnValue(
      boxes[index] ?? new DOMRect(0, 0, 0, 0),
    )
  })

  // Act
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Assert
  expect([
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ]).toEqual([false, false])
})

test('names each step after the tabs it says are out of sight, with their number on it', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })

  // Act
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const atTheStart = stepAt(list, 'after')
  const nameAtTheStart = atTheStart.getAttribute('aria-label')
  const numberAtTheStart = atTheStart.textContent
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const atTheEnd = stepAt(list, 'before')

  // Assert
  expect([
    nameAtTheStart,
    numberAtTheStart,
    atTheEnd.getAttribute('aria-label'),
    atTheEnd.textContent,
  ]).toEqual(['Show 1 later variant', '1', 'Show 1 earlier variant', '1'])
})

test('takes the tab list a page on when the later step is pressed, without switching the stage', () => {
  // Arrange
  const onSelect = vi.fn()
  const { list } = mountBar(COMPACT, onSelect)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Act
  act(() => {
    stepAt(list, 'after').click()
  })

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ left: 30 })
  expect(onSelect).not.toHaveBeenCalled()
})

test('hands the focus to the selected tab when the step that has it goes at the end of the row and the tab is in sight, so that the keyboard is never lost', () => {
  // Arrange
  const { list } = mountBar(EXPANDED)
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  act(() => {
    stepAt(list, 'after').focus()
  })
  const focusedBefore = document.activeElement?.getAttribute('data-tab-step')

  // Act
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Assert
  expect(focusedBefore).toBe('after')
  expect(document.activeElement?.getAttribute('data-variant-tab')).toBe(
    'layout--expanded',
  )
})

test('hands the focus to the step at the other end when the step that has it goes and the selected tab is out of sight, so that the keyboard reader sees where the focus is', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  act(() => {
    stepAt(list, 'after').focus()
  })

  // Act
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Assert
  expect(document.activeElement?.getAttribute('data-tab-step')).toBe('before')
})

test('moves the tab list sideways for a wheel that runs up and down, and keeps the page from scrolling with it', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  const wheel = new WheelEvent('wheel', {
    deltaY: 20,
    cancelable: true,
    bubbles: true,
  })

  // Act
  list.dispatchEvent(wheel)

  // Assert
  expect(wheel.defaultPrevented).toBe(true)
  expect(scrollTo).toHaveBeenCalledWith({ left: 20, behavior: 'instant' })
})

test('leaves a wheel to the page once the tab list is at the end it was going to, so that a reader is never held by the row', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 30 })
  const wheel = new WheelEvent('wheel', {
    deltaY: 20,
    cancelable: true,
    bubbles: true,
  })

  // Act
  list.dispatchEvent(wheel)

  // Assert
  expect(wheel.defaultPrevented).toBe(false)
  expect(scrollTo).not.toHaveBeenCalled()
})

test('leaves a pinch to the browser: a wheel with the control key is the page’s zoom, not the row’s', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { ...THREE_TABS, scrollLeft: 0 })
  const pinch = new WheelEvent('wheel', {
    deltaY: 20,
    cancelable: true,
    bubbles: true,
  })
  // happy-dom's wheel event has no modifier keys of its own: a browser's has them
  Object.defineProperty(pinch, 'ctrlKey', { value: true })

  // Act
  list.dispatchEvent(pinch)

  // Assert
  expect(pinch.defaultPrevented).toBe(false)
  expect(scrollTo).not.toHaveBeenCalled()
})

test('scrolls the tab list to the tab of the variant that comes on the stage when it lies past the right edge', () => {
  // Arrange
  const { render, list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, {
    clientWidth: 342,
    scrollWidth: 450,
    scrollLeft: 0,
    tabLefts: [4, 126, 300],
  })

  // Act
  render(EXPANDED)

  // Assert
  // The tab's box is 120 wide here: its end (420) comes 56 px clear of the track's end
  expect(scrollTo).toHaveBeenCalledWith({ left: 134 })
})

test('leaves the tab list where it is when the tab of the variant on the stage is in view', () => {
  // Arrange
  const { render, list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, {
    clientWidth: 342,
    scrollWidth: 450,
    scrollLeft: 0,
    tabLefts: [4, 80, 300],
  })

  // Act
  render(MEDIUM)

  // Assert
  expect(scrollTo).not.toHaveBeenCalled()
})

// protects=the stage of every entry leads to the page of every variant (#488); fails_when=the bar has no link to it, or
// the link's name is not "All variants" whichever of its two looks the page's CSS shows; no_claim=its size, which
// tests/site/stage.spec.ts measures
test('links the page of every variant from among the tools, named "All variants" for assistive technology and for a pointer that rests on it', () => {
  // Arrange
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  act(() => {
    root.render(
      <StageBar
        isFrameLoading={false}
        isTreeShown={false}
        onSelect={vi.fn()}
        onToggleTree={vi.fn()}
        selected={COMPACT}
        view={VIEW}
      />,
    )
  })
  const link = container.querySelector('.stage-tools > a:last-child')

  // Assert
  expect([
    link?.getAttribute('href'),
    link?.textContent,
    link?.getAttribute('title'),
    [...(link?.querySelectorAll('svg') ?? [])].map((icon) =>
      icon.getAttribute('aria-hidden'),
    ),
  ]).toEqual(['/variants', 'All variants', 'All variants', ['true']])
})

// protects=the stage says which variant of a trial the product chose (#479); fails_when=the chosen tab has no mark, a
// tab of a trial is not described by its choice, a tab's name takes the mark's word, or a variant from no trial is
// described; no_claim=the copies, which entry-markdown.test.ts and variant-record.test.ts read
test('marks the tab of the variant the product chose with a word, and describes every tab of a trial by its choice while its name stays its own', () => {
  // Arrange
  const chosen: StageVariantView = {
    ...MEDIUM,
    choice: 'Chosen in the product',
  }
  const notChosen: StageVariantView = {
    ...EXPANDED,
    choice: 'Not chosen in the product',
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  act(() => {
    root.render(
      <StageBar
        isFrameLoading={false}
        isTreeShown={false}
        onSelect={vi.fn()}
        onToggleTree={vi.fn()}
        selected={COMPACT}
        view={{ ...VIEW, variants: [COMPACT, chosen, notChosen] }}
      />,
    )
  })
  const tabs = [...container.querySelectorAll('[role="tab"]')].map((tab) => {
    const describedBy = tab.getAttribute('aria-describedby')
    return {
      mark: tab.querySelector('.stage-tab-chosen')?.textContent ?? null,
      description:
        describedBy === null
          ? null
          : (container.querySelector(`[id="${describedBy}"]`)?.textContent ??
            null),
    }
  })

  // Assert
  expect(tabs).toEqual([
    { mark: null, description: null },
    { mark: 'Chosen', description: 'Chosen in the product' },
    { mark: null, description: 'Not chosen in the product' },
  ])
  expect(
    container.querySelector('.stage-tab-chosen')?.getAttribute('aria-hidden'),
  ).toBe('true')
})
