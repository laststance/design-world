// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import KeyframeTimeline from './KeyframeTimeline.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The pointers that hold an element, as the browser's pointer capture keeps them. */
let captured: Set<number>

beforeEach(() => {
  captured = new Set()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  // happy-dom lays nothing out: the track is 400 px wide, starting at 0
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 400, 100),
  )
  Reflect.set(HTMLElement.prototype, 'setPointerCapture', (id: number) => {
    captured.add(id)
  })
  Reflect.set(HTMLElement.prototype, 'hasPointerCapture', (id: number) =>
    captured.has(id),
  )
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture')
  Reflect.deleteProperty(HTMLElement.prototype, 'hasPointerCapture')
  vi.useRealTimers()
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
    root.render(<KeyframeTimeline />)
  })
}

/**
 * Finds a keyframe's handle by its place in the time order.
 *
 * @param place - The keyframe's number, from 1.
 * @returns The handle.
 * @throws When the page has none.
 */
function handle(place: number): HTMLElement {
  const found =
    container.querySelectorAll<HTMLElement>('[data-keyframe-id]')[place - 1]
  // A handle the page does not have is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no keyframe ${String(place)}.`)
  }
  return found
}

/**
 * Finds the scrubber that holds the playhead.
 *
 * @returns The scrubber.
 * @throws When the page has none.
 */
function scrubber(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[data-playhead]')
  // A page without the scrubber is a mistake of the test
  if (found === null) {
    throw new Error('The page has no scrubber.')
  }
  return found
}

/**
 * Presses a key on an element.
 *
 * @param element - The element that has the focus.
 * @param key - The key's name.
 * @param shiftKey - Whether Shift is held.
 */
function pressKey(element: HTMLElement, key: string, shiftKey = false): void {
  act(() => {
    element.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
}

/**
 * Sends a pointer event to an element.
 *
 * @param element - The element.
 * @param type - The event's name, such as `pointermove`.
 * @param clientX - The pointer's x on the page.
 */
function pointer(element: HTMLElement, type: string, clientX: number): void {
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        clientX,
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
 * Reads the line that says where the playhead is.
 *
 * @returns The line.
 */
function playheadLine(): string {
  return container.querySelector('[data-playhead-readout]')?.textContent ?? ''
}

/**
 * Reads the CSS the keyframes make.
 *
 * @returns The CSS text.
 */
function cssText(): string {
  return container.querySelector('[data-css]')?.textContent ?? ''
}

test('the animation starts paused with three keyframes written out as CSS and the playhead at 0 ms', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  expect(stateName()).toBe('Paused')
  expect(container.querySelectorAll('[data-keyframe-id]')).toHaveLength(3)
  expect(playheadLine()).toBe('At 0 ms: position 0%, opacity 1.00')
  expect(cssText()).toContain('40% { left: 70%; opacity: 0.4 }')
})

test('eleven in-between frames and three keyframe poses are drawn on the stage', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  expect(container.querySelectorAll('[data-ghost]')).toHaveLength(11)
  expect(container.querySelectorAll('[data-pose-mark]')).toHaveLength(3)
})

test('focusing a keyframe selects it, so that its values show on the sliders', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    handle(2).focus()
  })

  // Assert
  expect(stateName()).toBe('Keyframe selected')
  expect(container.querySelector('[data-value="x"]')?.textContent).toBe('70%')
  expect(container.querySelector('[data-value="opacity"]')?.textContent).toBe(
    '0.40',
  )
  expect(handle(2).getAttribute('aria-valuetext')).toBe(
    '400 ms, position 70%, opacity 0.40',
  )
})

test('the arrow keys move a keyframe 10 ms and Shift moves it 100 ms, and the CSS follows', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey(handle(2), 'ArrowRight')
  const afterOne = handle(2).getAttribute('aria-valuenow')
  pressKey(handle(2), 'ArrowRight', true)

  // Assert
  expect(afterOne).toBe('410')
  expect(handle(2).getAttribute('aria-valuenow')).toBe('510')
  expect(cssText()).toContain('51% { left: 70%; opacity: 0.4 }')
})

test('the first and the last keyframe are pinned: they select and the arrow keys do not move them', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey(handle(1), 'ArrowRight')
  pressKey(handle(3), 'ArrowLeft')

  // Assert
  expect(handle(1).getAttribute('aria-valuenow')).toBe('0')
  expect(handle(3).getAttribute('aria-valuenow')).toBe('1000')
  expect(handle(1).getAttribute('aria-readonly')).toBe('true')
  expect(handle(2).getAttribute('aria-readonly')).toBe('false')
})

test('a key that does not move a handle is left alone', async () => {
  // Arrange
  await drawSpecimen()
  const event = new KeyboardEvent('keydown', {
    key: 'a',
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    handle(2).dispatchEvent(event)
  })

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(handle(2).getAttribute('aria-valuenow')).toBe('400')
})

