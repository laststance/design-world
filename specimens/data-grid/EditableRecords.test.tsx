// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import EditableRecords from './EditableRecords.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/** The width of the grid's scroller in px: happy-dom lays nothing out, so the test says how wide a window it draws in. */
let gridWidthPx = 800

beforeEach(() => {
  gridWidthPx = 800
  // happy-dom lays nothing out: the grid's scroller is as wide as the test says, every other box 0px
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement): number {
      return this.getAttribute('role') === 'grid' ? gridWidthPx : 0
    },
  })
  // happy-dom does not implement pointer capture
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(Element.prototype, 'releasePointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/**
 * Draws the grid and waits until it is on the page.
 *
 * @returns Nothing: the grid is in `container`.
 */
async function drawGrid(): Promise<void> {
  await act(async () => {
    root.render(<EditableRecords />)
  })
}

/**
 * Finds a cell of a record by its record's id and its column's id.
 *
 * @param rowId - The record's id, or `null` for the header.
 * @param columnId - The column's id.
 * @returns The cell.
 * @throws When the page draws no such cell.
 */
function cell(rowId: string | null, columnId: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('[data-cell]'),
  ).find(
    (candidate) =>
      candidate.dataset.columnId === columnId &&
      (candidate.dataset.rowId ?? null) === rowId,
  )
  // A cell the page does not draw is a mistake of the test
  if (found === undefined) {
    throw new Error(`The grid draws no cell ${String(rowId)}/${columnId}.`)
  }
  return found
}

/**
 * Names the cell that is the grid's Tab stop as `record/column`.
 *
 * @returns The name, with `header` for the header row.
 */
function tabStop(): string {
  const stops = container.querySelectorAll<HTMLElement>(
    '[data-cell][tabindex="0"]',
  )
  const [only] = stops
  return stops.length === 1 && only !== undefined
    ? `${only.dataset.rowId ?? 'header'}/${only.dataset.columnId ?? ''}`
    : `${String(stops.length)} stops`
}

/**
 * Presses a key on an element, the way a keyboard does: a key down that bubbles.
 *
 * @param target - The element that has the focus.
 * @param key - The `KeyboardEvent.key`.
 * @param modifiers - The modifiers held.
 */
async function press(
  target: HTMLElement,
  key: string,
  modifiers: KeyboardEventInit = {},
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...modifiers,
      }),
    )
  })
}

/**
 * Types a text into a field, the way a keyboard does: the field's value and an input event that bubbles.
 *
 * @param field - The field.
 * @param text - The whole text the field holds afterwards.
 */
async function typeInto(field: HTMLInputElement, text: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the name of the grid's state.
 *
 * @returns The state's name.
 */
function phaseName(): string {
  return container.querySelector('[data-grid-phase]')?.textContent ?? ''
}

/**
 * Presses a control with a click that bubbles.
 *
 * @param element - The control.
 * @param modifiers - The modifiers held.
 */
async function click(
  element: HTMLElement,
  modifiers: MouseEventInit = {},
): Promise<void> {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ...modifiers,
      }),
    )
  })
}

/**
 * Finds a button by its words.
 *
 * @param name - The button's text.
 * @returns The button.
 * @throws When no button has the text.
 */
function button(name: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith(name),
  )
  // A button the page does not draw is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page draws no button ${name}.`)
  }
  return found
}

test('the grid draws its header and the first records with their places among 241 rows, and one cell is the Tab stop', async () => {
  // Arrange
  // Act
  await drawGrid()

  // Assert
  const grid = container.querySelector('[role="grid"]')
  expect(grid?.getAttribute('aria-rowcount')).toBe('241')
  expect(grid?.getAttribute('aria-colcount')).toBe('9')
  expect(cell(null, 'item').getAttribute('aria-sort')).toBe('none')
  expect(cell('PT-0001', 'item').textContent).toBe('Brass hinge')
  expect(
    container
      .querySelector('[role="row"][data-row-id="PT-0001"]')
      ?.getAttribute('aria-rowindex'),
  ).toBe('2')
  expect(tabStop()).toBe('header/select')
  expect(phaseName()).toBe('Idle')
})

