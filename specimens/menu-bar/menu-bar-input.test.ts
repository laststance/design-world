// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import {
  firstEnabledItem,
  isSideArrow,
  litByOpening,
  neighbourWord,
} from './menu-bar-input.ts'

afterEach(() => {
  document.body.replaceChildren()
})

/**
 * Builds a menu bar of the words File, Edit and View, with the given one's menu open.
 *
 * @param openWord - The word whose menu is open; none when every menu is closed.
 * @returns The bar, on the page.
 */
function barWith(openWord: string | null): HTMLElement {
  const bar = document.body.appendChild(document.createElement('div'))
  bar.setAttribute('role', 'menubar')
  // Each word is a button that has a menu, expanded only where it is the open one
  for (const word of ['File', 'Edit', 'View']) {
    const button = bar.appendChild(document.createElement('button'))
    button.setAttribute('role', 'menuitem')
    button.setAttribute('aria-haspopup', 'menu')
    button.setAttribute('aria-expanded', String(word === openWord))
    button.textContent = word
  }
  return bar
}

/**
 * Builds a menu from the roles of its items, in order, with the given ones switched off.
 *
 * @param items - Each item's role and words, and whether it is switched off.
 * @returns The menu's box, on the page.
 */
function menuOf(
  items: readonly {
    readonly role: string
    readonly text: string
    readonly isOff?: boolean
  }[],
): HTMLElement {
  const menu = document.body.appendChild(document.createElement('div'))
  menu.setAttribute('role', 'menu')
  // Each item becomes one element of the menu
  for (const item of items) {
    const element = menu.appendChild(document.createElement('div'))
    element.setAttribute('role', item.role)
    element.textContent = item.text
    // A switched-off item says so as Base UI's item does
    if (item.isOff === true) {
      element.setAttribute('aria-disabled', 'true')
    }
  }
  return menu
}

test('the Right and Left arrows hand the reader over to the neighbour menu', () => {
  // Arrange
  const keys = ['ArrowRight', 'ArrowLeft']

  // Act
  const answers = keys.map(isSideArrow)

  // Assert
  expect(answers).toEqual([true, true])
})

test('the Down and Up arrows, Enter and a letter hand the reader over to no neighbour', () => {
  // Arrange
  const keys = ['ArrowDown', 'ArrowUp', 'Enter', 'p', 'Home']

  // Act
  const answers = keys.map(isSideArrow)

  // Assert
  expect(answers).toEqual([false, false, false, false, false])
})

test('a press, a touch and the pointer over a word open its menu for the pointer', () => {
  // Arrange
  const events = [
    new MouseEvent('click', { detail: 1 }),
    new PointerEvent('pointerdown'),
    new MouseEvent('mouseenter'),
    new Event('touchstart'),
  ]

  // Act
  const litBy = events.map(litByOpening)

  // Assert
  expect(litBy).toEqual(['pointer', 'pointer', 'pointer', 'pointer'])
})

test('a key, Enter on a word and the focus an arrow moved to the neighbour word open a menu for the keys', () => {
  // Arrange
  const events = [
    new KeyboardEvent('keydown', { key: 'ArrowDown' }),
    new MouseEvent('click', { detail: 0 }),
    new FocusEvent('focus'),
    undefined,
  ]

  // Act
  const litBy = events.map(litByOpening)

  // Assert
  expect(litBy).toEqual(['keys', 'keys', 'keys', 'keys'])
})

test('with File open, the Right arrow hands over to Edit and the Left arrow, wrapping, to View', () => {
  // Arrange
  const bar = barWith('File')

  // Act
  const after = neighbourWord(bar, 1)?.textContent
  const before = neighbourWord(bar, -1)?.textContent

  // Assert
  expect([after, before]).toEqual(['Edit', 'View'])
})

test('with View open, the Right arrow wraps to File', () => {
  // Arrange
  const bar = barWith('View')

  // Act
  const after = neighbourWord(bar, 1)?.textContent

  // Assert
  expect(after).toBe('File')
})

test('with no menu open, or no bar on the page, there is no neighbour to hand over to', () => {
  // Arrange
  const closed = barWith(null)

  // Act
  const answers = [neighbourWord(closed, 1), neighbourWord(null, 1)]

  // Assert
  expect(answers).toEqual([null, null])
})

test('the first usable item of the Edit menu is Cut, since Undo and Redo are switched off', () => {
  // Arrange
  const menu = menuOf([
    { role: 'menuitem', text: 'Undo', isOff: true },
    { role: 'menuitem', text: 'Redo', isOff: true },
    { role: 'menuitem', text: 'Cut' },
    { role: 'menuitem', text: 'Copy' },
  ])

  // Act
  const item = firstEnabledItem(menu)

  // Assert
  expect(item?.textContent).toBe('Cut')
})

test('the first usable item of the View menu is its checkbox item', () => {
  // Arrange
  const menu = menuOf([
    { role: 'menuitemcheckbox', text: 'Show ruler' },
    { role: 'menuitemradio', text: 'Small' },
  ])

  // Act
  const item = firstEnabledItem(menu)

  // Assert
  expect(item?.textContent).toBe('Show ruler')
})

test('a menu that is not on the page has no first usable item', () => {
  // Arrange
  const menu = null

  // Act
  const item = firstEnabledItem(menu)

  // Assert
  expect(item).toBeNull()
})
