// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CropBox from './CropBox.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The width the sample screen gives the stage, in pixels: the picture is 1200 units wide, so one pixel is two units. */
const STAGE_PIXELS = 600

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  // happy-dom has no layout: the stage reports the width of the sample screen, and every other element none
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSampleScreen(this: Element) {
      const width = this.hasAttribute('data-crop-stage') ? STAGE_PIXELS : 0
      const box = { left: 0, top: 0, right: width, bottom: width }
      return {
        ...box,
        x: 0,
        y: 0,
        width,
        height: width,
        toJSON: () => box,
      }
    },
  )
  // happy-dom does not implement pointer capture
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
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
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<CropBox />)
  })
}

/**
 * Finds the box or a handle by what a pointer or a key acts on.
 *
 * @param id - `move` for the box, or a handle's id.
 * @returns The element.
 * @throws When the page has none.
 */
function grab(id: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(`[data-grab="${id}"]`)
  // An element the page lacks is a mistake the test must show
  if (element === null) {
    throw new Error(`The page has no element to grab named ${id}.`)
  }
  return element
}

/**
 * Finds the stage the pointers work on.
 *
 * @returns The stage.
 * @throws When the page has none.
 */
function stage(): HTMLElement {
  const element = container.querySelector<HTMLElement>('[data-crop-stage]')
  // A page without its stage is a mistake the test must show
  if (element === null) {
    throw new Error('The page has no stage.')
  }
  return element
}

/**
 * Reads the line that says the crop in numbers.
 *
 * @returns The text.
 */
function numbers(): string {
  return container.querySelector('[data-crop-numbers]')?.textContent ?? ''
}

/**
 * Reads the name of the state.
 *
 * @returns The text.
 */
function phase(): string {
  return container.querySelector('[data-crop-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text.
 */
function message(): string {
  // The page joins each number to its unit with a no-break space, which the sentence's own words do not hold
  return (
    container
      .querySelector('p[role="status"]')
      ?.textContent?.replaceAll('\u00a0', ' ') ?? ''
  )
}

/**
 * Sends a pointer event to an element, as a browser does.
 *
 * @param target - What the pointer is over.
 * @param type - `pointerdown`, `pointermove`, `pointerup` or `pointercancel`.
 * @param init - Where the pointer is and which pointer it is.
 */
function pointer(
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  init: {
    x?: number
    y?: number
    id?: number
    kind?: 'mouse' | 'touch'
    isPrimary?: boolean
    button?: number
  } = {},
): void {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: init.x ?? 0,
        clientY: init.y ?? 0,
        pointerId: init.id ?? 1,
        pointerType: init.kind ?? 'mouse',
        isPrimary: init.isPrimary ?? true,
        button: init.button ?? 0,
      }),
    )
  })
}

/**
 * Presses a key on an element and says whether the page took it.
 *
 * @param target - What has the focus.
 * @param key - The key's name.
 * @param shiftKey - Whether Shift is held.
 * @returns Whether the page cancelled the key's default, which it does for a key it takes.
 */
function press(target: Element, key: string, shiftKey = false): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    shiftKey,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    target.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Finds a button by its name.
 *
 * @param name - The words on it.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.trim() === name)
  // A button the page lacks is a mistake the test must show
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

test('a pointer dragged on the box moves it, the numbers follow before it is let go, and the live region says the crop after', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200 })
  pointer(grab('move'), 'pointermove', { x: 350, y: 220 })

  // Assert
  expect(phase()).toBe('Dragging')
  expect(numbers()).toBe('x 250 · y 140 · 900 × 600 px · 3:2')

  // Act
  pointer(grab('move'), 'pointerup', { x: 350, y: 220 })

  // Assert
  expect(phase()).toBe('Idle')
  expect(message()).toBe(
    'Moved the crop box. Crop: x 250, y 140, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('a pointer dragged from a corner handle resizes the box and the live region names the corner', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(grab('se'), 'pointerdown', { x: 500, y: 350 })
  pointer(grab('se'), 'pointermove', { x: 470, y: 330 })
  pointer(grab('se'), 'pointerup', { x: 470, y: 330 })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 840 × 560 px · 3:2')
  expect(message()).toBe(
    'Resized from the bottom right corner. Crop: x 150, y 100, width 840, height 560 px of the source, ratio 3:2.',
  )
})

