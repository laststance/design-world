import { expect, test } from '@playwright/test'
import type { CDPSession, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { hitAreaOf } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The page of the image cropper specimen, which the tests open on its own. */
const CROPPER_PAGE = '/specimens/image-cropper--crop-box'

/** The width of the picture's frame in frame units when the picture is not turned: a drag's pixels are told in these. */
const FRAME_WIDTH = 1200

/** The crop the specimen starts in, as the line above the stage says it. */
const STARTING_NUMBERS = 'x 150 · y 100 · 900 × 600 px · 3:2'

/** The eight handles, in the order the Tab key visits them, with the name each carries. */
const HANDLES = [
  { id: 'nw', name: 'Crop box top left corner' },
  { id: 'n', name: 'Crop box top edge' },
  { id: 'ne', name: 'Crop box top right corner' },
  { id: 'e', name: 'Crop box right edge' },
  { id: 'se', name: 'Crop box bottom right corner' },
  { id: 's', name: 'Crop box bottom edge' },
  { id: 'sw', name: 'Crop box bottom left corner' },
  { id: 'w', name: 'Crop box left edge' },
] as const

/** A place on the screen, in CSS px. */
interface Spot {
  readonly x: number
  readonly y: number
}

/** A width and a height, in CSS px. */
interface Size {
  readonly width: number
  readonly height: number
}

/** The computed look of an element that the state key and the real thing must share. */
interface Paint {
  readonly background: string
  readonly scale: string
  readonly outlineStyle: string
  readonly outlineWidth: string
  readonly outlineColor: string
  readonly outlineOffset: string
  readonly shadow: string
}

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openCropper(page: Page): Promise<void> {
  await page.goto(CROPPER_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the box or a handle by what a pointer or a key acts on.
 *
 * @param page - The page.
 * @param id - `move` for the box, or a handle's id.
 * @returns The element.
 */
function grab(page: Page, id: string): Locator {
  return page.locator(`[data-grab="${id}"]`)
}

/**
 * Finds the line that says the crop in numbers, which follows the box while a pointer drags it.
 *
 * @param page - The page.
 * @returns The element.
 */
function numbersOf(page: Page): Locator {
  return page.locator('[data-crop-numbers]')
}

/**
 * Finds the name of the state, which the line above the stage says.
 *
 * @param page - The page.
 * @returns The element.
 */
function phaseOf(page: Page): Locator {
  return page.locator('[data-crop-phase]')
}

/**
 * Finds the live region that says each change in words. The sliders' own value lines are `output` elements that no
 * reader is told of, so the region is found as the paragraph that carries the role.
 *
 * @param page - The page.
 * @returns The element.
 */
function messageOf(page: Page): Locator {
  return page.locator('p[role="status"]')
}

/**
 * Finds a slider's thumb by the label of its control.
 *
 * @param page - The page.
 * @param name - `Zoom` or `Straighten`.
 * @returns The element.
 */
function sliderOf(page: Page, name: 'Zoom' | 'Straighten'): Locator {
  return page.getByRole('slider', { name, exact: true })
}

/**
 * Finds where an element is on the screen.
 *
 * @param target - The element.
 * @returns Its box in CSS px.
 * @throws When the element is not drawn.
 */
async function boxOf(target: Locator): Promise<Spot & Size> {
  const box = await target.boundingBox()
  // An element that is not drawn is a mistake the test must show
  if (box === null) {
    throw new Error('The element is not drawn.')
  }
  return box
}

/**
 * Tells how many pixels of the screen one frame unit takes now: the stage's width over the picture's width.
 *
 * @param page - The page.
 * @returns Pixels for each frame unit.
 * @throws When the stage is not drawn.
 */
async function pixelsPerUnit(page: Page): Promise<number> {
  const box = await boxOf(page.locator('[data-crop-stage]'))
  return box.width / FRAME_WIDTH
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param target - The element.
 * @returns Where its middle is.
 * @throws When the element is not drawn.
 */
async function centreOf(target: Locator): Promise<Spot> {
  const box = await boxOf(target)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** The id of the style that holds the stage at 600 px. */
const HALF_SCALE_STYLE_ID = 'half-scale'

/**
 * Holds the stage at 600 px wide, so that one frame unit is exactly half a pixel and every pointer move of an even
 * number of units is a whole number of pixels. Firefox and WebKit round a pointer's place to the pixel, and a move that
 * is not a whole number of pixels would then land a unit or two off; Chromium keeps the fraction.
 *
 * @param page - The page.
 */
async function holdStageAtHalfScale(page: Page): Promise<void> {
  await page.evaluate((id) => {
    // The style is put in once
    if (document.getElementById(id) === null) {
      const style = document.createElement('style')
      style.id = id
      style.textContent = '[data-crop-stage] { width: 600px !important; }'
      document.head.append(style)
    }
  }, HALF_SCALE_STYLE_ID)
}

/**
 * Presses the mouse on the middle of an element, moves it by a distance told in frame units, and keeps the button down.
 * The stage is held at half scale first ({@link holdStageAtHalfScale}), so the distances are exact in every browser.
 *
 * @param page - The page.
 * @param target - What the button goes down on.
 * @param across - How far to the right, in frame units; negative goes left.
 * @param down - How far down, in frame units; negative goes up.
 */
async function pressAndMove(
  page: Page,
  target: Locator,
  across: number,
  down: number,
): Promise<void> {
  await holdStageAtHalfScale(page)
  const scale = await pixelsPerUnit(page)
  const start = await centreOf(target)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + across * scale, start.y + down * scale, {
    steps: 8,
  })
}

/**
 * Presses Tab until the crop box has the focus, at most three times: a browser may stop first on the page's own scrolling
 * area (Firefox does), and the box is the first stop among the cropper's own controls.
 *
 * @param page - The page.
 * @throws When three Tab presses do not reach the box.
 */
async function tabToBox(page: Page): Promise<void> {
  // One press at a time, until the box has the focus
  for (let press = 0; press < 3; press += 1) {
    await pressTab(page)
    const isOnBox = await grab(page, 'move').evaluate(
      (element) => element === document.activeElement,
    )
    // The box is reached: nothing of the cropper came before it
    if (isOnBox) {
      return
    }
  }
  throw new Error('Three presses of Tab did not reach the crop box.')
}

/**
 * Drags the mouse from the middle of an element by a distance told in frame units, and lets go.
 *
 * @param page - The page.
 * @param target - What the button goes down on.
 * @param across - How far to the right, in frame units; negative goes left.
 * @param down - How far down, in frame units; negative goes up.
 */
async function dragBy(
  page: Page,
  target: Locator,
  across: number,
  down: number,
): Promise<void> {
  await pressAndMove(page, target, across, down)
  await page.mouse.up()
}

/**
 * Reads the paint of an element: the computed look that the state key and the real thing must share.
 *
 * @param locator - The element.
 * @returns The computed colour, scale, outline and shadow.
 */
async function paintOf(locator: Locator): Promise<Paint> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      scale: style.scale,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineStyle === 'none' ? '0px' : style.outlineWidth,
      outlineColor: style.outlineColor,
      outlineOffset: style.outlineOffset,
      shadow: style.boxShadow,
    }
  })
}

