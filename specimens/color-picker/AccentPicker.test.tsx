// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import AccentPicker from './AccentPicker.tsx'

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
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<AccentPicker />)
  })
}

/**
 * Finds a slider by its name.
 *
 * @param name - The slider's accessible name.
 * @returns The slider's element.
 * @throws When the specimen has no slider with the name.
 */
function sliderNamed(name: string): HTMLElement {
  const slider = container.querySelector<HTMLElement>(
    `[role="slider"][aria-label="${name}"]`,
  )
  // A slider the specimen does not have is a mistake of the test
  if (slider === null) {
    throw new Error(`The specimen has no slider named ${name}.`)
  }
  return slider
}

/**
 * Presses a key on an element, the way the browser sends it to the focused element.
 *
 * @param target - The element that has the focus.
 * @param key - The key's name.
 * @param hasShift - Whether Shift is held.
 */
async function pressKeyOn(
  target: HTMLElement,
  key: string,
  hasShift = false,
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key,
        shiftKey: hasShift,
      }),
    )
  })
}

/**
 * Finds the hex box.
 *
 * @returns The box.
 * @throws When the specimen has no hex box.
 */
function hexBox(): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    'input[aria-label="Hex value"]',
  )
  // The specimen always has its hex box
  if (input === null) {
    throw new Error('The specimen has no hex box.')
  }
  return input
}

/**
 * Types a text into the hex box the way a browser does, so that React sees the change.
 *
 * @param text - What is typed.
 */
async function typeHex(text: string): Promise<void> {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(hexBox(), text)
    hexBox().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Finds a button by its accessible name or its words.
 *
 * @param name - The name.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label')?.startsWith(name) === true ||
      candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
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
 * Makes the box of an element a known size and place, which happy-dom does not lay out, and lets it capture a pointer.
 *
 * @param element - The track of the field or of the strip.
 */
function giveBox(element: HTMLElement): void {
  element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100)
  element.setPointerCapture = vi.fn()
  element.hasPointerCapture = vi.fn(() => true)
}

/**
 * Sends a pointer event to an element at a place.
 *
 * @param target - The element.
 * @param type - The event's name.
 * @param place - The pointer's horizontal and vertical place.
 * @param button - Which button is down; 0 is the main one.
 */
async function sendPointer(
  target: HTMLElement,
  type: string,
  place: { readonly x: number; readonly y: number },
  button = 0,
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button,
        clientX: place.x,
        clientY: place.y,
        pointerId: 1,
      }),
    )
  })
}

test('the thumbs say their values in words, and the colour is shown as hex, large, and in the contrast note', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const field = sliderNamed('Saturation and brightness')
  const hue = sliderNamed('Hue')

  // Assert
  expect(field.getAttribute('aria-valuetext')).toBe(
    'Saturation 78 percent, brightness 85 percent',
  )
  expect(field.getAttribute('aria-roledescription')).toBe('2D slider')
  expect(hue.getAttribute('aria-valuetext')).toBe('212 degrees, blue')
  expect(hexBox().value).toBe('#2f7ed8')
  expect(
    container.querySelector('[role="img"]')?.getAttribute('aria-label'),
  ).toBe('Chosen colour #2f7ed8')
  expect(
    Array.from(container.querySelectorAll('ul[aria-label^="Contrast"] li')).map(
      (line) => line.textContent,
    ),
  ).toEqual([
    'AaWhite text: 4.1 to 1. Large text only.',
    'AaBlack text: 5.1 to 1. Passes AA.',
  ])
})

test('an arrow on the field moves saturation or brightness by one and with Shift by ten, and the words follow', async () => {
  // Arrange
  await drawSpecimen()
  const field = sliderNamed('Saturation and brightness')

  // Act
  await pressKeyOn(field, 'ArrowRight')
  const afterRight = field.getAttribute('aria-valuetext')
  await pressKeyOn(field, 'ArrowDown', true)
  const afterShiftDown = field.getAttribute('aria-valuetext')

  // Assert
  expect(afterRight).toBe('Saturation 79 percent, brightness 85 percent')
  expect(afterShiftDown).toBe('Saturation 79 percent, brightness 75 percent')
})

