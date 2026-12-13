import { expect, test } from 'vitest'

import {
  MENUS,
  initialMnemonicState,
  keyPadLetters,
  labelParts,
  menuOf,
  mnemonicReducer,
  sharedLettersOf,
} from './mnemonic-model.ts'
import type { MnemonicAction, MnemonicState } from './mnemonic-model.ts'

/**
 * Runs a list of actions from the idle editor.
 *
 * @param actions - What happened, in order.
 * @param isOpen - Whether the editor starts with the Edit menu open.
 * @returns The editor afterwards.
 */
function afterActions(
  actions: readonly MnemonicAction[],
  isOpen = false,
): MnemonicState {
  return actions.reduce(mnemonicReducer, initialMnemonicState(isOpen))
}

/**
 * Makes the action of a letter pressed with Alt.
 *
 * @param letter - The letter.
 * @returns The action.
 */
function altKey(letter: string): MnemonicAction {
  return { type: 'key', letter, hasModifier: true }
}

/**
 * Makes the action of a letter pressed alone.
 *
 * @param letter - The letter.
 * @returns The action.
 */
function plainKey(letter: string): MnemonicAction {
  return { type: 'key', letter, hasModifier: false }
}

test('Alt and F open the File menu and the editor says which control the key reached', () => {
  // Arrange
  const keys = [altKey('f')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBe('file')
  expect(state.phase).toBe('menu-open')
  expect(state.reached).toBe('File menu')
  expect(state.message).toBe('Alt + F opened the File menu.')
})

test('Alt and a letter that no menu has reaches nothing and leaves the editor idle in its menus', () => {
  // Arrange
  const keys = [altKey('q')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBeNull()
  expect(state.phase).toBe('no-match')
  expect(state.reached).toBeNull()
  expect(state.message).toBe('Alt + Q reaches no menu of the bar.')
})

test('a letter on its own with no menu open reaches nothing and says a letter needs Alt', () => {
  // Arrange
  const keys = [plainKey('f')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBeNull()
  expect(state.phase).toBe('no-match')
  expect(state.message).toBe(
    'F on its own reaches nothing: with no menu open, a letter needs Alt.',
  )
})

test('with the File menu open, S alone runs Save and closes the menu', () => {
  // Arrange
  const keys = [altKey('f'), plainKey('s')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBeNull()
  expect(state.command).toBe('Save')
  expect(state.phase).toBe('key-pressed')
  expect(state.reached).toBe('File > Save')
  expect(state.message).toBe('S ran Save. The File menu closed.')
})

test('with a menu open, a letter that no item has reaches nothing and keeps the menu open', () => {
  // Arrange
  const keys = [altKey('f'), plainKey('q')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBe('file')
  expect(state.phase).toBe('no-match')
  expect(state.message).toBe('Q reaches no item of File.')
})

test('Alt and another menu letter switches from an open menu to that menu', () => {
  // Arrange
  const keys = [altKey('f'), altKey('v')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBe('view')
  expect(state.reached).toBe('View menu')
})

test('two items on the letter C make the first press highlight Copy and not run it', () => {
  // Arrange
  const keys = [altKey('e'), plainKey('c')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.phase).toBe('conflict')
  expect(state.highlightedId).toBe('copy')
  expect(state.command).toBeNull()
  expect(state.openMenu).toBe('edit')
  expect(state.message).toBe(
    'C is shared by Copy and Clear. The highlight is on Copy, 1 of 2. Press C for the next, or Enter to run it.',
  )
})

test('the second press of a shared letter moves the highlight to Clear and the third wraps back to Copy', () => {
  // Arrange
  const twice = afterActions([altKey('e'), plainKey('c'), plainKey('c')])

  // Act
  const thrice = mnemonicReducer(twice, plainKey('c'))

  // Assert
  expect(twice.highlightedId).toBe('clear')
  expect(twice.message).toContain('The highlight is on Clear, 2 of 2.')
  expect(thrice.highlightedId).toBe('copy')
})

test('Enter on the highlighted item of a shared letter runs that item', () => {
  // Arrange
  const keys: MnemonicAction[] = [
    altKey('e'),
    plainKey('c'),
    plainKey('c'),
    { type: 'activate', itemId: 'clear', via: 'key' },
  ]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.command).toBe('Clear')
  expect(state.phase).toBe('key-pressed')
  expect(state.message).toBe('Enter ran Clear. The Edit menu closed.')
})

test('the letter of a disabled item reaches it, runs nothing and keeps the menu open', () => {
  // Arrange
  const keys = [altKey('e'), plainKey('u')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.phase).toBe('disabled')
  expect(state.command).toBeNull()
  expect(state.openMenu).toBe('edit')
  expect(state.highlightedId).toBe('undo')
  expect(state.message).toBe(
    'Undo is disabled. It was reached, and nothing ran.',
  )
})

test('a click on an item runs it and says it was a click', () => {
  // Arrange
  const keys: MnemonicAction[] = [
    { type: 'toggle-menu', menu: 'help' },
    { type: 'activate', itemId: 'about', via: 'pointer' },
  ]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.command).toBe('About')
  expect(state.phase).toBe('idle')
  expect(state.message).toBe('A click ran About. The Help menu closed.')
})

test('a click on the open menu closes it and a click on another menu opens that one', () => {
  // Arrange
  const opened = afterActions([{ type: 'toggle-menu', menu: 'file' }])

  // Act
  const switched = mnemonicReducer(opened, {
    type: 'toggle-menu',
    menu: 'edit',
  })
  const closed = mnemonicReducer(switched, {
    type: 'toggle-menu',
    menu: 'edit',
  })

  // Assert
  expect(opened.openMenu).toBe('file')
  expect(switched.openMenu).toBe('edit')
  expect(closed.openMenu).toBeNull()
  expect(closed.phase).toBe('idle')
})

test('the on-screen Alt turns the next plain letter into Alt and that letter, and releases itself', () => {
  // Arrange
  const keys: MnemonicAction[] = [{ type: 'toggle-alt' }, plainKey('v')]

  // Act
  const state = afterActions(keys)

  // Assert
  expect(state.openMenu).toBe('view')
  expect(state.seen).toEqual({ letter: 'v', hasModifier: true })
  expect(state.isAltLatched).toBe(false)
})

test('the on-screen Alt says whether it is held or released', () => {
  // Arrange
  const held = afterActions([{ type: 'toggle-alt' }])

  // Act
  const released = mnemonicReducer(held, { type: 'toggle-alt' })

  // Assert
  expect(held.message).toBe(
    'Alt is held on the screen: the next letter counts as Alt + that letter.',
  )
  expect(released.message).toBe('Alt is released on the screen.')
})

test('Escape closes an open menu and does nothing with none open', () => {
  // Arrange
  const open = afterActions([altKey('h')])

  // Act
  const closed = mnemonicReducer(open, { type: 'escape' })
  const again = mnemonicReducer(closed, { type: 'escape' })

  // Assert
  expect(closed.openMenu).toBeNull()
  expect(closed.message).toBe('Escape closed the menu.')
  expect(again).toBe(closed)
})

test('activating an item with no menu open changes nothing', () => {
  // Arrange
  const state = initialMnemonicState(false)

  // Act
  const next = mnemonicReducer(state, {
    type: 'activate',
    itemId: 'save',
    via: 'pointer',
  })

  // Assert
  expect(next).toBe(state)
})

test('reset returns the editor to idle with nothing run', () => {
  // Arrange
  const state = afterActions([altKey('f'), plainKey('s')])

  // Act
  const next = mnemonicReducer(state, { type: 'reset' })

  // Assert
  expect(next.command).toBeNull()
  expect(next.phase).toBe('idle')
})

test('the open starting state is the Edit menu open, the one with a shared letter', () => {
  // Arrange
  const state = initialMnemonicState(true)

  // Act
  const letters = sharedLettersOf(menuOf(state.openMenu ?? 'file'))

  // Assert
  expect(state.openMenu).toBe('edit')
  expect(state.phase).toBe('menu-open')
  expect(letters).toEqual([{ letter: 'c', labels: ['Copy', 'Clear'] }])
})

test('only the Edit menu has a shared letter', () => {
  // Arrange
  const menus = MENUS

  // Act
  const withShared = menus
    .filter((menu) => sharedLettersOf(menu).length > 0)
    .map((menu) => menu.id)

  // Assert
  expect(withShared).toEqual(['edit'])
})

test('the label of an item is cut around the first matching letter without regard to case', () => {
  // Arrange
  const cases = [
    labelParts('Zoom out', 'o'),
    labelParts('File', 'F'),
    labelParts('Cut', 't'),
    labelParts('Open', 'x'),
  ]

  // Act
  const written = cases.map((parts) => [parts.before, parts.mark, parts.after])

  // Assert
  expect(written).toEqual([
    ['Z', 'o', 'om out'],
    ['', 'F', 'ile'],
    ['Cu', 't', ''],
    ['Open', '', ''],
  ])
})

test('the on-screen keys offer the menu letters when no menu is open and the item letters of an open menu, then a stray letter', () => {
  // Arrange
  const closed = keyPadLetters(null)

  // Act
  const edit = keyPadLetters('edit')

  // Assert
  expect(closed).toEqual(['f', 'e', 'v', 'h', 'q'])
  expect(edit).toEqual(['u', 't', 'c', 'p', 'q'])
})

test('ArrowDown and ArrowUp walk the open File menu from its name and wrap at its ends, and do nothing with no menu open (#948)', () => {
  // Arrange
  const fileOpen = mnemonicReducer(initialMnemonicState(false), {
    type: 'key',
    letter: 'f',
    hasModifier: true,
  })
  const steps: (1 | -1)[] = [1, 1, -1, -1, -1]

  // Act
  const walk: (string | null)[] = []
  steps.reduce((state, step) => {
    const next = mnemonicReducer(state, { type: 'arrow', step })
    walk.push(next.highlightedId)
    return next
  }, fileOpen)
  const closed = mnemonicReducer(initialMnemonicState(false), {
    type: 'arrow',
    step: 1,
  })

  // Assert
  expect(walk).toEqual(['new', 'open', 'new', 'print', 'save'])
  expect(closed.openMenu).toBeNull()
  expect(closed.highlightedId).toBeNull()
  expect(closed.message).toBe(
    'Hold Alt and press F, E, V or H to reach a menu.',
  )
})

test('ArrowUp from the name of the open Edit menu reaches its last item and says so on the strip (#948)', () => {
  // Arrange
  const editOpen = initialMnemonicState(true)

  // Act
  const moved = mnemonicReducer(editOpen, { type: 'arrow', step: -1 })

  // Assert
  expect(moved.highlightedId).toBe('paste')
  expect(moved.reached).toBe('Edit > Paste')
  expect(moved.phase).toBe('menu-open')
  expect(moved.message).toBe(
    'The highlight is on Paste. Press Enter to run it.',
  )
})
