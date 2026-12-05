// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test } from 'vitest'

import CreateInline from './CreateInline.tsx'
import PickerFooter from './PickerFooter.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root | undefined

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws a specimen on the page and waits until it is there.
 *
 * @param specimen - The specimen's element.
 */
async function mount(specimen: ReactElement): Promise<void> {
  const container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root?.render(specimen)
  })
}

/**
 * Finds an element in the journal, or in a dialog that opened over it.
 *
 * @param selector - A CSS selector.
 * @returns The first element that matches it.
 * @throws When the page has none.
 */
function find(selector: string): HTMLElement {
  const found = document.body.querySelector<HTMLElement>(selector)
  // An element the page lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return found
}

/**
 * Finds a button by its words.
 *
 * @param words - The text it holds.
 * @returns The button.
 * @throws When the page has none.
 */
function button(words: string): HTMLElement {
  const found = Array.from(document.body.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === words,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${words}.`)
  }
  return found
}

/**
 * Types words into the combobox field.
 *
 * @param words - What the reader types.
 */
async function type(words: string): Promise<void> {
  const field = find('input[role="combobox"]')
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, words)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses a key on an element.
 *
 * @param target - The element that has the keyboard.
 * @param key - The key's name.
 */
async function press(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Lists the words of the rows of the combobox's list.
 *
 * @returns The rows' text, or an empty list while the list is shut.
 */
function rows(): string[] {
  return Array.from(
    document.body.querySelectorAll(
      '[role="listbox"][data-open] [role="option"]',
    ),
  ).map((row) => row.textContent ?? '')
}

/**
 * Says what the live line under the journal reads.
 *
 * @returns The sentence.
 */
function message(): string {
  return find('section[aria-label="Journal"] ~ div [role="status"]').textContent
}

test('create inline: typing a new name offers a Create row, and Enter creates the category and switches to it in one step', async () => {
  // Arrange
  await mount(<CreateInline />)

  // Act
  await type('Health')
  const offered = rows()
  await press(find('input[role="combobox"]'), 'Enter')

  // Assert
  expect(offered).toEqual(['+Create “Health”'])
  expect(message()).toBe('Created “Health” and switched to it.')
  expect(find('input[role="combobox"]').getAttribute('aria-expanded')).toBe(
    'false',
  )
  expect(document.body.textContent).toContain('Health: 0 entries')
})

test('create inline: a name that exists, in any case, shows that category and no Create row', async () => {
  // Arrange
  await mount(<CreateInline />)

  // Act
  await type('STUDIO')
  const offered = rows()

  // Assert
  expect(offered).toEqual(['Studio✓'])
})

test('create inline: the Create row stands beside categories that match, and the arrows move the highlight before Enter takes a row', async () => {
  // Arrange
  await mount(<CreateInline />)
  await type('Err')
  const field = find('input[role="combobox"]')

  // Act
  const offered = rows()
  await press(field, 'ArrowDown')
  const highlighted = find('[role="option"][aria-selected="true"]').textContent
  await press(field, 'Enter')

  // Assert
  expect(offered).toEqual(['Errands', '+Create “Err”'])
  expect(highlighted).toBe('+Create “Err”')
  expect(message()).toBe('Created “Err” and switched to it.')
})

test('create inline: a press on a row chooses that category, Escape closes the list and gives the field its category back', async () => {
  // Arrange
  await mount(<CreateInline />)
  const field = find('input[role="combobox"]')

  // Act
  await act(async () => {
    field.click()
  })
  const opened = rows()
  await press(field, 'Escape')
  const closed = rows()
  await act(async () => {
    field.click()
  })
  await act(async () => {
    find('[role="option"]:nth-child(3)').click()
  })

  // Assert
  expect(opened).toEqual(['General', 'Studio✓', 'Errands'])
  expect(closed).toEqual([])
  expect(message()).toBe('Category: Errands.')
  expect(field).toHaveProperty('value', 'Errands')
})

test('create inline: a name over 30 characters is no row and a line says the limit in words, and the chevron opens the list', async () => {
  // Arrange
  await mount(<CreateInline />)

  // Act
  await type('x'.repeat(31))
  const line = document.body.textContent
  await press(find('input[role="combobox"]'), 'Escape')
  await act(async () => {
    find('button[aria-label="Show categories"]').click()
  })

  // Assert
  expect(line).toContain('A name has at most 30 characters.')
  expect(rows()).toHaveLength(3)
})

test('create inline: Add entry puts an entry in the active category and Reset brings the sample categories back', async () => {
  // Arrange
  await mount(<CreateInline />)

  // Act
  await act(async () => {
    button('Add entry').click()
  })
  const added = document.body.textContent
  await act(async () => {
    button('Reset the categories').click()
  })

  // Assert
  expect(added).toContain('Studio: 4 entries')
  expect(message()).toBe('The sample categories are back.')
})

/**
 * Opens the picker with the sequence of events a mouse press makes.
 */
async function openPicker(): Promise<void> {
  const trigger = find('[role="combobox"]')
  await act(async () => {
    trigger.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'mouse',
        button: 0,
      }),
    )
    trigger.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, button: 0 }),
    )
    trigger.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerType: 'mouse',
        button: 0,
      }),
    )
    trigger.dispatchEvent(
      new MouseEvent('mouseup', { bubbles: true, button: 0 }),
    )
    trigger.click()
  })
}

/**
 * Finds a row of the picker's list by its words.
 *
 * @param words - The row's text.
 * @returns The row.
 * @throws When the list has none.
 */
function pickerRow(words: string): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>('[role="option"]'),
  ).find((item) => item.textContent === words)
  // A row the list lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The picker has no row ${words}.`)
  }
  return found
}

