// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ThreeDTilt from './ThreeDTilt.tsx'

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
    root.render(<ThreeDTilt />)
  })
}

/**
 * Finds the stage that takes the pointer and the keys.
 *
 * @returns The stage.
 * @throws When the page has none.
 */
function stage(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[data-tilt-stage]')
  // A page without the stage is a mistake of the test
  if (found === null) {
    throw new Error('The page has no tilt stage.')
  }
  return found
}

/**
 * Finds the card that turns.
 *
 * @returns The card.
 * @throws When the page has none.
 */
function card(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[data-tilt-card]')
  // A page without the card is a mistake of the test
  if (found === null) {
    throw new Error('The page has no tilt card.')
  }
  return found
}

/**
 * Presses a key on the stage.
 *
 * @param key - The key's name.
 */
function pressKey(key: string): void {
  act(() => {
    stage().dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Sends a pointer event to the stage.
 *
 * @param type - The event's name, such as `pointermove`.
 * @param pointerType - `mouse` or `touch`.
 * @param x - The pointer's x on the stage.
 * @param y - The pointer's y on the stage.
 */
function pointer(
  type: string,
  pointerType: 'mouse' | 'touch',
  x = 0,
  y = 0,
): void {
  act(() => {
    stage().dispatchEvent(
      new PointerEvent(type, {
        pointerType,
        pointerId: 1,
        clientX: x,
        clientY: y,
        bubbles: true,
      }),
    )
  })
}

/**
 * Finds a button by the words in its text.
 *
 * @param words - Words the button's text holds.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonWith(words: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.includes(words))
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button with ${words}.`)
  }
  return button
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The state's name.
 */
function stateName(): string {
  return container.querySelector('[data-effect-phase]')?.textContent ?? ''
}

/**
 * Reads the numbers under the card.
 *
 * @returns The readout's text.
 */
function readout(): string {
  return container.querySelector('[data-tilt-readout]')?.textContent ?? ''
}

test('the card starts flat, at rest, with the limit named', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  expect(stateName()).toBe('Rest')
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
  expect(card().style.transform).toBe('rotateX(0deg) rotateY(0deg)')
  expect(container.textContent).toContain('Limit ±12° on each axis')
})

test('a mouse over the upper right of the card turns it toward the pointer: the right and top edges go away', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer('pointermove', 'mouse', 260, 56)

  // Assert
  expect(stateName()).toBe('Tilting')
  expect(readout()).toBe('rotateX 6.0° · rotateY 7.5°')
  expect(card().style.transform).toBe('rotateX(6deg) rotateY(7.5deg)')
  expect(container.querySelector('[data-tilt-css]')?.textContent).toContain(
    'perspective: 700px on the parent',
  )
})

test('a mouse leaving the card lays it flat again', async () => {
  // Arrange
  await drawSpecimen()
  pointer('pointermove', 'mouse', 320, 0)

  // Act
  pointer('pointerout', 'mouse')

  // Assert
  expect(stateName()).toBe('Rest')
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
})

test('a finger that is down drags the card, and lifting lays it flat', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer('pointerdown', 'touch', 320, 112)
  const whileDown = readout()
  pointer('pointerup', 'touch')

  // Assert
  expect(whileDown).toBe('rotateX 0.0° · rotateY 12.0°')
  expect(stateName()).toBe('Rest')
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
})

test('a finger that moves without having touched the card does not turn it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer('pointermove', 'touch', 320, 112)

  // Assert
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
})

test('a cancelled touch lays the card flat', async () => {
  // Arrange
  await drawSpecimen()
  pointer('pointerdown', 'touch', 320, 112)

  // Act
  pointer('pointercancel', 'touch')

  // Assert
  expect(stateName()).toBe('Rest')
})

test('the arrow keys turn the card a step each, and the state is Keyboard tilt', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey('ArrowRight')
  pressKey('ArrowUp')

  // Assert
  expect(stateName()).toBe('Keyboard tilt')
  expect(readout()).toBe('rotateX 4.0° · rotateY 4.0°')
})

test('pressing the arrow key three times reaches the limit, the state is Max tilt, and a fourth press goes no further', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey('ArrowRight')
  pressKey('ArrowRight')
  pressKey('ArrowRight')
  pressKey('ArrowRight')

  // Assert
  expect(stateName()).toBe('Max tilt')
  expect(readout()).toBe('rotateX 0.0° · rotateY 12.0°')
  expect(buttonWith('Face right').hasAttribute('data-disabled')).toBe(true)
})

test('Escape lays a turned card flat', async () => {
  // Arrange
  await drawSpecimen()
  pressKey('ArrowLeft')

  // Act
  pressKey('Escape')

  // Assert
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
  expect(stateName()).toBe('Rest')
})

test('a key that does not turn the card is left alone and not stopped', async () => {
  // Arrange
  await drawSpecimen()
  const event = new KeyboardEvent('keydown', {
    key: 'a',
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    stage().dispatchEvent(event)
  })

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(readout()).toBe('rotateX 0.0° · rotateY 0.0°')
})

test('an arrow key is stopped from scrolling the page', async () => {
  // Arrange
  await drawSpecimen()
  const event = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    stage().dispatchEvent(event)
  })

  // Assert
  expect(event.defaultPrevented).toBe(true)
  expect(readout()).toBe('rotateX −4.0° · rotateY 0.0°')
})

test('the Face buttons do what the arrow keys do, and Lay flat is dashed while the card is flat', async () => {
  // Arrange
  await drawSpecimen()
  const flatBefore = buttonWith('Lay flat').hasAttribute('data-disabled')

  // Act
  act(() => {
    buttonWith('Face left').click()
  })

  // Assert
  expect(flatBefore).toBe(true)
  expect(readout()).toBe('rotateX 0.0° · rotateY −4.0°')
  expect(buttonWith('Lay flat').hasAttribute('data-disabled')).toBe(false)
})

test('with less motion asked for the card stays flat while the numbers, the diagrams and the example pose still show the tilt', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  pressKey('ArrowRight')

  // Assert
  expect(card().style.transform).toBe('none')
  expect(container.querySelector('[data-tilt-glare]')).toBeNull()
  expect(stateName()).toBe('Reduced motion')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Less motion is asked for, so the card stays flat. The numbers and the two diagrams show the pose it would take.',
  )
  expect(readout()).toBe('rotateX 0.0° · rotateY 4.0°')
  expect(
    container.querySelector('[data-pose="above"]')?.getAttribute('transform'),
  ).toBe('rotate(-4 80 40)')
  expect(container.querySelector('[data-pose-example]')).not.toBeNull()
  expect(container.querySelector('[data-tilt-css]')?.textContent).toContain(
    'none (not applied)',
  )
})

test('the pose diagrams turn with the angles: the right edge goes up from above, the top edge goes right from the side', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey('ArrowRight')
  pressKey('ArrowUp')
  pressKey('ArrowUp')

  // Assert
  expect(
    container.querySelector('[data-pose="above"]')?.getAttribute('transform'),
  ).toBe('rotate(-4 80 40)')
  expect(
    container.querySelector('[data-pose="side"]')?.getAttribute('transform'),
  ).toBe('rotate(8 90 50)')
})
