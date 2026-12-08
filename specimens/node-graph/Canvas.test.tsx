// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Canvas from './Canvas.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // happy-dom has no layout: the canvas stands at the corner of the screen, so a screen place is a canvas place
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSampleScreen(this: Element) {
      const box = { left: 0, top: 0, right: 640, bottom: 400 }
      return {
        ...box,
        x: box.left,
        y: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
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
async function drawGraph(): Promise<void> {
  await act(async () => {
    root.render(<Canvas />)
  })
}

/**
 * Finds a node's title button by the node's id.
 *
 * @param nodeId - The node's id.
 * @returns The button.
 * @throws When the page has no such node.
 */
function titleOf(nodeId: string): HTMLElement {
  const title = container.querySelector<HTMLElement>(
    `[data-node-handle="${nodeId}"]`,
  )
  // A node the page does not have is a mistake of the test
  if (title === null) {
    throw new Error(`The page has no node ${nodeId}.`)
  }
  return title
}

/**
 * Finds a port's button by its node and its port.
 *
 * @param key - The node's id, a colon and the port's id.
 * @returns The button.
 * @throws When the page has no such port.
 */
function portOf(key: string): HTMLElement {
  const port = container.querySelector<HTMLElement>(`[data-port="${key}"]`)
  // A port the page does not have is a mistake of the test
  if (port === null) {
    throw new Error(`The page has no port ${key}.`)
  }
  return port
}

/**
 * Finds a button by the words it carries as its accessible name, on `aria-label` or in its text.
 *
 * @param name - The name.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A name the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Reads where each node stands from the page.
 *
 * @returns Each node's left and top, by its id.
 */
function placesOnPage(): Record<string, string> {
  return Object.fromEntries(
    Array.from(
      container.querySelectorAll<HTMLElement>('[data-node-id]'),
      (node) => [
        node.dataset.nodeId ?? '',
        `${node.style.left} ${node.style.top}`,
      ],
    ),
  )
}

/**
 * Reads the ids of the lines on the page.
 *
 * @returns The ids, in the order the handles stand.
 */
function lineIdsOnPage(): (string | undefined)[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[data-line-handle]'),
    (handle) => handle.dataset.lineHandle,
  )
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the name of the graph's state.
 *
 * @returns The text next to "State".
 */
function phaseText(): string {
  return container.querySelector('[data-graph-phase]')?.textContent ?? ''
}

/**
 * Presses a key on an element, and tells whether the page kept its own use of the key.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @param modifiers - Whether Shift is held, or the key is repeating.
 * @returns Whether the specimen took the key: it prevented the default.
 */
function pressKey(
  element: HTMLElement,
  key: string,
  modifiers: { shiftKey?: boolean; repeat?: boolean } = {},
): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    shiftKey: modifiers.shiftKey ?? false,
    repeat: modifiers.repeat ?? false,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Sends a pointer event from a mouse or a finger.
 *
 * @param element - The element it goes to.
 * @param type - The event's type.
 * @param point - Where the pointer is.
 */
function sendPointer(
  element: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  point: { x: number; y: number },
): void {
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        clientX: point.x,
        clientY: point.y,
      }),
    )
  })
}

/**
 * Clicks an element the way a pointer does: the press, the release and the click that follows.
 *
 * @param element - The element.
 */
function click(element: HTMLElement): void {
  act(() => {
    element.click()
  })
}

test('draws four named nodes, each with a button for its ports, two lines with a handle each, and the state Idle', async () => {
  // Arrange
  await drawGraph()

  // Act
  const names = Array.from(
    container.querySelectorAll('[data-node-handle]'),
    (title) => title.textContent,
  )
  const ports = Array.from(container.querySelectorAll('[data-port]'), (port) =>
    port.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Tone 1 Source',
    'Tone 2 Source',
    'Mix 1 Mixer',
    'Speaker 1 Output',
  ])
  expect(ports).toEqual([
    'Tone 1 output, 1 line',
    'Tone 2 output, no line',
    'Mix 1 input A, 1 line',
    'Mix 1 input B, no line',
    'Mix 1 output, 1 line',
    'Speaker 1 input, 1 line',
  ])
  expect(lineIdsOnPage()).toEqual(['line-1', 'line-2'])
  expect(phaseText()).toBe('Idle')
  expect(container.querySelector('[data-specimen-start]')).toBe(
    titleOf('tone-1'),
  )
})

