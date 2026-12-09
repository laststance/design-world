// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import {
  installTreeScroll,
  isCutByNames,
  revealCurrentRow,
  scrollTopToKeepRows,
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

test('scrolls the tree by as much as its box came down when the footer had pushed it up on the page that left', () => {
  // Arrange
  // The pager of Drawer: the footer had pushed the box 289px above its place under the top bar
  const before = { top: -225, scrollTop: 2453 }

  // Act
  const scrollTop = scrollTopToKeepRows(before, 64)

  // Assert
  expect(scrollTop).toBe(2742)
})

test('leaves the tree’s scroll as it was when its box stands where it stood on the page that left', () => {
  // Arrange
  const before = { top: 64, scrollTop: 2453 }

  // Act
  const scrollTop = scrollTopToKeepRows(before, 64)

  // Assert
  expect(scrollTop).toBe(2453)
})

test('scrolls the tree back by as much as its box went up when the next page is short and the footer pushes the box up', () => {
  // Arrange
  const before = { top: 64, scrollTop: 900 }

  // Act
  const scrollTop = scrollTopToKeepRows(before, -40)

  // Assert
  expect(scrollTop).toBe(796)
})

/**
 * Plays the router's change of page on a tree: the page that leaves has the box of the tree at `leavingTop` and scrolled
 * to 2453 with its active row at `rowTopBefore`, Blume's script gives the box that scroll position again on the new
 * page, whose box stands at 64, and the arriving page's row stands at `rowTopAfter` before adjustment.
 *
 * @param leavingTop - Where the box of the tree stands in the window as the page leaves.
 * @param rowTopBefore - Where the leaving page's active row stands in the window as the page leaves.
 * @param rowTopAfter - Where the arriving page's row stands in the window at Blume's restored scrollTop.
 * @param isTreeDrawnWhileLeaving - Whether the page that leaves has its tree on screen.
 * @returns The box's scroll position after the change.
 */
function changePage(
  leavingTop: number,
  rowTopBefore: number,
  rowTopAfter: number,
  isTreeDrawnWhileLeaving: boolean,
): number {
  const { scroller, row } = buildMenuTree(rowTopBefore)
  onTestFinished(installTreeScroll(window))
  scroller.scrollTop = 2453
  placeBox(scroller, { top: leavingTop, height: 736 })
  // A page with no tree on screen has no row that is drawn
  if (!isTreeDrawnWhileLeaving) {
    Object.defineProperty(row, 'getClientRects', {
      configurable: true,
      value: () => [],
    })
  }
  document.dispatchEvent(new Event('astro:before-swap'))
  // The router has scrolled the window to the top, so the box is in its place; Blume's script has set the old scroll again
  placeBox(scroller, { top: 64, height: 736 })
  placeBox(row, { top: rowTopAfter, height: 40 })
  scroller.scrollTop = 2453
  document.dispatchEvent(new Event('astro:after-swap'))
  return scroller.scrollTop
}

test('keeps each row of the tree where it stood in the window when the footer had pushed its box up and both rows stay clear of the stuck headers', () => {
  // Arrange
  // Drawer's page scrolled to the pager (-150): Drawer sits at y 198 (clear of the 144px stuck headers), Drill-down menu at 453 before adjustment (239 after)
  const leavingTop = -150
  const rowTopBefore = 198
  const rowTopAfter = 453

  // Act
  const scrollTop = changePage(leavingTop, rowTopBefore, rowTopAfter, true)

  // Assert
  expect(scrollTop).toBe(2667)
})

test('keeps the tree’s scroll steady when the footer had pushed the leaving row into the stuck-headers band, instead of jumping seven rows and jamming the next row at the top', () => {
  // Arrange
  // Drawer's page scrolled to the very foot (-225): Drawer sat at y 123 (above the 144px stuck headers); keeping 2453 leaves Drill-down menu in view at y 453
  const leavingTop = -225
  const rowTopBefore = 123
  const rowTopAfter = 453

  // Act
  const scrollTop = changePage(leavingTop, rowTopBefore, rowTopAfter, true)

  // Assert
  expect(scrollTop).toBe(2453)
})

test('scrolls the tree to the new page’s row once, in the middle of what the names leave, when that row is out of view after the rows were kept', () => {
  // Arrange
  const leavingTop = -150
  const rowTopBefore = 198
  const rowTopAfter = 4000

  // Act
  const scrollTop = changePage(leavingTop, rowTopBefore, rowTopAfter, true)

  // Assert
  // 2667 kept, then the middle of the space the names leave (144 to 800: 472) to the row's middle (4020): 3548 more
  expect(scrollTop).toBe(6215)
})

test('leaves the scroll Blume’s script gave the tree when the page that left had no tree on screen', () => {
  // Arrange
  const leavingTop = -150
  const rowTopBefore = 198
  const rowTopAfter = 453

  // Act
  const scrollTop = changePage(leavingTop, rowTopBefore, rowTopAfter, false)

  // Assert
  expect(scrollTop).toBe(2453)
})

// protects=no row of the tree shows the foot of its words under the stuck names (v1-dr-12, #526); fails_when=a row
// whose words the names' foot crosses is taken as whole; no_claim=where the names end, which the tree's CSS sets
test('says a row is cut when the foot of the stuck names crosses its words', () => {
  // Arrange
  const edge = 144
  const words = { top: 136, bottom: 156 }

  // Act
  const isCut = isCutByNames(words, edge)

  // Assert
  expect(isCut).toBe(true)
})

