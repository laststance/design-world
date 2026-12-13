// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import Mnemonics from './Mnemonics.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen.
 *
 * @param initialState - The state the host starts the specimen in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  initialState: SpecimenState = 'closed',
): Promise<void> {
  await act(async () => {
    root.render(<Mnemonics initialState={initialState} />)
  })
}

/**
 * Presses a letter on the physical keyboard, with or without Alt.
 *
 * @param letter - The letter.
 * @param hasAlt - Whether Alt is held.
 * @param isRepeat - Whether the press is the repeat of a held key.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function pressKey(
  letter: string,
  hasAlt = false,
  isRepeat = false,
): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', {
    code: `Key${letter.toUpperCase()}`,
    key: hasAlt ? 'ƒ' : letter,
    altKey: hasAlt,
    repeat: isRepeat,
    bubbles: true,
    cancelable: true,
  })
  await act(async () => {
    window.dispatchEvent(event)
  })
  return event
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's accessible name or words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's name.
 */
async function press(name: string): Promise<void> {
  await act(async () => {
    buttonNamed(name).click()
  })
}

/**
 * Reads a part of the key strip.
 *
 * @param part - The `data-` name of the part: `seen`, `reached`, `phase` or `message`.
 * @returns The part's text.
 */
function strip(part: string): string {
  return container.querySelector(`[data-${part}]`)?.textContent ?? ''
}

test('the specimen starts idle with no key seen and every menu name closed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const closed = Array.from(container.querySelectorAll('[data-menu]')).map(
    (button) => button.getAttribute('aria-expanded'),
  )

  // Assert
  expect(strip('phase')).toBe('Idle')
  expect(strip('seen')).toBe('none yet')
  expect(strip('reached')).toBe('nothing')
  expect(closed).toEqual(['false', 'false', 'false', 'false'])
})

test('holding Alt and pressing F opens the File menu and the strip shows the keys and the control reached', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = await pressKey('f', true)

  // Assert
  expect(strip('seen')).toBe('AltF')
  expect(strip('reached')).toBe('File menu')
  expect(strip('phase')).toBe('Menu open')
  expect(buttonNamed('File').getAttribute('aria-expanded')).toBe('true')
  expect(event.defaultPrevented).toBe(true)
})

test('with the File menu open, pressing S alone runs Save and the document shows the command', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('f', true)

  // Act
  const event = await pressKey('s')

  // Assert
  expect(strip('command')).toBe('Last command: Save')
  expect(strip('phase')).toBe('Key pressed')
  expect(strip('reached')).toBe('File > Save')
  expect(buttonNamed('File').getAttribute('aria-expanded')).toBe('false')
  expect(event.defaultPrevented).toBe(false)
})

test('a letter on its own with no menu open says it needs Alt and moves nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressKey('f')

  // Assert
  expect(strip('phase')).toBe('No match')
  expect(strip('message')).toBe(
    'F on its own reaches nothing: with no menu open, a letter needs Alt.',
  )
})

test('Alt and a letter that no menu has says no match', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressKey('q', true)

  // Assert
  expect(strip('phase')).toBe('No match')
  expect(strip('message')).toBe('Alt + Q reaches no menu of the bar.')
})

test('a held key that repeats counts once', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('e', true)

  // Act
  await pressKey('c')
  await pressKey('c', false, true)

  // Assert
  expect(
    container
      .querySelector('[data-item-id="copy"]')
      ?.getAttribute('data-highlighted'),
  ).toBe('true')
})

test('on the physical keyboard, C twice in the Edit menu cycles from Copy to Clear and moves the focus with the highlight', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('e', true)

  // Act
  await pressKey('c')
  const afterFirst = document.activeElement?.getAttribute('data-item-id')
  await pressKey('c')
  const afterSecond = document.activeElement?.getAttribute('data-item-id')

  // Assert
  expect(afterFirst).toBe('copy')
  expect(afterSecond).toBe('clear')
  expect(strip('phase')).toBe('Conflict cycling')
  expect(strip('reached')).toBe('Edit > Clear')
})

test('Enter on the highlighted item of a shared letter runs it', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('e', true)
  await pressKey('c')
  await pressKey('c')

  // Act
  await act(async () => {
    // Enter on a focused button is a click with no pointer detail
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.click()
    }
  })

  // Assert
  expect(strip('command')).toBe('Last command: Clear')
  expect(strip('message')).toBe('Enter ran Clear. The Edit menu closed.')
})

test('on-screen keys do the same job and leave the focus on the key that was pressed', async () => {
  // Arrange
  await drawSpecimen()
  await press('Edit')

  // Act
  await press('Key C')

  // Assert
  expect(strip('phase')).toBe('Conflict cycling')
  expect(
    container
      .querySelector('[data-item-id="copy"]')
      ?.getAttribute('data-highlighted'),
  ).toBe('true')
  expect(document.activeElement?.hasAttribute('data-item-id')).toBe(false)
})

test('the letter of the disabled Undo finds it, runs nothing and keeps the menu open', async () => {
  // Arrange
  await drawSpecimen()
  await press('Edit')

  // Act
  await press('Key U')

  // Assert
  expect(strip('phase')).toBe('Disabled item')
  expect(strip('command')).toBe('Last command: none yet')
  expect(
    container
      .querySelector('[data-item-id="undo"]')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
  expect(buttonNamed('Edit').getAttribute('aria-expanded')).toBe('true')
})

test('the on-screen Alt is held for the next letter and then lets go', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Alt')
  const held = buttonNamed('Alt').getAttribute('aria-pressed')
  await press('Key V')

  // Assert
  expect(held).toBe('true')
  expect(strip('reached')).toBe('View menu')
  expect(buttonNamed('Alt').getAttribute('aria-pressed')).toBe('false')
})