/**
 * Starts a Chromium touch session: a finger or two that go down, move and lift as a real touch screen sends them, which
 * `page.touchscreen` (taps only) cannot do.
 *
 * @param page - The page.
 * @returns The session.
 */
async function touchSession(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page)
}

/**
 * Drags one finger from a place to another in steps and lifts it.
 *
 * @param client - The touch session.
 * @param from - Where the finger goes down.
 * @param to - Where it lifts.
 */
async function swipe(client: CDPSession, from: Spot, to: Spot): Promise<void> {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ ...from, id: 1 }],
  })
  // The finger goes in eight steps, as a real one does, so that the page sees the move
  for (let step = 1; step <= 8; step += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * step) / 8,
          y: from.y + ((to.y - from.y) * step) / 8,
          id: 1,
        },
      ],
    })
  }
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
}

/**
 * Puts two fingers on a place, moves them apart in six steps and lifts them: a pinch outwards.
 *
 * @param client - The touch session.
 * @param middle - The place between the fingers.
 */
async function pinchApart(client: CDPSession, middle: Spot): Promise<void> {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: middle.x - 20, y: middle.y, id: 1 },
      { x: middle.x + 20, y: middle.y, id: 2 },
    ],
  })
  // The fingers move apart in six steps
  for (let step = 1; step <= 6; step += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: middle.x - 20 - step * 10, y: middle.y, id: 1 },
        { x: middle.x + 20 + step * 10, y: middle.y, id: 2 },
      ],
    })
  }
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
}

