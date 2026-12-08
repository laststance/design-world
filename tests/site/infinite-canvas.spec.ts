import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { hitAreaOf } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The page of the whiteboard specimen, which the tests open on their own. */
const BOARD_PAGE = '/specimens/infinite-canvas--whiteboard'

/** Where the camera looks at the plane: the layer's translation in pixels and its scale. */
interface Camera {
  readonly x: number
  readonly y: number
  readonly zoom: number
}

/** A box on the page, in CSS pixels. */
interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Opens the whiteboard and waits until its island has run.
 *
 * @param page - The page.
 */
async function openBoard(page: Page): Promise<void> {
  await page.goto(BOARD_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the canvas.
 *
 * @param page - The specimen page.
 * @returns The viewport element, which has the name a screen reader reads.
 */
function canvasOf(page: Page): Locator {
  return page.getByRole('group', { name: 'Whiteboard canvas' })
}

/**
 * Finds the first note of the sample board.
 *
 * @param page - The specimen page.
 * @returns The note's button.
 */
function shipNoteOf(page: Page): Locator {
  return page.getByRole('button', { name: 'Sticky note: Ship the draft' })
}

/**
 * Reads where the camera looks, from the layer that holds the objects.
 *
 * @param page - The specimen page.
 * @returns The layer's translation and scale.
 * @throws When the layer's transform is not a translation and a scale.
 */
async function cameraOf(page: Page): Promise<Camera> {
  const transform = await page
    .locator('[data-world]')
    .evaluate((element) => element.style.transform)
  // WebKit and Firefox write a zero y as nothing: `translate(-48px) scale(1)`
  const match =
    /^translate\((-?[\d.e-]+)px(?:, (-?[\d.e-]+)px)?\) scale\(([\d.]+)\)$/u.exec(
      transform,
    )
  // A transform of another shape is a fault of the specimen
  if (match === null) {
    throw new Error(`The layer's transform is "${transform}".`)
  }
  return {
    x: Number(match[1]),
    y: Number(match[2] ?? 0),
    zoom: Number(match[3]),
  }
}

/**
 * Finds the box of an element on the page.
 *
 * @param locator - The element.
 * @returns Its box.
 * @throws When the element has no box on the screen.
 */
async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no box
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Finds the middle of an element on the page.
 *
 * @param locator - The element.
 * @returns Its middle in the page's pixels.
 */
async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Tells whether one box lies wholly inside another, to the pixel the browser rounds to.
 *
 * @param inner - The box that should be inside.
 * @param outer - The box that holds it.
 * @returns Whether it does.
 */
function isInside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  )
}

/**
 * Reads the name of the board's state.
 *
 * @param page - The specimen page.
 * @returns The state's name, such as `Panning`.
 */
async function phaseOf(page: Page): Promise<string | null> {
  return page.locator('[data-canvas-phase]').textContent()
}

/**
 * Reads the objects' names in the order they stand in the page.
 *
 * @param page - The specimen page.
 * @returns The names.
 */
async function objectNamesOf(page: Page): Promise<string[]> {
  return page
    .locator('[data-world] button')
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label') ?? ''),
    )
}

/**
 * Drags the mouse over the page in small steps, as a hand does.
 *
 * @param page - The page.
 * @param from - Where the button goes down.
 * @param to - Where it comes up.
 * @param onTheWay - What to read while the button is down, once the pointer has arrived.
 */
async function dragMouse(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  onTheWay: () => Promise<void> = async () => undefined,
): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await onTheWay()
  await page.mouse.up()
}

test('a mouse drag on the empty canvas pans the view, names the state Panning on the way, and every object keeps its place on the plane', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const canvasBox = await boxOf(canvasOf(page))
  const before = await boxOf(shipNoteOf(page))
  let phaseOnTheWay: string | null = null

  // Act
  await dragMouse(
    page,
    { x: canvasBox.x + 600, y: canvasBox.y + 300 },
    { x: canvasBox.x + 500, y: canvasBox.y + 250 },
    async () => {
      phaseOnTheWay = await phaseOf(page)
      await expect(canvasOf(page)).toHaveAttribute('data-gesture', 'panning')
    },
  )

  // Assert
  expect(phaseOnTheWay).toBe('Panning')
  expect(await cameraOf(page)).toEqual({ x: -100, y: -50, zoom: 1 })
  const after = await boxOf(shipNoteOf(page))
  expect(after.x - before.x).toBeCloseTo(-100, 0)
  expect(after.y - before.y).toBeCloseTo(-50, 0)
  await expect(shipNoteOf(page)).toHaveAttribute(
    'style',
    /translate\(20px, 28px\)/u,
  )
  await expect(page.getByRole('status')).toHaveText(
    'View: top left at 100, 50, zoom 100%.',
  )
  await expect(canvasOf(page)).not.toHaveAttribute('data-gesture')
  expect(await phaseOf(page)).toBe('Idle')
})

test('a mouse drag that starts on a note moves that note and not the view, and the note is selected after', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const start = await centerOf(note)
  let statusOnTheWay: string | null = null

  // Act
  await dragMouse(
    page,
    start,
    { x: start.x + 100, y: start.y + 50 },
    async () => {
      statusOnTheWay = await note.getAttribute('data-status')
      expect(await phaseOf(page)).toBe('Dragging')
    },
  )

  // Assert
  expect(statusOnTheWay).toBe('dragging')
  expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
  await expect(note).toHaveAttribute('style', /translate\(120px, 78px\)/u)
  await expect(note).toHaveAttribute('aria-pressed', 'true')
  await expect(note).toBeFocused()
  expect(await phaseOf(page)).toBe('Selected')
  await expect(page.getByRole('status')).toHaveText(
    'Moved Sticky note: Ship the draft to 120, 78.',
  )
})