test('names the twelve states of the key as headings under the canvas', async () => {
  // Arrange
  await drawGraph()

  // Act
  const names = Array.from(
    container.querySelectorAll('section h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Idle',
    'Hover',
    'Focus',
    'Press',
    'Selected',
    'Disabled',
    'Dragging a node',
    'Drawing a line',
    'Valid drop target',
    'Refused drop target',
    'Connected',
    'Empty graph',
  ])
})

test('an arrow key moves the focused node and keeps the key from scrolling the page, Shift moves it further, and a key the node does not take stays the page’s', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('tone-1')

  // Act
  const tookArrow = pressKey(title, 'ArrowRight')
  const tookShiftArrow = pressKey(title, 'ArrowDown', { shiftKey: true })
  const tookLetter = pressKey(title, 'x')

  // Assert
  expect(tookArrow).toBe(true)
  expect(tookShiftArrow).toBe(true)
  expect(tookLetter).toBe(false)
  expect(placesOnPage()['tone-1']).toBe('38px 72px')
  expect(statusText()).toBe('Moved Tone 1 to x 38, y 72.')
})

test('Delete removes the focused node with its lines and gives the focus to the next node, once however long the key is held', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('mix-1')

  // Act
  pressKey(title, 'Delete')
  pressKey(titleOf('speaker-1'), 'Delete', { repeat: true })

  // Assert
  expect(statusText()).toBe('Deleted Mix 1 and its 2 lines.')
  expect(lineIdsOnPage()).toEqual([])
  expect(Object.keys(placesOnPage())).toEqual(['tone-1', 'tone-2', 'speaker-1'])
  expect(document.activeElement).toBe(titleOf('speaker-1'))
})

test('Enter opens a name field with the focus, Enter in it keeps the new name and gives the focus back to the node, and Escape keeps the old one', async () => {
  // Arrange
  await drawGraph()
  pressKey(titleOf('mix-1'), 'Enter')
  const field = container.querySelector<HTMLInputElement>('[data-name-field]')

  // Act
  const phaseWhileRenaming = phaseText()
  const wasFocused = document.activeElement === field
  act(() => {
    // The field is on the page, as the step before it asked
    if (field !== null) {
      field.value = 'Blend'
    }
  })
  pressKey(field ?? container, 'Enter')
  const afterEnter = statusText()
  pressKey(titleOf('mix-1'), 'Enter')
  const secondField =
    container.querySelector<HTMLInputElement>('[data-name-field]')
  pressKey(secondField ?? container, 'Escape')

  // Assert
  expect(phaseWhileRenaming).toBe('Renaming')
  expect(wasFocused).toBe(true)
  expect(afterEnter).toBe('Renamed Mix 1 to Blend.')
  expect(statusText()).toBe('Cancelled. Blend keeps its name.')
  expect(container.querySelector('[data-name-field]')).toBeNull()
  expect(document.activeElement).toBe(titleOf('mix-1'))
})

