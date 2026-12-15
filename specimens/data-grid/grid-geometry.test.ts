import { expect, test } from 'vitest'

import { COLUMNS, DEFAULT_WIDTHS_PX } from './columns.ts'
import {
  columnLayoutOf,
  columnLeft,
  hasMoreToTheRight,
  hasRoomToPin,
  indexesToDraw,
  pageSizeOf,
  pinnedLeft,
  pinnedWidthOf,
  rowWindow,
  scrollLeftToReveal,
  scrollTopToReveal,
  totalWidthOf,
} from './grid-geometry.ts'
import { initialGridState, shownColumns } from './grid-state.ts'

test('at the top of a 416 px scroller the window holds the first 13 rows: nine on screen and four of overscan', () => {
  // Arrange
  // Act
  const window = rowWindow(0, 416, 240)

  // Assert
  expect(window).toEqual({ start: 0, end: 13 })
})

test('scrolled down 1,000 px the window moves down with four rows of overscan on each side', () => {
  // Arrange
  // Act
  const window = rowWindow(1000, 416, 240)

  // Assert
  expect(window).toEqual({ start: 18, end: 36 })
})

test('the window never reaches past the last row, and holds nothing when there are no rows', () => {
  // Arrange
  // Act
  const bottom = rowWindow(10_000, 416, 240)
  const empty = rowWindow(0, 416, 0)

  // Assert
  expect(bottom).toEqual({ start: 223, end: 240 })
  expect(empty).toEqual({ start: 0, end: 0 })
})

test('the row that holds the focus is drawn even when the scroll has left it far outside the window', () => {
  // Arrange
  // Act
  const drawn = indexesToDraw({ start: 0, end: 3 }, [10, -1, 1])

  // Assert
  expect(drawn).toEqual([0, 1, 2, 10])
})

test('a scroll position that shows the row already is kept, and one that hides it moves just far enough', () => {
  // Arrange
  // Act
  const inView = scrollTopToReveal(3, 0, 416)
  const below = scrollTopToReveal(20, 0, 416)
  const above = scrollTopToReveal(2, 800, 416)

  // Assert
  expect(inView).toBe(0)
  expect(below).toBe(552)
  expect(above).toBe(88)
})

test('a column under the pinned ones scrolls into view beside them, a column past the right edge scrolls in from the right and stops clear of the edge fade, and a pinned column needs no scroll', () => {
  // Arrange
  const place = {
    width: 100,
    viewportWidth: 800,
    pinnedWidth: 268,
    contentWidth: 1226,
  }

  // Act
  const hidden = scrollLeftToReveal({
    ...place,
    left: 300,
    isPinned: false,
    scrollLeft: 200,
  })
  const farRight = scrollLeftToReveal({
    ...place,
    left: 1000,
    isPinned: false,
    scrollLeft: 0,
  })
  const visible = scrollLeftToReveal({
    ...place,
    left: 400,
    isPinned: false,
    scrollLeft: 0,
  })
  const pinned = scrollLeftToReveal({
    ...place,
    left: 48,
    isPinned: true,
    scrollLeft: 250,
  })

  // Assert
  expect(hidden).toBe(32)
  expect(farRight).toBe(340)
  expect(visible).toBe(0)
  expect(pinned).toBe(250)
})

test('a column whole on screen but under the fade at the right edge scrolls clear of it, and the last column stops at the end of the grid, where no fade is', () => {
  // Arrange
  const place = {
    width: 100,
    isPinned: false,
    viewportWidth: 800,
    pinnedWidth: 268,
    contentWidth: 1226,
  }

  // Act
  const underTheFade = scrollLeftToReveal({
    ...place,
    left: 680,
    scrollLeft: 0,
  })
  const lastColumn = scrollLeftToReveal({
    ...place,
    left: 1126,
    scrollLeft: 0,
  })
  const lastColumnAtTheEnd = scrollLeftToReveal({
    ...place,
    left: 1126,
    scrollLeft: 426,
  })

  // Assert
  expect(underTheFade).toBe(20)
  expect(lastColumn).toBe(426)
  expect(lastColumnAtTheEnd).toBe(426)
})