test('a click on a note selects it, and a click on the empty canvas lets go of it and takes the focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const canvasBox = await boxOf(canvasOf(page))

  // Act
  await note.click()
  const selected = await note.getAttribute('aria-pressed')
  const phaseSelected = await phaseOf(page)
  await page.mouse.click(canvasBox.x + 700, canvasBox.y + 350)

  // Assert
  expect(selected).toBe('true')
  expect(phaseSelected).toBe('Selected')
  await expect(note).toHaveAttribute('aria-pressed', 'false')
  await expect(canvasOf(page)).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Nothing selected.')
})

test('the corner of an ellipse’s box is empty canvas to the mouse: a drag from there pans and moves no shape', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const ellipse = page.getByRole('button', { name: 'Shape: Ellipse 1' })
  const box = await boxOf(ellipse)

  // Act
  await dragMouse(
    page,
    { x: box.x + 3, y: box.y + 3 },
    { x: box.x + 53, y: box.y + 3 },
  )

  // Assert
  expect(await cameraOf(page)).toEqual({ x: 50, y: 0, zoom: 1 })
  await expect(ellipse).toHaveAttribute('style', /translate\(206px, 60px\)/u)
})

/**
 * Sends the wheel to the page at a place of the screen, as a wheel event on the element that lies there, which is what
 * the board answers: Playwright's own wheel is a mouse's, which an iPhone and an iPad do not have (mobile WebKit takes
 * none), and the keys held while it turns are part of the event.
 *
 * @param page - The page.
 * @param at - The place on the screen, in CSS px.
 * @param deltaY - How far the wheel turns; a negative number is away from the reader.
 * @param keys - The keys held while the wheel turns: Control, or Command (`metaKey`).
 */
async function turnWheel(
  page: Page,
  at: { x: number; y: number },
  deltaY: number,
  keys: { ctrlKey?: boolean; metaKey?: boolean } = {},
): Promise<void> {
  await page.evaluate(
    ({ x, y, delta, held }) => {
      document.elementFromPoint(x, y)?.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          deltaY: delta,
          deltaMode: 0,
          ctrlKey: held.ctrlKey === true,
          metaKey: held.metaKey === true,
        }),
      )
    },
    { x: at.x, y: at.y, delta: deltaY, held: keys },
  )
}

test('Ctrl and the wheel zoom about the pointer: the place of the note under the pointer stays under it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const before = await boxOf(note)
  const pointer = { x: before.x + 30, y: before.y + 30 }

  // Act
  await turnWheel(page, pointer, -100, { ctrlKey: true })

  // Assert
  await expect
    .poll(async () => (await cameraOf(page)).zoom)
    .toBeCloseTo(1.221, 2)
  const after = await boxOf(note)
  expect((pointer.x - after.x) / after.width).toBeCloseTo(30 / 160, 2)
  expect((pointer.y - after.y) / after.height).toBeCloseTo(30 / 120, 2)
  await expect(page.locator('[data-zoom-level]')).toHaveText('Zoom 122%')
  expect(await phaseOf(page)).toBe('Zoomed')
})

test('Cmd and the wheel zoom out about the pointer too', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const before = await boxOf(note)

  // Act
  await turnWheel(page, { x: before.x + 30, y: before.y + 30 }, 100, {
    metaKey: true,
  })

  // Assert
  await expect
    .poll(async () => (await cameraOf(page)).zoom)
    .toBeCloseTo(0.819, 2)
  await expect(page.locator('[data-zoom-level]')).toHaveText('Zoom 82%')
})

test('the wheel without Ctrl or Cmd does not zoom the canvas', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const canvasBox = await boxOf(canvasOf(page))
  const over = { x: canvasBox.x + 600, y: canvasBox.y + 300 }

  // Act
  await turnWheel(page, over, 100)
  await turnWheel(page, over, -300)
  await page.waitForTimeout(200)

  // Assert
  expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
})

test('Safari trackpad pinch gesture events zoom about the pointer and prevent page zoom', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const before = await boxOf(note)
  const pointer = { x: before.x + 30, y: before.y + 30 }

  // Act
  const prevented = await page.evaluate(({ x, y }) => {
    const viewport = document.querySelector('[data-canvas]')
    const send = (type: string, scale: number): boolean => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperties(event, {
        scale: { value: scale },
        clientX: { value: x },
        clientY: { value: y },
      })
      viewport?.dispatchEvent(event)
      return event.defaultPrevented
    }
    return [
      send('gesturestart', 1),
      send('gesturechange', 1.25),
      send('gesturechange', 1.5),
      send('gestureend', 1.5),
    ]
  }, pointer)

  // Assert
  expect(prevented).toEqual([true, true, true, true])
  expect((await cameraOf(page)).zoom).toBeCloseTo(1.5, 2)
  const after = await boxOf(note)
  expect((pointer.x - after.x) / after.width).toBeCloseTo(30 / 160, 2)
  expect((pointer.y - after.y) / after.height).toBeCloseTo(30 / 120, 2)
})