test('only the rows near the top are drawn, not all 240, so that the grid stays light', async () => {
  // Arrange
  // Act
  await drawGrid()

  // Assert
  const rows = container.querySelectorAll('[role="row"][data-row-id]')
  expect(rows.length).toBeGreaterThan(3)
  expect(rows.length).toBeLessThan(30)
})

test('a focus on a cell makes it the one Tab stop', async () => {
  // Arrange
  await drawGrid()

  // Act
  await act(async () => {
    cell('PT-0002', 'price').focus()
  })

  // Assert
  expect(tabStop()).toBe('PT-0002/price')
})

test('the arrow keys move the Tab stop and the focus from cell to cell and stop at the edges', async () => {
  // Arrange
  await drawGrid()
  const start = cell(null, 'select')
  await act(async () => {
    start.focus()
  })

  // Act
  await press(start, 'ArrowDown')
  await press(cell('PT-0001', 'select'), 'ArrowRight')
  await press(cell('PT-0001', 'item'), 'ArrowDown')
  const afterDown = tabStop()
  await press(cell('PT-0002', 'item'), 'End')
  const afterEnd = tabStop()
  await press(cell('PT-0002', 'note'), 'ArrowRight')

  // Assert
  expect(afterDown).toBe('PT-0002/item')
  expect(afterEnd).toBe('PT-0002/note')
  expect(tabStop()).toBe('PT-0002/note')
  expect(document.activeElement).toBe(cell('PT-0002', 'note'))
})

test('Enter opens the editor with the value, typing and Enter save it, and the cell shows the new value', async () => {
  // Arrange
  await drawGrid()
  const quantity = cell('PT-0001', 'quantity')
  await act(async () => {
    quantity.focus()
  })

  // Act
  await press(quantity, 'Enter')
  const editor = container.querySelector<HTMLInputElement>(
    'input[aria-label="Quantity of Brass hinge"]',
  )
  const opened = editor?.value
  const phase = phaseName()
  await typeInto(editor ?? document.createElement('input'), '42')
  await press(editor ?? quantity, 'Enter')

  // Assert
  expect(opened).toBe('17')
  expect(phase).toBe('Editing')
  expect(cell('PT-0001', 'quantity').textContent).toBe('42')
  expect(container.querySelector('[data-editor]')).toBeNull()
  expect(statusText()).toBe('Saved Quantity of Brass hinge: 42.')
  expect(document.activeElement).toBe(cell('PT-0001', 'quantity'))
})

test('a value that is not allowed stays in the editor with the error on the cell, and Escape puts the old value back', async () => {
  // Arrange
  await drawGrid()
  const quantity = cell('PT-0001', 'quantity')
  await act(async () => {
    quantity.focus()
  })
  await press(quantity, 'F2')
  const editor = container.querySelector<HTMLInputElement>('[data-editor]')

  // Act
  await typeInto(editor ?? document.createElement('input'), '1000')
  await press(editor ?? quantity, 'Enter')
  const phase = phaseName()
  const invalid = editor?.getAttribute('aria-invalid')
  const cellMarked = cell('PT-0001', 'quantity').hasAttribute('data-invalid')
  const message = statusText()
  await press(editor ?? quantity, 'Escape')

  // Assert
  expect(phase).toBe('Cell error')
  expect(invalid).toBe('true')
  expect(cellMarked).toBe(true)
  expect(message).toBe('Not saved. Quantity is a whole number from 0 to 999.')
  expect(cell('PT-0001', 'quantity').textContent).toBe('17')
  expect(statusText()).toBe('Cancelled. Quantity of Brass hinge is still 17.')
})

test('a character typed on a text cell opens its editor with the character', async () => {
  // Arrange
  await drawGrid()
  const item = cell('PT-0003', 'item')
  await act(async () => {
    item.focus()
  })

  // Act
  await press(item, 'Q')

  // Assert
  expect(
    container.querySelector<HTMLInputElement>('[data-editor]')?.value,
  ).toBe('Q')
})