/**
 * Presses an element.
 *
 * @param target - The element.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Opens the manager from the footer row of the picker.
 */
async function openManager(): Promise<void> {
  await openPicker()
  await click(pickerRow('Manage categories…'))
}

/**
 * Types words into a field of the manager.
 *
 * @param label - The field's accessible name.
 * @param words - What the reader types.
 */
async function fill(label: string, words: string): Promise<void> {
  const field = find(`input[aria-label="${label}"]`)
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, words)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Says what the dialog's live line reads.
 *
 * @returns The sentence.
 */
function dialogMessage(): string {
  return find('[role="dialog"] [role="status"]').textContent
}

test('picker footer: the list ends with a footer row that opens the manager and is never the picked value', async () => {
  // Arrange
  await mount(<PickerFooter />)

  // Act
  await openPicker()
  const rowsOpen = Array.from(
    document.body.querySelectorAll('[role="option"]'),
  ).map((item) => item.textContent)
  await click(pickerRow('Manage categories…'))

  // Assert
  expect(rowsOpen).toEqual([
    'General',
    'Studio',
    'Errands',
    'Manage categories…',
  ])
  expect(find('[role="dialog"]').textContent).toContain('Manage categories')
  expect(find('[role="combobox"]').textContent).toContain('Studio')
})

test('picker footer: choosing a category in the picker switches to it', async () => {
  // Arrange
  await mount(<PickerFooter />)

  // Act
  await openPicker()
  await click(pickerRow('Errands'))

  // Assert
  expect(message()).toBe('Category: Errands.')
})

test('picker footer: the manager creates a category from its field, with Enter or Add, and refuses a name that exists', async () => {
  // Arrange
  await mount(<PickerFooter />)
  await openManager()

  // Act
  await fill('New category name', 'Health')
  await click(button('Add'))
  const created = dialogMessage()
  await fill('New category name', 'health')
  await press(find('input[aria-label="New category name"]'), 'Enter')

  // Assert
  expect(created).toBe('Created “Health” and switched to it.')
  expect(dialogMessage()).toBe('A category named “Health” already exists.')
  expect(find('[role="dialog"] ul').textContent).toContain('Health')
})

test('picker footer: Rename turns a row into a field with colour buttons, and Save keeps the new name', async () => {
  // Arrange
  await mount(<PickerFooter />)
  await openManager()

  // Act
  await click(find('button[aria-label="Rename Studio"]'))
  const colours = Array.from(
    document.body.querySelectorAll(
      '[role="group"][aria-label="Colour"] button',
    ),
  ).map((colour) => colour.getAttribute('aria-label'))
  await fill('New name for Studio', 'Workshop')
  await click(find('button[aria-label="green"]'))
  await click(button('Save'))

  // Assert
  expect(colours).toEqual(['blue', 'orange', 'purple', 'green', 'pink'])
  expect(dialogMessage()).toBe('Saved Workshop.')
  expect(find('[role="dialog"] ul').textContent).toContain('Workshop')
})

test('picker footer: Enter saves a rename, Rename and Delete are put away by Cancel, and the default category has no Delete button', async () => {
  // Arrange
  await mount(<PickerFooter />)
  await openManager()

  // Act
  await click(find('button[aria-label="Rename Studio"]'))
  await click(button('Cancel'))
  await click(find('button[aria-label="Delete Studio"]'))
  const question = find('[role="dialog"] ul').textContent
  await click(button('Cancel'))
  await click(find('button[aria-label="Rename Errands"]'))
  await fill('New name for Errands', 'Chores')
  await press(find('input[aria-label="New name for Errands"]'), 'Enter')

  // Assert
  expect(question).toContain(
    'Studio will be removed. Your entries stay: they move to General.',
  )
  expect(
    document.body.querySelector('button[aria-label="Delete General"]'),
  ).toBeNull()
  expect(
    document.body.querySelector('button[aria-label="Rename General"]'),
  ).not.toBeNull()
  expect(dialogMessage()).toBe('Saved Chores.')
})

test('picker footer: deleting a category after the question moves its entries to the default', async () => {
  // Arrange
  await mount(<PickerFooter />)
  await openManager()

  // Act
  await click(find('button[aria-label="Delete Studio"]'))
  await click(button('Delete Studio'))

  // Assert
  expect(dialogMessage()).toBe(
    'Studio removed. Its 3 entries moved to General.',
  )
  expect(find('[role="dialog"] ul').textContent).not.toContain('Studio')
})

test('picker footer: Escape in a field being renamed puts the editing away, and Done closes the manager', async () => {
  // Arrange
  await mount(<PickerFooter />)
  await openManager()

  // Act
  await click(find('button[aria-label="Rename Errands"]'))
  await press(find('input[aria-label="New name for Errands"]'), 'Escape')
  const stillOpen = document.body.querySelector('[role="dialog"]')
  await click(button('Done'))

  // Assert
  expect(stillOpen).not.toBeNull()
  expect(document.body.querySelector('[role="dialog"]')).toBeNull()
})
