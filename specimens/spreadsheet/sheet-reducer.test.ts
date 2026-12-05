import { expect, test } from 'vitest'

import { displayOf } from './cell-value.ts'
import { editorKeyAction, gridKeyAction } from './sheet-keys.ts'
import { sheetReducer } from './sheet-reducer.ts'
import { initialSheetState, phaseOf, selectionOf } from './sheet-state.ts'
import type { KeyPress, SheetAction, SheetState } from './sheet-state.ts'
import { valueIn } from './sheet-values.ts'

/**
 * Makes a key press.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param modifiers - The modifier keys held down.
 * @returns The key press.
 */
function press(
  key: string,
  modifiers: Partial<Omit<KeyPress, 'key'>> = {},
): KeyPress {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    isComposing: false,
    ...modifiers,
  }
}

/**
 * Presses keys one after another as the specimen does: a key goes to the editor while a cell is being edited, to the
 * grid otherwise, and the action it finds is applied.
 *
 * @param presses - The key presses.
 * @param state - The state to start from.
 * @returns The state after the last key.
 */
function pressed(
  presses: readonly KeyPress[],
  state: SheetState = initialSheetState(),
): SheetState {
  return presses.reduce((current, next) => {
    const action =
      current.edit === null
        ? gridKeyAction(current, next)
        : editorKeyAction(current, next)
    return action === null ? current : sheetReducer(current, action)
  }, state)
}

/**
 * Applies actions one after another.
 *
 * @param actions - The actions.
 * @param state - The state to start from.
 * @returns The state after the last one.
 */
function applied(
  actions: readonly SheetAction[],
  state: SheetState = initialSheetState(),
): SheetState {
  return actions.reduce(sheetReducer, state)
}

/**
 * Types characters as a reader does: the first starts the edit on the grid and the rest go into the editor.
 *
 * @param text - The characters.
 * @param state - The state to start from.
 * @returns The state with the draft typed.
 */
function typed(text: string, state: SheetState): SheetState {
  return Array.from(text).reduce((current, character) => {
    // The first character begins the edit; the editor takes the others
    if (current.edit === null) {
      return pressed([press(character)], current)
    }
    return sheetReducer(current, {
      type: 'change-draft',
      draft: `${current.edit.draft}${character}`,
      origin: 'cell',
    })
  }, state)
}

/** Selects a cell by a click. */
function clicked(row: number, column: number): SheetAction {
  return { type: 'select', position: { row, column }, extend: false }
}

test('the arrow keys move the active cell one cell and stop at the edges of the sheet', () => {
  // Arrange
  const keys = [press('ArrowRight'), press('ArrowDown'), press('ArrowDown')]

  // Act
  const moved = pressed(keys)
  const atCorner = pressed([press('ArrowUp'), press('ArrowLeft')])

  // Assert
  expect(moved.active).toEqual({ row: 2, column: 1 })
  expect(atCorner.active).toEqual({ row: 0, column: 0 })
})

test('Home and End go to the ends of the row, and Control with them to the corners of the sheet', () => {
  // Arrange
  const start = applied([clicked(3, 2)])

  // Act
  const home = pressed([press('Home')], start).active
  const end = pressed([press('End')], start).active
  const sheetStart = pressed([press('Home', { ctrlKey: true })], start).active
  const sheetEnd = pressed([press('End', { metaKey: true })], start).active

  // Assert
  expect(home).toEqual({ row: 3, column: 0 })
  expect(end).toEqual({ row: 3, column: 5 })
  expect(sheetStart).toEqual({ row: 0, column: 0 })
  expect(sheetEnd).toEqual({ row: 11, column: 5 })
})

test('Page Down moves five rows down and Page Up five rows up, stopping at the edges', () => {
  // Arrange
  const keys = [press('PageDown'), press('PageDown'), press('PageDown')]

  // Act
  const down = pressed(keys)
  const up = pressed([press('PageUp')], down)

  // Assert
  expect(down.active).toEqual({ row: 11, column: 0 })
  expect(up.active).toEqual({ row: 6, column: 0 })
})