test('dragging the crop box with the mouse moves it, and the crop numbers follow the pointer before the button is let go', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
  await expect(phaseOf(page)).toHaveText('Idle')

  // Act
  await pressAndMove(page, grab(page, 'move'), 120, 60)

  // Assert
  await expect(phaseOf(page)).toHaveText('Dragging')
  await expect(numbersOf(page)).toHaveText('x 270 · y 160 · 900 × 600 px · 3:2')
  await page.mouse.up()
  await expect(phaseOf(page)).toHaveText('Idle')
  await expect(messageOf(page)).toHaveText(
    'Moved the crop box. Crop: x 270, y 160, width 900, height 600 px of the source, ratio 3:2.',
  )
  await expect(page.getByRole('button', { name: 'Reset' })).toBeEnabled()
})

test('dragging a corner handle with the mouse resizes the box from that corner while the opposite corner stays where it was', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await pressAndMove(page, grab(page, 'nw'), -50, -50)

  // Assert
  await expect(phaseOf(page)).toHaveText('Resizing')
  await expect(numbersOf(page)).toHaveText(
    'x 100 · y 50 · 950 × 650 px · 19:13',
  )
  await page.mouse.up()
  await expect(messageOf(page)).toHaveText(
    'Resized from the top left corner. Crop: x 100, y 50, width 950, height 650 px of the source, ratio 19:13.',
  )
})

test('dragging an edge handle with the mouse changes one side of the box and leaves the others', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await dragBy(page, grab(page, 'e'), 100, 0)
  await dragBy(page, grab(page, 's'), 0, -50)

  // Assert
  await expect(numbersOf(page)).toHaveText(
    'x 150 · y 100 · 1000 × 550 px · 20:11',
  )
})

test('a handle dragged past the smallest size stops the box at 300 units, names the Smallest size state and outlines the box in amber', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await pressAndMove(page, grab(page, 'e'), -800, 0)

  // Assert
  await expect(numbersOf(page)).toHaveText('x 150 · y 100 · 300 × 600 px · 1:2')
  await expect(phaseOf(page)).toHaveText('Smallest size')
  await expect(page.locator('rect[data-minimum]')).toHaveAttribute(
    'stroke',
    '#fbbf24',
  )
  await page.mouse.up()
  await expect(messageOf(page)).toHaveText(
    'Resized from the right edge and stopped at the smallest size. Crop: x 150, y 100, width 300, height 600 px of the source, ratio 1:2.',
  )
})

test('a box dragged past the picture stays against its edge, shows an amber bar on that edge and says which edge held it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await expect(page.locator('line[data-edge]')).toHaveCount(0)

  // Act
  await pressAndMove(page, grab(page, 'move'), -400, 0)

  // Assert
  await expect(numbersOf(page)).toHaveText('x 0 · y 100 · 900 × 600 px · 3:2')
  await expect(phaseOf(page)).toHaveText('At the edge')
  await expect(page.locator('line[data-edge="left"]')).toHaveCount(1)
  await page.mouse.up()
  await expect(messageOf(page)).toHaveText(
    'Moved the crop box and stopped at the left edge of the image. Crop: x 0, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('a handle dragged past the right and bottom edges keeps the box inside the picture and names both edges', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await dragBy(page, grab(page, 'se'), 600, 600)

  // Assert
  await expect(numbersOf(page)).toHaveText(
    'x 150 · y 100 · 1050 × 700 px · 3:2',
  )
  await expect(messageOf(page)).toHaveText(
    'Resized from the bottom right corner and stopped at the right and bottom edges of the image. Crop: x 150, y 100, width 1050, height 700 px of the source, ratio 3:2.',
  )
})

test('Escape during a drag puts the box back where the pointer went down', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await pressAndMove(page, grab(page, 'move'), 100, 40)
  await expect(numbersOf(page)).toHaveText('x 250 · y 140 · 900 × 600 px · 3:2')

  // Act
  await page.keyboard.press('Escape')
  await page.mouse.up()

  // Assert
  await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
  await expect(messageOf(page)).toHaveText(
    'Cancelled. The crop box is back where it was. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  await expect(phaseOf(page)).toHaveText('Idle')
})

test('choosing 1:1 refits the box to a square, and a corner dragged afterwards keeps the square', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await page.getByRole('radio', { name: '1:1' }).click()

  // Assert
  await expect(numbersOf(page)).toHaveText('x 300 · y 100 · 600 × 600 px · 1:1')
  await expect(page.getByRole('radio', { name: '1:1' })).toBeChecked()
  await expect(messageOf(page)).toHaveText(
    'Aspect ratio: 1:1. The crop box is refitted. Crop: x 300, y 100, width 600, height 600 px of the source, ratio 1:1.',
  )
  await dragBy(page, grab(page, 'se'), 90, 10)
  await expect(numbersOf(page)).toHaveText('x 300 · y 100 · 690 × 690 px · 1:1')
})