test('a name field that loses the focus keeps what was typed, and an Enter that an input method is composing with changes nothing', async () => {
  // Arrange
  await drawGraph()
  pressKey(titleOf('tone-2'), 'Enter')
  const field = container.querySelector<HTMLInputElement>('[data-name-field]')
  act(() => {
    // The field is on the page, as the step before it asked
    if (field !== null) {
      field.value = 'Hum'
    }
  })

  // Act
  const composing = new KeyboardEvent('keydown', {
    key: 'Enter',
    isComposing: true,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    field?.dispatchEvent(composing)
  })
  const stillRenaming = phaseText()
  act(() => {
    field?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(stillRenaming).toBe('Renaming')
  expect(composing.defaultPrevented).toBe(false)
  expect(statusText()).toBe('Renamed Tone 2 to Hum.')
})

test('the Add buttons put a node on the canvas and give it the focus, and Rename and Delete are dimmed until something is selected', async () => {
  // Arrange
  await drawGraph()
  const rename = buttonNamed('Rename')
  const remove = buttonNamed('Delete')

  // Act
  const dimmedBefore = [rename, remove].map((button) =>
    button.hasAttribute('disabled'),
  )
  click(buttonNamed('Add Mix'))
  const afterAdd = Object.keys(placesOnPage())
  click(buttonNamed('Add Speaker'))
  const status = statusText()

  // Assert
  expect(dimmedBefore).toEqual([true, true])
  expect(afterAdd).toEqual(['tone-1', 'tone-2', 'mix-1', 'speaker-1'])
  expect(status).toBe('Added Speaker 2 at x 22, y 272.')
  expect(document.activeElement).toBe(titleOf('node-1'))
  expect(buttonNamed('Rename').hasAttribute('disabled')).toBe(false)
})

test('Rename opens the name field for the selected node, and Delete removes the selected line or node and moves the focus on', async () => {
  // Arrange
  await drawGraph()
  click(titleOf('tone-2'))

  // Act
  click(buttonNamed('Rename'))
  const renaming = phaseText()
  pressKey(
    container.querySelector<HTMLElement>('[data-name-field]') ?? container,
    'Escape',
  )
  click(buttonNamed('Line from Tone 1 output to Mix 1 input A'))
  const renameDimmedForLine = buttonNamed('Rename').hasAttribute('disabled')
  click(buttonNamed('Delete'))

  // Assert
  expect(renaming).toBe('Renaming')
  expect(renameDimmedForLine).toBe(true)
  expect(lineIdsOnPage()).toEqual(['line-2'])
  expect(statusText()).toBe(
    'Deleted the line from Tone 1 output to Mix 1 input A.',
  )
  expect(document.activeElement).toBe(titleOf('tone-1'))
})

test('a click on one port and a click on another joins them, a refusal keeps the line open, and a click on the bare canvas calls it off', async () => {
  // Arrange
  await drawGraph()

  // Act
  click(portOf('tone-2:out'))
  const started = phaseText()
  click(portOf('mix-1:a'))
  const refused = statusText()
  click(portOf('mix-1:b'))
  const joined = statusText()
  click(portOf('tone-1:out'))
  const canvas = container.querySelector<HTMLElement>('[data-canvas]')
  sendPointer(canvas ?? container, 'pointerdown', { x: 600, y: 380 })

  // Assert
  expect(started).toBe('Drawing a line')
  expect(refused).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(joined).toBe('Joined Tone 2 output to Mix 1 input B.')
  expect(lineIdsOnPage()).toEqual(['line-1', 'line-2', 'line-3'])
  expect(statusText()).toBe('Cancelled. No line was drawn.')
})

test('a focus on a port while a line waits makes that port the target, and Escape anywhere calls the line off', async () => {
  // Arrange
  await drawGraph()
  click(portOf('tone-2:out'))

  // Act
  act(() => {
    portOf('mix-1:b').focus()
  })
  const onFree = phaseText()
  act(() => {
    portOf('mix-1:a').focus()
  })
  const onTaken = phaseText()
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })

  // Assert
  expect(onFree).toBe('Valid drop target')
  expect(onTaken).toBe('Refused drop target')
  expect(phaseText()).toBe('Idle')
  expect(statusText()).toBe('Cancelled. No line was drawn.')
})

test('a pointer drags a node by its title to where it is taken, keeps the lines on it, and a drag that travels less than a few pixels is a click', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('tone-2')

  // Act
  sendPointer(title, 'pointerdown', { x: 60, y: 190 })
  sendPointer(title, 'pointermove', { x: 62, y: 191 })
  sendPointer(title, 'pointerup', { x: 62, y: 191 })
  click(title)
  const afterClick = placesOnPage()['tone-2']
  sendPointer(title, 'pointerdown', { x: 60, y: 190 })
  sendPointer(title, 'pointermove', { x: 100, y: 210 })
  const whileDragging = phaseText()
  sendPointer(title, 'pointerup', { x: 100, y: 210 })
  click(title)

  // Assert
  expect(afterClick).toBe('22px 168px')
  expect(whileDragging).toBe('Dragging a node')
  expect(placesOnPage()['tone-2']).toBe('62px 188px')
  expect(statusText()).toBe('Moved Tone 2 to x 62, y 188.')
  expect(document.activeElement).toBe(title)
})