test('on a phone a column wider than the room between the pinned columns and the fade stops at the fade, its ring clear of it, with its start under the pinned columns', () => {
  // Arrange
  const place = {
    isPinned: false,
    viewportWidth: 356,
    pinnedWidth: 216,
    contentWidth: 1227,
  }

  // Act
  const code = scrollLeftToReveal({
    ...place,
    left: 216,
    width: 120,
    scrollLeft: 0,
  })
  const category = scrollLeftToReveal({
    ...place,
    left: 336,
    width: 150,
    scrollLeft: 0,
  })
  const categoryAlreadyAtTheFade = scrollLeftToReveal({
    ...place,
    left: 336,
    width: 150,
    scrollLeft: 170,
  })
  const codeBackFromCategory = scrollLeftToReveal({
    ...place,
    left: 216,
    width: 120,
    scrollLeft: 170,
  })

  // Assert
  expect(code).toBe(20)
  expect(category).toBe(170)
  expect(categoryAlreadyAtTheFade).toBe(170)
  expect(codeBackFromCategory).toBe(20)
})

test('the right edge says more columns lie past it until the grid is scrolled to its end, a fraction of a pixel short counting as the end', () => {
  // Arrange
  const widths = { clientWidth: 918, scrollWidth: 1226 }

  // Act
  const atRest = hasMoreToTheRight({ ...widths, scrollLeft: 0 })
  const halfWay = hasMoreToTheRight({ ...widths, scrollLeft: 150 })
  const atTheEnd = hasMoreToTheRight({ ...widths, scrollLeft: 308 })
  const nearlyAtTheEnd = hasMoreToTheRight({ ...widths, scrollLeft: 307.5 })
  const allColumnsFit = hasMoreToTheRight({
    scrollLeft: 0,
    clientWidth: 918,
    scrollWidth: 918,
  })

  // Assert
  expect(atRest).toBe(true)
  expect(halfWay).toBe(true)
  expect(atTheEnd).toBe(false)
  expect(nearlyAtTheEnd).toBe(false)
  expect(allColumnsFit).toBe(false)
})

test('a page is the rows of a screenful of the body, and at least one', () => {
  // Arrange
  // Act
  const tall = pageSizeOf(416)
  const tiny = pageSizeOf(60)

  // Assert
  expect(tall).toBe(8)
  expect(tiny).toBe(1)
})

test('a column starts after the selection column and the shown columns before it, and the rows are as wide as all of them together', () => {
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  const item = columnLeft(shown, DEFAULT_WIDTHS_PX, 'item')
  const sku = columnLeft(shown, DEFAULT_WIDTHS_PX, 'sku')
  const note = columnLeft(shown, DEFAULT_WIDTHS_PX, 'note')
  const total = totalWidthOf(shown, DEFAULT_WIDTHS_PX)

  // Assert
  expect(item).toBe(48)
  expect(sku).toBe(216)
  expect(note).toBe(966)
  expect(total).toBe(1206)
})

test('the selection column always sticks at the left edge, and the first shown column sticks beside it only while it is pinned', () => {
  // Arrange
  // Act
  const select = pinnedLeft('select', 'item', false)
  const pinned = pinnedLeft('item', 'item', true)
  const unpinned = pinnedLeft('item', 'item', false)
  const other = pinnedLeft('sku', 'item', true)
  const firstHidden = pinnedLeft('sku', 'sku', true)

  // Assert
  expect(select).toBe(0)
  expect(pinned).toBe(48)
  expect(unpinned).toBeNull()
  expect(other).toBeNull()
  expect(firstHidden).toBe(48)
})

test('the pinned columns together are as wide as the selection column, and the first column too while it is pinned', () => {
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  const pinned = pinnedWidthOf(shown, DEFAULT_WIDTHS_PX, true)
  const unpinned = pinnedWidthOf(shown, DEFAULT_WIDTHS_PX, false)
  const none = pinnedWidthOf([], DEFAULT_WIDTHS_PX, true)

  // Assert
  expect(pinned).toBe(216)
  expect(unpinned).toBe(48)
  expect(none).toBe(48)
})

test('at the widths the grid starts with, only a scroller of 456 px or more holds every other column whole beside a pinned first column and the fade', () => {
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  const stagePhone = hasRoomToPin(308, shown, DEFAULT_WIDTHS_PX)
  const phone = hasRoomToPin(356, shown, DEFAULT_WIDTHS_PX)
  const tabletFrame = hasRoomToPin(670, shown, DEFAULT_WIDTHS_PX)
  // The pinned 216px and the last column, Note, whole at the end of the grid: 456px
  const justEnough = hasRoomToPin(456, shown, DEFAULT_WIDTHS_PX)
  const onePixelShort = hasRoomToPin(455, shown, DEFAULT_WIDTHS_PX)
  const notMeasured = hasRoomToPin(null, shown, DEFAULT_WIDTHS_PX)

  // Assert
  expect(stagePhone).toBe(false)
  expect(phone).toBe(false)
  expect(tabletFrame).toBe(true)
  expect(justEnough).toBe(true)
  expect(onePixelShort).toBe(false)
  expect(notMeasured).toBe(true)
})

