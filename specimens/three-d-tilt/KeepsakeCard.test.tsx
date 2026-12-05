// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import KeepsakeCard from './KeepsakeCard.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  // happy-dom lays nothing out and keeps no pointer capture: the test gives the stage its box and takes the capture
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 320, 224),
  )
  Reflect.set(HTMLElement.prototype, 'setPointerCapture', vi.fn())
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(isMotionReduced = false): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<KeepsakeCard />)
  })
}

/**
 * Finds an element the page must have.
 *
 * @param selector - A CSS selector, such as `[data-tilt-card]`.
 * @returns The element.
 * @throws When the page has none.
 */
function found(selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector)
  // A page without the element is a mistake of the test
  if (element === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return element
}

/**
 * Presses a key on the stage.
 *
 * @param key - The key's name.
 */
function pressKey(key: string): void {
  act(() => {
    found('[data-tilt-stage]').dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Sends a pointer event to the stage.
 *
 * @param type - The event's name, such as `pointermove`.
 * @param x - The pointer's x on the stage.
 * @param y - The pointer's y on the stage.
 */
function mouse(type: string, x = 0, y = 0): void {
  act(() => {
    found('[data-tilt-stage]').dispatchEvent(
      new PointerEvent(type, {
        pointerType: 'mouse',
        pointerId: 1,
        clientX: x,
        clientY: y,
        bubbles: true,
      }),
    )
  })
}

/**
 * Writes a name into the reply form's field, as a person typing does.
 *
 * @param name - The text to write.
 */
function typeName(name: string): void {
  const field = found('input')
  act(() => {
    // React listens for the input event and reads the value the element's own setter wrote
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, name)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Presses "Send reply" in the form. */
function sendReply(): void {
  act(() => {
    found('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  })
}

test('the card lies flat with its shadow straight below it before anyone touches it', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  expect(found('[data-tilt-card]').style.transform).toBe(
    'rotateX(0deg) rotateY(0deg)',
  )
  expect(found('[data-tilt-shadow]').style.transform).toBe(
    'translate3d(0px, 20px, 0)',
  )
})

test('a mouse over the upper right leans the plate toward it and slides the shadow the other way', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  mouse('pointermove', 260, 56)

  // Assert
  expect(found('[data-tilt-card]').style.transform).toBe(
    'rotateX(6deg) rotateY(7.5deg)',
  )
  expect(found('[data-tilt-shadow]').style.transform).toBe(
    'translate3d(-12px, 29.6px, 0)',
  )
})

test('a mouse leaving the card lays the plate and its shadow flat again', async () => {
  // Arrange
  await drawSpecimen()
  mouse('pointermove', 260, 56)

  // Act
  mouse('pointerout')

  // Assert
  expect(found('[data-tilt-card]').style.transform).toBe(
    'rotateX(0deg) rotateY(0deg)',
  )
  expect(found('[data-tilt-shadow]').style.transform).toBe(
    'translate3d(0px, 20px, 0)',
  )
})

test('an arrow key leans the card a step and Escape lays it flat', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey('ArrowRight')
  const afterArrow = found('[data-tilt-card]').style.transform
  pressKey('Escape')

  // Assert
  expect(afterArrow).toBe('rotateX(0deg) rotateY(4deg)')
  expect(found('[data-tilt-card]').style.transform).toBe(
    'rotateX(0deg) rotateY(0deg)',
  )
})

test('with less motion asked for the card and its shadow stay flat whatever the pointer does', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  mouse('pointermove', 260, 56)

  // Assert
  expect(found('[data-tilt-card]').style.transform).toBe('none')
  expect(found('[data-tilt-shadow]').style.transform).toBe(
    'translate3d(0px, 20px, 0)',
  )
  expect(container.textContent).toContain(
    'Less motion is asked for, so the card and its shadow stay flat.',
  )
})

test('the reply form refuses a reply with no name, says what to add and keeps the keyboard in the field', async () => {
  // Arrange
  await drawSpecimen()
  const field = found('input')
  const form = found('form')

  // Act
  sendReply()

  // Assert
  expect(form.textContent).toContain('Add your name first.')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(field)
})

test('the reply form notes a reply with a name', async () => {
  // Arrange
  await drawSpecimen()
  typeName('Ines')

  // Act
  sendReply()

  // Assert
  expect(found('form').textContent).toContain('Your reply is noted, Ines.')
})

test('the reply form stays as it is while the card leans, since only the card turns', async () => {
  // Arrange
  await drawSpecimen()
  const before = found('form').outerHTML

  // Act
  mouse('pointermove', 260, 56)

  // Assert
  expect(found('form').outerHTML).toBe(before)
})