test('the zoom buttons step the level by a quarter and show it as a number, Reset view goes home, and Show all frames every object', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const level = page.locator('[data-zoom-level]')
  await expect(level).toHaveText('Zoom 100%')

  // Act
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const afterIn = await level.textContent()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  const afterOut = await level.textContent()
  await page.getByRole('button', { name: 'Show all' }).click()
  const afterShowAll = await level.textContent()
  const canvasBox = await boxOf(canvasOf(page))
  const everyObjectInside = await Promise.all(
    (await page.locator('[data-world] button').all()).map(async (button) =>
      isInside(await boxOf(button), canvasBox),
    ),
  )
  await page.getByRole('button', { name: 'Reset view' }).click()

  // Assert
  expect(afterIn).toBe('Zoom 125%')
  expect(afterOut).toBe('Zoom 80%')
  expect(afterShowAll).toBe('Zoom 38%')
  expect(everyObjectInside).toEqual([true, true, true])
  expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
  await expect(level).toHaveText('Zoom 100%')
  await expect(page.getByRole('status')).toHaveText(
    'View reset. View: top left at 0, 0, zoom 100%.',
  )
})

test('while the canvas has the focus the arrow keys pan the view, plus and minus zoom it, and 0 brings it back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()

  // Act
  await page.keyboard.press('ArrowRight')
  const afterRight = await cameraOf(page)
  await page.keyboard.press('Shift+ArrowDown')
  const afterShiftDown = await cameraOf(page)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  const afterBack = await cameraOf(page)
  await page.keyboard.press('Shift+=')
  const afterPlus = (await cameraOf(page)).zoom
  await page.keyboard.press('-')
  await page.keyboard.press('-')
  const afterMinus = (await cameraOf(page)).zoom
  await page.keyboard.press('0')

  // Assert
  expect(afterRight).toEqual({ x: -48, y: 0, zoom: 1 })
  expect(afterShiftDown).toEqual({ x: -48, y: -192, zoom: 1 })
  expect(afterBack).toEqual({ x: 0, y: -144, zoom: 1 })
  expect(afterPlus).toBe(1.25)
  expect(afterMinus).toBe(0.8)
  expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
  await expect(canvasOf(page)).toBeFocused()
})

test('the zoom stops at 400 percent and at 25 percent, and the page says why the key did nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()

  // Act
  for (let press = 0; press < 9; press += 1) {
    await page.keyboard.press('+')
  }
  const largest = await cameraOf(page)
  const largestStatus = await page.getByRole('status').textContent()
  // Twenty presses of minus go further down than the range reaches
  for (let press = 0; press < 20; press += 1) {
    await page.keyboard.press('-')
  }
  const smallest = await cameraOf(page)

  // Assert
  expect(largest.zoom).toBe(4)
  expect(largestStatus).toBe('Zoom stays at 400%, the largest level.')
  expect(smallest.zoom).toBe(0.25)
  await expect(page.getByRole('status')).toHaveText(
    'Zoom stays at 25%, the smallest level.',
  )
  await expect(page.locator('[data-zoom-level]')).toHaveText('Zoom 25%')
})

test('Add note and Add shape put selected, focused objects at the middle of the view, each with a name a screen reader reads', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const canvasBox = await boxOf(canvasOf(page))

  // Act
  await page.getByRole('button', { name: 'Add note' }).click()
  const note = page.getByRole('button', { name: 'Sticky note: New note' })
  const noteBox = await boxOf(note)
  const noteStatus = await page.getByRole('status').textContent()
  await page.getByRole('button', { name: 'Add shape' }).click()
  await page.getByRole('button', { name: 'Add shape' }).click()

  // Assert
  expect(await objectNamesOf(page)).toEqual([
    'Sticky note: Ship the draft',
    'Shape: Ellipse 1',
    'Sticky note: Far corner',
    'Sticky note: New note',
    'Shape: Rectangle 1',
    'Shape: Ellipse 2',
  ])
  expect(isInside(noteBox, canvasBox)).toBe(true)
  expect(noteStatus).toMatch(/^Added Sticky note: New note at \d+, \d+\.$/u)
  await expect(
    page.getByRole('button', { name: 'Shape: Ellipse 2' }),
  ).toBeFocused()
  await expect(page.locator('[data-object-count]')).toHaveText('6 objects')
  expect(await phaseOf(page)).toBe('Selected')
})

test('the arrow keys move a focused object by 8 units, Shift by 48, and the view stays where it is', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()
  await pressTab(page)
  const note = shipNoteOf(page)
  await expect(note).toBeFocused()

  // Act
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')

  // Assert
  await expect(note).toHaveAttribute('style', /translate\(36px, 76px\)/u)
  await expect(note).toHaveAttribute('aria-pressed', 'true')
  expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
  await expect(page.getByRole('status')).toHaveText(
    'Moved Sticky note: Ship the draft to 36, 76.',
  )
})

test('Space selects a focused object and lets it go, and Enter edits a note: typing changes its name, the canvas marks itself open for Escape, and Escape ends the edit with the focus on the note', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()
  await pressTab(page)
  const note = shipNoteOf(page)

  // Act
  await page.keyboard.press('Space')
  const afterSpace = await note.getAttribute('aria-pressed')
  await page.keyboard.press('Space')
  const afterSecondSpace = await note.getAttribute('aria-pressed')
  await page.keyboard.press('Enter')
  const field = page.getByRole('textbox', { name: 'Note text' })
  const fieldHadFocus = await field.evaluate(
    (element) => element === document.activeElement,
  )
  const phaseWhileEditing = await phaseOf(page)
  const isOpenWhileEditing = await canvasOf(page).getAttribute('data-open')
  await page.keyboard.type(' today')
  await page.keyboard.press('Escape')

  // Assert
  expect(afterSpace).toBe('true')
  expect(afterSecondSpace).toBe('false')
  expect(fieldHadFocus).toBe(true)
  expect(phaseWhileEditing).toBe('Editing')
  expect(isOpenWhileEditing).toBe('')
  await expect(field).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Sticky note: Ship the draft today' }),
  ).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    'Finished editing. Sticky note: Ship the draft today.',
  )
  await expect(canvasOf(page)).not.toHaveAttribute('data-open')
})