test('Shift with an arrow extends the selection from the active cell, which keeps the focus, and says the block in words', () => {
  // Arrange
  const keys = [
    press('ArrowRight', { shiftKey: true }),
    press('ArrowDown', { shiftKey: true }),
  ]

  // Act
  const state = pressed(keys)

  // Assert
  expect(selectionOf(state)).toEqual({
    start: { row: 0, column: 0 },
    end: { row: 1, column: 1 },
  })
  expect(state.active).toEqual({ row: 0, column: 0 })
  expect(state.message).toBe('Selected A1 to B2, 4 cells.')
  expect(phaseOf(state)).toBe('selected-range')
})

test('an arrow without Shift collapses a block to the cell it moves to', () => {
  // Arrange
  const block = pressed([
    press('ArrowRight', { shiftKey: true }),
    press('ArrowRight', { shiftKey: true }),
  ])

  // Act
  const state = pressed([press('ArrowDown')], block)

  // Assert
  expect(selectionOf(state)).toEqual({
    start: { row: 1, column: 0 },
    end: { row: 1, column: 0 },
  })
})

test('Control and A select every cell, Control and Space the column, Shift and Space the row', () => {
  // Arrange
  const start = applied([clicked(4, 2)])

  // Act
  const all = pressed([press('a', { ctrlKey: true })], start)
  const column = pressed([press(' ', { ctrlKey: true })], start)
  const row = pressed([press(' ', { shiftKey: true })], start)

  // Assert
  expect(selectionOf(all)).toEqual({
    start: { row: 0, column: 0 },
    end: { row: 11, column: 5 },
  })
  expect(selectionOf(column)).toEqual({
    start: { row: 0, column: 2 },
    end: { row: 11, column: 2 },
  })
  expect(selectionOf(row)).toEqual({
    start: { row: 4, column: 0 },
    end: { row: 4, column: 5 },
  })
})

test('Tab passes through the grid before any work, moves between cells once the reader has begun, and leaves at the last cell', () => {
  // Arrange
  const arrived = applied([{ type: 'focus' }])
  const working = pressed([press('ArrowRight')], arrived)
  const atLast = applied([clicked(11, 5)])

  // Act
  const firstTab = gridKeyAction(arrived, press('Tab'))
  const tabbed = pressed([press('Tab')], working)
  const lastTab = gridKeyAction(atLast, press('Tab'))
  const backTab = pressed([press('Tab', { shiftKey: true })], working)

  // Assert
  expect(firstTab).toBeNull()
  expect(tabbed.active).toEqual({ row: 0, column: 2 })
  expect(lastTab).toBeNull()
  expect(backTab.active).toEqual({ row: 0, column: 0 })
})

test('Tab at the end of a row goes to the first cell of the next row, and Shift and Tab at the start of a row to the end of the one above', () => {
  // Arrange
  const atRowEnd = applied([clicked(0, 5)])
  const atRowStart = applied([clicked(1, 0)])

  // Act
  const forward = pressed([press('Tab')], atRowEnd)
  const back = pressed([press('Tab', { shiftKey: true })], atRowStart)

  // Assert
  expect(forward.active).toEqual({ row: 1, column: 0 })
  expect(back.active).toEqual({ row: 0, column: 5 })
})

test('after a blur, Tab passes through the grid again', () => {
  // Arrange
  const working = applied([clicked(2, 2), { type: 'focus' }])

  // Act
  const left = applied([{ type: 'blur' }], working)

  // Assert
  expect(working.isTabMoving).toBe(true)
  expect(left.isTabMoving).toBe(false)
  expect(gridKeyAction(left, press('Tab'))).toBeNull()
})

test('Enter moves down and Shift and Enter up, stopping at the edge', () => {
  // Arrange
  const start = applied([clicked(1, 1)])

  // Act
  const down = pressed([press('Enter')], start)
  const up = pressed([press('Enter', { shiftKey: true })], start)
  const atBottom = pressed([press('Enter')], applied([clicked(11, 1)]))

  // Assert
  expect(down.active).toEqual({ row: 2, column: 1 })
  expect(up.active).toEqual({ row: 0, column: 1 })
  expect(atBottom.active).toEqual({ row: 11, column: 1 })
})