test('the Category cell opens a list, and the In stock cell a check box, that save with Enter', async () => {
  // Arrange
  await drawGrid()
  const category = cell('PT-0001', 'category')
  await act(async () => {
    category.focus()
  })

  // Act
  await press(category, 'Enter')
  const list = container.querySelector<HTMLSelectElement>('select[data-editor]')
  await act(async () => {
    // The list is there once the editor has opened
    if (list !== null) {
      list.value = 'Tools'
      list.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await press(list ?? category, 'Enter')
  const stock = cell('PT-0001', 'inStock')
  await act(async () => {
    stock.focus()
  })
  await press(stock, 'Enter')
  const box = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"][data-editor]',
  )
  await click(box ?? stock)
  await press(box ?? stock, 'Enter')

  // Assert
  expect(cell('PT-0001', 'category').textContent).toBe('Tools')
  expect(cell('PT-0001', 'inStock').textContent).toBe('No')
})

test('Space on the In stock cell turns the check box over with no editor', async () => {
  // Arrange
  await drawGrid()
  const stock = cell('PT-0002', 'inStock')
  await act(async () => {
    stock.focus()
  })

  // Act
  await press(stock, ' ')

  // Assert
  expect(cell('PT-0002', 'inStock').textContent).toBe('No')
  expect(container.querySelector('[data-editor]')).toBeNull()
  expect(statusText()).toBe('Brass latch is out of stock.')
})

test('a double click opens the editor, and so do two taps of a finger on the same cell', async () => {
  // Arrange
  await drawGrid()
  const item = cell('PT-0001', 'item')
  const code = cell('PT-0002', 'item')

  // Act
  await act(async () => {
    item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  })
  const afterDoubleClick = container
    .querySelector('[data-editor]')
    ?.getAttribute('aria-label')
  await press(
    container.querySelector<HTMLElement>('[data-editor]') ?? item,
    'Escape',
  )
  await act(async () => {
    code.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
    )
  })
  const afterOneTap = container.querySelector('[data-editor]')
  await act(async () => {
    code.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
    )
  })

  // Assert
  expect(afterDoubleClick).toBe('Item of Brass hinge')
  expect(afterOneTap).toBeNull()
  expect(
    container.querySelector('[data-editor]')?.getAttribute('aria-label'),
  ).toBe('Item of Brass latch')
})

test('a tap of a mouse and a tap outside a cell of a record open nothing', async () => {
  // Arrange
  await drawGrid()
  const header = cell(null, 'item')
  const item = cell('PT-0001', 'item')

  // Act
  await act(async () => {
    item.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }),
    )
    item.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }),
    )
    header.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
    )
    header.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
    )
  })

  // Assert
  expect(container.querySelector('[data-editor]')).toBeNull()
})

test('pressing a header sorts its column, three presses clear the sort, and the header carries the arrow', async () => {
  // Arrange
  await drawGrid()
  const header = cell(null, 'quantity')

  // Act
  await click(header)
  const ascending = header.getAttribute('aria-sort')
  const arrow = header
    .querySelector('[data-sort-mark]')
    ?.getAttribute('data-sort-mark')
  await click(header)
  const descending = header.getAttribute('aria-sort')
  await click(header)

  // Assert
  expect(ascending).toBe('ascending')
  expect(arrow).toBe('ascending')
  expect(descending).toBe('descending')
  expect(header.getAttribute('aria-sort')).toBe('none')
})

test('dragging a handle resizes the column, the grid says Resizing during the drag and the width at the end', async () => {
  // Arrange
  await drawGrid()
  const handle = container.querySelector<HTMLElement>(
    '[data-resize-handle="item"]',
  )

  // Act
  await act(async () => {
    handle?.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        clientX: 100,
        pointerId: 1,
      }),
    )
  })
  const phase = phaseName()
  await act(async () => {
    handle?.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 140,
        pointerId: 1,
      }),
    )
  })
  const width = cell(null, 'item').style.width
  await act(async () => {
    handle?.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        clientX: 140,
        pointerId: 1,
      }),
    )
  })

  // Assert
  expect(phase).toBe('Resizing')
  expect(width).toBe('208px')
  expect(phaseName()).toBe('Idle')
  expect(statusText()).toBe('Item column is 208 px wide.')
})

