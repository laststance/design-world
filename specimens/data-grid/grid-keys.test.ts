import { expect, test } from 'vitest'

import {
  focusCell,
  isKeyHandled,
  isRepeatToIgnore,
  pressKey,
} from './grid-keys.ts'
import type { KeyPress } from './grid-keys.ts'
import { toggleRow } from './grid-selection.ts'
import { initialGridState } from './grid-state.ts'
import type { CellAddress, GridState } from './grid-state.ts'

/**
 * Makes a key press with no modifier unless the test gives one.
 *
 * @param key - The `KeyboardEvent.key`.
 * @param modifiers - The modifiers held.
 * @returns The press.
 */
function press(key: string, modifiers: Partial<KeyPress> = {}): KeyPress {
  return { key, shiftKey: false, modKey: false, altKey: false, ...modifiers }
}

/**
 * Makes the first state with the focus on a cell.
 *
 * @param address - The cell.
 * @returns The state.
 */
function focusedOn(address: CellAddress): GridState {
  return { ...initialGridState(), focus: address }
}

test('the arrow keys move the focus one cell, from the header down into the records and across the columns', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const down = pressKey(state, press('ArrowDown'), 8)
  const right = pressKey(down, press('ArrowRight'), 8)
  const downAgain = pressKey(right, press('ArrowDown'), 8)
  const left = pressKey(downAgain, press('ArrowLeft'), 8)
  const up = pressKey(left, press('ArrowUp'), 8)

  // Assert
  expect(down.focus).toEqual({ rowId: 'PT-0001', columnId: 'select' })
  expect(right.focus).toEqual({ rowId: 'PT-0001', columnId: 'item' })
  expect(downAgain.focus).toEqual({ rowId: 'PT-0002', columnId: 'item' })
  expect(left.focus).toEqual({ rowId: 'PT-0002', columnId: 'select' })
  expect(up.focus).toEqual({ rowId: 'PT-0001', columnId: 'select' })
})

test('the focus stops at the edges of the grid and never wraps to the other side', () => {
  // Arrange
  const topLeft = initialGridState()
  const bottomRight = focusedOn({ rowId: 'PT-0240', columnId: 'note' })

  // Act
  const up = pressKey(topLeft, press('ArrowUp'), 8)
  const left = pressKey(topLeft, press('ArrowLeft'), 8)
  const down = pressKey(bottomRight, press('ArrowDown'), 8)
  const right = pressKey(bottomRight, press('ArrowRight'), 8)

  // Assert
  expect(up.focus).toEqual({ rowId: null, columnId: 'select' })
  expect(left.focus).toEqual({ rowId: null, columnId: 'select' })
  expect(down.focus).toEqual({ rowId: 'PT-0240', columnId: 'note' })
  expect(right.focus).toEqual({ rowId: 'PT-0240', columnId: 'note' })
})

test('Home and End go to the first and the last cell of the row, and Control with them to the first and the last cell of the grid', () => {
  // Arrange
  const middle = focusedOn({ rowId: 'PT-0010', columnId: 'price' })

  // Act
  const home = pressKey(middle, press('Home'), 8)
  const end = pressKey(middle, press('End'), 8)
  const first = pressKey(middle, press('Home', { modKey: true }), 8)
  const last = pressKey(middle, press('End', { modKey: true }), 8)

  // Assert
  expect(home.focus).toEqual({ rowId: 'PT-0010', columnId: 'select' })
  expect(end.focus).toEqual({ rowId: 'PT-0010', columnId: 'note' })
  expect(first.focus).toEqual({ rowId: null, columnId: 'select' })
  expect(last.focus).toEqual({ rowId: 'PT-0240', columnId: 'note' })
})

test('Page Down and Page Up jump a page of rows in the same column and stop at the first and the last row', () => {
  // Arrange
  const start = focusedOn({ rowId: 'PT-0001', columnId: 'quantity' })

  // Act
  const down = pressKey(start, press('PageDown'), 8)
  const downTwice = pressKey(down, press('PageDown'), 8)
  const up = pressKey(downTwice, press('PageUp'), 8)
  const top = pressKey(start, press('PageUp'), 20)
  const bottom = pressKey(
    focusedOn({ rowId: 'PT-0238', columnId: 'quantity' }),
    press('PageDown'),
    8,
  )

  // Assert
  expect(down.focus).toEqual({ rowId: 'PT-0009', columnId: 'quantity' })
  expect(downTwice.focus).toEqual({ rowId: 'PT-0017', columnId: 'quantity' })
  expect(up.focus).toEqual({ rowId: 'PT-0009', columnId: 'quantity' })
  expect(top.focus).toEqual({ rowId: null, columnId: 'quantity' })
  expect(bottom.focus).toEqual({ rowId: 'PT-0240', columnId: 'quantity' })
})