test('a pointer that is cancelled by the browser puts the box back where it was', async () => {
  // Arrange
  await drawSpecimen()
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200 })
  pointer(grab('move'), 'pointermove', { x: 350, y: 220 })

  // Act
  pointer(grab('move'), 'pointercancel', { x: 350, y: 220 })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
  expect(message()).toContain('Cancelled.')
})

test('Escape while a pointer holds the box puts it back where the pointer went down', async () => {
  // Arrange
  await drawSpecimen()
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200 })
  pointer(grab('move'), 'pointermove', { x: 350, y: 220 })

  // Act
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
  pointer(grab('move'), 'pointerup', { x: 350, y: 220 })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
  expect(message()).toBe(
    'Cancelled. The crop box is back where it was. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('a press on the stage outside the box, a second pointer and a button that is not the main one hold nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(stage(), 'pointerdown', { x: 10, y: 10 })
  pointer(stage(), 'pointermove', { x: 60, y: 60 })
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200, button: 2 })
  pointer(grab('move'), 'pointermove', { x: 350, y: 220, button: 2 })
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200, isPrimary: false })
  pointer(grab('move'), 'pointermove', { x: 350, y: 220, isPrimary: false })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
  expect(phase()).toBe('Idle')
})

test('a second pointer cannot take the box while a first holds it, and a move of another pointer is ignored', async () => {
  // Arrange
  await drawSpecimen()
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200, id: 1 })

  // Act
  pointer(grab('se'), 'pointerdown', { x: 500, y: 350, id: 2 })
  pointer(grab('se'), 'pointermove', { x: 470, y: 330, id: 2 })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
  expect(phase()).toBe('Dragging')

  // Act
  pointer(grab('move'), 'pointerup', { x: 300, y: 200, id: 2 })

  // Assert
  expect(phase()).toBe('Dragging')
})

test('two fingers moving apart on the stage zoom the picture, and the zoom is said once a finger lifts', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(grab('move'), 'pointerdown', { x: 280, y: 300, id: 1, kind: 'touch' })
  pointer(stage(), 'pointerdown', { x: 320, y: 300, id: 2, kind: 'touch' })
  pointer(stage(), 'pointermove', { x: 220, y: 300, id: 1, kind: 'touch' })
  pointer(stage(), 'pointermove', { x: 380, y: 300, id: 2, kind: 'touch' })

  // Assert
  expect(container.querySelector('input[aria-valuetext="400%"]')).not.toBeNull()

  // Act
  pointer(stage(), 'pointerup', { x: 380, y: 300, id: 2, kind: 'touch' })

  // Assert
  expect(message()).toContain('Zoom: 400%.')
})

test('a finger that goes down on the box and a second finger that follows make a pinch and call the drag off', async () => {
  // Arrange
  await drawSpecimen()
  pointer(grab('move'), 'pointerdown', { x: 300, y: 300, id: 1, kind: 'touch' })
  pointer(grab('move'), 'pointermove', { x: 340, y: 300, id: 1, kind: 'touch' })

  // Act
  pointer(stage(), 'pointerdown', { x: 100, y: 300, id: 2, kind: 'touch' })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
  expect(phase()).toBe('Idle')
})

test('the arrow keys move the box by 10 units and by 50 with Shift, and a key the cropper does not take is left to the page', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const tookArrow = press(grab('move'), 'ArrowRight')
  const tookShiftArrow = press(grab('move'), 'ArrowDown', true)
  const tookTab = press(grab('move'), 'Tab')

  // Assert
  expect(tookArrow).toBe(true)
  expect(tookShiftArrow).toBe(true)
  expect(tookTab).toBe(false)
  expect(numbers()).toBe('x 160 · y 150 · 900 × 600 px · 3:2')
})

test('the arrows on a corner handle resize the box, and the keys of an edge handle follow the slider pattern', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(grab('nw'), 'ArrowUp')
  press(grab('e'), 'PageDown')

  // Assert
  expect(numbers()).toBe('x 150 · y 90 · 850 × 610 px · 1.39:1')
  expect(grab('e').getAttribute('aria-valuenow')).toBe('1000')
  expect(grab('e').getAttribute('role')).toBe('slider')
  expect(grab('nw').getAttribute('role')).toBe('group')
})