test('a pointer that moves over a handle with no press resizes nothing, and a click on a handle does not sort', async () => {
  // Arrange
  await drawGrid()
  const handle = container.querySelector<HTMLElement>(
    '[data-resize-handle="item"]',
  )

  // Act
  await act(async () => {
    handle?.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 300,
        pointerId: 1,
      }),
    )
    handle?.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        clientX: 300,
        pointerId: 1,
      }),
    )
  })
  await click(handle ?? container)

  // Assert
  expect(cell(null, 'item').style.width).toBe('168px')
  expect(cell(null, 'item').getAttribute('aria-sort')).toBe('none')
})

test('Shift and the side arrows on a header resize its column', async () => {
  // Arrange
  await drawGrid()
  const header = cell(null, 'item')
  await act(async () => {
    header.focus()
  })

  // Act
  await press(header, 'ArrowRight', { shiftKey: true })

  // Assert
  expect(cell(null, 'item').style.width).toBe('184px')
  expect(statusText()).toBe('Item column is 184 px wide.')
})

test('a check box selects its row, Shift and another check box selects the range, and the header box selects and clears every row', async () => {
  // Arrange
  await drawGrid()
  const box = (rowId: string): HTMLInputElement => {
    const input = cell(rowId, 'select').querySelector('input')
    // A cell with no box is a mistake of the test
    if (input === null) {
      throw new Error('No box.')
    }
    return input
  }

  // Act
  await click(box('PT-0001'))
  await click(box('PT-0003'), { shiftKey: true })
  const range = container.querySelector('[data-selection-count]')?.textContent
  const selectedRows = container.querySelectorAll(
    '[role="row"][aria-selected="true"]',
  ).length
  const all = cell(null, 'select').querySelector('input')
  await click(all ?? container)
  const everyRow = container.querySelector(
    '[data-selection-count]',
  )?.textContent
  await click(all ?? container)

  // Assert
  expect(range).toBe('3 of 240 rows selected.')
  expect(selectedRows).toBe(3)
  expect(everyRow).toBe('240 of 240 rows selected.')
  expect(container.querySelector('[data-selection-count]')?.textContent).toBe(
    'No rows selected.',
  )
})

test('a box that takes the focus hands it to its cell, so that the grid stays one Tab stop', async () => {
  // Arrange
  await drawGrid()
  const input = cell('PT-0002', 'select').querySelector('input')

  // Act
  await act(async () => {
    input?.focus()
  })

  // Assert
  expect(document.activeElement).toBe(cell('PT-0002', 'select'))
  expect(tabStop()).toBe('PT-0002/select')
})

test('Space on the selection cell and Control with A select rows from the keyboard, and Clear selection clears them', async () => {
  // Arrange
  await drawGrid()
  const box = cell('PT-0001', 'select')
  await act(async () => {
    box.focus()
  })

  // Act
  await press(box, ' ')
  const one = container.querySelector('[data-selection-count]')?.textContent
  await press(box, 'a', { ctrlKey: true })
  const all = container.querySelector('[data-selection-count]')?.textContent
  await click(button('Clear selection'))

  // Assert
  expect(one).toBe('1 of 240 rows selected.')
  expect(all).toBe('240 of 240 rows selected.')
  expect(container.querySelector('[data-selection-count]')?.textContent).toBe(
    'No rows selected.',
  )
})

test('Clear selection stays on the Tab path with nothing to do: after it clears the rows it keeps the focus, and a press with none selected changes nothing', async () => {
  // protects=#1042: the button turned disabled under its own press and the focus fell to the page body
  // Arrange
  await drawGrid()
  await click(cell('PT-0001', 'select').querySelector('input') ?? document.body)
  const clear = button('Clear selection')
  await act(async () => {
    clear.focus()
  })

  // Act
  await click(clear)
  const afterClear = container.querySelector(
    '[data-selection-count]',
  )?.textContent
  const messageAfterClear = statusText()
  await click(clear)

  // Assert
  expect(afterClear).toBe('No rows selected.')
  expect(document.activeElement).toBe(clear)
  expect(clear.getAttribute('aria-disabled')).toBe('true')
  expect(clear.hasAttribute('disabled')).toBe(false)
  expect(clear.getAttribute('aria-describedby')).toBe('data-grid-selection')
  expect(statusText()).toBe(messageAfterClear)
})