test('with a block selected, Tab walks its cells along the rows and Enter down the columns, round to the first at the end', () => {
  // Arrange
  const block = applied([
    clicked(1, 1),
    { type: 'select', position: { row: 2, column: 2 }, extend: true },
  ])

  // Act
  const afterOneTab = pressed([press('Tab')], block)
  const afterThreeTabs = pressed(
    [press('Tab'), press('Tab'), press('Tab')],
    block,
  )
  const afterFourTabs = pressed(
    [press('Tab'), press('Tab'), press('Tab'), press('Tab')],
    block,
  )
  const afterOneEnter = pressed([press('Enter')], block)

  // Assert
  expect(afterOneTab.active).toEqual({ row: 1, column: 2 })
  expect(afterThreeTabs.active).toEqual({ row: 2, column: 2 })
  expect(afterFourTabs.active).toEqual({ row: 1, column: 1 })
  expect(afterOneEnter.active).toEqual({ row: 2, column: 1 })
  expect(selectionOf(afterThreeTabs)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 2, column: 2 },
  })
})

test('a click selects a cell, a Shift click extends from the active cell, and dragging moves the far corner', () => {
  // Arrange
  const clickedCell = applied([clicked(1, 1)])

  // Act
  const extended = applied(
    [{ type: 'select', position: { row: 3, column: 3 }, extend: true }],
    clickedCell,
  )
  const dragged = applied([
    clicked(2, 1),
    { type: 'drag-to', position: { row: 2, column: 2 } },
    { type: 'drag-to', position: { row: 4, column: 3 } },
  ])

  // Assert
  expect(selectionOf(extended)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 3, column: 3 },
  })
  expect(selectionOf(dragged)).toEqual({
    start: { row: 2, column: 1 },
    end: { row: 4, column: 3 },
  })
  expect(dragged.active).toEqual({ row: 2, column: 1 })
})

test('with Select range on, a tap extends the selection from the active cell instead of moving it, and off again a tap selects one cell', () => {
  // Arrange
  const on = applied([clicked(1, 1), { type: 'set-range-mode', isOn: true }])

  // Act
  const extended = applied([clicked(3, 2)], on)
  const off = applied(
    [{ type: 'set-range-mode', isOn: false }, clicked(5, 5)],
    extended,
  )

  // Assert
  expect(on.message).toBe(
    'Select range is on. Tap a cell, or drag over cells, to extend the selection from the active cell.',
  )
  expect(selectionOf(extended)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 3, column: 2 },
  })
  expect(selectionOf(off)).toEqual({
    start: { row: 5, column: 5 },
    end: { row: 5, column: 5 },
  })
})

test('a block typed into the name box is selected, and text that is no cell is refused in words', () => {
  // Arrange
  const start = initialSheetState()

  // Act
  const went = applied([{ type: 'go-to', text: 'd5:b2' }], start)
  const refused = applied([{ type: 'go-to', text: 'Z99' }], went)

  // Assert
  expect(selectionOf(went)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 4, column: 3 },
  })
  expect(went.message).toBe('Went to B2:D5.')
  expect(refused.message).toBe(
    '"Z99" is not a cell of this sheet. Type a cell such as C5 or a block such as B2:D4.',
  )
  expect(selectionOf(refused)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 4, column: 3 },
  })
})

test('typing over a cell replaces its content, and Enter commits it, says what the cell holds and moves down', () => {
  // Arrange
  const onB2 = applied([clicked(1, 1)])

  // Act
  const typedOver = typed('900', onB2)
  const committed = pressed([press('Enter')], typedOver)

  // Assert
  expect(typedOver.edit).toEqual({ draft: '900', kind: 'type', origin: 'cell' })
  expect(phaseOf(typedOver)).toBe('editing')
  expect(committed.contents.B2).toBe('900')
  expect(committed.active).toEqual({ row: 2, column: 1 })
  expect(committed.edit).toBeNull()
  expect(committed.message).toBe(
    'B2 is now 900. 5 cells that depend on it were recalculated.',
  )
})