test('a double click on a note opens its text, and the Edit text button does the same for the selected note', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const editButton = page.getByRole('button', { name: 'Edit text' })
  const disabledAtFirst = await editButton.isDisabled()

  // Act
  await shipNoteOf(page).dblclick()
  const afterDoubleClick = await page
    .getByRole('textbox', { name: 'Note text' })
    .inputValue()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Shape: Ellipse 1' }).click()
  const disabledOnShape = await editButton.isDisabled()
  await shipNoteOf(page).click()
  await editButton.click()
  await page.getByRole('textbox', { name: 'Note text' }).fill('Review it')
  await page.mouse.click(10, 10)

  // Assert
  expect(disabledAtFirst).toBe(true)
  expect(afterDoubleClick).toBe('Ship the draft')
  expect(disabledOnShape).toBe(true)
  await expect(
    page.getByRole('button', { name: 'Sticky note: Review it' }),
  ).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Note text' })).toHaveCount(0)
})

test('a note holds at most 80 characters of text', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await shipNoteOf(page).dblclick()

  // Act
  await page.getByRole('textbox', { name: 'Note text' }).fill('x'.repeat(120))
  await page.keyboard.press('Escape')

  // Assert
  await expect(
    page.getByRole('button', { name: `Sticky note: ${'x'.repeat(80)}` }),
  ).toBeVisible()
})

test('Delete removes a focused object and puts the focus on the canvas, the Delete button removes the selected one, and the last one leaves an empty canvas that says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const deleteButton = page.getByRole('button', { name: 'Delete' })
  const disabledAtFirst = await deleteButton.isDisabled()
  await canvasOf(page).focus()
  await pressTab(page)
  await pressTab(page)

  // Act
  await page.keyboard.press('Delete')
  const afterKey = await objectNamesOf(page)
  const focusAfterKey = await canvasOf(page).evaluate(
    (element) => element === document.activeElement,
  )
  await shipNoteOf(page).click()
  await deleteButton.click()
  // The far note lies out of sight: it takes the focus without a press, and Backspace removes the focused object
  await page.getByRole('button', { name: 'Sticky note: Far corner' }).focus()
  await page.keyboard.press('Backspace')

  // Assert
  expect(disabledAtFirst).toBe(true)
  expect(afterKey).toEqual([
    'Sticky note: Ship the draft',
    'Sticky note: Far corner',
  ])
  expect(focusAfterKey).toBe(true)
  expect(await objectNamesOf(page)).toEqual([])
  expect(await phaseOf(page)).toBe('Empty canvas')
  await expect(page.locator('[data-empty-hint]')).toBeVisible()
  await expect(page.locator('[data-empty-hint]')).toHaveText(
    'Nothing on the canvas yet. Use Add note or Add shape.',
  )
  await expect(page.getByRole('status')).toHaveText(
    'Deleted Sticky note: Far corner. The canvas is empty.',
  )
  await expect(deleteButton).toBeDisabled()
})

test('an empty canvas still pans and zooms, Show all says there is nothing to show, and Add note works on it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()
  await pressTab(page)
  // One Delete for each of the three sample objects
  for (let count = 0; count < 3; count += 1) {
    await page.keyboard.press('Delete')
    await pressTab(page)
  }
  await expect(page.locator('[data-empty-hint]')).toBeVisible()
  const canvasBox = await boxOf(canvasOf(page))
  // Tab brought the far note into view before it was deleted, so the view is not at its start
  const before = await cameraOf(page)

  // Act
  await dragMouse(
    page,
    { x: canvasBox.x + 300, y: canvasBox.y + 300 },
    { x: canvasBox.x + 200, y: canvasBox.y + 300 },
  )
  await page.getByRole('button', { name: 'Show all' }).click()
  const showAllStatus = await page.getByRole('status').textContent()
  await page.getByRole('button', { name: 'Add note' }).click()

  // Assert
  expect(showAllStatus).toBe('Nothing to show: the canvas is empty.')
  await expect(page.locator('[data-empty-hint]')).toHaveCount(0)
  expect(await objectNamesOf(page)).toEqual(['Sticky note: New note'])
  expect((await cameraOf(page)).x).toBe(before.x - 100)
})

test('content far from the start stays reachable: it starts out of sight, Show all frames it, Tab brings it into view, and the view pans without limit', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const farNote = page.getByRole('button', { name: 'Sticky note: Far corner' })
  const canvas = canvasOf(page)
  const canvasBox = await boxOf(canvas)

  // Act
  const startsOutOfSight = !isInside(await boxOf(farNote), canvasBox)
  await page.getByRole('button', { name: 'Show all' }).click()
  const shownByShowAll = isInside(await boxOf(farNote), canvasBox)
  await page.getByRole('button', { name: 'Reset view' }).click()
  await canvas.focus()
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  const focusedName = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )
  const shownByTab = isInside(await boxOf(farNote), await boxOf(canvas))
  await page.getByRole('button', { name: 'Reset view' }).click()
  await canvas.focus()
  // Forty presses of Shift and the right arrow, 192 px each
  for (let press = 0; press < 40; press += 1) {
    await page.keyboard.press('Shift+ArrowRight')
  }
  const farAway = await cameraOf(page)

  // Assert
  expect(startsOutOfSight).toBe(true)
  expect(shownByShowAll).toBe(true)
  expect(focusedName).toBe('Sticky note: Far corner')
  expect(shownByTab).toBe(true)
  expect(farAway).toEqual({ x: -7680, y: 0, zoom: 1 })
})

