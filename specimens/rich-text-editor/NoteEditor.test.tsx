// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import NoteEditor from './NoteEditor.tsx'

/** What the stand-in for the browser's editing commands records, and which commands it says are on. */
const editing = vi.hoisted(() => ({
  commands: [] as { command: string; value: string | undefined }[],
  on: new Set<string>(),
  afterCommand: undefined as ((command: string) => void) | undefined,
}))

vi.mock('./editing-document.ts', () => ({
  runCommand: vi.fn((command: string, value?: string) => {
    editing.commands.push({ command, value })
    editing.afterCommand?.(command)
    // A browser flips the format that a command switches, and puts nothing else in the state
    if (editing.on.has(command)) {
      editing.on.delete(command)
    } else if (command !== 'insertText') {
      editing.on.add(command)
    }
    return true
  }),
  isCommandOn: vi.fn((command: string) => editing.on.has(command)),
}))

/** The document the sample note keeps, written out here so that no test takes its expected value from the page. */
const SAMPLE_DOCUMENT =
  '<p><strong>Packing list</strong> for the lake weekend. Bring <em>warm layers</em> and a <u>paper map</u>.</p>\n' +
  '<ul>\n  <li>Tent and stakes</li>\n  <li>Water filter</li>\n  <li>Card games</li>\n</ul>\n' +
  '<p>Leave by nine on Saturday.</p>'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  editing.commands = []
  editing.on = new Set()
  editing.afterCommand = undefined
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  document.getSelection()?.removeAllRanges()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<NoteEditor />)
  })
}

/**
 * Finds the editing region.
 *
 * @returns The region.
 * @throws When the specimen has no editing region.
 */
function region(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="textbox"]')
  // The specimen always has its region
  if (found === null) {
    throw new Error('The specimen has no editing region.')
  }
  return found
}

/**
 * Finds a toolbar button by its name.
 *
 * @param name - The button's accessible name.
 * @returns The button.
 * @throws When the toolbar has no such button.
 */
function formatButton(name: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    `[role="toolbar"] [aria-label="${name}"]`,
  )
  // A button the toolbar does not have is a mistake of the test
  if (found === null) {
    throw new Error(`The toolbar has no button named ${name}.`)
  }
  return found
}

/**
 * Finds a button outside the toolbar by its words.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button has the words.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (found === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return found
}

/**
 * Reads the status line.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the document the editor shows under the region.
 *
 * @returns The text of the box.
 */
function keptText(): string {
  return container.querySelector('pre')?.textContent ?? ''
}

/**
 * Puts the caret inside the region and tells the page the selection changed, the way the browser does.
 */
async function putCaretInRegion(): Promise<void> {
  await act(async () => {
    document.getSelection()?.selectAllChildren(region())
    document.dispatchEvent(new Event('selectionchange'))
  })
}