test('the Columns list hides a column, shows it again, and Escape closes the list', async () => {
  // Arrange
  await drawGrid()
  const columns = button('Columns')

  // Act
  await click(columns)
  const expanded = columns.getAttribute('aria-expanded')
  const code = Array.from(container.querySelectorAll('label'))
    .find((label) => label.textContent.startsWith('Code'))
    ?.querySelector('input')
  await click(code ?? columns)
  const hidden = container.querySelector(
    '[role="columnheader"][data-column-id="sku"]',
  )
  const label = columns.textContent
  await click(code ?? columns)
  const shown = container.querySelector(
    '[role="columnheader"][data-column-id="sku"]',
  )
  await press(code ?? columns, 'Escape')

  // Assert
  expect(expanded).toBe('true')
  expect(hidden).toBeNull()
  expect(label).toBe('Columns (7 of 8)')
  expect(shown).not.toBeNull()
  expect(container.querySelector('fieldset')).toBeNull()
  expect(document.activeElement).toBe(columns)
})

test('the last shown column has its check box disabled, and the list says from the start that one column always stays shown', async () => {
  // Arrange
  await drawGrid()
  await click(button('Columns'))
  const inputs = Array.from(container.querySelectorAll('fieldset input'))

  // Act
  for (const input of inputs.slice(1)) {
    await click(input as HTMLElement)
  }

  // Assert
  expect(container.querySelectorAll('[role="columnheader"]').length).toBe(2)
  expect(
    container.querySelector<HTMLInputElement>('fieldset input')?.disabled,
  ).toBe(true)
  expect(
    container.querySelector('fieldset')?.getAttribute('aria-describedby'),
  ).toBe('data-grid-last-column-rule')
  expect(
    container.querySelector('#data-grid-last-column-rule')?.textContent,
  ).toBe('One column always stays shown.')
})

test('the pin switch lets the first column scroll with the rest, and pins it again', async () => {
  // Arrange
  await drawGrid()
  const pin = button('Pin first column')

  // Act
  await click(pin)
  const unpinned = pin.getAttribute('aria-pressed')
  const itemWhenUnpinned = cell(null, 'item').className.includes('sticky')
  await click(pin)

  // Assert
  expect(unpinned).toBe('false')
  expect(itemWhenUnpinned).toBe(false)
  expect(pin.getAttribute('aria-pressed')).toBe('true')
  expect(cell(null, 'item').className.includes('sticky')).toBe(true)
})

test("on a phone's scroller the first column stays pinned beside narrowed columns, and the pin switch can be pressed", async () => {
  // protects=#1021: the first column scrolled away on a phone and the switch stood greyed out with no word
  // Arrange
  gridWidthPx = 308

  // Act
  await drawGrid()

  // Assert
  const pin = button('Pin first column')
  expect(pin.getAttribute('aria-pressed')).toBe('true')
  expect(pin.hasAttribute('disabled')).toBe(false)
  expect(cell(null, 'item').className.includes('sticky')).toBe(true)
  expect(cell(null, 'item').style.width).toBe('96px')
  expect(cell(null, 'category').style.width).toBe('124px')
  expect(cell(null, 'select').className.includes('sticky')).toBe(true)
})

test('a column widened past the room beside a pinned first column lets the pin wait, the status panel says why, and narrowing it back brings the pin back pressed', async () => {
  // Arrange
  gridWidthPx = 308
  await drawGrid()
  const header = cell(null, 'category')
  await act(async () => {
    header.focus()
  })

  // Act
  // One step of 16 px from the 124 px the grid draws Category at: 140 px, wider than the 124 px of room
  await press(header, 'ArrowRight', { shiftKey: true })
  const widenedStatus = statusText()
  const pinWhenWide = button('Pin first column').hasAttribute('disabled')
  const describedBy =
    button('Pin first column').getAttribute('aria-describedby')
  const reason = container.querySelector('#data-grid-pin-reason')?.textContent
  const itemPinnedWhenWide = cell(null, 'item').className.includes('sticky')
  await press(header, 'ArrowLeft', { shiftKey: true })

  // Assert
  expect(widenedStatus).toBe('Category column is 140 px wide.')
  expect(pinWhenWide).toBe(true)
  expect(describedBy).toBe('data-grid-pin-reason')
  expect(reason).toBe('Pin first column waits until Category fits beside Item.')
  expect(itemPinnedWhenWide).toBe(false)
  expect(statusText()).toBe('Category column is 124 px wide.')
  expect(button('Pin first column').hasAttribute('disabled')).toBe(false)
  expect(button('Pin first column').getAttribute('aria-pressed')).toBe('true')
  expect(container.querySelector('#data-grid-pin-reason')).toBeNull()
  expect(cell(null, 'item').className.includes('sticky')).toBe(true)
})