test('choosing 16:9, then Free, keeps the 16:9 box while the ratio is locked and lets each side move alone when it is Free again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await page.getByRole('radio', { name: '16:9' }).click()
  const locked = await numbersOf(page).textContent()
  await dragBy(page, grab(page, 'e'), -160, 0)
  const resizedLocked = await numbersOf(page).textContent()
  await page.getByRole('radio', { name: 'Free' }).click()
  await dragBy(page, grab(page, 'e'), 40, 0)

  // Assert
  expect(locked).toBe('x 150 · y 147 · 900 × 506 px · 16:9')
  expect(resizedLocked).toBe('x 150 · y 192 · 740 × 416 px · 16:9')
  await expect(numbersOf(page)).toHaveText(
    'x 150 · y 192 · 780 × 416 px · 15:8',
  )
})

test('the zoom slider zooms the picture under the box in steps of 5 percent, by key and by mouse, and the preview and the numbers follow', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  const zoom = sliderOf(page, 'Zoom')

  // Act
  await zoom.focus()
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(zoom).toHaveAttribute('aria-valuetext', '105%')
  await expect(numbersOf(page)).toHaveText('x 171 · y 114 · 858 × 572 px · 3:2')
  await expect(messageOf(page)).toHaveText(
    'Zoom: 105%. Crop: x 171, y 114, width 858, height 572 px of the source, ratio 3:2.',
  )
  await expect(
    page.locator('[data-figure="preview"] svg > g > g'),
  ).toHaveAttribute('transform', /scale\(1\.05\)/u)

  // Act
  await page.keyboard.press('End')

  // Assert
  await expect(zoom).toHaveAttribute('aria-valuetext', '400%')
  await expect(numbersOf(page)).toHaveText('x 488 · y 325 · 225 × 150 px · 3:2')
})

test('the zoom slider follows a mouse drag of its thumb from one end of the track to the other', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  const controls = await boxOf(page.locator('[data-crop-controls]'))
  const thumb = await centreOf(sliderOf(page, 'Zoom').locator('..'))
  // The panel's right edge is past the end of the track, so the thumb is taken as far as it goes
  const trackRight = controls.x + controls.width

  // Act
  await page.mouse.move(thumb.x, thumb.y)
  await page.mouse.down()
  await page.mouse.move(trackRight, thumb.y, { steps: 10 })
  await page.mouse.up()

  // Assert
  await expect(sliderOf(page, 'Zoom')).toHaveAttribute('aria-valuetext', '400%')
  await expect(numbersOf(page)).toHaveText('x 488 · y 325 · 225 × 150 px · 3:2')
})

test('straightening turns the picture and says that the crop numbers are the bounding box of the turned crop', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  const straighten = sliderOf(page, 'Straighten')

  // Act
  await straighten.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(straighten).toHaveAttribute('aria-valuetext', '6° clockwise')
  await expect(messageOf(page)).toContainText('Straighten: 6° clockwise.')
  await expect(messageOf(page)).toContainText(
    '(the bounding box of the turned crop)',
  )
})

test('Rotate right and Rotate left turn the picture by a quarter and swap the frame, and Reset puts the starting crop back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  const stage = page.locator('[data-crop-stage]')

  // Act
  await page.getByRole('button', { name: 'Rotate right' }).click()

  // Assert
  await expect(stage).toHaveCSS('aspect-ratio', '800 / 1200')
  await expect(messageOf(page)).toHaveText(
    'Rotated 90° clockwise. The crop box is refitted. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 2:3, turned 90° clockwise.',
  )

  // Act
  await page.getByRole('button', { name: 'Rotate left' }).click()
  await page.getByRole('button', { name: 'Rotate left' }).click()

  // Assert
  await expect(stage).toHaveCSS('aspect-ratio', '800 / 1200')
  await expect(messageOf(page)).toContainText('Rotated 90° counter-clockwise.')

  // Act
  await page.getByRole('button', { name: 'Reset' }).click()

  // Assert
  await expect(stage).toHaveCSS('aspect-ratio', '1200 / 800')
  await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
  await expect(page.getByRole('button', { name: 'Reset' })).toBeDisabled()
})

