// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Whiteboard from './Whiteboard.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // happy-dom has no layout: the canvas is a viewport of 400 by 300 pixels at the page's corner, whatever the element
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSampleScreen(this: Element) {
      const box = this.hasAttribute('data-canvas')
        ? { left: 0, top: 0, right: 400, bottom: 300 }
        : { left: 0, top: 0, right: 0, bottom: 0 }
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
  // happy-dom does not implement pointer capture or scrolling into view
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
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
})

/**
 * Draws the whiteboard and waits until it is on the page.
 *
 * @returns Nothing: the whiteboard is in `container`.
 */
async function drawBoard(): Promise<void> {
  await act(async () => {
    root.render(<Whiteboard />)
  })
}

/**
 * Finds a button by the name a screen reader reads.
 *
 * @param name - The accessible name, in full.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A name the board does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The board has no button named ${name}.`)
  }
  return button
}

/**
 * Finds an object's element by its id.
 *
 * @param id - The object's id.
 * @returns The element.
 * @throws When the board has none.
 */
function objectOf(id: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-object-id="${id}"]`,
  )
  // An id the board does not have is a mistake of the test
  if (element === null) {
    throw new Error(`The board has no object ${id}.`)
  }
  return element
}

/**
 * Finds the canvas.
 *
 * @returns The viewport element.
 * @throws When it is not on the page.
 */
function canvas(): HTMLElement {
  const element = container.querySelector<HTMLElement>('[data-canvas]')
  // The board always draws it
  if (element === null) {
    throw new Error('The board has no canvas.')
  }
  return element
}

/**
 * Reads the transform of the layer that holds the objects.
 *
 * @returns The CSS transform, such as `translate(-48px, 0px) scale(1)`.
 */
function worldTransform(): string {
  return (
    container.querySelector<HTMLElement>('[data-world]')?.style.transform ?? ''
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
 * Reads the name of the board's state.
 *
 * @returns The text of the state name.
 */
function phaseText(): string {
  return container.querySelector('[data-canvas-phase]')?.textContent ?? ''
}

/**
 * Reads the names of the objects on the canvas, in the order they stand in the page.
 *
 * @returns The accessible names.
 */
function objectNames(): (string | null)[] {
  return Array.from(
    container.querySelectorAll('[data-world] button'),
    (button) => button.getAttribute('aria-label'),
  )
}

/**
 * Presses a key on an element, and tells whether the board kept the key for itself.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @param options - Shift, Ctrl and repeat.
 * @returns Whether the board took the key: it prevented the default.
 */
function pressKey(
  element: HTMLElement,
  key: string,
  options: { shiftKey?: boolean; ctrlKey?: boolean; repeat?: boolean } = {},
): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    ...options,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Sends a pointer event from a finger or a mouse.
 *
 * @param element - The element it goes to.
 * @param type - The event's type.
 * @param point - Where the pointer is.
 * @param options - Which pointer it is and of what kind.
 */
function sendPointer(
  element: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  point: { x: number; y: number },
  options: { pointerId?: number; pointerType?: string; button?: number } = {},
): void {
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: options.pointerId ?? 1,
        pointerType: options.pointerType ?? 'mouse',
        isPrimary: true,
        button: options.button ?? 0,
        clientX: point.x,
        clientY: point.y,
      }),
    )
  })
}

/**
 * Drags the mouse from one place to another over the canvas.
 *
 * @param from - Where the button goes down.
 * @param to - Where the button comes up.
 */
function dragMouse(
  from: { x: number; y: number },
  to: { x: number; y: number },
): void {
  sendPointer(canvas(), 'pointerdown', from)
  sendPointer(canvas(), 'pointermove', to)
  sendPointer(canvas(), 'pointerup', to)
}

test('draws the canvas, the three objects by name, the toolbar and the nine states of the key', async () => {
  // Arrange
  await drawBoard()

  // Act
  const states = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(canvas().getAttribute('aria-label')).toBe('Whiteboard canvas')
  expect(canvas().getAttribute('role')).toBe('group')
  expect(objectNames()).toEqual([
    'Sticky note: Ship the draft',
    'Shape: Ellipse 1',
    'Sticky note: Far corner',
  ])
  expect(phaseText()).toBe('Idle')
  expect(container.querySelector('[data-zoom-level]')?.textContent).toBe(
    'Zoom 100%',
  )
  expect(states).toEqual([
    'Idle',
    'Hover',
    'Focus',
    'Selected',
    'Editing',
    'Dragging',
    'Panning',
    'Zoomed',
    'Empty canvas',
  ])
})

test('Add note puts a selected, focused note at the middle of the view, and says so', async () => {
  // Arrange
  await drawBoard()

  // Act
  act(() => {
    buttonNamed('Add note').click()
  })

  // Assert
  expect(objectNames().at(-1)).toBe('Sticky note: New note')
  expect(objectOf('note-3').getAttribute('aria-pressed')).toBe('true')
  expect(document.activeElement).toBe(objectOf('note-3'))
  expect(statusText()).toBe('Added Sticky note: New note at 168, 138.')
  expect(phaseText()).toBe('Selected')
})

test('Add shape gives a rectangle and then an ellipse', async () => {
  // Arrange
  await drawBoard()

  // Act
  act(() => {
    buttonNamed('Add shape').click()
  })
  act(() => {
    buttonNamed('Add shape').click()
  })

  // Assert
  expect(objectNames().slice(-2)).toEqual([
    'Shape: Rectangle 1',
    'Shape: Ellipse 2',
  ])
})

test('the arrow keys on the focused canvas pan the view, and the plus, minus and 0 keys zoom it and bring it back', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(canvas(), 'ArrowRight')
  pressKey(canvas(), 'ArrowDown', { shiftKey: true })
  const panned = worldTransform()
  pressKey(canvas(), '+')
  const zoomedIn = container.querySelector('[data-zoom-level]')?.textContent
  pressKey(canvas(), '-')
  pressKey(canvas(), '-')
  const zoomedOut = container.querySelector('[data-zoom-level]')?.textContent
  const kept = pressKey(canvas(), '0')

  // Assert
  expect(panned).toBe('translate(-48px, -192px) scale(1)')
  expect(zoomedIn).toBe('Zoom 125%')
  expect(zoomedOut).toBe('Zoom 80%')
  expect(kept).toBe(true)
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
  expect(statusText()).toBe('View reset. View: top left at 0, 0, zoom 100%.')
})

test('a key the canvas does not take stays the page’s, and so does a key with Ctrl held, which belongs to the browser', async () => {
  // Arrange
  await drawBoard()

  // Act
  const letter = pressKey(canvas(), 'a')
  const browserZoom = pressKey(canvas(), '+', { ctrlKey: true })

  // Assert
  expect(letter).toBe(false)
  expect(browserZoom).toBe(false)
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
})

test('the arrow keys on a focused object move it, Space selects and lets it go, and the canvas does not pan', async () => {
  // Arrange
  await drawBoard()
  const note = objectOf('note-1')

  // Act
  const toggled = pressKey(note, ' ')
  const selected = note.getAttribute('aria-pressed')
  pressKey(note, 'ArrowRight')
  pressKey(note, 'ArrowDown', { shiftKey: true })
  pressKey(note, ' ')

  // Assert
  expect(toggled).toBe(true)
  expect(selected).toBe('true')
  expect(note.style.transform).toBe('translate(28px, 76px)')
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
  expect(objectOf('note-1').getAttribute('aria-pressed')).toBe('false')
})

test('a key held down moves an object on, but a held Space does not toggle the selection again', async () => {
  // Arrange
  await drawBoard()
  const note = objectOf('note-1')

  // Act
  pressKey(note, 'ArrowRight', { repeat: true })
  pressKey(note, 'ArrowRight', { repeat: true })
  pressKey(note, ' ', { repeat: true })

  // Assert
  expect(note.style.transform).toBe('translate(36px, 28px)')
  expect(note.getAttribute('aria-pressed')).toBe('true')
})

test('Enter on a note opens its text, typing changes the note’s name, and Escape ends the edit with the focus back on the note', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(objectOf('note-1'), 'Enter')
  const field = container.querySelector<HTMLTextAreaElement>('textarea')
  const marked = canvas().hasAttribute('data-open')
  const hadFocus = document.activeElement === field
  act(() => {
    // The field is on the page while the note is edited
    if (field !== null) {
      // The native setter makes React see the change a person's typing makes
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
      )?.set?.call(field, 'Send the draft')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  const keptEscape = field === null ? false : pressKey(field, 'Escape')

  // Assert
  expect(field?.getAttribute('aria-label')).toBe('Note text')
  expect(marked).toBe(true)
  expect(hadFocus).toBe(true)
  expect(keptEscape).toBe(true)
  expect(container.querySelector('textarea')).toBeNull()
  expect(canvas().hasAttribute('data-open')).toBe(false)
  expect(objectNames()[0]).toBe('Sticky note: Send the draft')
  expect(document.activeElement).toBe(objectOf('note-1'))
  expect(statusText()).toBe('Finished editing. Sticky note: Send the draft.')
})

test('a field that loses the focus ends the edit, and an Escape that an input method composes is left to it', async () => {
  // Arrange
  await drawBoard()
  pressKey(objectOf('note-1'), 'Enter')
  const field = container.querySelector<HTMLTextAreaElement>('textarea')

  // Act
  act(() => {
    field?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  const stillEditing = container.querySelector('textarea') !== null
  act(() => {
    field?.blur()
    field?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(stillEditing).toBe(true)
  expect(container.querySelector('textarea')).toBeNull()
})

test('Edit text is disabled until a note is selected, and then opens the note’s field', async () => {
  // Arrange
  await drawBoard()
  const edit = buttonNamed('Edit text')
  const disabledAtFirst = edit.hasAttribute('disabled')

  // Act
  act(() => {
    pressKey(objectOf('ellipse-1'), ' ')
  })
  const disabledOnShape = buttonNamed('Edit text').hasAttribute('disabled')
  act(() => {
    pressKey(objectOf('note-1'), ' ')
  })
  act(() => {
    buttonNamed('Edit text').click()
  })

  // Assert
  expect(disabledAtFirst).toBe(true)
  expect(disabledOnShape).toBe(true)
  expect(container.querySelector('textarea')).not.toBeNull()
  expect(phaseText()).toBe('Editing')
})

test('a double click on a note opens its text, and on empty canvas does nothing', async () => {
  // Arrange
  await drawBoard()

  // Act
  act(() => {
    canvas().dispatchEvent(
      new MouseEvent('dblclick', {
        bubbles: true,
        clientX: 380,
        clientY: 280,
      }),
    )
  })
  const afterEmpty = container.querySelector('textarea')
  act(() => {
    canvas().dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, clientX: 40, clientY: 40 }),
    )
  })

  // Assert
  expect(afterEmpty).toBeNull()
  expect(container.querySelector('textarea')).not.toBeNull()
})

test('Delete on a focused object removes it, puts the focus on the canvas and says how many are left', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(objectOf('ellipse-1'), 'Delete')

  // Assert
  expect(objectNames()).toEqual([
    'Sticky note: Ship the draft',
    'Sticky note: Far corner',
  ])
  expect(document.activeElement).toBe(canvas())
  expect(statusText()).toBe('Deleted Shape: Ellipse 1. 2 objects left.')
})

test('the Delete button removes the selected object and is disabled while nothing is selected', async () => {
  // Arrange
  await drawBoard()
  const disabledAtFirst = buttonNamed('Delete').hasAttribute('disabled')

  // Act
  pressKey(objectOf('note-1'), ' ')
  act(() => {
    buttonNamed('Delete').click()
  })

  // Assert
  expect(disabledAtFirst).toBe(true)
  expect(objectNames()).toHaveLength(2)
  expect(buttonNamed('Delete').hasAttribute('disabled')).toBe(true)
})

test('deleting every object leaves an empty canvas that says so and names the state', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(objectOf('note-1'), 'Delete')
  pressKey(objectOf('ellipse-1'), 'Delete')
  pressKey(objectOf('note-2'), 'Delete')

  // Assert
  expect(objectNames()).toEqual([])
  expect(phaseText()).toBe('Empty canvas')
  expect(container.querySelector('[data-empty-hint]')?.textContent).toBe(
    'Nothing on the canvas yet. Use Add note or Add shape.',
  )
  expect(statusText()).toBe(
    'Deleted Sticky note: Far corner. The canvas is empty.',
  )
})

test('the zoom buttons step the level, Reset view goes home and Show all frames every object', async () => {
  // Arrange
  await drawBoard()
  const level = (): string | undefined | null =>
    container.querySelector('[data-zoom-level]')?.textContent

  // Act
  act(() => {
    buttonNamed('Zoom in').click()
  })
  const afterIn = level()
  act(() => {
    buttonNamed('Zoom out').click()
  })
  act(() => {
    buttonNamed('Zoom out').click()
  })
  const afterOut = level()
  act(() => {
    buttonNamed('Show all').click()
  })
  const afterShowAll = level()
  const showAllStatus = statusText()
  act(() => {
    buttonNamed('Reset view').click()
  })

  // Assert
  expect(afterIn).toBe('Zoom 125%')
  expect(afterOut).toBe('Zoom 80%')
  expect(afterShowAll).toBe('Zoom 25%')
  expect(showAllStatus).toBe(
    'Showing 3 objects at 25%. View: top left at 90, -76, zoom 25%.',
  )
  expect(level()).toBe('Zoom 100%')
})

test('a mouse drag on the empty canvas pans it, names the state Panning on the way and says where the view is', async () => {
  // Arrange
  await drawBoard()
  sendPointer(canvas(), 'pointerdown', { x: 300, y: 250 })

  // Act
  sendPointer(canvas(), 'pointermove', { x: 200, y: 200 })
  const during = phaseText()
  const gestureAttribute = canvas().getAttribute('data-gesture')
  sendPointer(canvas(), 'pointerup', { x: 200, y: 200 })

  // Assert
  expect(during).toBe('Panning')
  expect(gestureAttribute).toBe('panning')
  expect(worldTransform()).toBe('translate(-100px, -50px) scale(1)')
  expect(canvas().hasAttribute('data-gesture')).toBe(false)
  expect(statusText()).toBe('View: top left at 100, 50, zoom 100%.')
})

test('a press that moves less than a few pixels is a click: nothing pans', async () => {
  // Arrange
  await drawBoard()

  // Act
  dragMouse({ x: 300, y: 250 }, { x: 302, y: 251 })

  // Assert
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
  expect(phaseText()).toBe('Idle')
})

test('a press on the empty canvas lets go of the selected object and takes the focus', async () => {
  // Arrange
  await drawBoard()
  pressKey(objectOf('note-1'), ' ')

  // Act
  sendPointer(canvas(), 'pointerdown', { x: 300, y: 250 })
  sendPointer(canvas(), 'pointerup', { x: 300, y: 250 })

  // Assert
  expect(objectOf('note-1').getAttribute('aria-pressed')).toBe('false')
  expect(statusText()).toBe('Nothing selected.')
  expect(document.activeElement).toBe(canvas())
})

test('a mouse drag that starts on a note moves the note by the distance and leaves the view alone', async () => {
  // Arrange
  await drawBoard()

  // Act
  sendPointer(canvas(), 'pointerdown', { x: 40, y: 40 })
  sendPointer(canvas(), 'pointermove', { x: 90, y: 70 })
  const during = [phaseText(), objectOf('note-1').getAttribute('data-status')]
  sendPointer(canvas(), 'pointerup', { x: 90, y: 70 })

  // Assert
  expect(during).toEqual(['Dragging', 'dragging'])
  expect(objectOf('note-1').style.transform).toBe('translate(70px, 58px)')
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
  expect(statusText()).toBe('Moved Sticky note: Ship the draft to 70, 58.')
  expect(document.activeElement).toBe(objectOf('note-1'))
  expect(objectOf('note-1').getAttribute('data-status')).toBe('selected')
})

test('the corner of an ellipse’s box is empty canvas to a press, so it pans and moves no shape', async () => {
  // Arrange
  await drawBoard()

  // Act
  dragMouse({ x: 208, y: 62 }, { x: 258, y: 62 })

  // Assert
  expect(objectOf('ellipse-1').style.transform).toBe('translate(206px, 60px)')
  expect(worldTransform()).toBe('translate(50px, 0px) scale(1)')
})

test('a drag at a zoom of 200 percent moves the object half as far on the plane as the pointer on the screen', async () => {
  // Arrange
  await drawBoard()
  pressKey(canvas(), '+')
  pressKey(canvas(), '+')
  pressKey(canvas(), '+')
  const zoom = container.querySelector('[data-zoom-level]')?.textContent
  const transform = worldTransform()

  // Act
  const note = objectOf('note-1')
  const [panX, panY] = Array.from(
    transform.matchAll(/-?\d+(?:\.\d+)?(?=px)/gu),
    (match) => Number(match[0]),
  )
  sendPointer(canvas(), 'pointerdown', {
    x: (panX ?? 0) + 40 * 1.954,
    y: (panY ?? 0) + 40 * 1.954,
  })
  sendPointer(canvas(), 'pointermove', {
    x: (panX ?? 0) + 40 * 1.954 + 100,
    y: (panY ?? 0) + 40 * 1.954,
  })
  sendPointer(canvas(), 'pointerup', { x: 0, y: 0 })

  // Assert
  expect(zoom).toBe('Zoom 195%')
  expect(Number.parseFloat(note.style.transform.slice(10))).toBeCloseTo(
    20 + 100 / 1.954,
    1,
  )
})

test('a right mouse button, and a press in a note’s text field, take no hold of the canvas', async () => {
  // Arrange
  await drawBoard()
  pressKey(objectOf('note-1'), 'Enter')
  const field = container.querySelector<HTMLTextAreaElement>('textarea')

  // Act
  sendPointer(canvas(), 'pointerdown', { x: 300, y: 250 }, { button: 2 })
  sendPointer(canvas(), 'pointermove', { x: 100, y: 100 })
  sendPointer(canvas(), 'pointerup', { x: 100, y: 100 })
  // The field is on the page while the note is edited
  if (field !== null) {
    sendPointer(field, 'pointerdown', { x: 40, y: 40 })
    sendPointer(canvas(), 'pointermove', { x: 100, y: 100 })
  }

  // Assert
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
  expect(phaseText()).toBe('Editing')
})

test('two fingers pinching out zoom the view about their middle and pan with it, and lifting one ends the gesture', async () => {
  // Arrange
  await drawBoard()
  const touch = { pointerType: 'touch' }

  // Act
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 160, y: 150 },
    { ...touch, pointerId: 1 },
  )
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 240, y: 150 },
    { ...touch, pointerId: 2 },
  )
  sendPointer(
    canvas(),
    'pointermove',
    { x: 120, y: 150 },
    { ...touch, pointerId: 1 },
  )
  sendPointer(
    canvas(),
    'pointermove',
    { x: 280, y: 150 },
    { ...touch, pointerId: 2 },
  )
  const during = phaseText()
  sendPointer(
    canvas(),
    'pointerup',
    { x: 120, y: 150 },
    { ...touch, pointerId: 1 },
  )
  sendPointer(
    canvas(),
    'pointermove',
    { x: 300, y: 150 },
    { ...touch, pointerId: 2 },
  )
  sendPointer(
    canvas(),
    'pointerup',
    { x: 300, y: 150 },
    { ...touch, pointerId: 2 },
  )

  // Assert
  expect(during).toBe('Panning')
  expect(container.querySelector('[data-zoom-level]')?.textContent).toBe(
    'Zoom 200%',
  )
  expect(worldTransform()).toBe('translate(-200px, -150px) scale(2)')
  expect(canvas().hasAttribute('data-gesture')).toBe(false)
  expect(statusText()).toBe('View: top left at 100, 75, zoom 200%.')
})

test('a second finger that lands while an object is dragged ends the drag where it is and starts the pinch', async () => {
  // Arrange
  await drawBoard()
  const touch = { pointerType: 'touch' }
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 40, y: 40 },
    { ...touch, pointerId: 1 },
  )
  sendPointer(
    canvas(),
    'pointermove',
    { x: 70, y: 40 },
    { ...touch, pointerId: 1 },
  )

  // Act
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 300, y: 200 },
    { ...touch, pointerId: 2 },
  )
  const duringPinch = phaseText()
  sendPointer(
    canvas(),
    'pointercancel',
    { x: 300, y: 200 },
    { ...touch, pointerId: 2 },
  )

  // Assert
  expect(duringPinch).toBe('Panning')
  expect(objectOf('note-1').style.transform).toBe('translate(50px, 28px)')
  expect(phaseText()).toBe('Selected')
})

test('a third finger, and a pointer that is not down on the canvas, change nothing', async () => {
  // Arrange
  await drawBoard()
  const touch = { pointerType: 'touch' }
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 160, y: 150 },
    { ...touch, pointerId: 1 },
  )
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 240, y: 150 },
    { ...touch, pointerId: 2 },
  )

  // Act
  sendPointer(
    canvas(),
    'pointerdown',
    { x: 200, y: 100 },
    { ...touch, pointerId: 3 },
  )
  sendPointer(
    canvas(),
    'pointermove',
    { x: 10, y: 10 },
    { ...touch, pointerId: 4 },
  )
  sendPointer(
    canvas(),
    'pointerup',
    { x: 10, y: 10 },
    { ...touch, pointerId: 4 },
  )

  // Assert
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
})

test('a turn of the wheel with Ctrl or Cmd zooms about the pointer and keeps the page from zooming, and a plain wheel is left alone', async () => {
  // Arrange
  await drawBoard()
  const wheel = (init: WheelEventInit): boolean => {
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: -100,
    })
    // happy-dom's wheel event takes no modifier or place from its init: they are set on the event itself
    Object.defineProperties(event, {
      clientX: { value: 100 },
      clientY: { value: 100 },
      ctrlKey: { value: init.ctrlKey ?? false },
      metaKey: { value: init.metaKey ?? false },
      deltaY: { value: init.deltaY ?? -100 },
    })
    act(() => {
      canvas().dispatchEvent(event)
    })
    return event.defaultPrevented
  }

  // Act
  const plainWasTaken = wheel({})
  const plainTransform = worldTransform()
  const ctrlWasTaken = wheel({ ctrlKey: true })
  const afterCtrl = worldTransform()
  const metaWasTaken = wheel({ metaKey: true, deltaY: 100 })

  // Assert
  expect(plainWasTaken).toBe(false)
  expect(plainTransform).toBe('translate(0px, 0px) scale(1)')
  expect(ctrlWasTaken).toBe(true)
  expect(afterCtrl).toMatch(
    /^translate\(-22\.\d+px, -22\.\d+px\) scale\(1\.221\)$/u,
  )
  expect(metaWasTaken).toBe(true)
  expect(container.querySelector('[data-zoom-level]')?.textContent).toBe(
    'Zoom 100%',
  )
})

test('an object that takes the focus from the keyboard while out of sight is brought into view, and one a press focused is not', async () => {
  // Arrange
  await drawBoard()
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
  })

  // Act
  act(() => {
    objectOf('note-2').focus()
  })
  const afterKeyboardFocus = worldTransform()
  sendPointer(canvas(), 'pointerdown', { x: 300, y: 250 })
  sendPointer(canvas(), 'pointerup', { x: 300, y: 250 })
  act(() => {
    pressKey(canvas(), '0')
  })
  act(() => {
    objectOf('note-2').focus()
  })

  // Assert
  expect(afterKeyboardFocus).toBe('translate(-1384px, -744px) scale(1)')
  expect(worldTransform()).toBe('translate(0px, 0px) scale(1)')
})

test('the canvas, the objects and the text field are described by the sentence that says how to use the canvas', async () => {
  // Arrange
  await drawBoard()
  pressKey(objectOf('note-1'), 'Enter')

  // Act
  const helpId = container.querySelector('header p')?.getAttribute('id')
  const describedBy = [
    canvas().getAttribute('aria-describedby'),
    objectOf('ellipse-1').getAttribute('aria-describedby'),
    container.querySelector('textarea')?.getAttribute('aria-describedby'),
  ]

  // Assert
  expect(helpId).toBe('canvas-help')
  expect(describedBy).toEqual(['canvas-help', 'canvas-help', 'canvas-help'])
})

test('the canvas starts the reader’s work in the specimen and sets the rings to three pixels on the screen at any zoom', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(canvas(), '-')
  pressKey(canvas(), '-')
  pressKey(canvas(), '-')
  pressKey(canvas(), '-')
  const style = canvas().style

  // Assert
  expect(canvas().hasAttribute('data-specimen-start')).toBe(true)
  // Four steps out from 100 percent are 41 percent: the layer is scaled by 0.41, so the rings are 3 / 0.41 px wide in it
  expect(Number.parseFloat(style.getPropertyValue('--ring-width'))).toBeCloseTo(
    7.317,
    3,
  )
  expect(Number.parseFloat(style.getPropertyValue('--ring-gap'))).toBeCloseTo(
    12.195,
    3,
  )
  expect(style.getPropertyValue('--zoom')).toBe('0.41')
})

test('zooms about the pointer on Safari trackpad pinch gesturestart, gesturechange and gestureend events and prevents browser page zoom', async () => {
  // Arrange
  await drawBoard()
  const viewport = canvas()
  const makeGesture = (
    type: string,
    scale: number,
    clientX: number,
    clientY: number,
  ): Event => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperties(event, {
      scale: { value: scale },
      clientX: { value: clientX },
      clientY: { value: clientY },
    })
    return event
  }

  // Act
  const start = makeGesture('gesturestart', 1, 100, 80)
  const grow = makeGesture('gesturechange', 1.5, 100, 80)
  const end = makeGesture('gestureend', 1.5, 100, 80)
  act(() => {
    viewport.dispatchEvent(start)
    viewport.dispatchEvent(grow)
    viewport.dispatchEvent(end)
  })

  // Assert
  expect(start.defaultPrevented).toBe(true)
  expect(grow.defaultPrevented).toBe(true)
  expect(end.defaultPrevented).toBe(true)
  expect(worldTransform()).toBe('translate(-50px, -40px) scale(1.5)')
})

test('pre-pans the camera on Tab keydown before focus lands on a far-off object so the browser has nothing out of view to scroll to', async () => {
  // Arrange
  await drawBoard()
  const ellipse = objectOf('ellipse-1')

  // Act
  const tab = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Tab',
  })
  act(() => {
    ellipse.dispatchEvent(tab)
  })

  // Assert
  expect(tab.defaultPrevented).toBe(false)
  expect(worldTransform()).toBe('translate(-1384px, -744px) scale(1)')
})