test('Tabbing to a far-off object pre-pans the camera so the surrounding page does not scroll away from the canvas top', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const scroller = page.locator('main')
  const canvas = canvasOf(page)
  await canvas.focus()
  await pressTab(page)
  await pressTab(page)
  await expect(
    page.getByRole('button', { name: 'Shape: Ellipse 1' }),
  ).toBeFocused()
  const scrollTopBefore = await scroller.evaluate(
    (element) => element.scrollTop,
  )
  const canvasTopBefore = (await boxOf(canvas)).y

  // Act
  await pressTab(page)
  const scrollTopAfter = await scroller.evaluate((element) => element.scrollTop)
  const canvasTopAfter = (await boxOf(canvas)).y

  // Assert
  await expect(
    page.getByRole('button', { name: 'Sticky note: Far corner' }),
  ).toBeFocused()
  expect(scrollTopAfter).toBe(scrollTopBefore)
  expect(canvasTopAfter).toBe(canvasTopBefore)
})

test('an object added far from the start, after a long pan, is where the view is, and Show all brings every object back into view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const canvas = canvasOf(page)
  await canvas.focus()
  // Fifteen presses of Shift and the left arrow, 192 px each
  for (let press = 0; press < 15; press += 1) {
    await page.keyboard.press('Shift+ArrowLeft')
  }

  // Act
  await page.getByRole('button', { name: 'Add note' }).click()
  const added = page.getByRole('button', { name: 'Sticky note: New note' })
  const addedInView = isInside(await boxOf(added), await boxOf(canvas))
  await page.getByRole('button', { name: 'Reset view' }).click()
  const addedAfterReset = isInside(await boxOf(added), await boxOf(canvas))
  await page.getByRole('button', { name: 'Show all' }).click()
  const canvasBox = await boxOf(canvas)
  const everyObjectInside = await Promise.all(
    (await page.locator('[data-world] button').all()).map(async (button) =>
      isInside(await boxOf(button), canvasBox),
    ),
  )

  // Assert
  expect(addedInView).toBe(true)
  expect(addedAfterReset).toBe(false)
  expect(everyObjectInside).toEqual([true, true, true, true])
  expect((await cameraOf(page)).zoom).toBeLessThan(0.5)
})

test('every object is a Tab stop with a visible focus ring, a name and a description, and the ring is as wide on the screen at 25 percent zoom as at 100', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await canvasOf(page).focus()
  const rings: { name: string; width: number; style: string }[] = []
  const ringOfFocused = async (): Promise<{
    name: string
    width: number
    style: string
  }> =>
    page.evaluate(() => {
      const element = document.activeElement
      const world = document.querySelector<HTMLElement>('[data-world]')
      const zoom = Number(
        /scale\(([\d.]+)\)/u.exec(world?.style.transform ?? '')?.[1],
      )
      const style = getComputedStyle(element ?? document.body)
      return {
        name: element?.getAttribute('aria-label') ?? '',
        width: Number.parseFloat(style.outlineWidth) * zoom,
        style: style.outlineStyle,
      }
    })

  // Act
  // At 100 percent: Tab through the three objects
  for (let stop = 0; stop < 2; stop += 1) {
    await pressTab(page)
    rings.push(await ringOfFocused())
  }
  // Zoomed out to the smallest level, the same ring on the screen
  await canvasOf(page).focus()
  // Ten presses of minus go down to the smallest zoom
  for (let press = 0; press < 10; press += 1) {
    await page.keyboard.press('-')
  }
  await pressTab(page)
  rings.push(await ringOfFocused())
  const description = await page.evaluate(
    () =>
      document.getElementById(
        document.activeElement?.getAttribute('aria-describedby') ?? '',
      )?.textContent,
  )

  // Assert
  expect(rings.map((ring) => ring.name)).toEqual([
    'Sticky note: Ship the draft',
    'Shape: Ellipse 1',
    'Sticky note: Ship the draft',
  ])
  expect(rings.map((ring) => ring.style)).toEqual(['solid', 'solid', 'solid'])
  expect(rings.map((ring) => Math.round(ring.width))).toEqual([3, 3, 3])
  expect(description).toContain('Drag the empty canvas')
})

test('the board names all nine states under it, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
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
  await expect(page.getByRole('heading', { name: 'Panning' })).toBeVisible()
})