test('on a phone the grid keeps its first column pinned and narrows it and the columns that scroll until each stands whole beside it, clear of the fade', () => {
  // protects=#1021 (the first column scrolled away on a phone, against the entry's check 5) without undoing #783 (a cell the keys brought in lay half under Item)
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  const phone = columnLayoutOf(356, shown, {}, true)
  const stagePhone = columnLayoutOf(308, shown, {}, true)

  // Assert
  expect(phone.widths).toEqual({
    item: 118,
    sku: 120,
    category: 150,
    quantity: 120,
    price: 130,
    inStock: 120,
    shelf: 110,
    note: 190,
  })
  expect(phone.isFirstPinned).toBe(true)
  expect(stagePhone.widths).toEqual({
    item: 96,
    sku: 120,
    category: 124,
    quantity: 120,
    price: 124,
    inStock: 120,
    shelf: 110,
    note: 164,
  })
  expect(stagePhone.isFirstPinned).toBe(true)
})

test('a scroller that holds every column at its width draws the widths as they are, before it is measured too', () => {
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  const tabletFrame = columnLayoutOf(670, shown, {}, true)
  const notMeasured = columnLayoutOf(null, shown, {}, true)

  // Assert
  expect(tabletFrame.widths).toEqual({
    item: 168,
    sku: 120,
    category: 150,
    quantity: 120,
    price: 130,
    inStock: 120,
    shelf: 110,
    note: 240,
  })
  expect(tabletFrame.isFirstPinned).toBe(true)
  expect(notMeasured.widths).toEqual({
    item: 168,
    sku: 120,
    category: 150,
    quantity: 120,
    price: 130,
    inStock: 120,
    shelf: 110,
    note: 240,
  })
  expect(notMeasured.isFirstPinned).toBe(true)
})

test('a column the reader resized keeps the width the reader gave it and moves no other column, and one wider than the room beside the pinned first column lets the pin wait and names itself', () => {
  // Arrange
  const shown = COLUMNS

  // Act
  const narrowed = columnLayoutOf(356, shown, { category: 140 }, true)
  const widened = columnLayoutOf(356, shown, { category: 160 }, true)
  const firstResized = columnLayoutOf(356, shown, { item: 100 }, true)

  // Assert
  expect(narrowed.widths.item).toBe(118)
  expect(narrowed.widths.category).toBe(140)
  expect(narrowed.isFirstPinned).toBe(true)
  expect(widened.widths.item).toBe(118)
  expect(widened.widths.category).toBe(160)
  expect(widened.canPin).toBe(false)
  expect(widened.isFirstPinned).toBe(false)
  expect(widened.pinWait?.kind).toBe('column')
  expect(
    widened.pinWait?.kind === 'column' ? widened.pinWait.column.title : '',
  ).toBe('Category')
  expect(firstResized.widths.item).toBe(100)
  expect(firstResized.widths.category).toBe(150)
  expect(firstResized.widths.note).toBe(208)
  expect(firstResized.pinWait).toBeUndefined()
})

test('a first column the reader widened until it leaves no room for the narrowest column lets the pin wait and names itself, not a column that could never fit', () => {
  // protects=the code review of #1021: at 342 px an Item of 128 px left 92 px, and the sentence named Code
  // Arrange
  const shown = COLUMNS

  // Act
  const widened = columnLayoutOf(308, shown, { item: 128 }, true)
  const justEnough = columnLayoutOf(308, shown, { item: 124 }, true)

  // Assert
  expect(widened.pinWait?.kind).toBe('first')
  expect(
    widened.pinWait?.kind === 'first' ? widened.pinWait.column.title : '',
  ).toBe('Item')
  expect(widened.isFirstPinned).toBe(false)
  expect(justEnough.pinWait).toBeUndefined()
  expect(justEnough.widths.category).toBe(96)
  expect(justEnough.widths.note).toBe(136)
})

