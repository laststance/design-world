// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ActiveDescendant from './ActiveDescendant.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
let scrolled: Element[] = []

beforeEach(() => {
  scrolled = []
  // happy-dom draws nothing, so it has no scrolling: the test records which element the page asked to bring into view
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: function scrollIntoView(this: Element) {
      scrolled.push(this)
    },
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
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ActiveDescendant />)
  })
}

/**
 * Finds the text field.
 *
 * @returns The field.
 * @throws When the page has none.
 */
function field(): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    'input[role="combobox"]',
  )
  // A field the page does not have is a mistake of the test
  if (input === null) {
    throw new Error('The page has no combobox field.')
  }
  return input
}

/**
 * Presses a key on an element, as a keyboard does.
 *
 * @param target - The element that has the focus.
 * @param key - The key's name.
 */
function press(target: Element, key: string): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Types words into the field, as a keyboard does.
 *
 * @param words - The words the field holds afterwards.
 */
function type(words: string): void {
  act(() => {
    const input = field()
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(input, words)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads what the report says for one of its rows.
 *
 * @param row - The row's name: `expanded`, `activedescendant`, `focus`, `typing` or `announcement`.
 * @returns The row's words.
 */
function reported(row: string): string {
  return container.querySelector(`[data-report="${row}"]`)?.textContent ?? ''
}

/**
 * Chooses how the focus lives, by pressing the radio of that name.
 *
 * @param name - The radio's words.
 * @throws When the page has no such radio.
 */
function chooseFocus(name: string): void {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A radio the page does not have is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The page has no radio named ${name}.`)
  }
  act(() => {
    radio.click()
  })
}

test('Down Arrow opens the list and the field names the highlighted option by id while the field keeps the focus', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.focus()
  })

  // Act
  press(input, 'ArrowDown')
  press(input, 'ArrowDown')

  // Assert
  const named = input.getAttribute('aria-activedescendant')
  expect(named).toBe('trail-birch-hollow')
  expect(
    container.querySelector(`[id="${String(named)}"]`)?.getAttribute('role'),
  ).toBe('option')
  expect(input.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(input)
  expect(reported('activedescendant')).toBe('"trail-birch-hollow"')
})

test('the highlighted option is the one the page brings into view', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.focus()
  })

  // Act
  press(input, 'ArrowDown')
  press(input, 'ArrowDown')
  press(input, 'ArrowDown')

  // Assert
  expect(scrolled.at(-1)?.id).toBe('trail-cedar-ridge')
})

test('Enter chooses the highlighted option: its name stays in the field and the list closes', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.focus()
  })
  press(input, 'ArrowDown')
  press(input, 'ArrowDown')
  press(input, 'ArrowDown')

  // Act
  press(input, 'Enter')

  // Assert
  expect(input.value).toBe('Cedar Ridge')
  expect(input.getAttribute('aria-expanded')).toBe('false')
  expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  expect(container.querySelector('[data-combo-phase]')?.textContent).toBe(
    'Option chosen',
  )
})

test('Escape closes the open list without choosing', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.focus()
  })
  press(input, 'ArrowDown')

  // Act
  press(input, 'Escape')

  // Assert
  expect(input.getAttribute('aria-expanded')).toBe('false')
  expect(input.value).toBe('')
  expect(container.querySelector('[data-combo-phase]')?.textContent).toBe(
    'Closed',
  )
})

test('typing words that match nothing shows the No results state and the sentence says so', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  type('zzz')

  // Assert
  expect(container.querySelector('[data-combo-phase]')?.textContent).toBe(
    'No results',
  )
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'No trail matches "zzz".',
  )
  expect(field().getAttribute('aria-expanded')).toBe('false')
})

test('a click on an option chooses it', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.click()
  })

  // Act
  act(() => {
    container.querySelector<HTMLElement>('[id="trail-fern-gully"]')?.click()
  })

  // Assert
  expect(input.value).toBe('Fern Gully')
  expect(reported('announcement')).toBe(
    'Find a trail. Combo box. Collapsed. Fern Gully.',
  )
})

test('the closed trail is highlighted and announced as unavailable, and Enter on it keeps the list open', async () => {
  // Arrange
  await drawSpecimen()
  const input = field()
  act(() => {
    input.focus()
  })
  // Four presses of Down Arrow reach the closed trail
  for (let step = 0; step < 4; step += 1) {
    press(input, 'ArrowDown')
  }

  // Act
  const announced = reported('announcement')
  press(input, 'Enter')

  // Assert
  expect(announced).toBe('Dune Walk. Option. Unavailable. 4 of 8.')
  expect(
    container
      .querySelector('[id="trail-dune-walk"]')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
  expect(input.getAttribute('aria-expanded')).toBe('true')
  expect(input.value).toBe('')
})

test('with real focus the highlighted option takes the DOM focus, the field holds no id and a typed letter has no field to reach', async () => {
  // Arrange
  await drawSpecimen()
  chooseFocus('Move real focus')
  const input = field()
  act(() => {
    input.focus()
  })

  // Act
  press(input, 'ArrowDown')

  // Assert
  expect(document.activeElement?.id).toBe('trail-alder-bend')
  expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  expect(reported('focus')).toBe('option "Alder Bend"')
  expect(reported('typing')).toBe('nowhere')
})

test('with real focus Escape gives the DOM focus back to the field', async () => {
  // Arrange
  await drawSpecimen()
  chooseFocus('Move real focus')
  const input = field()
  act(() => {
    input.focus()
  })
  press(input, 'ArrowDown')

  // Act
  press(document.activeElement ?? input, 'Escape')

  // Assert
  expect(document.activeElement).toBe(input)
  expect(reported('focus')).toBe('the field')
})
