// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installTreeScroll,
  revealCurrentRow,
  scrollTopToReveal,
} from './tree-scroll.ts'

/** A panel from 64px (under the top bar) to 800px, whose group and area names take 80px at its top. */
const VIEW = { top: 64, bottom: 800 }

test('leaves the scroll where it is when the row is in view under the stuck names', () => {
  // Arrange
  const row = { top: 300, bottom: 340 }

  // Act
  const scrollTop = scrollTopToReveal(VIEW, 80, row, 500, 'centre')

  // Assert
  expect(scrollTop).toBe(500)
})

test('moves a row that lies under the stuck names into the middle of what they leave', () => {
  // Arrange
  const rowUnderTheNames = { top: 100, bottom: 140 }

  // Act
  const scrollTop = scrollTopToReveal(VIEW, 80, rowUnderTheNames, 500, 'centre')

  // Assert
  // The space the names leave is 144 to 800, whose middle is 472; the row's middle is 120
  expect(scrollTop).toBe(148)
})

test('moves a row that lies far below the panel into the middle of what the names leave', () => {
  // Arrange
  const rowBelow = { top: 4000, bottom: 4040 }

  // Act
  const scrollTop = scrollTopToReveal(VIEW, 80, rowBelow, 0, 'centre')

  // Assert
  expect(scrollTop).toBe(3548)
})

test('moves a name that lies above the panel only to the edge under the names that stay, when asked for the nearest place', () => {
  // Arrange
  const nameAbove = { top: 20, bottom: 60 }

  // Act
  const scrollTop = scrollTopToReveal(VIEW, 40, nameAbove, 900, 'nearest')

  // Assert
  // The space under the Atlas's name starts at 104: the name needs 84px more
  expect(scrollTop).toBe(816)
})

test('moves a row that lies under the panel’s foot only as far as the foot, when asked for the nearest place', () => {
  // Arrange
  const rowBelow = { top: 780, bottom: 820 }

  // Act
  const scrollTop = scrollTopToReveal(VIEW, 40, rowBelow, 100, 'nearest')

  // Assert
  expect(scrollTop).toBe(120)
})

/**
 * Gives an element the box a browser would lay out for it, which happy-dom does not: a position and a size in the
 * window.
 *
 * @param element - The element to give a box.
 * @param box - Where the box starts and how high it is.
 */
function placeBox(
  element: Element,
  box: { readonly top: number; readonly height: number },
): void {
  const rect = new DOMRect(0, box.top, 200, box.height)
  element.getBoundingClientRect = () => rect
  // A list of one box, which is what a drawn element has
  Object.defineProperty(element, 'getClientRects', {
    configurable: true,
    value: () => [rect],
  })
}

/**
 * Builds a tree as the menu has it: a panel, the box that scrolls, a group and an area whose names stick, and the
 * page's row far below the box's foot, then lays each part out.
 *
 * @param rowTop - Where the page's row stands in the window.
 * @returns The box that scrolls, the page's row and the area's name.
 */
function buildMenuTree(rowTop: number): {
  scroller: HTMLElement
  row: HTMLElement
  areaName: HTMLElement
} {
  document.body.innerHTML = `<aside data-blume-nav-drawer>
    <div data-menu-tree style="overflow-y: auto">
      <details open><summary style="position: sticky; top: 0">Atlas</summary>
        <details open><summary style="position: sticky; top: 40px">Components</summary>
          <a href="/atlas/components/drawer" aria-current="page">Drawer</a>
        </details>
      </details>
    </div></aside>`
  const scroller = document.querySelector<HTMLElement>('[data-menu-tree]')
  const row = document.querySelector<HTMLElement>('a')
  const [atlasName, areaName] = [...document.querySelectorAll('summary')]
  // A tree that did not build has nothing to measure
  if (!scroller || !row || !atlasName || !areaName) {
    throw new Error('The tree did not build')
  }
  Object.defineProperty(scroller, 'scrollHeight', { value: 9000 })
  Object.defineProperty(scroller, 'clientHeight', { value: 600 })
  placeBox(scroller, { top: 200, height: 600 })
  placeBox(atlasName, { top: 200, height: 40 })
  placeBox(areaName, { top: 240, height: 40 })
  placeBox(row, { top: rowTop, height: 40 })
  return { scroller, row, areaName }
}

test('scrolls the menu’s tree so that a row far below it stands in the middle of what the stuck names leave', () => {
  // Arrange
  const { scroller } = buildMenuTree(4000)

  // Act
  revealCurrentRow(document)

  // Assert
  // The view is 200 to 800 with 80px of names: its free space is 280 to 800, whose middle is 540; the row's is 4020
  expect(scroller.scrollTop).toBe(3480)
})

test('leaves the tree where it is when the page’s row is in view below the names', () => {
  // Arrange
  const { scroller } = buildMenuTree(500)
  scroller.scrollTop = 120

  // Act
  revealCurrentRow(document)

  // Assert
  expect(scroller.scrollTop).toBe(120)
})

test('brings the name of an area that has just closed back under the Atlas’s name when it scrolled up out of the view', () => {
  // Arrange
  const { scroller, areaName } = buildMenuTree(500)
  scroller.scrollTop = 900
  // Closing the list left the area's name above the box's top
  placeBox(areaName, { top: 100, height: 40 })
  const details = areaName.parentElement
  // The area is a details element: the markup above puts it in
  if (!(details instanceof HTMLDetailsElement)) {
    throw new Error('The area is a details element')
  }
  onTestFinished(installTreeScroll(window))

  // Act
  details.open = false

  // Assert
  // The names under which a row stands start 200 and take 40 for the Atlas's name: 100 up to 240 is 140 more
  expect(scroller.scrollTop).toBe(760)
})
