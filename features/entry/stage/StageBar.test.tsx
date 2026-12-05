// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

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
}

/**
 * Mounts the bar on the page and returns its tab list.
 *
 * @param selected - The variant on the stage.
 * @returns The root to render again with another variant, and the tab list.
 */
function mountBar(selected: StageVariantView): {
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
          isTreeShown={false}
          onSelect={vi.fn()}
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
 * Gives a track the sizes that a phone's layout would: happy-dom lays nothing out.
 *
 * @param list - The tab list.
 * @param sizes - How wide the track and its content are, and how far it is scrolled.
 */
function sizeTrack(
  list: HTMLElement,
  sizes: { clientWidth: number; scrollWidth: number; scrollLeft: number },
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
}

test('marks the tab list on the side that holds more tabs as it scrolls, so that its fade says the row scrolls', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { clientWidth: 342, scrollWidth: 426, scrollLeft: 0 })

  // Act
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const atTheStart = [
    list.hasAttribute('data-more-before'),
    list.hasAttribute('data-more-after'),
  ]
  sizeTrack(list, { clientWidth: 342, scrollWidth: 426, scrollLeft: 84 })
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

test('marks neither side of a tab list whose tabs all fit', () => {
  // Arrange
  const { list } = mountBar(COMPACT)
  sizeTrack(list, { clientWidth: 342, scrollWidth: 342, scrollLeft: 0 })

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

test('scrolls the tab list to the tab of the variant that comes on the stage when it lies past the right edge', () => {
  // Arrange
  const { render, list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { clientWidth: 342, scrollWidth: 426, scrollLeft: 0 })
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 342, 52),
  )
  const expandedTab = list.querySelector<HTMLElement>(
    '[data-variant-tab="layout--expanded"]',
  )
  vi.spyOn(expandedTab ?? list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(300, 4, 143, 44),
  )

  // Act
  render(EXPANDED)

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ left: 133 })
})

test('leaves the tab list where it is when the tab of the variant on the stage is in view', () => {
  // Arrange
  const { render, list } = mountBar(COMPACT)
  const scrollTo = vi.fn()
  list.scrollTo = scrollTo
  sizeTrack(list, { clientWidth: 342, scrollWidth: 426, scrollLeft: 0 })
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 342, 52),
  )
  const mediumTab = list.querySelector<HTMLElement>(
    '[data-variant-tab="layout--medium"]',
  )
  vi.spyOn(mediumTab ?? list, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(50, 4, 132, 44),
  )

  // Act
  render(MEDIUM)

  // Assert
  expect(scrollTo).not.toHaveBeenCalled()
})
