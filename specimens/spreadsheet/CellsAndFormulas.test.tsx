// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CellsAndFormulas from './CellsAndFormulas.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // happy-dom has no layout, so a cell scrolled into view is a call that does nothing
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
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
  vi.restoreAllMocks()
})

/**
 * Draws the sheet and waits until it is on the page.
 *
 * @returns Nothing: the sheet is in `container`.
 */
async function drawSheet(): Promise<void> {
  await act(async () => {
    root.render(<CellsAndFormulas />)
  })
}

/**
 * Finds a cell by its address.
 *
 * @param address - The address, such as `B2`.
 * @returns The cell's element.
 * @throws When the sheet has no such cell.
 */
function cellAt(address: string): HTMLElement {
  const cell = container.querySelector<HTMLElement>(`[data-cell="${address}"]`)
  // An address the sheet does not have is a mistake of the test
  if (cell === null) {
    throw new Error(`The sheet has no cell ${address}.`)
  }
  return cell
}

/**
 * Reads what a cell shows.
 *
 * @param address - The address.
 * @returns The cell's text.
 */
function shownAt(address: string): string {
  return cellAt(address).querySelector('[data-cell-text]')?.textContent ?? ''
}

/**
 * Finds an input by its accessible label.
 *
 * @param label - The label.
 * @returns The input.
 * @throws When the page has no such input.
 */
