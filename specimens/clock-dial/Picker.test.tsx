// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Picker from './Picker.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  // happy-dom has no layout: the face is a 200 px square whose middle is at (100, 100)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 200,
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      toJSON: () => ({}),
    }),
  )
  // happy-dom does not implement pointer capture
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<Picker />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Finds the face of the picker.
 *
 * @returns The slider.
 * @throws When the page has none.
 */
function face(): HTMLElement {
  const slider = container.querySelector<HTMLElement>('[role="slider"]')
  // A page without the face is a mistake of the page
  if (slider === null) {
    throw new Error('The page has no face.')
  }
  return slider
}

/**
 * Finds a field by its label.
 *
 * @param label - `Hour` or `Minute`.
 * @returns The input.
 * @throws When the page has no such field.
 */
function field(label: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`,
  )
  // A field the page lacks is a mistake of the test
  if (input === null) {
    throw new Error(`The page has no field ${label}.`)
  }
  return input
}

/**
 * Presses a key on the face.
 *
 * @param key - The key's name.
 */
async function pressOnFace(key: string): Promise<void> {
  await act(async () => {
    face().dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Sends a pointer event to the face at a point of its box.
 *
 * @param type - `pointerdown`, `pointermove` or `pointerup`.
 * @param point - Where the pointer is, in the box's pixels.
 */
async function pointer(
  type: string,
  point: { x: number; y: number },
): Promise<void> {
  await act(async () => {
    face().dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: point.x,
        clientY: point.y,
        button: 0,
      }),
    )
  })
}

test('shows 9:30 AM at the start with the face on the hour, and names the state of every part in the key', () => {
  // Arrange
  const states = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Act
  const facts = {
    hour: field('Hour').value,
    minute: field('Minute').value,
    valueText: face().getAttribute('aria-valuetext'),
    label: face().getAttribute('aria-label'),
  }

  // Assert
  expect(facts).toEqual({
    hour: '9',
    minute: '30',
    valueText: '9 AM',
    label: 'Hour',
  })
  expect(states).toEqual([
    'Hour step',
    'Minute step',
    'Dragging',
    'Focus',
    'Hover',
    'Closed hours',
    'Field the face sets',
    'Field with no time in it',
    'AM or PM',
  ])
})

test('pressing a closed hour on the face is refused, says it is closed and leaves the face on the hour', async () => {
  // Arrange
  const closedHourPlace = { x: 170, y: 100 }

  // Act
  await pointer('pointerdown', closedHourPlace)
  await pointer('pointerup', closedHourPlace)

  // Assert
  expect(field('Hour').value).toBe('9')
  expect(face().getAttribute('aria-label')).toBe('Hour')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '3 AM is closed.',
  )
})

test('dragging the hand to the left sets 9 and lifting the pointer moves the face on to the minute', async () => {
  // Arrange
  await pointer('pointerdown', { x: 30, y: 100 })

  // Act
  await pointer('pointermove', { x: 30, y: 100 })
  const whileDown = face().getAttribute('aria-label')
  await pointer('pointerup', { x: 30, y: 100 })

  // Assert
  expect(whileDown).toBe('Hour')
  expect(field('Hour').value).toBe('9')
  expect(face().getAttribute('aria-label')).toBe('Minute')
  expect(face().getAttribute('aria-valuetext')).toBe('30 minutes')
})

test('dragging on the minute step sets the minute under the pointer', async () => {
  // Arrange
  await pressOnFace('Enter')

  // Act
  await pointer('pointerdown', { x: 100, y: 170 })
  await pointer('pointerup', { x: 100, y: 170 })

  // Assert
  expect(field('Minute').value).toBe('30')
  expect(face().getAttribute('aria-valuenow')).toBe('30')
})

test('the arrow keys step the hour and Enter moves on to the minute and then sets the time', async () => {
  // Arrange
  await pressOnFace('ArrowRight')
  const hourAfterArrow = field('Hour').value

  // Act
  await pressOnFace('Enter')
  await pressOnFace('ArrowUp')
  await pressOnFace('Enter')

  // Assert
  expect(hourAfterArrow).toBe('10')
  expect(field('Minute').value).toBe('31')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Time set to 10:31 AM.',
  )
})

test('a key the face does not take is left alone', async () => {
  // Arrange
  const tab = new KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    face().dispatchEvent(tab)
  })

  // Assert
  expect(tab.defaultPrevented).toBe(false)
  expect(field('Hour').value).toBe('9')
})

test('typing a good hour sets the time, and typing a closed hour marks the field and says it is closed', async () => {
  // Arrange
  const hour = field('Hour')
  const type = async (text: string): Promise<void> => {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set
      setter?.call(hour, text)
      hour.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  // Act
  await type('11')
  const afterGood = face().getAttribute('aria-valuenow')
  await type('4')

  // Assert
  expect(afterGood).toBe('11')
  expect(hour.getAttribute('aria-invalid')).toBe('true')
  expect(container.textContent).toContain('4 AM is closed.')
})

test('leaving a field with text that is no time puts the time back in it', async () => {
  // Arrange
  const minute = field('Minute')
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(minute, '99')
    minute.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const whileTyped = minute.getAttribute('aria-invalid')

  // Act
  await act(async () => {
    minute.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(whileTyped).toBe('true')
  expect(minute.value).toBe('30')
  expect(minute.getAttribute('aria-invalid')).toBe('false')
})

test('focusing the minute field turns the face to the minute', async () => {
  // Arrange
  const minute = field('Minute')

  // Act
  await act(async () => {
    minute.focus()
  })

  // Assert
  expect(face().getAttribute('aria-label')).toBe('Minute')
})

test('the AM and PM buttons are pressed buttons, and changing from PM to AM moves a closed hour to an open one', async () => {
  // Arrange
  const [am, pm] = Array.from(
    container.querySelectorAll<HTMLButtonElement>(
      '[aria-label="AM or PM"] button',
    ),
  )
  const press = async (
    button: HTMLButtonElement | undefined,
  ): Promise<void> => {
    await act(async () => {
      button?.click()
    })
  }

  // Act
  await press(pm)
  const pmPressed = pm?.getAttribute('aria-pressed')
  await pressOnFace('ArrowRight')
  await press(am)

  // Assert
  expect(pmPressed).toBe('true')
  expect(am?.getAttribute('aria-pressed')).toBe('true')
  expect(face().getAttribute('aria-valuetext')).toBe('10 AM')
})

test('a pointer that is not the main button does not take hold of the face', async () => {
  // Arrange
  const down = new MouseEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    clientX: 30,
    clientY: 100,
    button: 2,
  })

  // Act
  await act(async () => {
    face().dispatchEvent(down)
  })

  // Assert
  expect(face().getAttribute('aria-label')).toBe('Hour')
  expect(face().querySelector('[data-dragging]')).toBeNull()
})

test('setting the minute to 1 reads 1 minute in the singular on the face', async () => {
  // Arrange
  const minute = field('Minute')

  // Act
  await act(async () => {
    minute.focus()
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(minute, '1')
    minute.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(face().getAttribute('aria-label')).toBe('Minute')
  expect(face().getAttribute('aria-valuetext')).toBe('1 minute')
})
