// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { readPageOverflow } from './page-overflow.ts'

/** The left and right edges that the test gives the elements it builds, by id: happy-dom lays nothing out. */
const edges = new Map<string, readonly [left: number, right: number]>()

vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
  function boxOf(this: Element): DOMRect {
    const [left, right] = edges.get(this.id) ?? [0, 0]
    return new DOMRect(left, 0, right - left, right === left ? 0 : 20)
  },
)

afterEach(() => {
  edges.clear()
  document.body.replaceChildren()
})

/**
 * Gives the page the window that a phone has: a window of 390 px, and a page that is as wide as the test says. A
 * browser answers every computed style; happy-dom answers an empty one for a property that nothing set, so each
 * element that does not set its overflow and its position is given the browser's initial values.
 *
 * @param scrollWidth - The width of the page's content.
 */
function layOutPage(scrollWidth: number): void {
  // Each element of the page, with the initial values a browser would have computed
  for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
    // An element whose style says nothing of these has the browser's initial value
    if (element.style.overflowX === '') {
      element.style.overflowX = 'visible'
    }
    // The same for the position
    if (element.style.position === '') {
      element.style.position = 'static'
    }
  }
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: 390,
  })
  Object.defineProperty(document.documentElement, 'scrollWidth', {
    configurable: true,
    value: scrollWidth,
  })
}

test('names the element of a page that reaches past the window, and how far the page is wider than it', () => {
  // Arrange
  document.body.innerHTML =
    '<main id="main"><a id="link" class="entry-source-title pill extra more">Ornament</a></main>'
  edges.set('main', [24, 390])
  edges.set('link', [24, 559])
  layOutPage(559)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({
    overflowPx: 169,
    furthest: 'a.entry-source-title.pill.extra "Ornament" right=559',
  })
})

test('names the link that crosses the window edge and not the arrow that stands wholly beyond it', () => {
  // Arrange
  document.body.innerHTML =
    '<a id="link" class="entry-source-title">ornament(visibility:)<span id="arrow">↗</span></a>'
  edges.set('link', [24, 559])
  edges.set('arrow', [543, 559])
  layOutPage(559)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({
    overflowPx: 169,
    furthest: 'a.entry-source-title "ornament(visibility:)↗" right=559',
  })
})

test('names the element wholly beyond the window when no box crosses its edge', () => {
  // Arrange
  document.body.innerHTML = '<div id="near">Near</div><div id="far">Far</div>'
  edges.set('near', [24, 342])
  edges.set('far', [450, 600])
  layOutPage(600)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({
    overflowPx: 210,
    furthest: 'div "Far" right=600',
  })
})

test('names the later of two elements that reach as far: the one inside', () => {
  // Arrange
  document.body.innerHTML =
    '<div id="row"><button id="tab">Expanded window</button></div>'
  edges.set('row', [28, 445])
  edges.set('tab', [302, 445])
  layOutPage(445)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({
    overflowPx: 55,
    furthest: 'button "Expanded window" right=445',
  })
})

test('counts what a box that scrolls holds by the box edge: a row that scrolls inside its track is no cause of a wide page', () => {
  // Arrange
  document.body.innerHTML =
    '<div id="track" style="overflow-x: auto"><button id="tab">Expanded window</button></div>'
  edges.set('track', [24, 366])
  edges.set('tab', [302, 445])
  layOutPage(390)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({ overflowPx: 0, furthest: null })
})

test('does not count an element fixed to the window: a drawer that waits off screen is no cause of a wide page', () => {
  // Arrange
  document.body.innerHTML =
    '<aside id="drawer" style="position: fixed"><a id="inside">Decisions</a></aside>'
  edges.set('drawer', [0, 559])
  edges.set('inside', [24, 559])
  layOutPage(390)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({ overflowPx: 0, furthest: null })
})

test('names nothing on a page whose elements all end inside the window', () => {
  // Arrange
  document.body.innerHTML = '<p id="words">Words</p><script id="s"></script>'
  edges.set('words', [24, 342])
  layOutPage(390)

  // Act
  const overflow = readPageOverflow()

  // Assert
  expect(overflow).toEqual({ overflowPx: 0, furthest: null })
})