test('the arrow keys skip a hidden column', () => {
  // Arrange
  const state = {
    ...focusedOn({ rowId: 'PT-0001', columnId: 'item' }),
    hidden: ['sku'] as const,
  }

  // Act
  const right = pressKey(state, press('ArrowRight'), 8)

  // Assert
  expect(right.focus).toEqual({ rowId: 'PT-0001', columnId: 'category' })
})

test('the focus moves while the records are shown by a filter that hides all of them, and stays on the header', () => {
  // Arrange
  const state = { ...initialGridState(), filter: 'zzz', order: [] }

  // Act
  const down = pressKey(state, press('ArrowDown'), 8)

  // Assert
  expect(down.focus).toEqual({ rowId: null, columnId: 'select' })
})

test('Enter and F2 on a cell open its editor, and Enter on the code cell says it is read-only', () => {
  // Arrange
  const quantity = focusedOn({ rowId: 'PT-0001', columnId: 'quantity' })
  const code = focusedOn({ rowId: 'PT-0001', columnId: 'sku' })

  // Act
  const enter = pressKey(quantity, press('Enter'), 8)
  const f2 = pressKey(quantity, press('F2'), 8)
  const readOnly = pressKey(code, press('Enter'), 8)

  // Assert
  expect(enter.editing?.columnId).toBe('quantity')
  expect(f2.editing?.draft).toBe('17')
  expect(readOnly.editing).toBeNull()
  expect(readOnly.message).toBe('Code is read-only.')
})

test('a character typed on a text or number cell opens its editor with that character, and on a choice or a check box it does nothing', () => {
  // Arrange
  const item = focusedOn({ rowId: 'PT-0001', columnId: 'item' })
  const category = focusedOn({ rowId: 'PT-0001', columnId: 'category' })

  // Act
  const typed = pressKey(item, press('z'), 8)
  const onChoice = pressKey(category, press('z'), 8)

  // Assert
  expect(typed.editing?.draft).toBe('z')
  expect(onChoice.editing).toBeNull()
})

test('Space on the In stock cell turns its check box over and on any other data cell does nothing', () => {
  // Arrange
  const stock = focusedOn({ rowId: 'PT-0001', columnId: 'inStock' })
  const item = focusedOn({ rowId: 'PT-0001', columnId: 'item' })

  // Act
  const turned = pressKey(stock, press(' '), 8)
  const nothing = pressKey(item, press(' '), 8)

  // Assert
  expect(turned.byId.get('PT-0001')?.inStock).toBe(false)
  expect(nothing.editing).toBeNull()
  expect(nothing.selected.size).toBe(0)
})

test('Space and Enter on the selection cell select the row, and Shift and Space select it from any cell', () => {
  // Arrange
  const box = focusedOn({ rowId: 'PT-0002', columnId: 'select' })
  const price = focusedOn({ rowId: 'PT-0003', columnId: 'price' })

  // Act
  const space = pressKey(box, press(' '), 8)
  const enter = pressKey(box, press('Enter'), 8)
  const shiftSpace = pressKey(price, press(' ', { shiftKey: true }), 8)
  const other = pressKey(box, press('x'), 8)

  // Assert
  expect([...space.selected]).toEqual(['PT-0002'])
  expect([...enter.selected]).toEqual(['PT-0002'])
  expect([...shiftSpace.selected]).toEqual(['PT-0003'])
  expect(other.selected.size).toBe(0)
})

test('Shift and the Down arrow select the rows the focus passes over, from the row chosen last', () => {
  // Arrange
  const start = toggleRow(
    focusedOn({ rowId: 'PT-0002', columnId: 'item' }),
    'PT-0002',
  )

  // Act
  const once = pressKey(start, press('ArrowDown', { shiftKey: true }), 8)
  const twice = pressKey(once, press('ArrowDown', { shiftKey: true }), 8)

  // Assert
  expect([...twice.selected]).toEqual(['PT-0002', 'PT-0003', 'PT-0004'])
  expect(twice.focus).toEqual({ rowId: 'PT-0004', columnId: 'item' })
})

test('Shift and the Down arrow from the header only move the focus, and select nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = pressKey(state, press('ArrowDown', { shiftKey: true }), 8)

  // Assert
  expect(next.focus).toEqual({ rowId: 'PT-0001', columnId: 'select' })
  expect(next.selected.size).toBe(0)
})

test('Control or Command with A selects every row shown, from any cell', () => {
  // Arrange
  const state = focusedOn({ rowId: 'PT-0004', columnId: 'shelf' })

  // Act
  const next = pressKey(state, press('a', { modKey: true }), 8)

  // Assert
  expect(next.selected.size).toBe(240)
})