test('every cell that depends on the changed cell is recalculated and listed, through a block and through a chain', () => {
  // Arrange
  const onB2 = applied([clicked(1, 1)])

  // Act
  const committed = pressed([press('Enter')], typed('900', onB2))

  // Assert
  expect(committed.recalculated).toEqual(['E2', 'B6', 'E6', 'B7', 'E7'])
  expect(displayOf(valueIn(committed.sheet, { row: 1, column: 4 }))).toBe(
    '3,300',
  )
  expect(displayOf(valueIn(committed.sheet, { row: 5, column: 1 }))).toBe(
    '1,716',
  )
})

test('F2 edits the cell in place with what it holds, and the arrow keys then move the caret instead of finishing the edit', () => {
  // Arrange
  const onB2 = applied([clicked(1, 1)])

  // Act
  const editing = pressed([press('F2')], onB2)
  const afterArrow = pressed([press('ArrowDown')], editing)

  // Assert
  expect(editing.edit).toEqual({ draft: '1200', kind: 'edit', origin: 'cell' })
  expect(afterArrow.edit).toEqual({
    draft: '1200',
    kind: 'edit',
    origin: 'cell',
  })
  expect(afterArrow.active).toEqual({ row: 1, column: 1 })
})

test('after typing over a cell, an arrow key finishes the edit and moves, and F2 turns it into an edit in place', () => {
  // Arrange
  const typedOver = typed('77', applied([clicked(1, 1)]))

  // Act
  const moved = pressed([press('ArrowRight')], typedOver)
  const switched = pressed([press('F2'), press('ArrowRight')], typedOver)

  // Assert
  expect(moved.contents.B2).toBe('77')
  expect(moved.active).toEqual({ row: 1, column: 2 })
  expect(switched.edit?.kind).toBe('edit')
  expect(switched.contents.B2).toBe('1200')
})

test('Tab finishes an edit and moves right, and Shift and Tab moves left', () => {
  // Arrange
  const typedOver = typed('5', applied([clicked(1, 1)]))

  // Act
  const right = pressed([press('Tab')], typedOver)
  const left = pressed([press('Tab', { shiftKey: true })], typedOver)

  // Assert
  expect(right.active).toEqual({ row: 1, column: 2 })
  expect(left.active).toEqual({ row: 1, column: 0 })
  expect(right.contents.B2).toBe('5')
})

test('Escape drops an edit and the cell keeps what it held, and says so', () => {
  // Arrange
  const typedOver = typed('999', applied([clicked(1, 1)]))

  // Act
  const cancelled = pressed([press('Escape')], typedOver)
  const onEmpty = pressed(
    [press('x'), press('Escape')],
    applied([clicked(8, 5)]),
  )

  // Assert
  expect(cancelled.edit).toBeNull()
  expect(cancelled.contents.B2).toBe('1200')
  expect(cancelled.message).toBe('Editing cancelled. B2 keeps 1200.')
  expect(onEmpty.message).toBe('Editing cancelled. F9 stays empty.')
})

test('an edit that leaves the text as it was changes nothing and says nothing', () => {
  // Arrange
  const editing = pressed([press('F2')], applied([clicked(1, 1)]))

  // Act
  const committed = pressed([press('Enter')], editing)

  // Assert
  expect(committed.message).toBe('')
  expect(committed.recalculated).toEqual([])
  expect(committed.active).toEqual({ row: 2, column: 1 })
})

test('a value that starts with an equals sign is a formula: its cell shows the result and the sentence says both', () => {
  // Arrange
  const onB9 = applied([clicked(8, 1)])

  // Act
  const committed = pressed([press('Enter')], typed('=B6*2', onB9))

  // Assert
  expect(committed.contents.B9).toBe('=B6*2')
  expect(displayOf(valueIn(committed.sheet, { row: 8, column: 1 }))).toBe(
    '4,032',
  )
  expect(committed.message).toBe('B9 holds =B6*2 and shows 4,032.')
})