/**
 * Presses a key in the region with the modifiers a test names.
 *
 * @param key - The key's name.
 * @param modifiers - The modifiers held.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function pressInRegion(
  key: string,
  modifiers: Partial<
    Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>
  > = {},
): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key,
    ...modifiers,
  })
  await act(async () => {
    region().dispatchEvent(event)
  })
  return event
}

test('the toolbar has five buttons that are off, over a text box of many lines with a name, a placeholder and the sample note', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('[role="toolbar"] button'),
  ).map((button) => [
    button.getAttribute('aria-label'),
    button.getAttribute('aria-pressed'),
  ])

  // Assert
  expect(
    container.querySelector('[role="toolbar"]')?.getAttribute('aria-label'),
  ).toBe('Text formatting')
  expect(names).toEqual([
    ['Bold', 'false'],
    ['Italic', 'false'],
    ['Underline', 'false'],
    ['Bulleted list', 'false'],
    ['Numbered list', 'false'],
  ])
  expect(region().getAttribute('aria-multiline')).toBe('true')
  expect(region().getAttribute('aria-label')).toBe('Trip note')
  expect(region().getAttribute('aria-placeholder')).toBe(
    'Write a note for the trip',
  )
  expect(region().getAttribute('contenteditable')).toBe('true')
  expect(region().textContent).toContain('Packing list for the lake weekend')
  expect(keptText()).toBe(SAMPLE_DOCUMENT)
})

test('the buttons follow the caret: in bold text Bold says aria-pressed, and out of it the button is off again', async () => {
  // Arrange
  await drawSpecimen()
  editing.on.add('bold')

  // Act
  await putCaretInRegion()
  const inBold = formatButton('Bold').getAttribute('aria-pressed')
  editing.on.clear()
  await putCaretInRegion()

  // Assert
  expect(inBold).toBe('true')
  expect(formatButton('Bold').getAttribute('aria-pressed')).toBe('false')
})

test('a selection somewhere else on the page says nothing about the marks', async () => {
  // Arrange
  await drawSpecimen()
  editing.on.add('italic')

  // Act
  await act(async () => {
    document
      .getSelection()
      ?.selectAllChildren(container.querySelector('h1') ?? container)
    document.dispatchEvent(new Event('selectionchange'))
  })

  // Assert
  expect(formatButton('Italic').getAttribute('aria-pressed')).toBe('false')
})

test('a press on Italic runs the italic command, reads the marks back and says whether it is on', async () => {
  // Arrange
  await drawSpecimen()
  await putCaretInRegion()

  // Act
  await act(async () => {
    formatButton('Italic').click()
  })

  // Assert
  expect(editing.commands).toEqual([{ command: 'italic', value: undefined }])
  expect(formatButton('Italic').getAttribute('aria-pressed')).toBe('true')
  expect(statusLine()).toBe('Last action: Italic is on.')
})

test('a list button runs the list command and says that the list is on', async () => {
  // Arrange
  await drawSpecimen()
  await putCaretInRegion()

  // Act
  await act(async () => {
    formatButton('Bulleted list').click()
  })

  // Assert
  expect(editing.commands).toEqual([
    { command: 'insertUnorderedList', value: undefined },
  ])
  expect(statusLine()).toBe('Last action: Bulleted list is on.')
})

test('a list command that leaves the caret at the start of the first item gets the caret put back where it was in the text', async () => {
  // Arrange
  await drawSpecimen()
  const region = container.querySelector<HTMLElement>('[role="textbox"]')
  const text = region?.querySelector('p:last-child')?.firstChild
  // The sample note ends with a paragraph of text
  if (region === null || text === undefined || text === null) {
    throw new Error('The sample note has no last paragraph.')
  }
  document.getSelection()?.collapse(text, 9)
  // The stand-in does what Chromium does: the text moves into a list and the caret goes to the start of it
  editing.afterCommand = (command): void => {
    // Only a list command moves the text and the caret
    if (command === 'insertUnorderedList') {
      document.getSelection()?.collapse(region.querySelector('li'), 0)
    }
  }

  // Act
  await act(async () => {
    formatButton('Bulleted list').click()
  })

  // Assert
  const selection = document.getSelection()
  expect(selection?.anchorNode?.textContent).toBe('Leave by nine on Saturday.')
  expect(selection?.anchorOffset).toBe(9)
})

test('a button pressed before the reader ever clicked in the text puts the caret in the text first', async () => {
  // Arrange
  await drawSpecimen()
  document.getSelection()?.removeAllRanges()

  // Act
  await act(async () => {
    formatButton('Underline').click()
  })

  // Assert
  expect(document.activeElement).toBe(region())
  expect(editing.commands).toEqual([{ command: 'underline', value: undefined }])
})

test('a button pressed from the keyboard, with the focus on the toolbar, gives the region the focus before the command runs, so that the three engines act alike', async () => {
  // Arrange
  await drawSpecimen()
  await putCaretInRegion()
  const focusAtCommand: (Element | null)[] = []
  editing.afterCommand = (): void => {
    focusAtCommand.push(document.activeElement)
  }
  const bold = formatButton('Bold')
  bold.focus()

  // Act
  await act(async () => {
    bold.click()
  })

  // Assert
  expect(focusAtCommand).toEqual([region()])
  expect(document.activeElement).toBe(region())
})

test('a press on the toolbar is cancelled, so that the text keeps the selection the command acts on', async () => {
  // Arrange
  await drawSpecimen()
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })

  // Act
  await act(async () => {
    formatButton('Bold').dispatchEvent(press)
  })

  // Assert
  expect(press.defaultPrevented).toBe(true)
})

test('Ctrl or Cmd with B, I and U format the text and stop the browser from using the key, and other keys are left alone', async () => {
  // Arrange
  await drawSpecimen()
  await putCaretInRegion()

  // Act
  const bold = await pressInRegion('b', { ctrlKey: true })
  const italic = await pressInRegion('i', { metaKey: true })
  const underline = await pressInRegion('U', { ctrlKey: true })
  const plain = await pressInRegion('b')
  const undo = await pressInRegion('z', { ctrlKey: true })

  // Assert
  expect(editing.commands.map((entry) => entry.command)).toEqual([
    'bold',
    'italic',
    'underline',
  ])
  expect(
    [bold, italic, underline].map((event) => event.defaultPrevented),
  ).toEqual([true, true, true])
  expect([plain, undo].map((event) => event.defaultPrevented)).toEqual([
    false,
    false,
  ])
})

/**
 * Sends a paste event to the region that carries a made-up clipboard.
 *
 * @param text - What the clipboard holds as text; empty for a clipboard with no text.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function pasteIntoRegion(text: string): Promise<Event> {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: () => text },
  })
  await act(async () => {
    region().dispatchEvent(event)
  })
  return event
}

test('a paste is put in as plain text and says how many characters came in', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = await pasteIntoRegion('Lake map, 41 characters long, no style')

  // Assert
  expect(event.defaultPrevented).toBe(true)
  expect(editing.commands).toEqual([
    { command: 'insertText', value: 'Lake map, 41 characters long, no style' },
  ])
  expect(statusLine()).toBe('Last action: Pasted as plain text, 38 characters.')
})

test('a paste with no text on the clipboard is left to the browser', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = await pasteIntoRegion('')

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(editing.commands).toEqual([])
})

test('an edit makes the page read the region again: the document it keeps follows, and an emptied region shows its placeholder', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    region().innerHTML = '<div>Typed in <b>bold</b></div>'
    region().dispatchEvent(new Event('input', { bubbles: true }))
  })
  const afterTyping = keptText()
  await act(async () => {
    region().replaceChildren()
    region().dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(afterTyping).toBe('<p>Typed in <strong>bold</strong></p>')
  expect(region().hasAttribute('data-empty')).toBe(true)
  expect(keptText()).toBe('(nothing yet)')
})

test('Clear note empties the region, shows the placeholder, puts the caret in it and says so', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Clear note').click()
  })

  // Assert
  expect(region().textContent).toBe('')
  expect(region().hasAttribute('data-empty')).toBe(true)
  expect(document.activeElement).toBe(region())
  expect(keptText()).toBe('(nothing yet)')
  expect(statusLine()).toBe('Last action: Note cleared. The placeholder shows.')
})

test('Clear note puts the caret in the region with the page where it stood, though the engine scrolls the page to the region as it focuses it', async () => {
  // Arrange
  await drawSpecimen()
  const page = document.body.appendChild(document.createElement('div'))
  page.style.overflowY = 'auto'
  page.append(container)
  page.scrollTop = 173
  const engineFocus = HTMLElement.prototype.focus
  // WebKit on Linux scrolls to an editable region that a real click focuses, whatever preventScroll says (#850)
  vi.spyOn(region(), 'focus').mockImplementation(function (
    this: HTMLElement,
    options,
  ) {
    engineFocus.call(this, options)
    page.scrollTop = 0
  })

  // Act
  await act(async () => {
    buttonNamed('Clear note').click()
  })

  // Assert
  expect(document.activeElement).toBe(region())
  expect(page.scrollTop).toBe(173)
})

test('Load sample puts the sample note back after the note was cleared', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Clear note').click()
  })

  // Act
  await act(async () => {
    buttonNamed('Load sample').click()
  })

  // Assert
  expect(region().hasAttribute('data-empty')).toBe(false)
  expect(keptText()).toBe(SAMPLE_DOCUMENT)
  expect(statusLine()).toBe('Last action: Sample note loaded.')
})

test('Read only makes the region unchangeable, says aria-readonly, dims the toolbar and turns Clear note and Load sample off', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Read only').click()
  })

  // Assert
  expect(buttonNamed('Read only').getAttribute('aria-pressed')).toBe('true')
  expect(region().getAttribute('contenteditable')).toBe('false')
  expect(region().getAttribute('aria-readonly')).toBe('true')
  expect(formatButton('Bold').hasAttribute('data-disabled')).toBe(true)
  expect(buttonNamed('Clear note').disabled).toBe(true)
  expect(buttonNamed('Load sample').disabled).toBe(true)
  expect(statusLine()).toBe(
    'Last action: Read only. Typing and formatting are off.',
  )
})

test('Read only pressed again gives the editing back', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Read only').click()
  })

  // Act
  await act(async () => {
    buttonNamed('Read only').click()
  })

  // Assert
  expect(region().getAttribute('contenteditable')).toBe('true')
  expect(region().getAttribute('aria-readonly')).toBe('false')
  expect(buttonNamed('Clear note').disabled).toBe(false)
  expect(statusLine()).toBe('Last action: Editing is on.')
})

test('the key of states names every state of the editor', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Empty with placeholder',
    'Focus',
    'Formatted',
    'Button at rest',
    'Button hover',
    'Button focus',
    'On at the caret',
    'Shortcuts',
    'Pasted as plain text',
    'Read only',
    'Clear note is off',
    'Touch',
  ])
})