test(
  'each pinned sample of the key looks like a real note in the same state: idle, hover, focus, selected, editing and dragging',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openBoard(page)
    /** What a state paints on a note: the surface, the border, the outline, the ring and the opacity. */
    const paintOf = async (note: Locator): Promise<string[]> =>
      note.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.borderTopStyle,
          style.outlineStyle,
          style.outlineWidth,
          style.outlineColor,
          style.outlineOffset,
          style.boxShadow.split(', ').at(-1) ?? '',
          style.opacity,
        ]
      })
    /** What a state paints apart from the focus ring: the surface, the border, the ring and the opacity. */
    const surfaceOf = (paint: string[]): string[] =>
      paint.filter((_, index) => index < 3 || index === 7 || index === 8)
    const sample = (name: string): Locator =>
      page.locator(`[data-sample-note="${name}"]`).first()
    const note = shipNoteOf(page)
    const noteBox = await boxOf(note)

    // Act
    await page.mouse.move(5, 5)
    const idle = await paintOf(note)
    await note.hover()
    const hover = await paintOf(note)
    await page.mouse.move(5, 5)
    await canvasOf(page).focus()
    await pressTab(page)
    const focus = await paintOf(note)
    await page.keyboard.press('Space')
    const selectedWithFocus = await paintOf(note)
    await page.mouse.move(5, 5)
    await page.getByRole('button', { name: 'Shape: Ellipse 1' }).focus()
    const selected = await paintOf(note)
    let dragging: string[] = []
    await dragMouse(
      page,
      { x: noteBox.x + 40, y: noteBox.y + 40 },
      { x: noteBox.x + 140, y: noteBox.y + 140 },
      async () => {
        dragging = await paintOf(note)
      },
    )

    // Assert
    expect(await paintOf(sample('rest'))).toEqual(idle)
    expect(await paintOf(sample('hover'))).toEqual(hover)
    expect((await paintOf(sample('focus'))).slice(3, 7)).toEqual(
      focus.slice(3, 7),
    )
    expect(surfaceOf(await paintOf(sample('selected')))).toEqual(
      surfaceOf(selected),
    )
    expect(surfaceOf(selectedWithFocus)).toEqual(surfaceOf(selected))
    // A note that is dragged also has the ring of a selected one, so the surface, the border and the dimming are compared
    expect(surfaceOf(await paintOf(sample('dragging'))).slice(0, 3)).toEqual(
      surfaceOf(dragging).slice(0, 3),
    )
    expect((await paintOf(sample('dragging'))).at(-1)).toBe(dragging.at(-1))
  },
)

test('the pinned sample of editing looks like the box of a note whose text is being edited', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const paintOf = async (box: Locator): Promise<string[]> =>
    box.evaluate((element) => {
      const style = getComputedStyle(element)
      return [
        style.backgroundColor,
        style.borderTopColor,
        style.borderTopStyle,
        style.outlineStyle,
        style.outlineWidth,
        style.outlineColor,
        style.outlineOffset,
        style.opacity,
      ]
    })

  // Act
  await shipNoteOf(page).dblclick()
  const editing = await paintOf(page.locator('[data-status="editing"]'))

  // Assert
  expect(await paintOf(page.locator('[data-sample-note="editing"]'))).toEqual(
    editing,
  )
})

test('the samples of the key for a hovered, focused, selected and dragged note differ from a note at rest', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const paintOf = async (name: string): Promise<string> =>
    page
      .locator(`[data-sample-note="${name}"]`)
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.borderTopStyle,
          style.outlineStyle,
          style.boxShadow.split(', ').at(-1),
          style.opacity,
        ].join(' | ')
      })

  // Act
  const names = ['rest', 'hover', 'focus', 'selected', 'dragging', 'editing']
  const paints = await Promise.all(names.map(paintOf))

  // Assert
  expect(new Set(paints).size).toBe(6)
})

test('an object and the canvas change colour with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  const durationOf = async (locator: Locator): Promise<string> =>
    locator.evaluate((element) => getComputedStyle(element).transitionDuration)

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = [await durationOf(note), await durationOf(canvasOf(page))]
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = [
    await durationOf(note),
    await durationOf(canvasOf(page)),
  ]

  // Assert
  expect(withMotion).toEqual(['0.15s', '0.15s'])
  expect(withReducedMotion).toEqual(['0s', '0s'])
})

// One test for each width the board has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, the canvas fits the screen, and the sample objects stand inside it`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openBoard(page)

    // Act
    const layout = await page.evaluate(() => {
      const canvas = document.querySelector('[data-canvas]')
      const canvasBox = canvas?.getBoundingClientRect()
      const scroller = document.querySelector('main')
      const inCanvas = (name: string): boolean => {
        const box = document
          .querySelector(`[aria-label="${name}"]`)
          ?.getBoundingClientRect()
        return (
          box !== undefined &&
          canvasBox !== undefined &&
          box.left >= canvasBox.left &&
          box.right <= canvasBox.right &&
          box.top >= canvasBox.top &&
          box.bottom <= canvasBox.bottom
        )
      }
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        mainOverflow:
          scroller === null ? 0 : scroller.scrollWidth - scroller.clientWidth,
        canvasRight: canvasBox?.right ?? 0,
        canvasHeight: canvasBox?.height ?? 0,
        noteInside: inCanvas('Sticky note: Ship the draft'),
        ellipseInside: inCanvas('Shape: Ellipse 1'),
        stateKeyColumns: getComputedStyle(
          document.querySelector(
            'section[aria-labelledby="states-heading"] ul',
          ) ?? document.body,
        ).gridTemplateColumns.split(' ').length,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.mainOverflow).toBeLessThanOrEqual(0)
    expect(layout.canvasRight).toBeLessThanOrEqual(width)
    expect(layout.canvasHeight).toBe(448)
    expect(layout.noteInside).toBe(true)
    expect(layout.ellipseInside).toBe(true)
    expect(layout.stateKeyColumns).toBe(
      width >= 1024 ? 3 : width >= 768 ? 2 : 1,
    )
  })
}

test('the board page has no accessibility violations that axe finds, at rest and with the canvas zoomed and panned', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const atRest = await axeResultsOf(page)
  await canvasOf(page).focus()
  await page.keyboard.press('Shift+=')
  await page.keyboard.press('ArrowRight')

  // Act
  const zoomed = await axeResultsOf(page)

  // Assert
  expect(atRest.violations).toEqual([])
  expect(zoomed.violations).toEqual([])
})