test('a pointer that is not the primary one, or a press with another button, drags nothing', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('tone-2')

  // Act
  act(() => {
    title.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 2,
        isPrimary: false,
        button: 0,
        clientX: 60,
        clientY: 190,
      }),
    )
    title.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 2,
        isPrimary: false,
        clientX: 140,
        clientY: 250,
      }),
    )
  })
  act(() => {
    title.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        isPrimary: true,
        button: 2,
        clientX: 60,
        clientY: 190,
      }),
    )
  })
  sendPointer(title, 'pointermove', { x: 140, y: 250 })

  // Assert
  expect(placesOnPage()['tone-2']).toBe('22px 168px')
  expect(phaseText()).toBe('Idle')
})

test('Escape during a pointer drag of a node puts it back, and the release that follows selects nothing', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('tone-2')
  sendPointer(title, 'pointerdown', { x: 60, y: 190 })
  sendPointer(title, 'pointermove', { x: 160, y: 290 })

  // Act
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
  sendPointer(title, 'pointerup', { x: 160, y: 290 })
  click(title)

  // Assert
  expect(placesOnPage()['tone-2']).toBe('22px 168px')
  expect(statusText()).toBe('Cancelled. Tone 2 is back at x 22, y 168.')
  expect(
    container
      .querySelector('[data-node-id="tone-2"]')
      ?.getAttribute('data-status'),
  ).toBe('selected')
})

test('a pointer that the browser takes away calls a node drag off', async () => {
  // Arrange
  await drawGraph()
  const title = titleOf('tone-2')
  sendPointer(title, 'pointerdown', { x: 60, y: 190 })
  sendPointer(title, 'pointermove', { x: 160, y: 290 })

  // Act
  sendPointer(title, 'pointercancel', { x: 160, y: 290 })

  // Assert
  expect(placesOnPage()['tone-2']).toBe('22px 168px')
  expect(statusText()).toBe('Cancelled. Tone 2 is back at x 22, y 168.')
})

test('a pointer draws a line from a port: a dashed line follows it, the port under it is the target, and releasing over a free input joins the two', async () => {
  // Arrange
  await drawGraph()
  const from = portOf('tone-2:out')

  // Act
  sendPointer(from, 'pointerdown', { x: 158, y: 234 })
  sendPointer(from, 'pointermove', { x: 200, y: 230 })
  const phaseInTheOpen = phaseText()
  const rubberInTheOpen =
    container.querySelectorAll('[data-rubber-line]').length
  sendPointer(from, 'pointermove', { x: 252, y: 194 })
  const phaseOverFree = phaseText()
  sendPointer(from, 'pointermove', { x: 252, y: 150 })
  const phaseOverTaken = phaseText()
  sendPointer(from, 'pointermove', { x: 252, y: 194 })
  sendPointer(from, 'pointerup', { x: 252, y: 194 })
  click(from)

  // Assert
  expect(phaseInTheOpen).toBe('Drawing a line')
  expect(rubberInTheOpen).toBe(1)
  expect(phaseOverFree).toBe('Valid drop target')
  expect(phaseOverTaken).toBe('Refused drop target')
  expect(lineIdsOnPage()).toEqual(['line-1', 'line-2', 'line-3'])
  expect(statusText()).toBe('Joined Tone 2 output to Mix 1 input B.')
  expect(container.querySelectorAll('[data-rubber-line]')).toHaveLength(0)
})

test('a line started at an input follows the pointer from the input, and one dropped on no port says so and draws nothing', async () => {
  // Arrange
  await drawGraph()
  const from = portOf('mix-1:b')

  // Act
  sendPointer(from, 'pointerdown', { x: 252, y: 194 })
  sendPointer(from, 'pointermove', { x: 200, y: 300 })
  const path = container.querySelector('[data-rubber-line]')?.getAttribute('d')
  sendPointer(from, 'pointerup', { x: 200, y: 300 })

  // Assert
  expect(path).toBe('M 200 300 C 240 300, 212 194, 252 194')
  expect(statusText()).toBe('Dropped on the empty canvas. No line was drawn.')
  expect(lineIdsOnPage()).toEqual(['line-1', 'line-2'])
})