test('the arrow keys on the scrubber move the playhead and the box is drawn from the keyframes at that time', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressKey(scrubber(), 'ArrowRight', true)
  pressKey(scrubber(), 'ArrowRight', true)

  // Assert
  expect(scrubber().getAttribute('aria-valuetext')).toBe('200 ms')
  expect(playheadLine()).toBe('At 200 ms: position 35%, opacity 0.70')
})

test('pressing the scrubber sets the playhead where the pointer is, dragging follows it, and letting go says where it stopped', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(scrubber(), 'pointerdown', 200)
  const whileHeld = stateName()
  pointer(scrubber(), 'pointermove', 300)
  const heldLine = playheadLine()
  pointer(scrubber(), 'pointerup', 300)

  // Assert
  expect(whileHeld).toBe('Scrubbing')
  expect(heldLine).toBe('At 750 ms: position 88%, opacity 0.75')
  expect(stateName()).toBe('Paused')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Playhead at 750 ms: position 88%, opacity 0.75.',
  )
})

test('a pointer that moves over the scrubber without holding it drags nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(scrubber(), 'pointermove', 300)

  // Assert
  expect(playheadLine()).toBe('At 0 ms: position 0%, opacity 1.00')
})

test('dragging a keyframe along its row moves it in time, and the state is Keyframe dragging until it is dropped', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(handle(2), 'pointerdown', 160)
  pointer(handle(2), 'pointermove', 300)
  const whileHeld = stateName()
  pointer(handle(2), 'pointerup', 300)

  // Assert
  expect(whileHeld).toBe('Keyframe dragging')
  expect(handle(2).getAttribute('aria-valuenow')).toBe('750')
  expect(cssText()).toContain('75% { left: 70%; opacity: 0.4 }')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Dropped. Keyframe 2 selected: 750 ms, position 70%, opacity 0.40.',
  )
})

test('pressing a pinned keyframe selects it and drags nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pointer(handle(1), 'pointerdown', 0)
  pointer(handle(1), 'pointermove', 200)
  pointer(handle(1), 'pointerup', 200)

  // Assert
  expect(handle(1).getAttribute('aria-valuenow')).toBe('0')
  expect(handle(1).getAttribute('data-selected')).toBe('true')
})

test('the sliders change the values of the selected keyframe, and the CSS and the readout follow', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    handle(2).focus()
  })
  const [position] = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="range"]'),
  )
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set

  // Act
  act(() => {
    setValue?.call(position, '30')
    position?.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(cssText()).toContain('40% { left: 30%; opacity: 0.4 }')
  expect(container.querySelector('[data-value="x"]')?.textContent).toBe('30%')
})

test('the opacity slider changes the opacity of the selected keyframe in steps of 0.05', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    handle(2).focus()
  })
  const [, opacity] = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="range"]'),
  )
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set

  // Act
  act(() => {
    setValue?.call(opacity, '0.9')
    opacity?.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(cssText()).toContain('40% { left: 70%; opacity: 0.9 }')
  expect(container.querySelector('[data-value="opacity"]')?.textContent).toBe(
    '0.90',
  )
})

test('with no keyframe selected the sliders are off and a line says how to select one', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  const sliders = container.querySelectorAll<HTMLInputElement>(
    'input[type="range"]',
  )
  expect(sliders).toHaveLength(2)
  expect(sliders[0]?.disabled).toBe(true)
  expect(container.querySelector('[data-values-hint]')?.textContent).toBe(
    'Select a keyframe (a diamond on the timeline) to set its values.',
  )
})

test('Add keyframe puts a fourth keyframe in the widest gap and is then dashed, and Remove keyframe takes the selected one away', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonWith('Add keyframe').click()
  })
  const afterAdd = container.querySelectorAll('[data-keyframe-id]').length
  const addIsDashed = buttonWith('Add keyframe').hasAttribute('data-disabled')
  act(() => {
    buttonWith('Remove keyframe').click()
  })

  // Assert
  expect(afterAdd).toBe(4)
  expect(addIsDashed).toBe(true)
  expect(container.querySelectorAll('[data-keyframe-id]')).toHaveLength(3)
})

test('Remove keyframe is dashed until a keyframe between the ends is selected', async () => {
  // Arrange
  await drawSpecimen()
  const beforeSelect =
    buttonWith('Remove keyframe').hasAttribute('data-disabled')

  // Act
  act(() => {
    handle(1).focus()
  })
  const onFirst = buttonWith('Remove keyframe').hasAttribute('data-disabled')
  act(() => {
    handle(2).focus()
  })

  // Assert
  expect(beforeSelect).toBe(true)
  expect(onFirst).toBe(true)
  expect(buttonWith('Remove keyframe').hasAttribute('data-disabled')).toBe(
    false,
  )
})

test('Play runs the playhead by itself and stops at 1000 ms, and Pause stops it where it is', async () => {
  // Arrange
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  })
  await drawSpecimen()

  // Act
  act(() => {
    buttonWith('Play').click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })
  const midway = playheadLine()
  const stateWhilePlaying = stateName()
  act(() => {
    buttonWith('Pause').click()
  })
  const pausedAt = playheadLine()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(stateWhilePlaying).toBe('Playing')
  expect(midway).toMatch(/^At (4[89]\d|5\d\d) ms:/)
  expect(playheadLine()).toBe(pausedAt)
  expect(stateName()).toBe('Paused')
})