test('the board page has no accessibility violations that axe finds with an object selected, with a note being edited, and in the middle of a mouse drag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const note = shipNoteOf(page)
  await note.click()
  const selected = await axeResultsOf(page)
  await page.keyboard.press('Enter')
  const editing = await axeResultsOf(page)
  await page.keyboard.press('Escape')
  const start = await centerOf(note)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 80, start.y + 80, { steps: 6 })

  // Act
  const dragging = await axeResultsOf(page)
  await page.mouse.up()

  // Assert
  expect(selected.violations).toEqual([])
  expect(editing.violations).toEqual([])
  expect(dragging.violations).toEqual([])
})

test('the board page has no accessibility violations that axe finds on an empty canvas', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await canvasOf(page).focus()
  // One Delete for each of the three sample objects
  for (let count = 0; count < 3; count += 1) {
    await pressTab(page)
    await page.keyboard.press('Delete')
  }
  await expect(page.locator('[data-empty-hint]')).toBeVisible()

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test(
  'the whiteboard page loads the script of its own specimen and of no other specimen',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const scripts: string[] = []
    page.on('request', (request) => {
      // Only the page's scripts say which specimens it loads
      if (request.resourceType() === 'script') {
        scripts.push(new URL(request.url()).pathname)
      }
    })
    const otherSpecimens = readdirSync('variants', { withFileTypes: true })
      .filter(
        (entry) => entry.isDirectory() && entry.name !== 'infinite-canvas',
      )
      .flatMap((entry) =>
        readdirSync(`variants/${entry.name}`)
          .filter((file) => file.endsWith('.json'))
          .flatMap((file) => {
            const variant: { specimen: string } = JSON.parse(
              readFileSync(`variants/${entry.name}/${file}`, 'utf8'),
            )
            // A static specimen (.html) has no script of its own, and its name can be a chunk of the framework's, such
            // as page.<hash>.js, which every page loads
            return variant.specimen.endsWith('.tsx')
              ? [variant.specimen.replace(/^.*\//u, '').replace(/\.\w+$/u, '')]
              : []
          }),
      )

    // Act
    await openBoard(page)
    const loadedOthers = scripts.filter((path) =>
      otherSpecimens.some((name) =>
        new RegExp(`/${name}\\.[\\w-]+\\.js$`, 'u').test(path),
      ),
    )

    // Assert
    expect(
      scripts.some((path) => /\/Whiteboard\.[\w-]+\.js$/u.test(path)),
    ).toBe(true)
    expect(loadedOthers).toEqual([])
  },
)

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  /**
   * Puts fingers on the page through the browser's own touch input, which a Playwright tap cannot hold down and move.
   * The browser turns the touches into pointer events of type touch, and into a scroll where the page allows one.
   *
   * @param page - The page.
   * @returns The fingers: put them down, move them, lift them all.
   */
  async function fingers(page: Page): Promise<{
    down: (points: { x: number; y: number }[]) => Promise<void>
    move: (points: { x: number; y: number }[]) => Promise<void>
    up: () => Promise<void>
  }> {
    const session = await page.context().newCDPSession(page)
    const touchPoints = (
      points: { x: number; y: number }[],
    ): { x: number; y: number; id: number }[] =>
      points.map(({ x, y }, id) => ({ x, y, id }))
    return {
      down: async (points): Promise<void> => {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: touchPoints(points),
        })
      },
      move: async (points): Promise<void> => {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: touchPoints(points),
        })
      },
      up: async (): Promise<void> => {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      },
    }
  }

  test(
    'one finger dragging the empty canvas pans it, and the state says Panning while the finger is down',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await fingers(page)
      const canvasBox = await boxOf(canvasOf(page))
      const start = { x: canvasBox.x + 200, y: canvasBox.y + 300 }
      let phaseOnTheWay: string | null = null

      // Act
      await touch.down([start])
      // The finger travels in eight small steps, as a hand does
      for (let step = 1; step <= 8; step += 1) {
        await touch.move([{ x: start.x - step * 10, y: start.y - step * 5 }])
      }
      phaseOnTheWay = await phaseOf(page)
      await touch.up()

      // Assert
      expect(phaseOnTheWay).toBe('Panning')
      expect(await cameraOf(page)).toEqual({ x: -80, y: -40, zoom: 1 })
      await expect(page.getByRole('status')).toHaveText(
        'View: top left at 80, 40, zoom 100%.',
      )
    },
  )

  test(
    'one finger dragging a note moves the note and not the view',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await fingers(page)
      const note = shipNoteOf(page)
      const start = await centerOf(note)

      // Act
      await touch.down([start])
      // The finger travels in six small steps, as a hand does
      for (let step = 1; step <= 6; step += 1) {
        await touch.move([{ x: start.x + step * 8, y: start.y + step * 8 }])
      }
      const statusOnTheWay = await note.getAttribute('data-status')
      await touch.up()

      // Assert
      expect(statusOnTheWay).toBe('dragging')
      await expect(note).toHaveAttribute('style', /translate\(68px, 76px\)/u)
      expect(await cameraOf(page)).toEqual({ x: 0, y: 0, zoom: 1 })
      await expect(page.getByRole('status')).toHaveText(
        'Moved Sticky note: Ship the draft to 68, 76.',
      )
    },
  )

  test(
    'two fingers pinching out zoom the view about the middle between them, and pinching in zooms back out',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await fingers(page)
      const canvasBox = await boxOf(canvasOf(page))
      const middle = { x: canvasBox.x + 195, y: canvasBox.y + 250 }
      const fingersAt = (half: number): { x: number; y: number }[] => [
        { x: middle.x - half, y: middle.y },
        { x: middle.x + half, y: middle.y },
      ]

      // Act
      await touch.down(fingersAt(40))
      // The fingers move apart in eight small steps
      for (let step = 1; step <= 8; step += 1) {
        await touch.move(fingersAt(40 + step * 8))
      }
      await touch.up()
      const pinchedOut = await cameraOf(page)
      await touch.down(fingersAt(104))
      // The fingers close in eight small steps
      for (let step = 1; step <= 8; step += 1) {
        await touch.move(fingersAt(104 - step * 8))
      }
      await touch.up()

      // Assert
      expect(pinchedOut.zoom).toBe(2.6)
      // The place of the plane that was under the middle is still under it
      expect((195 - pinchedOut.x) / pinchedOut.zoom).toBeCloseTo(195, 0)
      expect((250 - pinchedOut.y) / pinchedOut.zoom).toBeCloseTo(250, 0)
      expect((await cameraOf(page)).zoom).toBeCloseTo(1, 1)
      await expect(page.locator('[data-zoom-level]')).toHaveText(
        /^Zoom (99|100|101)%$/u,
      )
    },
  )

  test('a tap on a note selects it, a tap on the empty canvas lets go, and a tap on Add note adds a note in view', async ({
    page,
  }) => {
    // Arrange
    await openBoard(page)
    const note = shipNoteOf(page)

    // Act
    await note.tap()
    const selected = await note.getAttribute('aria-pressed')
    const canvasBoxNow = await boxOf(canvasOf(page))
    await page.touchscreen.tap(canvasBoxNow.x + 200, canvasBoxNow.y + 380)
    const letGo = await note.getAttribute('aria-pressed')
    await page.getByRole('button', { name: 'Add note' }).tap()
    const added = page.getByRole('button', { name: 'Sticky note: New note' })

    // Assert
    expect(selected).toBe('true')
    expect(letGo).toBe('false')
    expect(isInside(await boxOf(added), await boxOf(canvasOf(page)))).toBe(true)
  })

  test('every control of the toolbar is at least 44 px tall, the sign buttons are 44 px wide, and the sample objects are targets of 44 by 44 px or more', async ({
    page,
  }) => {
    // Arrange
    await openBoard(page)

    // Act
    const sizes = await page.evaluate(() => {
      const measure = (element: Element): number[] => {
        const { width, height } = element.getBoundingClientRect()
        return [Math.round(width), Math.round(height)]
      }
      return {
        toolbar: Array.from(
          document.querySelectorAll(
            '[role="group"][aria-label]:not([data-canvas]) button',
          ),
          (button) => [button.textContent ?? '', ...measure(button)],
        ),
        objects: Array.from(
          document.querySelectorAll('[data-world] button'),
          measure,
        ),
      }
    })

    // Assert
    expect(sizes.toolbar.map((row) => row[0])).toEqual([
      'Add note',
      'Add shape',
      'Edit text',
      'Delete',
      '−',
      '+',
      'Reset view',
      'Show all',
    ])
    expect(sizes.toolbar.every((row) => Number(row[2]) >= 44)).toBe(true)
    expect(
      sizes.toolbar
        .filter((row) => row[0] === '−' || row[0] === '+')
        .every((row) => Number(row[1]) >= 44),
    ).toBe(true)
    expect(
      sizes.objects.every(
        ([width = 0, height = 0]) => width >= 44 && height >= 44,
      ),
    ).toBe(true)
  })

  test('at the smallest zoom (25 percent) every object keeps a 44 by 44 px hit area that a finger can tap to select', async ({
    page,
  }) => {
    // Arrange
    await openBoard(page)
    const zoomOut = page.getByRole('button', { name: 'Zoom out' })
    // Ten steps out reach the 25 percent floor
    for (let step = 0; step < 10; step += 1) {
      await zoomOut.tap()
    }
    await expect(page.locator('[data-zoom-level]')).toHaveText('Zoom 25%')

    // Act
    const noteArea = await hitAreaOf(shipNoteOf(page))
    const ellipse = page.getByRole('button', { name: 'Shape: Ellipse 1' })
    const ellipseArea = await hitAreaOf(ellipse)
    const ellipseBox = await boxOf(ellipse)
    // Tap just above the drawn 24 px ellipse, inside its stretched 44 px hit area
    await page.touchscreen.tap(
      ellipseBox.x + ellipseBox.width / 2,
      ellipseBox.y - 6,
    )

    // Assert
    expect(noteArea?.isEnough).toBe(true)
    expect(ellipseArea?.isEnough).toBe(true)
    await expect(ellipse).toHaveAttribute('aria-pressed', 'true')
  })

  test(
    'a finger on the canvas pans it and does not scroll the page, while a finger on the heading above scrolls the page',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await fingers(page)
      const canvasBox = await boxOf(canvasOf(page))
      const scrollTopOf = async (): Promise<number> =>
        page.locator('main').evaluate((element) => element.scrollTop)

      // Act
      await touch.down([{ x: canvasBox.x + 200, y: canvasBox.y + 300 }])
      // The finger travels up the canvas in eight small steps
      for (let step = 1; step <= 8; step += 1) {
        await touch.move([
          { x: canvasBox.x + 200, y: canvasBox.y + 300 - step * 20 },
        ])
      }
      await touch.up()
      const scrolledByCanvas = await scrollTopOf()
      await touch.down([{ x: 200, y: 300 }])
      // The finger travels up the page in eight small steps
      for (let step = 1; step <= 8; step += 1) {
        await touch.move([{ x: 200, y: 300 - step * 20 }])
      }
      await touch.up()

      // Assert
      expect(scrolledByCanvas).toBe(0)
      await expect.poll(scrollTopOf).toBeGreaterThan(50)
    },
  )
})
