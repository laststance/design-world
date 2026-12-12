// @vitest-environment happy-dom
import { afterEach, expect, onTestFinished, test } from 'vitest'

import {
  canLeaveAsParts,
  installLeavingParts,
  nameTheLeavingParts,
  partsInTheWindow,
} from './leaving-parts.ts'

afterEach(() => {
  document.body.replaceChildren()
})

/**
 * Lays an element out where the test says: happy-dom lays nothing out, so the element's one box is that rectangle.
 *
 * @param element - The element.
 * @param top - Its top, in px from the top of the window.
 * @param height - Its height in px.
 */
function placeAt(element: Element, top: number, height: number): void {
  element.getBoundingClientRect = () => new DOMRect(0, top, 1280, height)
}

/**
 * Builds the content column of a long index, as the Variants index stands with every tile shown in a window 720px
 * high: an opening above the window, then a grid of 400 tiles, 300px a row and four tiles to a row, scrolled so that the
 * rows from the 40th stand in the window.
 *
 * @returns The column and its grid.
 */
function longIndex(): {
  readonly column: HTMLElement
  readonly grid: HTMLElement
} {
  const column = document.createElement('div')
  column.id = 'blume-content'
  const opening = document.createElement('div')
  opening.textContent = 'Variants'
  const grid = document.createElement('ul')
  grid.style.display = 'grid'
  const rowTop = (index: number): number =>
    -12_000 + Math.floor(index / 4) * 300
  Array.from({ length: 400 }, (_, index) => {
    const tile = document.createElement('li')
    tile.dataset.tile = String(index)
    tile.textContent = `Tile ${String(index)}`
    placeAt(tile, rowTop(index), 280)
    grid.append(tile)
    return tile
  })
  column.append(opening, grid)
  placeAt(column, -12_400, 30_400)
  placeAt(opening, -12_400, 300)
  placeAt(grid, -12_000, 30_000)
  document.body.append(column)
  return { column, grid }
}

/** Lists the tiles among the given elements by their place in the grid. */
function tilesOf(elements: readonly Element[]): string[] {
  return elements.flatMap((element) =>
    element instanceof HTMLElement && element.dataset.tile !== undefined
      ? [element.dataset.tile]
      : [],
  )
}

// protects=the picture of a long page that leaves holds only what the window shows (#900: WebKit drew the whole column
// of the Variants index, 66 windows, and a press on a tile waited 600ms); fails_when=a box outside the window, or the
// whole grid, is a part; no_claim=the browser's picture, which the e2e reads
test('the parts of a long page in the window are the tiles of its rows in the window, and nothing above or below it', () => {
  // Arrange
  const { column } = longIndex()

  // Act
  const parts = partsInTheWindow(column, window)

  // Assert
  expect(tilesOf(parts)).toEqual([
    '160',
    '161',
    '162',
    '163',
    '164',
    '165',
    '166',
    '167',
    '168',
    '169',
    '170',
    '171',
  ])
  expect(parts).toHaveLength(12)
})

// protects=a box a browser cannot take a picture of in pieces is never cut into its parts (a box of columns, a table,
// words between boxes, a link a line can break); fails_when=such a box is split; no_claim=what the browser does with a
// named piece of a box of columns, which skips the whole move
test('a box leaves as its parts only where its children stand as boxes of their own, with no words or inline element between them', () => {
  // Arrange
  const grid = document.createElement('ul')
  grid.style.display = 'grid'
  grid.innerHTML = '<li>One</li><li>Two</li>'
  const columns = document.createElement('ul')
  columns.style.display = 'block'
  columns.style.columnCount = '3'
  columns.innerHTML = '<li>One</li><li>Two</li>'
  const paragraph = document.createElement('div')
  paragraph.style.display = 'block'
  paragraph.innerHTML = 'Words and <a href="/">a link</a>'
  const table = document.createElement('table')
  table.innerHTML = '<tbody><tr><td>One</td></tr></tbody>'
  document.body.append(grid, columns, paragraph, table)

  // Act
  const leaves = [grid, columns, paragraph, table].map((box) =>
    canLeaveAsParts(box, window),
  )

  // Assert
  expect(leaves).toEqual([true, false, false, false])
})

// protects=a page of a few windows leaves as one picture, as the site's move between pages always did (DESIGN.md, "Focus
// and motion"); fails_when=a short page is cut into parts, or a long one keeps the column's name; no_claim=the move's look
test('a column of a few windows keeps the name of theme.css, and a far taller one gives it up for the names of its parts in the window', () => {
  // Arrange
  const shortColumn = document.createElement('div')
  shortColumn.id = 'blume-content'
  placeAt(shortColumn, 0, 3 * window.innerHeight)
  document.body.append(shortColumn)
  const namedOnAShortPage = nameTheLeavingParts(document, window)
  shortColumn.remove()
  const { column } = longIndex()

  // Act
  const named = nameTheLeavingParts(document, window)

  // Assert
  expect(namedOnAShortPage).toEqual([])
  expect(column.style.getPropertyValue('view-transition-name')).toBe('none')
  expect(
    named
      .slice(1)
      .map((part) => [
        part.style.getPropertyValue('view-transition-name'),
        part.style.getPropertyValue('view-transition-class'),
      ])
      .slice(0, 2),
  ).toEqual([
    ['page-part-0', 'page-part'],
    ['page-part-1', 'page-part'],
  ])
  expect(named).toHaveLength(13)
})

// protects=a move that ends, or one called off after the names were given, leaves no named element in the page (a named
// element would be a layer of its own, and a name given twice skips the next move); fails_when=a name stays once the
// page is in place; no_claim=the router's own events, which the e2e drives
test('the names given as a long page leaves are gone once the next page is in place', () => {
  // Arrange
  const { column, grid } = longIndex()
  onTestFinished(installLeavingParts(window))
  document.dispatchEvent(new Event('astro:after-preparation'))
  const namedWhileLeaving = [column, ...grid.children].filter(
    (element) =>
      element instanceof HTMLElement &&
      element.style.getPropertyValue('view-transition-name') !== '',
  ).length

  // Act
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect(namedWhileLeaving).toBe(13)
  expect(
    [column, ...grid.children].filter(
      (element) =>
        element instanceof HTMLElement &&
        element.style.getPropertyValue('view-transition-name') !== '',
    ),
  ).toEqual([])
})
