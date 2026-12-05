// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TokenInspector from './TokenInspector.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<TokenInspector />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a button by its words.
 *
 * @param words - The start of the button's text.
 * @returns The button.
 * @throws When the page has none that begins with those words.
 */
function button(words: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith(words),
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${words}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Finds the inspector panel.
 *
 * @returns The panel's section.
 * @throws When the page has none.
 */
function panel(): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    '[aria-labelledby="inspector-title"]',
  )
  // A page without the panel is a mistake of the test
  if (found === null) {
    throw new Error('The page has no inspector.')
  }
  return found
}

/**
 * Types a text into a field of the panel the way a browser does, so that React sees the change.
 *
 * @param label - The field's label.
 * @param text - What the field holds after the change.
 * @throws When the panel has no field with that label.
 */
async function typeInto(label: string, text: string): Promise<void> {
  const labelElement = Array.from(panel().querySelectorAll('label')).find(
    (candidate) => candidate.textContent === label,
  )
  const input =
    labelElement === undefined
      ? null
      : panel().querySelector<HTMLInputElement>(
          `#${CSS.escape(labelElement.htmlFor)}`,
        )
  // A field the panel lacks is a mistake of the test
  if (input === null) {
    throw new Error(`The panel has no field ${label}.`)
  }
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

test('the inspector opens on Card A with its fill bound to the token accent, and pressing the chosen layer again says that nothing is selected', async () => {
  // Arrange
  const opening = panel().textContent

  // Act
  await press(button('Card A'))
  const afterwards = panel().textContent
  const sections = panel().querySelectorAll('h3').length

  // Assert
  expect(opening).toContain('Card A, shape')
  expect(opening).toContain('accent')
  expect(afterwards).toContain(
    'Nothing is selected. Choose a layer in the list, or a shape on the canvas.',
  )
  expect(sections).toBe(0)
})

test('choosing a frame in the list gives the five sections in their fixed order, and a shape gives four with no layout', async () => {
  // Arrange
  await press(button('Features'))

  // Act
  const frameSections = Array.from(panel().querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )
  await press(button('Card A'))
  const shapeSections = Array.from(panel().querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(frameSections).toEqual([
    'Position▾',
    'Layout▾',
    'Size▾',
    'Appearance▾',
    'Fill▾',
  ])
  expect(shapeSections).toEqual(['Position▾', 'Size▾', 'Appearance▾', 'Fill▾'])
  expect(panel().textContent).toContain('Card A, shape')
})

test('typing a position moves the shape on the canvas, and a number past its range is brought back to it', async () => {
  // Arrange
  await press(button('Badge'))

  // Act
  await typeInto('X', '120')
  const left =
    container.querySelector<HTMLElement>('[data-selected]')?.style.left
  await typeInto('Opacity', '140')
  const opacity =
    container.querySelector<HTMLElement>('[data-selected]')?.style.opacity

  // Assert
  expect(left).toBe('42.8571%')
  expect(opacity).toBe('1')
})

test('a fill bound to a token shows the token name, and trying another shade changes both cards that use it', async () => {
  // Arrange
  const countOf = (colour: string): number =>
    Array.from(container.querySelectorAll('div[style]')).filter((element) =>
      element.getAttribute('style')?.includes(colour),
    ).length
  const before = countOf('#2f6f5a')

  // Act
  await press(button('Try another shade'))
  const after = countOf('#3d8a70')

  // Assert
  expect(panel().textContent).toContain('accent')
  expect(panel().textContent).toContain('2 layers use it.')
  expect(before).toBe(2)
  expect(after).toBe(2)
})

test('detaching a fill shows a colour field with the colour it had, and a colour that is not six digits is told wrong and not taken', async () => {
  // Arrange
  await press(button('Detach'))

  // Act
  const startsWith = panel().textContent.includes('#2f6f5a')
  await typeInto('Colour', '#2f6f5')
  const input = panel().querySelector<HTMLInputElement>(
    'input[aria-invalid="true"]',
  )

  // Assert
  expect(startsWith).toBe(true)
  expect(input?.getAttribute('aria-invalid')).toBe('true')
  expect(panel().textContent).toContain(
    'Use a # and six digits, such as #2f6f5a.',
  )
})

test('folding a section hides its fields and marks the header as collapsed', async () => {
  // Arrange
  await press(button('Badge'))
  const header = button('Fill')

  // Act
  await press(header)

  // Assert
  expect(header.getAttribute('aria-expanded')).toBe('false')
  expect(panel().textContent).not.toContain('Bind the fill to a token')
  expect(panel().textContent).not.toContain('Token value')
})