test('with only Item and one more column shown, Item narrows to leave the narrowest column its room, and the pin holds in the stage', () => {
  // protects=the code review of #1021: with Item and Category alone at 342 px Item stayed 168 px and the pin waited
  // Arrange
  const shown = COLUMNS.filter(
    (column) => column.id === 'item' || column.id === 'category',
  )

  // Act
  const stage = columnLayoutOf(308, shown, {}, true)

  // Assert
  expect(stage.widths.item).toBe(124)
  expect(stage.widths.category).toBe(136)
  expect(stage.isFirstPinned).toBe(true)
})

test('a column the reader narrows past the room it needs moves no other column: Item keeps its narrowed width while Note shrinks from 141 to 140 px', () => {
  // protects=the CLI review of #1047: with Item, Category at 96 px and Note shown at 356 px, Item went back from 118 to 168 px when Note reached 140 px, and Note's dragged edge jumped 49 px
  // Arrange
  const shown = COLUMNS.filter((column) =>
    ['item', 'category', 'note'].includes(column.id),
  )

  // Act
  const wider = columnLayoutOf(356, shown, { category: 96, note: 141 }, true)
  const narrower = columnLayoutOf(356, shown, { category: 96, note: 140 }, true)

  // Assert
  expect(wider.widths.item).toBe(118)
  expect(narrower.widths.item).toBe(118)
  expect(narrower.isFirstPinned).toBe(true)
})

test("a lone column that scrolls has the fade's room too, so Item and Category hold their pin at 279 px", () => {
  // protects=the CLI review of #1047: at 279 px Item and Category alone waited though Category, the last column, has no fade beside it
  // Arrange
  const shown = COLUMNS.filter(
    (column) => column.id === 'item' || column.id === 'category',
  )

  // Act
  const narrow = columnLayoutOf(279, shown, {}, true)

  // Assert
  expect(narrow.widths.item).toBe(96)
  expect(narrow.widths.category).toBe(135)
  expect(narrow.isFirstPinned).toBe(true)
})

test('a scroller too narrow for any column beside the narrowest first column says that the pin waits for a wider window', () => {
  // Arrange
  // Act
  const tooNarrow = columnLayoutOf(279, COLUMNS, {}, true)

  // Assert
  expect(tooNarrow.pinWait).toEqual({ kind: 'window' })
})

test('with Item hidden the next shown column is the one that stays pinned and narrows, and a single shown column needs no room', () => {
  // Arrange
  const withoutItem = COLUMNS.filter((column) => column.id !== 'item')
  const onlyNote = COLUMNS.filter((column) => column.id === 'note')

  // Act
  const codeFirst = columnLayoutOf(308, withoutItem, {}, true)
  const alone = columnLayoutOf(308, onlyNote, {}, true)

  // Assert
  expect(codeFirst.widths.sku).toBe(96)
  expect(codeFirst.widths.category).toBe(124)
  expect(codeFirst.isFirstPinned).toBe(true)
  expect(alone.widths.note).toBe(240)
  expect(alone.isFirstPinned).toBe(true)
})

test("with Note hidden the last shown column takes the fade's room too, and a pin turned off keeps the narrowed widths", () => {
  // Arrange
  const shown = COLUMNS.filter((column) => column.id !== 'note')

  // Act
  const pinned = columnLayoutOf(308, shown, {}, true)
  const unpinned = columnLayoutOf(308, shown, {}, false)

  // Assert
  expect(pinned.widths.item).toBe(96)
  expect(pinned.widths.category).toBe(124)
  expect(pinned.widths.shelf).toBe(110)
  expect(pinned.isFirstPinned).toBe(true)
  expect(unpinned.widths).toEqual(pinned.widths)
  expect(unpinned.canPin).toBe(true)
  expect(unpinned.isFirstPinned).toBe(false)
})

test('a scroller too narrow to hold the narrowest column beside a pinned first column of 96 px keeps the widths and lets the pin wait', () => {
  // Arrange
  const state = initialGridState()
  const shown = shownColumns(state)

  // Act
  // 48 + 96 + 40 leave 95 px beside the fade at 279 px, one short of the narrowest column
  const tooNarrow = columnLayoutOf(279, shown, {}, true)

  // Assert
  expect(tooNarrow.widths).toEqual({
    item: 168,
    sku: 120,
    category: 150,
    quantity: 120,
    price: 130,
    inStock: 120,
    shelf: 110,
    note: 240,
  })
  expect(tooNarrow.canPin).toBe(false)
  expect(tooNarrow.isFirstPinned).toBe(false)
})