test('Home and End on the field go to the least and the most saturation, and the keys stop at the ends', async () => {
  // Arrange
  await drawSpecimen()
  const field = sliderNamed('Saturation and brightness')

  // Act
  await pressKeyOn(field, 'Home')
  const atHome = field.getAttribute('aria-valuetext')
  await pressKeyOn(field, 'ArrowLeft')
  const pastHome = field.getAttribute('aria-valuetext')
  await pressKeyOn(field, 'End')
  const atEnd = field.getAttribute('aria-valuetext')

  // Assert
  expect(atHome).toBe('Saturation 0 percent, brightness 85 percent')
  expect(pastHome).toBe(atHome)
  expect(atEnd).toBe('Saturation 100 percent, brightness 85 percent')
})

test("a key that is not the field's is left to the browser, a Tab above all", async () => {
  // Arrange
  await drawSpecimen()
  const field = sliderNamed('Saturation and brightness')
  const tab = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Tab',
  })

  // Act
  await act(async () => {
    field.dispatchEvent(tab)
  })

  // Assert
  expect(tab.defaultPrevented).toBe(false)
  expect(field.getAttribute('aria-valuetext')).toBe(
    'Saturation 78 percent, brightness 85 percent',
  )
})

test('the hue slider moves by a degree, by ten with Shift, and goes to its ends with Home and End', async () => {
  // Arrange
  await drawSpecimen()
  const hue = sliderNamed('Hue')

  // Act
  await pressKeyOn(hue, 'ArrowRight')
  const afterRight = hue.getAttribute('aria-valuetext')
  await pressKeyOn(hue, 'ArrowLeft', true)
  const afterShiftLeft = hue.getAttribute('aria-valuetext')
  await pressKeyOn(hue, 'Home')
  const atHome = hue.getAttribute('aria-valuetext')
  await pressKeyOn(hue, 'End')
  const atEnd = hue.getAttribute('aria-valuetext')

  // Assert
  expect(afterRight).toBe('213 degrees, blue')
  expect(afterShiftLeft).toBe('203 degrees, blue')
  expect(atHome).toBe('0 degrees, red')
  expect(atEnd).toBe('360 degrees, red')
})

test('a press on the field puts the thumb under the pointer, takes the focus, and a move keeps it following', async () => {
  // Arrange
  await drawSpecimen()
  const thumb = sliderNamed('Saturation and brightness')
  const track = thumb.parentElement
  // The field is the thumb's parent
  if (track === null) {
    throw new Error('The thumb has no field.')
  }
  giveBox(track)

  // Act
  await sendPointer(track, 'pointerdown', { x: 50, y: 25 })
  const afterPress = thumb.getAttribute('aria-valuetext')
  const wasDragging = thumb.hasAttribute('data-dragging')
  await sendPointer(track, 'pointermove', { x: 200, y: 100 })
  const afterMove = thumb.getAttribute('aria-valuetext')
  await sendPointer(track, 'pointerup', { x: 200, y: 100 })

  // Assert
  expect(afterPress).toBe('Saturation 25 percent, brightness 75 percent')
  expect(wasDragging).toBe(true)
  expect(afterMove).toBe('Saturation 100 percent, brightness 0 percent')
  expect(document.activeElement).toBe(thumb)
  expect(thumb.hasAttribute('data-dragging')).toBe(false)
})

test('a move of a pointer that has not pressed the field moves nothing, and a press of another button starts no drag', async () => {
  // Arrange
  await drawSpecimen()
  const thumb = sliderNamed('Saturation and brightness')
  const track = thumb.parentElement
  // The field is the thumb's parent
  if (track === null) {
    throw new Error('The thumb has no field.')
  }
  giveBox(track)
  track.hasPointerCapture = vi.fn(() => false)

  // Act
  await sendPointer(track, 'pointermove', { x: 10, y: 10 })
  await sendPointer(track, 'pointerdown', { x: 10, y: 10 }, 2)

  // Assert
  expect(thumb.getAttribute('aria-valuetext')).toBe(
    'Saturation 78 percent, brightness 85 percent',
  )
  expect(thumb.hasAttribute('data-dragging')).toBe(false)
})

test('a press on the hue strip sets the hue from where it lands, and a cancelled press stops the drag', async () => {
  // Arrange
  await drawSpecimen()
  const thumb = sliderNamed('Hue')
  const track = thumb.parentElement
  // The strip is the thumb's parent
  if (track === null) {
    throw new Error('The thumb has no strip.')
  }
  giveBox(track)

  // Act
  await sendPointer(track, 'pointerdown', { x: 100, y: 5 })
  const afterPress = thumb.getAttribute('aria-valuetext')
  const wasDragging = thumb.hasAttribute('data-dragging')
  await sendPointer(track, 'pointercancel', { x: 100, y: 5 })

  // Assert
  expect(afterPress).toBe('180 degrees, cyan')
  expect(wasDragging).toBe(true)
  expect(thumb.hasAttribute('data-dragging')).toBe(false)
})