test('Apply shows the result under the controls with its size, the state reads Applied until the crop changes, and Reset clears the result', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await expect(page.locator('[data-figure="result"]')).toHaveCount(0)

  // Act
  await dragBy(page, grab(page, 'move'), 60, 0)
  await page.getByRole('button', { name: 'Apply' }).click()

  // Assert
  await expect(phaseOf(page)).toHaveText('Applied')
  await expect(page.locator('[data-figure="result"]')).toBeVisible()
  await expect(
    page.locator('[data-figure="result"] [data-figure-caption]'),
  ).toHaveText('Applied: 900 by 600 px')
  await expect(messageOf(page)).toHaveText(
    'Applied. The result is 900 by 600 px. Crop: x 210, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )

  // Act
  await grab(page, 'move').focus()
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(phaseOf(page)).toHaveText('Idle')

  // Act
  await page.getByRole('button', { name: 'Reset' }).click()

  // Assert
  await expect(page.locator('[data-figure="result"]')).toHaveCount(0)
  await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
})

test('Reload image shows the loading state with the controls waiting, and a load made to fail shows the error with Retry that brings the picture back', async ({
  page,
}) => {
  // Arrange
  // The pretend load takes 900 ms of the page's clock; the test holds that clock, so that a slow machine cannot end it early
  await page.clock.install()
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await page.clock.pauseAt(new Date(Date.now() + 1000))
  await page.getByRole('switch', { name: 'Make the next load fail' }).click()

  // Act
  await page.getByRole('button', { name: 'Reload image' }).click()

  // Assert
  await expect(phaseOf(page)).toHaveText('Loading')
  await expect(page.getByText('Loading the image…')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply' })).toBeDisabled()
  await expect(grab(page, 'move')).toHaveCount(0)

  // Act
  await page.clock.runFor(900)

  // Assert
  await expect(phaseOf(page)).toHaveText('Error')
  await expect(
    page.getByText('The image could not be loaded.', { exact: true }),
  ).toBeVisible()

  // Act
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(phaseOf(page)).toHaveText('Loading')
  await page.clock.runFor(900)

  // Assert
  await expect(phaseOf(page)).toHaveText('Idle')
  await expect(grab(page, 'move')).toBeVisible()
  await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
})

test('the keyboard alone reaches the box before any handle or control, moves it with the arrows by 10 units and by 50 with Shift, and a visible outline shows where the focus is', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await tabToBox(page)

  // Assert
  await expect(grab(page, 'move')).toBeFocused()
  expect(await paintOf(grab(page, 'move'))).toMatchObject({
    outlineStyle: 'solid',
    outlineWidth: '2px',
  })

  // Act
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')

  // Assert
  await expect(numbersOf(page)).toHaveText('x 160 · y 150 · 900 × 600 px · 3:2')
  await expect(messageOf(page)).toHaveText(
    'Moved the crop box down. Crop: x 160, y 150, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('Tab visits the eight handles clockwise from the top left corner, each named, with a sky outline off its mark', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await tabToBox(page)

  // Act
  const visited: string[] = []
  const outlines: string[] = []
  // One Tab for each handle
  for (const handle of HANDLES) {
    await pressTab(page)
    visited.push(
      await page.evaluate(
        () => document.activeElement?.getAttribute('aria-label') ?? '',
      ),
    )
    outlines.push(
      (await paintOf(grab(page, handle.id).locator('[data-mark]')))
        .outlineStyle,
    )
  }

  // Assert
  expect(visited).toEqual(HANDLES.map((handle) => handle.name))
  expect(outlines).toEqual(HANDLES.map(() => 'solid'))
})

test('the arrows on a corner handle resize the box on the screen directions, and the keys of an edge handle follow the slider pattern', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await grab(page, 'nw').focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowLeft')

  // Assert
  await expect(numbersOf(page)).toHaveText(
    'x 140 · y 90 · 910 × 610 px · 1.49:1',
  )

  // Act
  await grab(page, 'e').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('PageDown')

  // Assert
  await expect(grab(page, 'e')).toHaveAttribute('aria-valuenow', '1010')
  await expect(numbersOf(page)).toHaveText(
    'x 140 · y 90 · 870 × 610 px · 1.43:1',
  )

  // Act
  await page.keyboard.press('Home')

  // Assert
  await expect(numbersOf(page)).toHaveText(
    'x 140 · y 90 · 300 × 610 px · 0.49:1',
  )
  await expect(phaseOf(page)).toHaveText('Smallest size')

  // Act
  await page.keyboard.press('End')

  // Assert
  await expect(numbersOf(page)).toHaveText(
    'x 140 · y 90 · 1060 × 610 px · 1.74:1',
  )
  await expect(phaseOf(page)).toHaveText('At the edge')
})