test('Reload shows the placeholders while the grid is busy, then the records come back', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawGrid()

  // Act
  await click(button('Reload'))
  const busy = container
    .querySelector('[role="grid"]')
    ?.getAttribute('aria-busy')
  const phase = phaseName()
  const placeholders = container.querySelector('[role="grid"] [data-skeleton]')
  const keyIgnored = cell(null, 'select')
  await press(keyIgnored, 'ArrowDown')
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Assert
  expect(busy).toBe('true')
  expect(phase).toBe('Loading')
  expect(placeholders).not.toBeNull()
  expect(
    container.querySelector('[role="grid"]')?.getAttribute('aria-busy'),
  ).toBe('false')
  expect(statusText()).toBe('Loaded 240 records.')
  expect(tabStop()).toBe('header/select')
})

test('a filter that matches nothing draws the empty sentence, and a filter that matches one record draws that record', async () => {
  // Arrange
  await drawGrid()
  const filter = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )

  // Act
  await typeInto(filter ?? document.createElement('input'), 'zzz')
  const empty = container.querySelector('[data-empty]')?.textContent
  const phase = phaseName()
  await typeInto(filter ?? document.createElement('input'), 'brass hinge')
  const rows = Array.from(
    container.querySelectorAll<HTMLElement>('[role="row"][data-row-id]'),
  ).map((row) => row.dataset.rowId)

  // Assert
  expect(empty).toBe(
    'No record matches "zzz". Clear the filter to see every record again.',
  )
  expect(phase).toBe('Empty')
  expect(rows).toEqual(['PT-0001'])
})

test('an Escape in the grid while a cell is edited marks the grid as an open overlay, so that the stage keeps the specimen open', async () => {
  // Arrange
  await drawGrid()
  const quantity = cell('PT-0001', 'quantity')
  await act(async () => {
    quantity.focus()
  })

  // Act
  const before = container
    .querySelector('[role="grid"]')
    ?.hasAttribute('data-open')
  await press(quantity, 'Enter')
  const during = container
    .querySelector('[role="grid"]')
    ?.hasAttribute('data-open')

  // Assert
  expect(before).toBe(false)
  expect(during).toBe(true)
})

test('a key that the grid does not take, and a key held down that must act once, change nothing', async () => {
  // Arrange
  await drawGrid()
  const quantity = cell('PT-0001', 'quantity')
  await act(async () => {
    quantity.focus()
  })

  // Act
  await press(quantity, 'Tab')
  await press(quantity, 'Enter', { repeat: true })
  const afterRepeat = container.querySelector('[data-editor]')
  await press(quantity, 'c', { ctrlKey: true })

  // Assert
  expect(afterRepeat).toBeNull()
  expect(tabStop()).toBe('PT-0001/quantity')
})

test('Tab and F2 in an editor save the value, and a key of an input method does not', async () => {
  // Arrange
  await drawGrid()
  const shelf = cell('PT-0001', 'shelf')
  await act(async () => {
    shelf.focus()
  })
  await press(shelf, 'Enter')
  const editor = container.querySelector<HTMLInputElement>('[data-editor]')
  await typeInto(editor ?? document.createElement('input'), 'D-02')

  // Act
  await press(editor ?? shelf, 'Enter', { isComposing: true })
  const stillOpen = container.querySelector('[data-editor]') !== null
  await press(editor ?? shelf, 'Tab')

  // Assert
  expect(stillOpen).toBe(true)
  expect(cell('PT-0001', 'shelf').textContent).toBe('D-02')
})