test('a wrong formula shows #ERROR! with the place it went wrong, and the phase is named a wrong formula', () => {
  // Arrange
  const onB9 = applied([clicked(8, 1)])

  // Act
  const committed = pressed(
    [press('Enter', { shiftKey: true })],
    typed('=B6*', onB9),
  )
  const backOnIt = applied([clicked(8, 1)], committed)

  // Assert
  expect(committed.message).toBe(
    'B9 holds =B6* and shows #ERROR!, Wrong formula. The formula ends too early.',
  )
  expect(phaseOf(backOnIt)).toBe('wrong-formula')
})

test('a formula that divides by zero, and one that names a function the sheet lacks, each say which mistake it is', () => {
  // Arrange
  const onB9 = applied([clicked(8, 1)])

  // Act
  const divided = pressed([press('Enter')], typed('=1/0', onB9))
  const unknown = pressed([press('Enter')], typed('=TOTAL(B2:B5)', onB9))

  // Assert
  expect(divided.message).toBe(
    'B9 holds =1/0 and shows #DIV/0!, Division by zero. The formula divides by zero.',
  )
  expect(unknown.message).toBe(
    'B9 holds =TOTAL(B2:B5) and shows #NAME?, Unknown name. The sheet has no function called TOTAL.',
  )
})

test('a formula that refers to itself shows #CIRCULAR! and the sentence names the loop, and the phase is a circular reference', () => {
  // Arrange
  const onB9 = applied([clicked(8, 1)])

  // Act
  const self = pressed([press('Enter')], typed('=B9', onB9))
  const onSelf = applied([clicked(8, 1)], self)

  // Assert
  expect(self.message).toBe(
    'B9 holds =B9 and shows #CIRCULAR!, Circular reference. The formula depends on its own result. The loop is B9 to B9.',
  )
  expect(phaseOf(onSelf)).toBe('circular-reference')
})

test('two cells that need each other both show #CIRCULAR!, and the sentence names the loop from the cell that was just edited', () => {
  // Arrange
  const withC9 = pressed(
    [press('Enter')],
    typed('=B9', applied([clicked(8, 2)])),
  )

  // Act
  const looped = pressed(
    [press('Enter')],
    typed('=C9+1', applied([clicked(8, 1)], withC9)),
  )

  // Assert
  expect(looped.message).toBe(
    'B9 holds =C9+1 and shows #CIRCULAR!, Circular reference. The formula depends on its own result. The loop is B9 to C9 to B9. 1 cell that depends on it was recalculated.',
  )
  expect(displayOf(valueIn(looped.sheet, { row: 8, column: 2 }))).toBe(
    '#CIRCULAR!',
  )
})

test('typing in the formula bar starts an edit of the active cell that the arrow keys do not finish, and Enter commits it', () => {
  // Arrange
  const onB2 = applied([clicked(1, 1)])

  // Act
  const typing = applied(
    [{ type: 'change-draft', draft: '=B3+1', origin: 'bar' }],
    onB2,
  )
  const afterArrow = pressed([press('ArrowLeft')], typing)
  const committed = pressed([press('Enter')], typing)

  // Assert
  expect(typing.edit).toEqual({ draft: '=B3+1', kind: 'edit', origin: 'bar' })
  expect(afterArrow.edit?.draft).toBe('=B3+1')
  expect(committed.contents.B2).toBe('=B3+1')
  expect(committed.message).toBe(
    'B2 holds =B3+1 and shows 421. 5 cells that depend on it were recalculated.',
  )
})

test('clicking another cell while editing commits the edit first', () => {
  // Arrange
  const typedOver = typed('42', applied([clicked(1, 1)]))

  // Act
  const state = applied([clicked(3, 3)], typedOver)

  // Assert
  expect(state.contents.B2).toBe('42')
  expect(state.edit).toBeNull()
  expect(state.active).toEqual({ row: 3, column: 3 })
})