test('a key that cannot move the box further says which edge or size held it, and the arrows of the other axis leave an edge handle alone', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await grab(page, 'move').focus()
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Shift+ArrowLeft')

  // Act
  await page.keyboard.press('Shift+ArrowLeft')

  // Assert
  await expect(numbersOf(page)).toHaveText('x 0 · y 100 · 900 × 600 px · 3:2')
  await expect(messageOf(page)).toHaveText(
    'The crop box cannot go further: it is at the left edge of the image. Crop: x 0, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  await expect(phaseOf(page)).toHaveText('At the edge')

  // Act
  await grab(page, 'e').focus()
  const before = await messageOf(page).textContent()
  await page.keyboard.press('ArrowUp')

  // Assert
  await expect(messageOf(page)).toHaveText(before ?? '')
})

test('the page names the keys the stage takes, in words on the screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  const keys = page.getByText(
    /^Keys: the arrow keys move the crop box 10 units/u,
  )

  // Assert
  await expect(keys).toBeVisible()
  await expect(keys).toContainText('Shift with an arrow 50')
  await expect(keys).toContainText('Page Up and Page Down move an edge 50')
  await expect(keys).toContainText('Home and End send it to its limit')
  await expect(keys).toContainText('Escape calls a drag off')
})

test('the box and the edge handles are named for a screen reader, the edge handles carry their value and limits, and the crop is their description', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  const right = grab(page, 'e')

  // Assert
  await expect(
    page.getByRole('group', { name: 'Crop box', exact: true }),
  ).toBeVisible()
  await expect(right).toHaveAttribute('role', 'slider')
  await expect(right).toHaveAttribute('aria-valuenow', '1050')
  await expect(right).toHaveAttribute('aria-valuemin', '450')
  await expect(right).toHaveAttribute('aria-valuemax', '1200')
  await expect(right).toHaveAttribute('aria-valuetext', 'x 1050 px')
  await expect(right).toHaveAttribute('aria-orientation', 'horizontal')
  await expect(grab(page, 'n')).toHaveAttribute('aria-orientation', 'vertical')
})

test('the page names all eleven states under it, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Idle',
    'Hover',
    'Focus',
    'Dragging',
    'Resizing',
    'At the edge (clamped)',
    'Smallest size',
    'Disabled',
    'Loading (the image not ready)',
    'Error (the image failed)',
    'Applied',
  ])
  await expect(
    page.getByRole('heading', { name: 'Smallest size' }),
  ).toBeVisible()
})

test(
  'the pinned samples of idle, hover and focus look like the real handle in the same state, and the pinned sample of resizing like the handle that is held',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openCropper(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const mark = grab(page, 'nw').locator('[data-mark]')
    const sample = (id: string, handle: string): Locator =>
      page.locator(`[data-sample="${id}"] [data-sample-mark="${handle}"]`)

    // Act
    await page.mouse.move(0, 0)
    const idle = await paintOf(mark)
    const hovered = await centreOf(grab(page, 'nw'))
    await page.mouse.move(hovered.x, hovered.y)
    const hover = await paintOf(mark)
    await page.mouse.down()
    const resizing = await paintOf(mark)
    await page.mouse.up()
    await page.mouse.move(0, 0)
    // The press focused the handle; Tab and Shift+Tab bring the keyboard back to it
    await pressTab(page)
    await pressTab(page, 'back')
    await expect(grab(page, 'nw')).toBeFocused()
    const focus = await paintOf(mark)

    // Assert
    expect(await paintOf(sample('idle', 'nw'))).toEqual(idle)
    expect(await paintOf(sample('hover', 'nw'))).toEqual(hover)
    expect(
      await paintOf(sample('resizing', 'e')).then((paint) => paint.scale),
    ).toBe(resizing.scale)
    expect(
      await paintOf(sample('resizing', 'e')).then((paint) => paint.background),
    ).toBe(resizing.background)
    expect(focus.outlineStyle).toBe('solid')
    expect(await paintOf(sample('focus', 'se'))).toMatchObject({
      outlineStyle: focus.outlineStyle,
      outlineWidth: focus.outlineWidth,
      outlineColor: focus.outlineColor,
      outlineOffset: focus.outlineOffset,
    })
    expect(idle.scale).toBe('none')
    expect(hover.scale).toBe('1.25')
  },
)

