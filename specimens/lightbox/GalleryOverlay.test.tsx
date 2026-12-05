// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import GalleryOverlay from './GalleryOverlay.tsx'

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
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<GalleryOverlay initialState="closed" />)
  })
}

/**
 * Finds a button or a radio by its name or words, anywhere on the page, the viewer's portal included.
 *
 * @param name - The name or the words of the control.
 * @returns The control.
 * @throws When the page has no such control.
 */
function controlNamed(name: string): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find(
    (control) =>
      (control.getAttribute('aria-label') ?? control.textContent) === name,
  )
  // A page without the control is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no control named "${name}".`)
  }
  return found
}

/**
 * Presses a control, as a click does.
 *
 * @param name - The name or the words of the control.
 */
async function press(name: string): Promise<void> {
  const control = controlNamed(name)
  await act(async () => {
    control.click()
  })
}

/**
 * Finds the open viewer.
 *
 * @returns The dialog element, or `null` while it is closed.
 */
function viewer(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"]')
}

/**
 * Presses a key on the open viewer, as the keyboard does.
 *
 * @param key - The key's name.
 */
async function pressKey(key: string): Promise<void> {
  await act(async () => {
    controlNamed('Close').dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true }),
    )
  })
}

test('the gallery opens with eight tiles in four columns and the viewer closed', async () => {
  // Arrange
  // Act
  await drawSpecimen()

  // Assert
  expect(
    document.body.querySelectorAll('ul[aria-label="Pictures"] button'),
  ).toHaveLength(8)
  expect(
    document.body.querySelector('ul[aria-label="Pictures"]')?.className,
  ).toContain('grid-cols-4')
  expect(viewer()).toBeNull()
})

test('pressing a tile opens the viewer on that picture with its counter, and Close shuts it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Open Moss')
  const opened = viewer()?.textContent ?? ''
  await press('Close')

  // Assert
  expect(opened).toContain('Moss')
  expect(opened).toContain('3 of 8')
  expect(viewer()).toBeNull()
})

test('Previous is off on the first picture and Next moves to the second', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open Ember')

  // Act
  const previousBefore = controlNamed('Previous').getAttribute('aria-disabled')
  await press('Next')

  // Assert
  expect(previousBefore).toBe('true')
  expect(viewer()?.textContent).toContain('2 of 8')
  expect(controlNamed('Previous').getAttribute('aria-disabled')).toBe('false')
})

test('the arrow keys move between pictures', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open Tide')

  // Act
  await pressKey('ArrowRight')
  const afterRight = viewer()?.textContent ?? ''
  await pressKey('ArrowLeft')

  // Assert
  expect(afterRight).toContain('3 of 8')
  expect(viewer()?.textContent).toContain('2 of 8')
})

test('Zoom in draws the picture larger and Zoom out brings it back', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open Ember')
  const widthOf = (): string =>
    viewer()?.querySelector<HTMLElement>('[role="img"]')?.style.width ?? ''

  // Act
  await press('Zoom in')
  const zoomed = widthOf()
  await press('Zoom out')

  // Assert
  expect(zoomed).toBe('150%')
  expect(widthOf()).toBe('100%')
})

test('Escape takes the viewer away', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open Dusk')

  // Act
  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(viewer()).toBeNull()
})

test('two columns put two tiles in a row', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('2')

  // Assert
  expect(
    document.body.querySelector('ul[aria-label="Pictures"]')?.className,
  ).toContain('grid-cols-2')
})

test('the single-image form shows one tile and a viewer with no counter, Previous or Next', async () => {
  // Arrange
  await drawSpecimen()
  await press('Single image')

  // Act
  await press('Open Ember')
  const buttons = Array.from(viewer()?.querySelectorAll('button') ?? []).map(
    (button) => button.textContent,
  )

  // Assert
  expect(
    document.body.querySelectorAll('ul[aria-label="Pictures"] button'),
  ).toHaveLength(1)
  expect(buttons).toEqual(['Close', 'Zoom out', 'Zoom in'])
  expect(viewer()?.textContent).not.toMatch(/\d of \d/u)
})