test('a key pressed while a pointer holds the box is not taken', async () => {
  // Arrange
  await drawSpecimen()
  pointer(grab('move'), 'pointerdown', { x: 300, y: 200 })

  // Act
  const tookArrow = press(grab('move'), 'ArrowRight')

  // Assert
  expect(tookArrow).toBe(false)
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
})

test('choosing 1:1 refits the box to a square, Apply shows the result with its size, and Reset clears it', async () => {
  // Arrange
  await drawSpecimen()
  const square = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((radio) => radio.textContent === '1:1')

  // Act
  act(() => {
    square?.click()
  })
  act(() => {
    buttonNamed('Apply').click()
  })

  // Assert
  expect(numbers()).toBe('x 300 · y 100 · 600 × 600 px · 1:1')
  expect(phase()).toBe('Applied')
  expect(
    container.querySelector('[data-figure="result"] [data-figure-caption]')
      ?.textContent,
  ).toBe('Applied: 600 by 600 px')

  // Act
  act(() => {
    buttonNamed('Reset').click()
  })

  // Assert
  expect(container.querySelector('[data-figure="result"]')).toBeNull()
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
})

test('Rotate right turns the picture a quarter and says so in the numbers, and Rotate left turns it back', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonNamed('Rotate right').click()
  })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 2:3 · turned 90°')

  // Act
  act(() => {
    buttonNamed('Rotate left').click()
  })

  // Assert
  expect(numbers()).toBe('x 150 · y 100 · 900 × 600 px · 3:2')
})

test('Reload image takes the picture away for a moment and brings it back, with the box where it was', async () => {
  // Arrange
  await drawSpecimen()
  press(grab('move'), 'ArrowRight')

  // Act
  act(() => {
    buttonNamed('Reload image').click()
  })

  // Assert
  expect(phase()).toBe('Loading')
  expect(container.querySelector('[data-grab]')).toBeNull()
  expect(container.querySelector('[data-cover="loading"]')).not.toBeNull()

  // Act
  act(() => {
    vi.advanceTimersByTime(900)
  })

  // Assert
  expect(phase()).toBe('Idle')
  expect(numbers()).toBe('x 160 · y 100 · 900 × 600 px · 3:2')
})

test('a load made to fail shows the error with a Retry button, and Retry brings the picture back with the focus on the box', async () => {
  // Arrange
  await drawSpecimen()
  // The switch's own input takes the click in happy-dom, as the browser forwards a press on the switch to it
  const failInput = container.querySelector<HTMLElement>(
    'input[type="checkbox"]',
  )
  act(() => {
    failInput?.click()
  })
  act(() => {
    buttonNamed('Reload image').click()
  })

  // Act
  act(() => {
    vi.advanceTimersByTime(900)
  })

  // Assert
  expect(phase()).toBe('Error')
  expect(container.querySelector('[data-cover="error"]')).not.toBeNull()

  // Act
  act(() => {
    buttonNamed('Retry').click()
  })
  act(() => {
    vi.advanceTimersByTime(900)
  })

  // Assert
  expect(phase()).toBe('Idle')
  expect(document.activeElement).toBe(grab('move'))
})

test('a pointer pressed on the stage while the picture loads holds nothing', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    buttonNamed('Reload image').click()
  })

  // Act
  pointer(stage(), 'pointerdown', { x: 300, y: 200 })
  pointer(stage(), 'pointermove', { x: 350, y: 220 })

  // Assert
  expect(phase()).toBe('Loading')
})

test('the stage names its crop box, its eight handles and the keys, so that each is reached and understood without a pointer', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('[data-grab]'),
    (element) => element.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Crop box',
    'Crop box top left corner',
    'Crop box top edge',
    'Crop box top right corner',
    'Crop box right edge',
    'Crop box bottom right corner',
    'Crop box bottom edge',
    'Crop box bottom left corner',
    'Crop box left edge',
  ])
  expect(
    container
      .querySelector('[data-grab="move"]')
      ?.getAttribute('aria-describedby')
      ?.split(' ').length,
  ).toBe(2)
})