test('the pinned samples of dragging and of the smallest size look like the real box in the same state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const idle = await paintOf(grab(page, 'move'))

  // Act
  await pressAndMove(page, grab(page, 'move'), 40, 0)
  const dragging = await paintOf(grab(page, 'move'))
  await page.mouse.up()

  // Assert
  expect(
    await paintOf(page.locator('[data-sample="dragging"] > div')),
  ).toMatchObject({
    background: dragging.background,
  })
  expect(dragging.background).not.toBe(idle.background)
  expect(
    await paintOf(page.locator('[data-sample="idle"] > div')),
  ).toMatchObject({
    background: idle.background,
  })
})

test('the handles and the sliders change with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)
  const mark = grab(page, 'nw').locator('[data-mark]')
  const durationOf = async (locator: Locator): Promise<string> =>
    locator.evaluate((element) => getComputedStyle(element).transitionDuration)

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const allowed = await durationOf(mark)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reduced = await durationOf(mark)

  // Assert
  expect(allowed).toBe('0.15s')
  expect(reduced).toBe('0s')
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openCropper(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns|DropAndPaste)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/CropBox\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
  expect(otherSpecimens).toEqual([])
})

// One test for each width the page is held at
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)} px the page does not scroll sideways, the stage fits the screen and the controls stay inside it`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openCropper(page)

    // Act
    const measures = await page.evaluate(() => {
      const root = document.documentElement
      const stage = document.querySelector('[data-crop-stage]')
      const controls = document.querySelector('[data-crop-controls]')
      return {
        scrollWidth: root.scrollWidth,
        clientWidth: root.clientWidth,
        stageRight: stage?.getBoundingClientRect().right ?? 0,
        controlsRight: controls?.getBoundingClientRect().right ?? 0,
        stageLeft: stage?.getBoundingClientRect().left ?? 0,
      }
    })

    // Assert
    expect(measures.scrollWidth).toBeLessThanOrEqual(measures.clientWidth)
    expect(measures.stageLeft).toBeGreaterThanOrEqual(0)
    expect(measures.stageRight).toBeLessThanOrEqual(width)
    expect(measures.controlsRight).toBeLessThanOrEqual(width)
  })
}

test('the page has no accessibility violations that axe finds, at rest, while a handle is held, at the edge and at the smallest size', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  const idle = await axeResultsOf(page)
  await pressAndMove(page, grab(page, 'se'), 20, 20)
  const resizing = await axeResultsOf(page)
  await page.mouse.up()
  await dragBy(page, grab(page, 'move'), -400, 0)
  const atEdge = await axeResultsOf(page)
  await dragBy(page, grab(page, 'e'), -800, 0)
  const atMinimum = await axeResultsOf(page)

  // Assert
  expect(idle.violations).toEqual([])
  expect(resizing.violations).toEqual([])
  expect(atEdge.violations).toEqual([])
  expect(atMinimum.violations).toEqual([])
})

test('the page has no accessibility violations that axe finds when it is applied, loading and failed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openCropper(page)

  // Act
  await page.getByRole('button', { name: 'Apply' }).click()
  const applied = await axeResultsOf(page)
  await page.getByRole('switch', { name: 'Make the next load fail' }).click()
  await page.getByRole('button', { name: 'Reload image' }).click()
  const loading = await axeResultsOf(page)
  await expect(phaseOf(page)).toHaveText('Error')
  const failed = await axeResultsOf(page)

  // Assert
  expect(applied.violations).toEqual([])
  expect(loading.violations).toEqual([])
  expect(failed.violations).toEqual([])
})

// One run for each screen the touch rule walks: a phone, a tablet and a small laptop
for (const { width, height, isPhone } of [
  { width: 390, height: 844, isPhone: true },
  { width: 768, height: 1024, isPhone: false },
  { width: 1024, height: 768, isPhone: false },
]) {
  test.describe(`at ${String(width)} px with a touch screen`, () => {
    test.use({ hasTouch: true, isMobile: isPhone, viewport: { width, height } })

    test('each of the eight handles, the box and the two sliders have a hit area of 44 by 44 px or more', async ({
      page,
    }) => {
      // Arrange
      await openCropper(page)
      const targets = [
        ...HANDLES.map((handle) => grab(page, handle.id)),
        grab(page, 'move'),
        sliderOf(page, 'Zoom').locator('..'),
        sliderOf(page, 'Straighten').locator('..'),
      ]

      // Act
      const areas = await Promise.all(
        targets.map(async (target) => hitAreaOf(target)),
      )

      // Assert
      expect(
        areas.map((area) => [
          (area?.hit.width ?? 0) >= 44,
          (area?.hit.height ?? 0) >= 44,
        ]),
      ).toEqual(targets.map(() => [true, true]))
    })
  })
}

test.describe('with a finger on a phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test(
    'a finger dragging the box moves it, and the crop numbers follow',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const scale = await pixelsPerUnit(page)
      const start = await centreOf(grab(page, 'move'))

      // Act
      await swipe(client, start, {
        x: start.x + 100 * scale,
        y: start.y + 50 * scale,
      })

      // Assert
      await expect(numbersOf(page)).toHaveText(
        'x 250 · y 150 · 900 × 600 px · 3:2',
      )
      await expect(messageOf(page)).toHaveText(
        'Moved the crop box. Crop: x 250, y 150, width 900, height 600 px of the source, ratio 3:2.',
      )
    },
  )

  test(
    'a finger dragging a corner handle resizes the box from that corner',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const scale = await pixelsPerUnit(page)
      const start = await centreOf(grab(page, 'se'))

      // Act
      await swipe(client, start, {
        x: start.x - 100 * scale,
        y: start.y - 100 * scale,
      })

      // Assert
      await expect(numbersOf(page)).toHaveText(
        'x 150 · y 100 · 800 × 500 px · 8:5',
      )
      await expect(messageOf(page)).toHaveText(
        'Resized from the bottom right corner. Crop: x 150, y 100, width 800, height 500 px of the source, ratio 8:5.',
      )
    },
  )

  test(
    'the handles on the picture’s edge keep a press area of 44 by 44 px when the box is pushed into the top left corner',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const scale = await pixelsPerUnit(page)
      const start = await centreOf(grab(page, 'move'))

      // Act
      await swipe(client, start, {
        x: start.x - 300 * scale,
        y: start.y - 300 * scale,
      })
      await expect(numbersOf(page)).toHaveText('x 0 · y 0 · 900 × 600 px · 3:2')
      const areas = await Promise.all(
        ['nw', 'n', 'ne', 'w', 'sw'].map(async (id) =>
          hitAreaOf(grab(page, id)),
        ),
      )

      // Assert
      expect(
        areas.map((area) => [
          (area?.hit.width ?? 0) >= 44,
          (area?.hit.height ?? 0) >= 44,
        ]),
      ).toEqual([
        [true, true],
        [true, true],
        [true, true],
        [true, true],
        [true, true],
      ])
    },
  )

  test(
    'a finger dragging an edge handle stops the box at the smallest size and says so',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const scale = await pixelsPerUnit(page)
      const start = await centreOf(grab(page, 'w'))

      // Act
      await swipe(client, start, { x: start.x + 800 * scale, y: start.y })

      // Assert
      await expect(numbersOf(page)).toHaveText(
        'x 750 · y 100 · 300 × 600 px · 1:2',
      )
      await expect(phaseOf(page)).toHaveText('Smallest size')
    },
  )

  test(
    'two fingers moving apart on the stage zoom the picture in, and the zoom is said when a finger lifts',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const middle = await centreOf(page.locator('[data-crop-stage]'))

      // Act
      await pinchApart(client, middle)

      // Assert
      await expect(sliderOf(page, 'Zoom')).toHaveAttribute(
        'aria-valuetext',
        '400%',
      )
      await expect(messageOf(page)).toContainText('Zoom: 400%.')
    },
  )

  test(
    'a finger that moves on the picture outside the box scrolls the page and leaves the crop alone',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openCropper(page)
      const client = await touchSession(page)
      const stage = await boxOf(page.locator('[data-crop-stage]'))
      // A finger near a handle takes the handle, so this one starts 5 px inside the stage's edge, 38 px from the nearest handle
      const outside = { x: stage.x + 5, y: stage.y + stage.height / 2 }

      // Act
      await swipe(client, outside, { x: outside.x, y: outside.y - 200 })

      // Assert
      // The specimen's own area scrolls, not the document: the application fills the window
      await expect
        .poll(async () =>
          page.evaluate(() => document.querySelector('main')?.scrollTop ?? 0),
        )
        .toBeGreaterThan(50)
      await expect(numbersOf(page)).toHaveText(STARTING_NUMBERS)
    },
  )
})