test('Delete clears every selected cell and says which block, and the cells that depend on them are recalculated', () => {
  // Arrange
  const block = applied([
    clicked(1, 1),
    { type: 'select', position: { row: 1, column: 3 }, extend: true },
  ])

  // Act
  const cleared = pressed([press('Delete')], block)

  // Assert
  expect(cleared.contents.B2).toBeUndefined()
  expect(cleared.contents.D2).toBeUndefined()
  expect(displayOf(valueIn(cleared.sheet, { row: 1, column: 4 }))).toBe('0')
  expect(cleared.message).toBe(
    'Cleared B2:D2. 9 cells that depend on it were recalculated.',
  )
})

test('copying a block records it, marks it, and says its shape; Escape takes the mark off and collapses the block', () => {
  // Arrange
  const block = applied([
    clicked(1, 1),
    { type: 'select', position: { row: 2, column: 2 }, extend: true },
  ])

  // Act
  const copied = applied(
    [{ type: 'copy', text: '1200\t1200\n420\t388' }],
    block,
  )
  const escaped = pressed([press('Escape')], copied)

  // Assert
  expect(copied.isCopyMarked).toBe(true)
  expect(copied.message).toBe('Copied B2:C3: 2 rows by 2 columns.')
  expect(escaped.isCopyMarked).toBe(false)
  expect(selectionOf(escaped)).toEqual({
    start: { row: 1, column: 1 },
    end: { row: 1, column: 1 },
  })
})

test('Escape with nothing to put away is left to the stage, which leaves the specimen', () => {
  // Arrange
  const idle = applied([clicked(1, 1)])

  // Act
  const action = gridKeyAction(idle, press('Escape'))

  // Assert
  expect(action).toBeNull()
})

test('pasting a copied block puts its cells where the selection starts, moves each formula by as far as it moved, and says what it did', () => {
  // Arrange
  const copied = applied([
    { type: 'go-to', text: 'E2:E3' },
    { type: 'copy', text: '3600\n1259' },
    clicked(8, 4),
  ])

  // Act
  const pasted = applied([{ type: 'paste', text: '3600\n1259' }], copied)

  // Assert
  expect(pasted.contents.E9).toBe('=SUM(B9:D9)')
  expect(pasted.contents.E10).toBe('=SUM(B10:D10)')
  expect(pasted.message).toBe('Pasted 2 rows by 1 column at E9:E10.')
  expect(selectionOf(pasted)).toEqual({
    start: { row: 8, column: 4 },
    end: { row: 9, column: 4 },
  })
  expect(pasted.pasted).toEqual({
    start: { row: 8, column: 4 },
    end: { row: 9, column: 4 },
  })
  expect(phaseOf(pasted)).toBe('after-paste')
})

test('tab-separated text from elsewhere fills a block of cells from the selected cell, numbers and formulas as typed', () => {
  // Arrange
  const onB9 = applied([clicked(8, 1)])
  const text = 'Gym\t45\t=B9*2\r\nBooks\t30\t=B10*2\r\n'

  // Act
  const pasted = applied([{ type: 'paste', text }], onB9)

  // Assert
  expect(pasted.contents).toMatchObject({
    B9: 'Gym',
    C9: '45',
    D9: '=B9*2',
    B10: 'Books',
    C10: '30',
    D10: '=B10*2',
  })
  expect(pasted.message).toBe('Pasted 2 rows by 3 columns at B9:D10.')
  expect(displayOf(valueIn(pasted.sheet, { row: 8, column: 3 }))).toBe(
    '#VALUE!',
  )
})

test('a single value pasted over a selected block fills every cell of the block', () => {
  // Arrange
  const block = applied([{ type: 'go-to', text: 'B9:C10' }])

  // Act
  const pasted = applied([{ type: 'paste', text: '7' }], block)

  // Assert
  expect(pasted.contents).toMatchObject({
    B9: '7',
    C9: '7',
    B10: '7',
    C10: '7',
  })
  expect(pasted.message).toBe('Pasted 2 rows by 2 columns at B9:C10.')
})

test('a paste that does not fit the sheet is cut off at its edge and says that cells were left out', () => {
  // Arrange
  const nearTheCorner = applied([clicked(11, 5)])

  // Act
  const pasted = applied([{ type: 'paste', text: 'a\tb\nc\td' }], nearTheCorner)

  // Assert
  expect(pasted.contents.F12).toBe('a')
  expect(pasted.message).toBe(
    'Pasted 1 row by 1 column at F12. Cells past the edge of the sheet were left out.',
  )
})

