// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { blockElementsOf, blockTopsOf, crossingsOf } from './reveal-dom.ts'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Builds a container that holds blocks with the given ids, and one element that is no block.
 *
 * @param ids - The ids of the blocks, in order.
 * @returns The container.
 */
function containerWith(ids: readonly string[]): HTMLElement {
  const container = document.body.appendChild(document.createElement('div'))
  // One block for each id
  for (const id of ids) {
    const block = container.appendChild(document.createElement('article'))
    block.setAttribute('data-block-id', id)
  }
  container.appendChild(document.createElement('p'))
  return container
}

test('the blocks of a container are found in page order, and nothing else is', () => {
  // Arrange
  const container = containerWith(['route', 'pack', 'tide'])

  // Act
  const ids = blockElementsOf(container).map((block) =>
    block.getAttribute('data-block-id'),
  )

  // Assert
  expect(ids).toEqual(['route', 'pack', 'tide'])
})

test('each block is read with the y of its top edge', () => {
  // Arrange
  const container = containerWith(['route', 'pack'])
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function topOfBlock(this: Element) {
      const top = this.getAttribute('data-block-id') === 'pack' ? 176 : 16
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        right: 100,
        bottom: top + 100,
        width: 100,
        height: 100,
        toJSON: () => ({}),
      }
    },
  )

  // Act
  const tops = blockTopsOf(container)

  // Assert
  expect(tops).toEqual([
    { id: 'route', top: 16 },
    { id: 'pack', top: 176 },
  ])
})

test('what the observer reports is sorted into blocks that came into view and blocks that went out', () => {
  // Arrange
  const container = containerWith(['route', 'pack', 'tide'])
  const [route, pack, tide] = blockElementsOf(container)
  const stranger = container.querySelector('p')
  const rect = container.getBoundingClientRect()
  const entryOf = (target: Element, isIntersecting: boolean) => ({
    target,
    isIntersecting,
    boundingClientRect: rect,
    intersectionRatio: isIntersecting ? 1 : 0,
    intersectionRect: rect,
    rootBounds: null,
    time: 0,
  })

  // Act
  const crossings = crossingsOf([
    entryOf(pack ?? container, true),
    entryOf(route ?? container, false),
    entryOf(tide ?? container, true),
    entryOf(stranger ?? container, true),
  ])

  // Assert
  expect(crossings).toEqual({ entering: ['pack', 'tide'], leaving: ['route'] })
})
