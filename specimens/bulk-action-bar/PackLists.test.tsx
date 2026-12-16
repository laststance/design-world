// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import FloatingBar from './FloatingBar.tsx'
import Inspector from './Inspector.tsx'
import SmartSelect from './SmartSelect.tsx'
import StickyHeader from './StickyHeader.tsx'
import ToolbarSwap from './ToolbarSwap.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root | undefined
let container: HTMLElement

/**
 * Makes the page answer that its reader asked for reduced motion, so that a bar that is no longer wanted goes at once, as
 * the tests of the lists' own behaviour expect; the tests of the bar's exit say what it does otherwise.
 */
function askForReducedMotion(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

beforeEach(() => {
  askForReducedMotion()
})

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws a specimen on the page and waits until it is there.
 *
 * @param specimen - The specimen's element.
 */
async function mount(specimen: ReactElement): Promise<void> {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root?.render(specimen)
  })
}

/**
 * Finds an element by a selector.
 *
 * @param selector - A CSS selector.
 * @returns The first element that matches it.
 * @throws When the page has none.
 */
function find(selector: string): HTMLElement {
  // The live section comes first, since the key of states under it holds samples of the same words
  const section = document.body.querySelector('section[data-specimen-overlay]')
  const found =
    section?.querySelector<HTMLElement>(selector) ??
    document.body.querySelector<HTMLElement>(selector)
  // An element the page lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return found
}

/**
 * Finds a button by its words.
 *
 * @param words - The button's text.
 * @returns The button.
 * @throws When the page has none with that text.
 */