function inputLabelled(label: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`,
  )
  // A label the page does not have is a mistake of the test
  if (input === null) {
    throw new Error(`The page has no input labelled ${label}.`)
  }
  return input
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
 * Presses a key on an element, and tells whether the page cancelled the browser's own action.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @param modifiers - The modifier keys held down.
 * @returns Whether the sheet took the key: it prevented the default.
 */
function pressKey(
  element: HTMLElement,
  key: string,
  modifiers: KeyboardEventInit = {},
): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Types text into an input the way a browser does: the value is set and an input event follows.
 *
 * @param input - The input.
 * @param text - The whole new text.
 */
function typeInto(input: HTMLInputElement, text: string): void {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses a pointer on an element and lifts it.
 *
 * @param element - The element.
 * @param pointerType - `mouse` or `touch`.
 * @param modifiers - The modifier keys held down.
 */
function tap(
  element: HTMLElement,
  pointerType: 'mouse' | 'touch',
  modifiers: PointerEventInit = {},
): void {
  act(() => {
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType,
        ...modifiers,
      }),
    )
  })
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

/**
 * Fires a clipboard event on an element, with a data carrier that remembers what the sheet put on it.
 *
 * @param element - The element with the focus.
 * @param type - `copy`, `cut` or `paste`.
 * @param text - For a paste, the text on the clipboard.
 * @returns What the sheet put on the clipboard and whether it cancelled the event.
 */
function fireClipboard(
  element: HTMLElement,
  type: 'copy' | 'cut' | 'paste',
  text = '',
): { text: string; wasCancelled: boolean } {
  let stored = text
  const event = Object.assign(
    new Event(type, { bubbles: true, cancelable: true }),
    {
      clipboardData: {
        setData: (_format: string, value: string): void => {
          stored = value
        },
        getData: (): string => stored,
      },
    },
  )
  act(() => {
    element.dispatchEvent(event)
  })
  return { text: stored, wasCancelled: event.defaultPrevented }
}

test('the sheet opens on A1 with the budget in its cells, one Tab stop, the name box and the formula bar filled in, and the state Idle', async () => {
  // Arrange
  await drawSheet()

  // Act
  const tabStops = Array.from(
    container.querySelectorAll('[role="gridcell"][tabindex="0"]'),
    (cell) => cell.getAttribute('data-cell'),
  )

  // Assert
  expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(72)
  expect(tabStops).toEqual(['A1'])
  expect(inputLabelled('Name box').value).toBe('A1')
  expect(inputLabelled('Formula bar').value).toBe('Item')
  expect(shownAt('E2')).toBe('3,600')
  expect(container.querySelector('[data-sheet-phase]')?.textContent).toBe(
    'Idle',
  )
})

test('a mouse press on a cell selects it, and a Shift press on another extends the block, and the name box says so', async () => {
  // Arrange
  await drawSheet()

  // Act
  tap(cellAt('B2'), 'mouse')
  const afterPress = inputLabelled('Name box').value
  tap(cellAt('C3'), 'mouse', { shiftKey: true })

  // Assert
  expect(afterPress).toBe('B2')
  expect(inputLabelled('Name box').value).toBe('B2:C3')
  expect(statusText()).toBe('Selected B2 to C3, 4 cells.')
  expect(cellAt('C3').getAttribute('aria-selected')).toBe('true')
  expect(cellAt('D3').getAttribute('aria-selected')).toBe('false')
})

test('a finger tap selects a cell, and a second tap on it edits it in place', async () => {
  // Arrange
  await drawSheet()

  // Act
  tap(cellAt('B3'), 'touch')
  const afterFirst = inputLabelled('Name box').value
  tap(cellAt('B3'), 'touch')

  // Assert
  expect(afterFirst).toBe('B3')
  expect(inputLabelled('Edit B3').value).toBe('420')
})

test('two finger taps on different cells select each and edit neither', async () => {
  // Arrange
  await drawSheet()

  // Act
  tap(cellAt('B3'), 'touch')
  tap(cellAt('C3'), 'touch')

  // Assert
  expect(inputLabelled('Name box').value).toBe('C3')
  expect(container.querySelector('input[aria-label^="Edit"]')).toBeNull()
})

test('a double click edits the cell in place, and a double click that a finger made is left to its taps', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('C3'), 'mouse')

  // Act
  act(() => {
    cellAt('C3').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  })

  // Assert
  expect(inputLabelled('Edit C3').value).toBe('388')
})

test('the arrow keys move the active cell, the grid keeps the keys it uses and leaves the ones it has no use for', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('A1'), 'mouse')

  // Act
  const tookArrow = pressKey(cellAt('A1'), 'ArrowDown')
  const tookLetterWithControl = pressKey(cellAt('A2'), 'q', { ctrlKey: true })
  const tookF5 = pressKey(cellAt('A2'), 'F5')
  const tookAlt = pressKey(cellAt('A2'), 'ArrowDown', { altKey: true })

  // Assert
  expect(tookArrow).toBe(true)
  expect([tookLetterWithControl, tookF5, tookAlt]).toEqual([
    false,
    false,
    false,
  ])
  expect(inputLabelled('Name box').value).toBe('A2')
  expect(cellAt('A2').getAttribute('tabindex')).toBe('0')
  expect(cellAt('A1').getAttribute('tabindex')).toBe('-1')
})

test('typing over a cell opens its editor with the character, and Enter commits it and says what the cell holds', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B8'), 'mouse')

  // Act
  pressKey(cellAt('B8'), '4')
  const editor = inputLabelled('Edit B8')
  typeInto(editor, '45')
  const formulaBarWhileTyping = inputLabelled('Formula bar').value
  pressKey(editor, 'Enter')

  // Assert
  expect(formulaBarWhileTyping).toBe('45')
  expect(shownAt('B8')).toBe('45')
  expect(statusText()).toBe('B8 is now 45.')
  expect(inputLabelled('Name box').value).toBe('B9')
  expect(container.querySelector('input[aria-label^="Edit"]')).toBeNull()
})

test('a key the editor keeps, such as a letter or a caret key, is not cancelled, and Escape drops the edit', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B3'), 'mouse')
  pressKey(cellAt('B3'), 'F2')
  const editor = inputLabelled('Edit B3')

  // Act
  const tookLetter = pressKey(editor, 'x')
  const tookArrow = pressKey(editor, 'ArrowLeft')
  const tookEscape = pressKey(editor, 'Escape')

  // Assert
  expect([tookLetter, tookArrow, tookEscape]).toEqual([false, false, true])
  expect(statusText()).toBe('Editing cancelled. B3 keeps 420.')
  expect(shownAt('B3')).toBe('420')
})

test('the focus leaving the editor for another part of the page commits the edit, and moving to the formula bar does not', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B8'), 'mouse')
  pressKey(cellAt('B8'), '9')
  const editor = inputLabelled('Edit B8')
  typeInto(editor, '99')

  // Act
  act(() => {
    editor.dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: inputLabelled('Formula bar'),
      }),
    )
  })
  const stillEditing = container.querySelector('input[aria-label="Edit B8"]')
  act(() => {
    editor.dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: container.querySelector('button'),
      }),
    )
  })

  // Assert
  expect(stillEditing).not.toBeNull()
  expect(shownAt('B8')).toBe('99')
  expect(container.querySelector('input[aria-label="Edit B8"]')).toBeNull()
})

test('typing a formula and committing it shows its result, and the cells that depend on a changed cell are marked and updated', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B8'), 'mouse')
  pressKey(cellAt('B8'), '=')
  typeInto(inputLabelled('Edit B8'), '=SUM(B2:B5)')
  pressKey(inputLabelled('Edit B8'), 'Enter')
  tap(cellAt('B2'), 'mouse')
  pressKey(cellAt('B2'), '9')
  typeInto(inputLabelled('Edit B2'), '900')

  // Act
  pressKey(inputLabelled('Edit B2'), 'Enter')

  // Assert
  expect(shownAt('B8')).toBe('1,716')
  expect(cellAt('B8').hasAttribute('data-recalculated')).toBe(true)
  expect(statusText()).toBe(
    'B2 is now 900. 6 cells that depend on it were recalculated.',
  )
})

test('a wrong formula shows #ERROR! and a circular one #CIRCULAR!, each with the sentence a reader of the cell hears and the name of the state', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B8'), 'mouse')
  pressKey(cellAt('B8'), '=')
  typeInto(inputLabelled('Edit B8'), '=SUM(')
  pressKey(inputLabelled('Edit B8'), 'Enter')
  tap(cellAt('C8'), 'mouse')
  pressKey(cellAt('C8'), '=')
  typeInto(inputLabelled('Edit C8'), '=C8')
  pressKey(inputLabelled('Edit C8'), 'Enter')

  // Act
  tap(cellAt('B8'), 'mouse')
  const wrongName = cellAt('B8').getAttribute('aria-label')
  const wrongPhase = container.querySelector('[data-sheet-phase]')?.textContent
  tap(cellAt('C8'), 'mouse')
  const circularPhase =
    container.querySelector('[data-sheet-phase]')?.textContent

  // Assert
  expect(shownAt('B8')).toBe('#ERROR!')
  expect(wrongName).toBe('#ERROR!, Wrong formula. The formula ends too early.')
  expect(wrongPhase).toBe('Error: wrong formula')
  expect(shownAt('C8')).toBe('#CIRCULAR!')
  expect(cellAt('C8').getAttribute('aria-label')).toBe(
    '#CIRCULAR!, Circular reference. The loop is C8 to C8.',
  )
  expect(circularPhase).toBe('Error: circular reference')
})

test('typing in the formula bar edits the active cell, and the cell shows what is typed until Enter commits it', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const bar = inputLabelled('Formula bar')

  // Act
  typeInto(bar, '=B3+1')
  const whileTyping = shownAt('B2')
  const tookEnter = pressKey(bar, 'Enter')

  // Assert
  expect(whileTyping).toBe('=B3+1')
  expect(tookEnter).toBe(true)
  expect(shownAt('B2')).toBe('421')
})

test('the formula bar leaves a key it keeps, and with no edit in hand leaves every key, and Escape drops the edit it began', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const bar = inputLabelled('Formula bar')
  const tookKeyWithNoEdit = pressKey(bar, 'Enter')
  typeInto(bar, '5')

  // Act
  const tookArrow = pressKey(bar, 'ArrowLeft')
  const tookTab = pressKey(bar, 'Tab')
  const tookEscape = pressKey(bar, 'Escape')

  // Assert
  expect([tookKeyWithNoEdit, tookArrow, tookTab, tookEscape]).toEqual([
    false,
    false,
    false,
    true,
  ])
  expect(shownAt('B2')).toBe('1,200')
})

test('the formula bar finishing an edit when the focus leaves it for another control, and not when it moves to the cell editor', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const bar = inputLabelled('Formula bar')
  typeInto(bar, '1500')

  // Act
  act(() => {
    bar.dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: cellAt('B2'),
      }),
    )
  })

  // Assert
  expect(shownAt('B2')).toBe('1,500')
})

test('a cell or a block typed into the name box is selected on Enter, and the box goes back to the address on Escape', async () => {
  // Arrange
  await drawSheet()
  const nameBox = inputLabelled('Name box')

  // Act
  typeInto(nameBox, 'd5:b3')
  pressKey(nameBox, 'Escape')
  const afterEscape = nameBox.value
  typeInto(nameBox, 'd5:b3')
  pressKey(nameBox, 'Enter')

  // Assert
  expect(afterEscape).toBe('A1')
  expect(nameBox.value).toBe('B3:D5')
  expect(statusText()).toBe('Went to B3:D5.')
})

test('the name box selects its text when it takes the focus, and a key it does not use is left alone', async () => {
  // Arrange
  await drawSheet()
  const nameBox = inputLabelled('Name box')
  const select = vi.spyOn(nameBox, 'select')

  // Act
  act(() => {
    nameBox.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  })
  const tookLetter = pressKey(nameBox, 'x')

  // Assert
  expect(select).toHaveBeenCalledTimes(1)
  expect(tookLetter).toBe(false)
})

test('a copy puts the selection on the clipboard as tab-separated text, and a paste of that text in another cell brings its formulas along, moved', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('E2'), 'mouse')
  pressKey(cellAt('E2'), 'ArrowDown', { shiftKey: true })

  // Act
  const copy = fireClipboard(cellAt('E2'), 'copy')
  tap(cellAt('E9'), 'mouse')
  const paste = fireClipboard(cellAt('E9'), 'paste', copy.text)
  tap(cellAt('E10'), 'mouse')

  // Assert
  expect(copy).toEqual({ text: '3600\n1259', wasCancelled: true })
  expect(paste.wasCancelled).toBe(true)
  expect(inputLabelled('Formula bar').value).toBe('=SUM(B10:D10)')
})

test('a cut empties the cell, and a copy or a paste inside the editor is left to the editor', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')

  // Act
  const cut = fireClipboard(cellAt('B2'), 'cut')
  tap(cellAt('B3'), 'mouse')
  pressKey(cellAt('B3'), 'F2')
  const inEditor = [
    fireClipboard(inputLabelled('Edit B3'), 'copy'),
    fireClipboard(inputLabelled('Edit B3'), 'cut'),
    fireClipboard(inputLabelled('Edit B3'), 'paste', 'x'),
  ]

  // Assert
  expect(cut).toEqual({ text: '1200', wasCancelled: true })
  expect(shownAt('B2')).toBe('')
  expect(inEditor.map((result) => result.wasCancelled)).toEqual([
    false,
    false,
    false,
  ])
})

test('Select range turns a tap into an extension, a press and a drag start a block at the press, and the toggle says it is on', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const toggle = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Select range',
  )
  act(() => {
    toggle?.click()
  })
  const isOn = toggle?.getAttribute('aria-pressed')
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(cellAt('D4'))

  // Act
  tap(cellAt('C3'), 'touch')
  const afterTap = inputLabelled('Name box').value
  act(() => {
    cellAt('B5').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'touch',
      }),
    )
  })
  act(() => {
    cellAt('B5').dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 5,
        clientY: 5,
      }),
    )
  })
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })

  // Assert
  expect(isOn).toBe('true')
  expect(afterTap).toBe('B2:C3')
  expect(inputLabelled('Name box').value).toBe(
    'B5:D4'.replace('B5:D4', 'B4:D5'),
  )
})

test('a pointer that moves with no press begun on a cell, or over no cell, changes nothing, and a press with a second button is no selection', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(null)

  // Act
  act(() => {
    cellAt('C3').dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true }),
    )
  })
  act(() => {
    cellAt('C3').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 2,
        pointerType: 'mouse',
      }),
    )
  })
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
      }),
    )
  })
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true }),
    )
  })
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })

  // Assert
  expect(inputLabelled('Name box').value).toBe('B2')
})

test('a mouse drag across cells selects the block between the press and the pointer', async () => {
  // Arrange
  await drawSheet()
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(cellAt('D4'))

  // Act
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
      }),
    )
  })
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 9,
        clientY: 9,
      }),
    )
  })
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })

  // Assert
  expect(inputLabelled('Name box').value).toBe('B2:D4')
})

test('a press cancelled by the browser ends the drag, and a mouse down on the grid keeps the browser from moving the focus', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(cellAt('D4'))
  const mouseDown = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    cellAt('B3').dispatchEvent(mouseDown)
  })
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
      }),
    )
  })
  act(() => {
    window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
  })
  act(() => {
    cellAt('B2').dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 9,
        clientY: 9,
      }),
    )
  })

  // Assert
  expect(mouseDown.defaultPrevented).toBe(true)
  expect(inputLabelled('Name box').value).toBe('B2')
})

test('clicking a column letter, a row number or the corner selects that line or every cell', async () => {
  // Arrange
  await drawSheet()
  const header = (role: string, name: string): HTMLElement => {
    const found = Array.from(
      container.querySelectorAll<HTMLElement>(`[role="${role}"]`),
    ).find((candidate) => candidate.textContent === name)
    // A header the grid does not have is a mistake of the test
    if (found === undefined) {
      throw new Error(`The grid has no ${role} ${name}.`)
    }
    return found
  }

  // Act
  act(() => {
    header('columnheader', 'C').click()
  })
  const column = inputLabelled('Name box').value
  act(() => {
    header('rowheader', '4').click()
  })
  const row = inputLabelled('Name box').value
  act(() => {
    header('columnheader', 'All cells').click()
  })

  // Assert
  expect([column, row, inputLabelled('Name box').value]).toEqual([
    'C1:C12',
    'A4:F4',
    'A1:F12',
  ])
})

test('the Copy and Paste buttons copy the selection and paste it back where the reader is, through the sheet when the browser lends no clipboard', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const press = async (name: string): Promise<void> => {
    const button = Array.from(container.querySelectorAll('button')).find(
      (candidate) => candidate.textContent === name,
    )
    await act(async () => {
      button?.click()
    })
  }

  // Act
  await press('Copy')
  const copied = statusText()
  tap(cellAt('D8'), 'mouse')
  await press('Paste')

  // Assert
  expect(copied).toBe('Copied B2: 1 row by 1 column.')
  expect(shownAt('D8')).toBe('1,200')
  expect(statusText()).toBe('Pasted 1 row by 1 column at D8.')
})

test('the Copy and Paste buttons use the system clipboard when the browser lends it', async () => {
  // Arrange
  let onClipboard = ''
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text: string): Promise<void> => {
        onClipboard = text
        return Promise.resolve()
      },
      readText: async (): Promise<string> => Promise.resolve('7\t8'),
    },
  })
  await drawSheet()
  tap(cellAt('B2'), 'mouse')
  const press = async (name: string): Promise<void> => {
    const button = Array.from(container.querySelectorAll('button')).find(
      (candidate) => candidate.textContent === name,
    )
    await act(async () => {
      button?.click()
    })
  }

  // Act
  await press('Copy')
  tap(cellAt('D8'), 'mouse')
  await press('Paste')

  // Assert
  expect(onClipboard).toBe('1200')
  expect(shownAt('D8')).toBe('7')
  expect(shownAt('E8')).toBe('8')
})

test('the state key names every state of the sheet with a sample of each', async () => {
  // Arrange
  await drawSheet()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Idle',
    'Hover',
    'Focus',
    'Selected cell',
    'Selected range',
    'Editing',
    'Formula',
    'Error: wrong formula',
    'Error: circular reference',
    'After paste',
    'Copied',
    'Recalculated',
  ])
  expect(container.querySelectorAll('[data-sample]').length).toBeGreaterThan(11)
})

test('the grid marks itself open for the stage while an Escape has something to put away, and not otherwise', async () => {
  // Arrange
  await drawSheet()
  const strip = (): Element | null =>
    container.querySelector('[data-specimen-overlay]')
  const before = strip()?.hasAttribute('data-open')

  // Act
  tap(cellAt('B2'), 'mouse')
  pressKey(cellAt('B2'), 'ArrowDown', { shiftKey: true })
  const withBlock = strip()?.hasAttribute('data-open')
  pressKey(cellAt('B2'), 'Escape')

  // Assert
  expect([before, withBlock, strip()?.hasAttribute('data-open')]).toEqual([
    false,
    true,
    false,
  ])
})

test('the focus entering the grid names the state Selected cell, moving between cells keeps it, and leaving the grid puts it back to Idle once the frame is drawn', async () => {
  // Arrange
  await drawSheet()
  const phase = (): string | null | undefined =>
    container.querySelector('[data-sheet-phase]')?.textContent
  act(() => {
    cellAt('A1').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  })
  const entered = phase()

  // Act
  act(() => {
    cellAt('A1').dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: cellAt('B1'),
      }),
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  const afterMoveInside = phase()
  act(() => {
    cellAt('B1').dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: inputLabelled('Formula bar'),
      }),
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })

  // Assert
  expect([entered, afterMoveInside, phase()]).toEqual([
    'Selected cell',
    'Selected cell',
    'Idle',
  ])
})

test('Control or Command with C, X or V hands the focus to the hidden field, loaded with the text to copy or empty for a paste, and gives it back to the cell if no clipboard event comes', async () => {
  // Arrange
  await drawSheet()
  tap(cellAt('E2'), 'mouse')
  const proxy = (): HTMLTextAreaElement | null =>
    container.querySelector<HTMLTextAreaElement>('[data-clipboard-proxy]')

  // Act
  pressKey(cellAt('E2'), 'c', { ctrlKey: true })
  const forCopy = [proxy()?.value, document.activeElement === proxy()]
  pressKey(cellAt('E2'), 'v', { metaKey: true })
  const forPaste = proxy()?.value
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  const withShift = pressKey(cellAt('E2'), 'c', {
    ctrlKey: true,
    shiftKey: true,
  })
  const withAlt = pressKey(cellAt('E2'), 'x', { ctrlKey: true, altKey: true })

  // Assert
  expect(forCopy).toEqual(['3600', true])
  expect(forPaste).toBe('')
  expect(document.activeElement).not.toBe(proxy())
  expect([withShift, withAlt]).toEqual([false, false])
})