test('a pointer drag that starts on an input that has a line draws nothing and says why', async () => {
  // Arrange
  await drawGraph()
  const from = portOf('mix-1:a')

  // Act
  sendPointer(from, 'pointerdown', { x: 252, y: 150 })
  sendPointer(from, 'pointermove', { x: 300, y: 300 })
  sendPointer(from, 'pointerup', { x: 300, y: 300 })

  // Assert
  expect(statusText()).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(container.querySelectorAll('[data-rubber-line]')).toHaveLength(0)
  expect(phaseText()).toBe('Idle')
})

test('a line handle selects its line on a click and removes it on Delete, and the other keys stay the page’s', async () => {
  // Arrange
  await drawGraph()
  const handle = buttonNamed('Line from Mix 1 output to Speaker 1 input')

  // Act
  click(handle)
  const pressedAfterClick = handle.getAttribute('aria-pressed')
  const tookLetter = pressKey(handle, 'x')
  const tookDelete = pressKey(handle, 'Delete')

  // Assert
  expect(pressedAfterClick).toBe('true')
  expect(tookLetter).toBe(false)
  expect(tookDelete).toBe(true)
  expect(lineIdsOnPage()).toEqual(['line-1'])
  expect(document.activeElement).toBe(titleOf('mix-1'))
})

test('deleting every node leaves the empty graph with its words and the Add buttons to turn to', async () => {
  // Arrange
  await drawGraph()

  // Act
  ;['tone-1', 'tone-2', 'mix-1', 'speaker-1'].forEach((nodeId) => {
    pressKey(titleOf(nodeId), 'Delete')
  })

  // Assert
  expect(phaseText()).toBe('Empty graph')
  expect(container.querySelector('[data-empty-graph]')?.textContent).toBe(
    'Empty graph. Add a node with the buttons above.',
  )
  expect(document.activeElement).toBe(buttonNamed('Add Tone'))
})

test('the canvas marks itself open while a gesture is in progress, so that the stage’s frame leaves Escape to it', async () => {
  // Arrange
  await drawGraph()
  const scroller = container.querySelector('[data-specimen-overlay]')

  // Act
  const closedAtRest = scroller?.hasAttribute('data-open')
  click(portOf('tone-2:out'))
  const openWhileDrawing = scroller?.hasAttribute('data-open')

  // Assert
  expect(closedAtRest).toBe(false)
  expect(openWhileDrawing).toBe(true)
})

test('scrolls the horizontal scroller automatically when a node is dragged near its right edge on a narrow screen', async () => {
  // Arrange
  await drawGraph()
  const scroller = container.querySelector<HTMLElement>(
    '[data-specimen-overlay]',
  )
  // Ensure the horizontal scroller exists before mocking narrow overflow
  if (scroller === null) {
    throw new Error('The graph has no scroller.')
  }
  Object.defineProperty(scroller, 'scrollWidth', { value: 640 })
  Object.defineProperty(scroller, 'clientWidth', { value: 360 })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfNarrowGraph(this: Element) {
      // The scroller sits at 360 px wide; the canvas shifts left as the scroller scrolls
      const isScroller = this === scroller
      const left = isScroller ? 0 : -scroller.scrollLeft
      const width = isScroller ? 360 : 640
      return {
        x: left,
        y: 0,
        left,
        top: 0,
        right: left + width,
        bottom: 400,
        width,
        height: 400,
        toJSON: () => ({}),
      }
    },
  )
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
  })
  const title = titleOf('tone-2')

  // Act
  sendPointer(title, 'pointerdown', { x: 80, y: 184 })
  sendPointer(title, 'pointermove', { x: 350, y: 184 })
  const scrolledBeforeFrame = scroller.scrollLeft
  const leftBeforeScroll = placesOnPage()['tone-2']
  act(() => {
    vi.advanceTimersByTime(48)
  })
  const scrolledAfterFrames = scroller.scrollLeft
  const leftAfterScroll = placesOnPage()['tone-2']
  sendPointer(title, 'pointerup', { x: 350, y: 184 })

  // Assert
  expect(scrolledBeforeFrame).toBe(0)
  expect(scrolledAfterFrames).toBe(45)
  expect(leftBeforeScroll).toBe('292px 168px')
  expect(leftAfterScroll).toBe('337px 168px')
})