test('a paste of nothing changes no cell and says the clipboard holds no text', () => {
  // Arrange
  const start = applied([clicked(8, 1)])

  // Act
  const pasted = applied([{ type: 'paste', text: '' }], start)

  // Assert
  expect(pasted.contents).toEqual(start.contents)
  expect(pasted.pasted).toBeNull()
  expect(pasted.message).toBe(
    'Nothing was pasted. The clipboard holds no text.',
  )
})

test('cutting a block copies it and empties it', () => {
  // Arrange
  const onB2 = applied([clicked(1, 1)])

  // Act
  const cut = applied([{ type: 'cut', text: '1200' }], onB2)

  // Assert
  expect(cut.contents.B2).toBeUndefined()
  expect(cut.isCopyMarked).toBe(true)
  expect(cut.message).toBe(
    'Cut B2. 5 cells that depend on it were recalculated.',
  )
})

test('the paste and recalculation marks stay until the reader moves, and the next move takes them off', () => {
  // Arrange
  const pasted = applied([
    { type: 'focus' },
    clicked(8, 1),
    { type: 'paste', text: '1\t2' },
  ])

  // Act
  const moved = pressed([press('ArrowDown')], pasted)

  // Assert
  expect(pasted.pasted).not.toBeNull()
  expect(moved.pasted).toBeNull()
  expect(moved.recalculated).toEqual([])
  expect(phaseOf(moved)).toBe('selected-cell')
})

test('the phase is idle before the focus arrives, a selected cell with it, a formula on a formula cell, and editing while typing', () => {
  // Arrange
  const start = initialSheetState()

  // Act
  const phases = [
    phaseOf(start),
    phaseOf(applied([{ type: 'focus' }], start)),
    phaseOf(applied([{ type: 'focus' }, clicked(1, 4)], start)),
    phaseOf(typed('1', applied([{ type: 'focus' }], start))),
  ]

  // Assert
  expect(phases).toEqual(['idle', 'selected-cell', 'formula', 'editing'])
})

test('starting a block at a cell makes that cell the whole selection, even while Select range is on, and a drag then extends it', () => {
  // Arrange
  const rangeMode = applied([
    clicked(1, 1),
    { type: 'set-range-mode', isOn: true },
  ])

  // Act
  const started = applied(
    [{ type: 'start-block', position: { row: 4, column: 0 } }],
    rangeMode,
  )
  const dragged = applied(
    [{ type: 'drag-to', position: { row: 6, column: 2 } }],
    started,
  )

  // Assert
  expect(selectionOf(started)).toEqual({
    start: { row: 4, column: 0 },
    end: { row: 4, column: 0 },
  })
  expect(selectionOf(dragged)).toEqual({
    start: { row: 4, column: 0 },
    end: { row: 6, column: 2 },
  })
})

test('cancelling or switching the kind of an edit when none is in hand changes nothing', () => {
  // Arrange
  const start = applied([clicked(1, 1)])

  // Act
  const cancelled = applied([{ type: 'cancel' }], start)
  const toggled = applied([{ type: 'toggle-edit-kind' }], start)

  // Assert
  expect(cancelled).toEqual(start)
  expect(toggled).toEqual(start)
})

test('a second begin of an edit leaves the edit in hand as it is', () => {
  // Arrange
  const typedOver = typed('12', applied([clicked(1, 1)]))

  // Act
  const again = applied(
    [{ type: 'begin-edit', kind: 'edit', initial: null }],
    typedOver,
  )

  // Assert
  expect(again.edit).toEqual({ draft: '12', kind: 'type', origin: 'cell' })
})

test('the live region says Select range is off again when it is turned off', () => {
  // Arrange
  const on = applied([{ type: 'set-range-mode', isOn: true }])

  // Act
  const off = applied([{ type: 'set-range-mode', isOn: false }], on)

  // Assert
  expect(off.isRangeMode).toBe(false)
  expect(off.message).toBe('Select range is off. A tap selects one cell again.')
})