// protects=a row that the names hide whole, or that stands whole under them, stays as it is; fails_when=a row whose
// words lie wholly on one side of the names' foot is hidden or taken as cut; no_claim=how a row is hidden
test('says a row is not cut when its words lie wholly under the names, wholly below them, or meet their foot', () => {
  // Arrange
  const edge = 144

  // Act
  const cuts = [
    isCutByNames({ top: 72, bottom: 92 }, edge),
    isCutByNames({ top: 154, bottom: 174 }, edge),
    isCutByNames({ top: 144, bottom: 164 }, edge),
    isCutByNames({ top: 124, bottom: 144.4 }, edge),
  ]

  // Assert
  expect(cuts).toEqual([false, false, false, false])
})

/**
 * Builds the two copies of the tree as a page has them: the sidebar's, which nothing scrolls at a phone's width and
 * which carries a mark left from before, and the menu's, whose box scrolls under the stuck names of the Atlas and
 * Components (80px from the box's top at 200). Its three rows stand wholly under the names, across their foot and
 * whole below it; a row's words are its box less 10px above and below, as a row of the tree has them.
 *
 * @returns The box that scrolls the menu's tree, its three rows and the sidebar's row.
 */
function buildTreeCopies(): {
  scroller: HTMLElement
  hidden: HTMLElement
  crossed: HTMLElement
  whole: HTMLElement
  sidebarRow: HTMLElement
} {
  document.body.innerHTML = `<aside data-blume-nav-drawer><nav data-blume-nav-tree>
    <div><a class="blume-nav-link" href="/atlas" data-cut-by-names>Atlas</a></div>
    <div data-menu-tree style="overflow-y: auto">
      <details open><summary class="blume-nav-summary" style="position: sticky; top: 0"><span>Atlas</span></summary>
        <details open><summary class="blume-nav-summary" style="position: sticky; top: 40px"><span>Components</span></summary>
          <ul>
            <li><a class="blume-nav-link" href="/atlas/components/comment">Comment</a></li>
            <li><a class="blume-nav-link" href="/atlas/components/comparison-slider">Comparison slider</a></li>
            <li><a class="blume-nav-link" href="/atlas/components/comparison-table">Comparison table</a></li>
          </ul>
        </details>
      </details>
    </div></nav></aside>`
  const scroller = document.querySelector<HTMLElement>('[data-menu-tree]')
  const [sidebarRow, hidden, crossed, whole] = [
    ...document.querySelectorAll<HTMLElement>('a'),
  ]
  const [atlasName, areaName] = [...document.querySelectorAll('summary')]
  // A tree that did not build has nothing to measure
  if (
    !scroller ||
    !sidebarRow ||
    !hidden ||
    !crossed ||
    !whole ||
    !atlasName ||
    !areaName
  ) {
    throw new Error('The tree did not build')
  }
  Object.defineProperty(scroller, 'scrollHeight', { value: 9000 })
  Object.defineProperty(scroller, 'clientHeight', { value: 600 })
  placeBox(scroller, { top: 200, height: 600 })
  placeBox(atlasName, { top: 200, height: 40 })
  placeBox(areaName, { top: 240, height: 40 })
  placeBox(hidden, { top: 220, height: 40 })
  placeBox(crossed, { top: 262, height: 40 })
  placeBox(whole, { top: 304, height: 40 })
  // The words of a row, as a range over its text measures them: its box less the row's padding of 10px
  const measured = new WeakMap<Range, Node>()
  const select = vi
    .spyOn(Range.prototype, 'selectNodeContents')
    .mockImplementation(function (this: Range, node: Node): void {
      measured.set(this, node)
    })
  const measure = vi
    .spyOn(Range.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Range): DOMRect {
      const node = measured.get(this)
      const box =
        node instanceof Element ? node.getBoundingClientRect() : new DOMRect()
      return new DOMRect(box.x, box.y + 10, box.width, box.height - 20)
    })
  onTestFinished(() => {
    select.mockRestore()
    measure.mockRestore()
  })
  return { scroller, hidden, crossed, whole, sidebarRow }
}

// protects=no row of the tree is drawn cut through its words under the stuck names (v1-dr-12, #526); fails_when=the
// row across the names' foot is left drawn, a row wholly under or below them is marked, or a copy of the tree that
// nothing scrolls keeps a mark; no_claim=what the mark draws, which tests/site/page-tree.spec.ts reads in three engines
test('marks the row whose words the stuck names cut in two, and only it, as the tree is installed', () => {
  // Arrange
  const { hidden, crossed, whole, sidebarRow } = buildTreeCopies()

  // Act
  const uninstall = installTreeScroll(window)
  onTestFinished(uninstall)

  // Assert
  expect(
    [hidden, crossed, whole, sidebarRow].map((row) =>
      row.hasAttribute('data-cut-by-names'),
    ),
  ).toEqual([false, true, false, false])
})

// protects=a row the tree scrolls out from under the names is drawn again (v1-dr-12, #526); fails_when=a mark stays
// after the scroll that freed the row, or a scroll of the tree's box is not heard; no_claim=the browser's scroll itself
test('takes the mark off a row once a scroll of the tree has brought its words out from under the names', async () => {
  // Arrange
  const { scroller, crossed } = buildTreeCopies()
  const uninstall = installTreeScroll(window)
  onTestFinished(uninstall)

  // Act
  placeBox(crossed, { top: 280, height: 40 })
  scroller.dispatchEvent(new Event('scroll'))
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })

  // Assert
  expect(crossed.hasAttribute('data-cut-by-names')).toBe(false)
})