function button(words: string): HTMLElement {
  const found = Array.from(
    document.body
      .querySelector('section[data-specimen-overlay]')
      ?.querySelectorAll('button') ?? [],
  ).find((candidate) => candidate.textContent === words)
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${words}.`)
  }
  return found
}

/**
 * Finds a check box by its name.
 *
 * @param name - The check box's `aria-label`.
 * @returns The check box.
 */
function box(name: string): HTMLElement {
  return find(`[role="checkbox"][aria-label="${name}"]`)
}

/**
 * Presses an element with the mouse or a finger, with modifier keys held when asked.
 *
 * @param target - The element.
 * @param modifiers - The modifier keys held down.
 */
async function click(
  target: HTMLElement,
  modifiers: MouseEventInit = {},
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ...modifiers,
      }),
    )
  })
}

/**
 * Presses a key on an element.
 *
 * @param target - The element that has the keyboard.
 * @param key - The key's name.
 * @param modifiers - The modifier keys held down.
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
 * Types words into a search field.
 *
 * @param words - What the reader types.
 */
async function search(words: string): Promise<void> {
  const field = find('input[type="search"]')
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, words)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Says what the live message under the page's title reads.
 *
 * @returns The sentence.
 */
function message(): string | null {
  return find('[role="status"]').textContent
}

test('toolbar swap: ticking a pack swaps the search for the count and the actions, and the cross brings the search back', async () => {
  // Arrange
  await mount(<ToolbarSwap />)
  const searchBefore = document.body.querySelector('input[type="search"]')

  // Act
  await click(box('Select Aster ledger'))
  const swapped = find(
    '[role="group"][aria-label="Actions for the ticked packs"]',
  ).textContent
  const searchAfter = document.body.querySelector('input[type="search"]')
  await click(find('button[aria-label="Clear selection"]'))

  // Assert
  expect(searchBefore).not.toBeNull()
  expect(searchAfter).toBeNull()
  expect(swapped).toContain('1 selected')
  expect(swapped).toContain('Copy to…')
  expect(swapped).toContain('Delete 1 pack')
  expect(document.body.querySelector('input[type="search"]')).not.toBeNull()
})

test('toolbar swap: the chip keeps the search the count belongs to, and a locked pack is skipped by Delete after a second question', async () => {
  // Arrange
  await mount(<ToolbarSwap />)
  await search('ir')
  await click(box('Select all packs'))

  // Act
  const chip = find('[role="group"]').textContent
  await click(button('Delete 2 packs'))
  const question = find('[role="group"]').textContent
  await click(button('Delete 1'))

  // Assert
  expect(chip).toContain('In "ir"')
  expect(question).toContain('Delete 2 packs?')
  expect(question).toContain('1 pack locked will be skipped.')
  expect(message()).toBe('Deleted 1 pack. 1 pack locked, left alone.')
})

test('toolbar swap: a Shift-press on a second box ticks the range, Ctrl with A ticks every pack and Escape puts the swap away', async () => {
  // Arrange
  await mount(<ToolbarSwap />)

  // Act
  await click(box('Select Aster ledger'))
  await click(box('Select Dune sketches'), { shiftKey: true })
  const range = message()
  await press(box('Select Aster ledger'), 'a', { ctrlKey: true })
  const all = message()
  await press(box('Select Aster ledger'), 'Escape')

  // Assert
  expect(range).toBe('4 packs selected.')
  expect(all).toBe('24 packs selected.')
  expect(message()).toBe('Selection cleared.')
  expect(document.body.querySelector('input[type="search"]')).not.toBeNull()
})

test('floating bar: ticking a pack raises the bar, and the x key ticks the row the keyboard is in', async () => {
  // Arrange
  await mount(<FloatingBar />)
  const barBefore = document.body.querySelector('[role="region"]')

  // Act
  await press(find('[data-pack="pack-3"]'), 'x')
  const barText = find('[role="region"]').textContent
  await press(find('[data-pack="pack-4"]'), 'x')

  // Assert
  expect(barBefore).toBeNull()
  expect(barText).toContain('1 selected')
  expect(find('[role="region"]').textContent).toContain('2 selected')
  expect(find('[data-pack="pack-3"]').getAttribute('data-selected')).toBe('')
})

test('floating bar: the x key does nothing while a field is typed in, and Escape takes the bar away', async () => {
  // Arrange
  await mount(<FloatingBar />)
  await click(box('Select Birch notes'))

  // Act
  await press(find('input[type="search"]'), 'x')
  const countAfterTyping = find('[role="region"]').textContent
  await press(box('Select Birch notes'), 'Escape')

  // Assert
  expect(countAfterTyping).toContain('1 selected')
  expect(document.body.querySelector('[role="region"]')).toBeNull()
})

test('floating bar: a pointer over a row lets the x key act on it, and leaving it lets go', async () => {
  // Arrange
  await mount(<FloatingBar />)
  const row = find('[data-pack="pack-5"]')

  // Act
  await act(async () => {
    row.dispatchEvent(
      new PointerEvent('pointerover', {
        pointerType: 'mouse',
        bubbles: true,
      }),
    )
  })
  await press(find('input[type="search"]'), 'x')
  const typed = document.body.querySelector('[role="region"]')
  await press(row.parentElement ?? row, 'x')
  const hovered = find('[role="region"]').textContent
  await act(async () => {
    row.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }))
  })

  // Assert
  expect(typed).toBeNull()
  expect(hovered).toContain('1 selected')
  expect(row.getAttribute('data-selected')).toBe('')
})

test('floating bar: Delete asks again with the focus on Cancel, Cancel puts the question away with the focus back on Delete, and the answer Delete takes the packs out (#1079)', async () => {
  // Arrange
  await mount(<FloatingBar />)
  await click(box('Select Aster ledger'))
  await click(box('Select Birch notes'))

  // Act
  await click(button('Delete 2 packs'))
  const focusedWhileAsking = document.activeElement?.textContent
  const question = find('[role="region"]').textContent
  await click(button('Cancel'))
  const focusedAfterCancel = document.activeElement?.textContent
  const afterCancel = message()
  await click(button('Delete 2 packs'))
  await click(button('Delete 2'))

  // Assert
  expect(focusedWhileAsking).toBe('Cancel')
  expect(question).toContain('Delete 2 packs?')
  expect(question).toContain('This takes 2 packs out of the list.')
  expect(focusedAfterCancel).toBe('Delete 2 packs')
  expect(afterCancel).toBe('Delete cancelled.')
  expect(message()).toBe('Deleted 2 packs.')
  expect(document.body.querySelector('[role="region"]')).toBeNull()
})

test('sticky header: the header sorts by name until a pack is ticked, then holds the count and the actions', async () => {
  // Arrange
  await mount(<StickyHeader />)
  const sortBefore = find('button[aria-label="Sort by name, A to Z"]')

  // Act
  await click(sortBefore)
  const sortAfter = find('button[aria-label="Sort by name, Z to A"]')
  await click(box('Select Yarrow letters'))
  const header = find(
    '[role="group"][aria-label="Actions for the ticked packs"]',
  )

  // Assert
  expect(sortAfter).not.toBeNull()
  expect(header.textContent).toContain('1 selected')
  expect(header.textContent).toContain('Clear')
  expect(find('input[type="search"]')).not.toBeNull()
})

test('sticky header: the count of packs follows the search and the shelf', async () => {
  // Arrange
  await mount(<StickyHeader />)

  // Act
  const header = find('[role="group"][aria-label="List header"]')
  const before = header.textContent
  await search('oak')
  const afterSearch = find(
    '[role="group"][aria-label="List header"]',
  ).textContent
  const shelf = find('select')
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )?.set?.call(shelf, 'birch')
    shelf.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const afterShelf = find('section[data-specimen-overlay]').textContent

  // Assert
  expect(before).toContain('24 packs')
  expect(afterSearch).toContain('1 pack')
  expect(afterShelf).toContain('No packs match.')
})

test('sticky header: a search that matches nothing says so in words', async () => {
  // Arrange
  await mount(<StickyHeader />)

  // Act
  await search('zzzz')

  // Assert
  expect(document.body.textContent).toContain('No packs match.')
})

test('smart select: a filtered select offers every pack in a banner, and taking the offer ticks all 24 and clears the search', async () => {
  // Arrange
  await mount(<SmartSelect />)
  await search('re')
  await click(box('Select all packs'))

  // Act
  const banner = find('div[role="status"]')
  const offered = document.body.textContent
  await click(button('Select all 24 packs'))

  // Assert
  expect(banner).not.toBeNull()
  expect(offered).toContain('in this view are selected.')
  expect(message()).toBe('24 packs selected.')
  expect(find('section[data-specimen-overlay]').textContent).not.toContain(
    'in this view are selected.',
  )
})

test('smart select: the scope menu selects the packs of one state with a count beside it', async () => {
  // Arrange
  await mount(<SmartSelect />)

  // Act
  await click(find('button[aria-label="Choose what to select"]'))
  const items = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
  const broken = items.find((item) =>
    item.textContent?.startsWith('Broken link'),
  )
  await click(
    broken instanceof HTMLElement ? broken : find('[role="menuitem"]'),
  )

  // Assert
  expect(items.length).toBeGreaterThan(6)
  expect(broken?.textContent).toBe('Broken link3')
  expect(message()).toBe('3 packs selected.')
})

test('inspector: a click selects one pack and the panel names it, a Ctrl-click adds one, a Shift-click extends a range', async () => {
  // Arrange
  await mount(<Inspector />)
  const nothing = find('section[aria-label="Selection"]').textContent

  // Act
  await click(find('[data-pack="pack-2"]'))
  const single = find('section[aria-label="Selection"]').textContent
  await click(find('[data-pack="pack-6"]'), { ctrlKey: true })
  await click(find('[data-pack="pack-9"]'), { shiftKey: true })

  // Assert
  expect(nothing).toContain('Nothing selected')
  expect(single).toContain('Birch notes')
  expect(find('[data-pack="pack-2"]').getAttribute('aria-selected')).toBe(
    'true',
  )
  expect(find('[data-pack="pack-8"]').getAttribute('aria-selected')).toBe(
    'true',
  )
  expect(find('section[aria-label="Selection"]').textContent).toContain(
    '5 packs selected',
  )
})

test('inspector: the arrows move the focus, Shift with an arrow extends, Space adds a row and a cross takes a member out', async () => {
  // Arrange
  await mount(<Inspector />)
  const list = find('[role="listbox"]')

  // Act
  await press(list, ' ')
  await press(find('[data-pack="pack-1"]'), 'ArrowDown', { shiftKey: true })
  await press(find('[data-pack="pack-2"]'), 'ArrowDown', { shiftKey: true })
  const extended = find('section[aria-label="Selection"]').textContent
  await press(find('[data-pack="pack-3"]'), 'ArrowUp')
  await press(find('[data-pack="pack-2"]'), ' ')
  await click(
    find('button[aria-label="Remove Aster ledger from the selection"]'),
  )

  // Assert
  expect(extended).toContain('3 packs selected')
  expect(find('section[aria-label="Selection"]').textContent).toContain(
    '1 pack',
  )
})

test('inspector: the Tap adds switch makes a plain tap add one pack instead of replacing the selection', async () => {
  // Arrange
  await mount(<Inspector />)
  await click(find('[data-pack="pack-1"]'))

  // Act
  await click(button('Tap adds to selection'))
  await click(find('[data-pack="pack-3"]'))

  // Assert
  expect(button('Tap adds to selection').getAttribute('aria-pressed')).toBe(
    'true',
  )
  expect(find('section[aria-label="Selection"]').textContent).toContain(
    '2 packs selected',
  )
})

test('inspector: Delete in the panel asks a second question and the context menu holds the same actions', async () => {
  // Arrange
  await mount(<Inspector />)
  await click(find('[data-pack="pack-1"]'))
  await click(find('[data-pack="pack-2"]'), { ctrlKey: true })

  // Act
  await click(button('Delete 2 packs'))
  const question = find('section[aria-label="Selection"]').textContent
  await click(button('Cancel'))
  await act(async () => {
    find('[data-pack="pack-5"]').dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
    )
  })

  // Assert
  expect(question).toContain('Delete 2 packs?')
  expect(find('[data-pack="pack-5"]').getAttribute('aria-selected')).toBe(
    'true',
  )
  expect(find('section[aria-label="Selection"]').textContent).toContain(
    'Ember stamps',
  )
})