test('Play to the end stops by itself and says it reached 1000 ms', async () => {
  // Arrange
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  })
  await drawSpecimen()

  // Act
  act(() => {
    buttonWith('Play').click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1500)
  })

  // Assert
  expect(playheadLine()).toBe('At 1000 ms: position 100%, opacity 1.00')
  expect(stateName()).toBe('Paused')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Reached 1000 ms and stopped.',
  )
})

test('with less motion asked for Play is off, a note says how to look at the frames, and the playhead still scrubs', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  act(() => {
    buttonWith('Play').click()
  })
  pressKey(scrubber(), 'ArrowRight', true)

  // Assert
  expect(buttonWith('Play').hasAttribute('data-disabled')).toBe(true)
  expect(stateName()).toBe('Reduced motion')
  expect(container.querySelector('[data-reduced-note]')).not.toBeNull()
  expect(playheadLine()).toBe('At 100 ms: position 18%, opacity 0.85')
})

/**
 * Reads the times of the in-between boxes that the stage draws, left to right.
 *
 * @returns The times, in milliseconds.
 */
function ghostTimesDrawn(): number[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[data-ghost]'),
  ).map((box) => Number(box.dataset.ghost))
}

/**
 * Makes the lane report a width, and the resize observer a test can fire.
 *
 * happy-dom lays nothing out, so a lane has no width until a test gives it one; the observer is the browser's, which
 * calls its callback when the lane's size changes.
 *
 * @param widthOf - Reads the width the lane has now, so that a test can change it.
 * @returns A function that tells every observer that the lane was resized.
 */
function giveLaneWidth(widthOf: () => number): () => void {
  const callbacks: (() => void)[] = []
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
    widthOf,
  )
  vi.stubGlobal(
    'ResizeObserver',
    class FakeResizeObserver {
      constructor(callback: () => void) {
        callbacks.push(callback)
      }
      observe = (): void => undefined
      unobserve = (): void => undefined
      disconnect = (): void => undefined
    },
  )
  return (): void => {
    act(() => {
      callbacks.forEach((callback) => {
        callback()
      })
    })
  }
}

test('the stage draws only the in-between boxes that fit the lane, and draws them again when the lane is resized', async () => {
  // Arrange
  let laneWidth = 330
  const resize = giveLaneWidth(() => laneWidth)
  await drawSpecimen()
  const onNarrowLane = ghostTimesDrawn()

  // Act
  laneWidth = 282
  resize()
  const onNarrowerLane = ghostTimesDrawn()
  laneWidth = 1280
  resize()
  const onWideLane = ghostTimesDrawn()

  // Assert
  expect(onNarrowLane).toEqual([0, 100, 200, 300, 400, 700, 1000])
  expect(onNarrowerLane).toEqual([0, 100, 200, 300, 400, 1000])
  expect(onWideLane).toEqual([
    0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000,
  ])
})

test('a lane that has no width yet draws all eleven boxes, and the lane keeps its height', async () => {
  // Arrange
  giveLaneWidth(() => 0)

  // Act
  await drawSpecimen()

  // Assert
  expect(ghostTimesDrawn()).toHaveLength(11)
  expect(
    container.querySelector('[data-lane]')?.className.includes('h-14'),
  ).toBe(true)
})

test('the grip of the playhead and its line are children of the same track, so that one percentage places both', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const track = container.querySelector('[data-timeline] > div')
  const grip = container.querySelector('[data-playhead-grip]')
  const line = container.querySelector('[data-playhead-line]')

  // Assert
  expect(grip?.parentElement).toBe(track)
  expect(line?.parentElement).toBe(track)
})

test('with no preference about motion the status line and the lead tell the reader to press Play', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen(false)

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    'or press Play.',
  )
  expect(container.querySelector('header p')?.textContent).toContain(
    'or press Play:',
  )
})

test('with less motion asked for the status line, the lead and the note name the arrow keys and never tell the reader to press Play', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen(true)
  const words = [
    container.querySelector('[role="status"]')?.textContent ?? '',
    container.querySelector('header p')?.textContent ?? '',
    container.querySelector('[data-reduced-note]')?.textContent ?? '',
    container.textContent,
  ]

  // Assert
  expect(words.map((text) => text.includes('press Play'))).toEqual([
    false,
    false,
    false,
    false,
  ])
  expect(words[0]).toContain('arrow keys')
  expect(words[1]).toContain('arrow keys')
})

test('Reset brings the three keyframes back after the reader moved one', async () => {
  // Arrange
  await drawSpecimen()
  pressKey(handle(2), 'ArrowRight', true)

  // Act
  act(() => {
    buttonWith('Reset').click()
  })

  // Assert
  expect(handle(2).getAttribute('aria-valuenow')).toBe('400')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Back to the three keyframes the animation started with.',
  )
})