test('the mouse press on a track is cancelled, so that it selects no text and does not take the focus off the thumb', async () => {
  // Arrange
  await drawSpecimen()
  const track = sliderNamed('Hue').parentElement
  // The strip is the thumb's parent
  if (track === null) {
    throw new Error('The thumb has no strip.')
  }
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })

  // Act
  await act(async () => {
    track.dispatchEvent(press)
  })

  // Assert
  expect(press.defaultPrevented).toBe(true)
})

test('typing a hex and pressing Enter sets the colour and says so, and the thumbs follow', async () => {
  // Arrange
  await drawSpecimen()
  await typeHex('#e69f00')

  // Act
  await pressKeyOn(hexBox(), 'Enter')

  // Assert
  expect(statusLine()).toBe('Last action: Colour set to #e69f00.')
  expect(sliderNamed('Hue').getAttribute('aria-valuetext')).toBe(
    '41 degrees, orange',
  )
  expect(hexBox().getAttribute('aria-invalid')).toBe('false')
})

test('a hex that is no colour marks the box invalid, writes the sentence and keeps the colour, and Escape puts the colour back', async () => {
  // Arrange
  await drawSpecimen()
  await typeHex('#12')

  // Act
  await pressKeyOn(hexBox(), 'Enter')
  const invalidAttribute = hexBox().getAttribute('aria-invalid')
  const describedBy = hexBox().getAttribute('aria-describedby')
  const sentence =
    describedBy === null ? null : document.getElementById(describedBy)
  const boxText = hexBox().value
  await pressKeyOn(hexBox(), 'Escape')

  // Assert
  expect(invalidAttribute).toBe('true')
  expect(sentence?.textContent).toContain(
    'Use 3 or 6 hex digits, such as #3a7bd5.',
  )
  expect(boxText).toBe('#12')
  expect(hexBox().value).toBe('#2f7ed8')
  expect(hexBox().getAttribute('aria-invalid')).toBe('false')
  expect(statusLine()).toBe('Last action: Hex value put back to #2f7ed8.')
})

test('leaving the hex box commits the text, and Escape on a box that follows the colour does nothing', async () => {
  // Arrange
  await drawSpecimen()
  await pressKeyOn(hexBox(), 'Escape')
  const messageAfterEscape = statusLine()
  await typeHex('808080')

  // Act
  await act(async () => {
    hexBox().dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(messageAfterEscape).toBe('Last action: Nothing changed yet.')
  expect(statusLine()).toBe('Last action: Colour set to #808080.')
  expect(hexBox().value).toBe('#808080')
})

test('pressing a swatch sets its colour, says aria-pressed on it only and shows a check mark', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Teal').click()
  })

  // Assert
  expect(buttonNamed('Teal').getAttribute('aria-pressed')).toBe('true')
  expect(buttonNamed('Teal').querySelector('svg')).not.toBeNull()
  expect(buttonNamed('Amber').getAttribute('aria-pressed')).toBe('false')
  expect(hexBox().value).toBe('#009e73')
  expect(statusLine()).toBe('Last action: Picked Teal, #009e73.')
})

test('the Copy button writes the hex to the clipboard and says it did', async () => {
  // Arrange
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Copy').click()
  })

  // Assert
  expect(writeText).toHaveBeenCalledWith('#2f7ed8')
  expect(statusLine()).toBe('Last action: Copied #2f7ed8 to the clipboard.')
})

test('the Copy button says that copying is not available where the clipboard refuses', async () => {
  // Arrange
  const writeText = vi.fn(async () => {
    throw new Error('refused')
  })
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Copy').click()
  })

  // Assert
  expect(statusLine()).toBe(
    'Last action: Copy is not available here. Select the hex value and copy it by hand.',
  )
})

test('the key of states names every state of the picker', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Dragging',
    'Hue strip',
    'Keyboard step',
    'Hex value',
    'Invalid hex',
    'Copied',
    'Swatch on',
    'Contrast note',
    'Disabled',
    'Touch',
  ])
})