test('Enter and Space on a sortable header sort its column, on the selection header select every row, and other keys do nothing', () => {
  // Arrange
  const item = focusedOn({ rowId: null, columnId: 'item' })
  const box = focusedOn({ rowId: null, columnId: 'select' })

  // Act
  const sorted = pressKey(item, press('Enter'), 8)
  const sortedDescending = pressKey(sorted, press(' '), 8)
  const all = pressKey(box, press(' '), 8)
  const cleared = pressKey(all, press('Enter'), 8)
  const other = pressKey(item, press('x'), 8)

  // Assert
  expect(sorted.sort).toEqual({ columnId: 'item', direction: 'ascending' })
  expect(sortedDescending.sort).toEqual({
    columnId: 'item',
    direction: 'descending',
  })
  expect(all.selected.size).toBe(240)
  expect(cleared.selected.size).toBe(0)
  expect(other).toBe(item)
})

test('Shift and the side arrows on a header resize its column by 16 pixels, and do nothing on the selection header', () => {
  // Arrange
  const item = focusedOn({ rowId: null, columnId: 'item' })
  const box = focusedOn({ rowId: null, columnId: 'select' })

  // Act
  const wider = pressKey(item, press('ArrowRight', { shiftKey: true }), 8)
  const narrower = pressKey(item, press('ArrowLeft', { shiftKey: true }), 8)
  const notResized = pressKey(box, press('ArrowRight', { shiftKey: true }), 8)

  // Assert
  expect(wider.readerWidths.item).toBe(184)
  expect(narrower.readerWidths.item).toBe(152)
  expect(notResized.readerWidths.item).toBeUndefined()
  expect(notResized.focus).toEqual({ rowId: null, columnId: 'item' })
})

test('on a phone Shift and a side arrow resize a narrowed column from the width the grid draws it at, and say that width', () => {
  // Arrange
  // In the stage's phone window of 308 px of scroller the grid draws Category at 124 px, though it starts at 150
  const category = focusedOn({ rowId: null, columnId: 'category' })

  // Act
  const narrower = pressKey(
    category,
    press('ArrowLeft', { shiftKey: true }),
    8,
    308,
  )
  const wider = pressKey(
    category,
    press('ArrowRight', { shiftKey: true }),
    8,
    308,
  )

  // Assert
  expect(narrower.readerWidths.category).toBe(108)
  expect(narrower.message).toBe('Category column is 108 px wide.')
  expect(wider.readerWidths.category).toBe(140)
})

test('the grid takes no key while the records are loading', () => {
  // Arrange
  const state = { ...initialGridState(), isLoading: true }

  // Act
  const next = pressKey(state, press('ArrowDown'), 8)

  // Assert
  expect(next).toBe(state)
})

test('a focus event moves the Tab stop to the cell, and a focus on the cell that has it changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const moved = focusCell(state, { rowId: 'PT-0005', columnId: 'shelf' })
  const same = focusCell(moved, { rowId: 'PT-0005', columnId: 'shelf' })

  // Assert
  expect(moved.focus).toEqual({ rowId: 'PT-0005', columnId: 'shelf' })
  expect(same).toBe(moved)
})

test('the grid takes its own keys and a character typed on a cell that takes one, and leaves Tab, Escape and the shortcuts of the browser alone', () => {
  // Arrange
  const text = focusedOn({ rowId: 'PT-0001', columnId: 'item' })
  const header = initialGridState()
  const readOnly = focusedOn({ rowId: 'PT-0001', columnId: 'sku' })

  // Act
  const keys = [
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
    'PageUp',
    'PageDown',
    'Enter',
    'F2',
    ' ',
  ].map((key) => isKeyHandled(header, press(key)))
  const typed = isKeyHandled(text, press('q'))
  const typedOnHeader = isKeyHandled(header, press('q'))
  const typedOnCode = isKeyHandled(readOnly, press('q'))
  const select = isKeyHandled(text, press('a', { modKey: true }))
  const copy = isKeyHandled(text, press('c', { modKey: true }))
  const tab = isKeyHandled(text, press('Tab'))
  const escape = isKeyHandled(text, press('Escape'))

  // Assert
  expect(keys.every(Boolean)).toBe(true)
  expect(typed).toBe(true)
  expect(typedOnHeader).toBe(false)
  expect(typedOnCode).toBe(false)
  expect(select).toBe(true)
  expect(copy).toBe(false)
  expect(tab).toBe(false)
  expect(escape).toBe(false)
})

test('a held key keeps moving the focus, while a held Enter, Space or F2 acts once', () => {
  // Arrange
  // Act
  const arrow = isRepeatToIgnore('ArrowDown')
  const pageDown = isRepeatToIgnore('PageDown')
  const enter = isRepeatToIgnore('Enter')
  const space = isRepeatToIgnore(' ')

  // Assert
  expect(arrow).toBe(false)
  expect(pageDown).toBe(false)
  expect(enter).toBe(true)
  expect(space).toBe(true)
})