test('Escape closes the open menu', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('h', true)

  // Act
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
      }),
    )
  })

  // Assert
  expect(buttonNamed('Help').getAttribute('aria-expanded')).toBe('false')
  expect(strip('message')).toBe('Escape closed the menu.')
})

test('Escape from inside the open Edit menu closes it and gives the focus to Edit, never to the page body', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('e', true)
  await pressKey('c')

  // Act
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
      }),
    )
  })

  // Assert
  expect(buttonNamed('Edit').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(buttonNamed('Edit'))
})

test('a letter that runs an item from inside the open Edit menu closes it and gives the focus to Edit, never to the page body', async () => {
  // Arrange
  await drawSpecimen()
  await pressKey('e', true)
  await pressKey('c')

  // Act
  await pressKey('t')

  // Assert
  expect(strip('command')).toBe('Last command: Cut')
  expect(buttonNamed('Edit').getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(buttonNamed('Edit'))
})

test('Alt and F after Edit was closed give File the focus, and ArrowDown takes it into the File menu without scrolling (#948)', async () => {
  // Arrange
  await drawSpecimen()
  buttonNamed('Edit').focus()
  await pressKey('e', true)
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Act
  await pressKey('f', true)
  const focusAfterAlt = document.activeElement
  const arrow = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  })
  await act(async () => {
    window.dispatchEvent(arrow)
  })

  // Assert
  expect(focusAfterAlt).toBe(buttonNamed('File'))
  expect(arrow.defaultPrevented).toBe(true)
  expect(document.activeElement?.getAttribute('data-item-id')).toBe('new')
  expect(strip('message')).toBe(
    'The highlight is on New. Press Enter to run it.',
  )
})

test('with no menu open an arrow is left to the page and moves no focus (#948)', async () => {
  // Arrange
  await drawSpecimen()
  buttonNamed('View').focus()
  const arrow = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    window.dispatchEvent(arrow)
  })

  // Assert
  expect(arrow.defaultPrevented).toBe(false)
  expect(document.activeElement).toBe(buttonNamed('View'))
})

test('Control with a letter is left to the browser and changes nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        code: 'KeyF',
        key: 'f',
        ctrlKey: true,
        bubbles: true,
      }),
    )
  })

  // Assert
  expect(strip('phase')).toBe('Idle')
})

test('every mnemonic letter is underlined in the label of its control', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const underlined = Array.from(
    container.querySelectorAll('[data-menu] .underline'),
  ).map((mark) => mark.textContent)

  // Assert
  expect(underlined).toEqual(['F', 'E', 'V', 'H'])
})

test('the shared letter of the open Edit menu is named in a note and underlined in amber on both items', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const note = container.querySelector('[data-shared="c"]')?.textContent
  const amber = container.querySelectorAll(
    '[data-item-id] .decoration-amber-300',
  )

  // Assert
  expect(note).toBe(
    'C is on Copy and Clear: the key moves the highlight from one to the next.',
  )
  expect(amber).toHaveLength(2)
})

test('the open state starts with the Edit menu open', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const state = strip('phase')

  // Assert
  expect(state).toBe('Menu open')
  expect(buttonNamed('Edit').getAttribute('aria-expanded')).toBe('true')
})

test('the key under the window names the six states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('li h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Idle',
    'Menu open',
    'Key pressed',
    'Conflict cycling',
    'No match',
    'Disabled item',
  ])
})

test("the page says that the accesskey attribute has a chord the browser picks, and lists what the browsers' documentation lists", async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const text = container.textContent

  // Assert
  expect(text).toContain(
    "the browser and the platform pick its chord, and the browsers' own documentation lists Alt, Alt+Shift, Control+Option, Control+Alt and Control+Option+Shift as the ones in use.",
  )
})

/**
 * Lists which menus' panels the page leaves reachable: neither inert nor hidden from assistive technology.
 *
 * @returns The ids of those menus, in the order of the bar.
 */
function reachablePanels(): string[] {
  return Array.from(container.querySelectorAll('[data-menu-panel]'))
    .filter(
      (panel) =>
        !panel.hasAttribute('inert') &&
        panel.getAttribute('aria-hidden') !== 'true',
    )
    .map((panel) => panel.getAttribute('data-menu-panel') ?? '')
}

test('with no menu open every panel is inert and hidden from assistive technology, so that none holds a Tab stop', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const panels = container.querySelectorAll('[data-menu-panel]')

  // Assert
  expect(panels).toHaveLength(4)
  expect(reachablePanels()).toEqual([])
})

test('only the open menu keeps its panel reachable, and a click on another menu hands the panel over', async () => {
  // Arrange
  await drawSpecimen('open')
  const whileEditIsOpen = reachablePanels()

  // Act
  await press('File')

  // Assert
  expect(whileEditIsOpen).toEqual(['edit'])
  expect(reachablePanels()).toEqual(['file'])
})

test('each menu name controls a list that exists whether or not the menu is open, and every list id is used once', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const controlled = Array.from(container.querySelectorAll('[data-menu]')).map(
    (button) => {
      const id = button.getAttribute('aria-controls') ?? ''
      return container.querySelectorAll(`ul#${id}`).length
    },
  )

  // Assert
  expect(controlled).toEqual([1, 1, 1, 1])
})
