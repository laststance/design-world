import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * The drag and drop specimen has one list that works by mouse, by finger and by keyboard (the visual scan of production,
 * finding `v1-scan-S02-4`): every moment of the gesture was a picture, and nothing on the page could be dragged.
 */

/** The page of the specimen, which the tests open on their own. */
const PAGE = '/specimens/drag-and-drop--states'

/** The ids of the tasks as the list starts, top to bottom. */
const START_ORDER = ['brief', 'invoice', 'files', 'demo']

/**
 * Opens the specimen and waits until its island has run and its list is there.
 *
 * @param page - The browser's page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('[data-item-id]')).toHaveCount(4)
}

/**
 * Reads the order of the tasks from the page: the order the reader sees.
 *
 * @param page - The browser's page.
 * @returns The ids of the tasks, top to bottom.
 */
async function listOrder(page: Page): Promise<string[]> {
  return page
    .locator('[data-item-id]')
    .evaluateAll((slots) =>
      slots.map((slot) => slot.getAttribute('data-item-id') ?? ''),
    )
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its middle in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no middle to press
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Finds the grip of a task by its name.
 *
 * @param page - The browser's page.
 * @param title - The task's words.
 * @returns The grip's button.
 */
function gripOf(page: Page, title: string): Locator {
  return page.getByRole('button', { name: `Reorder ${title}` })
}

/**
 * Finds a point just inside the bottom edge of a task's slot, where a drop lands the item after it.
 *
 * @param page - The browser's page.
 * @param id - The task's id.
 * @returns The point.
 * @throws When the slot has no box on the screen.
 */
async function belowMiddleOf(
  page: Page,
  id: string,
): Promise<{ x: number; y: number }> {
  const box = await page.locator(`[data-item-id="${id}"]`).boundingBox()
  // A slot that is not on the screen has no edge to aim at
  if (box === null) {
    throw new Error(`The slot of "${id}" has no box on the screen.`)
  }
  return { x: box.x + box.width / 2, y: box.y + box.height - 4 }
}

test('a mouse drags a task by its grip to the end of the list, and the status line says where it landed', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const grip = await centerOf(gripOf(page, 'Send invoice'))
  const end = await belowMiddleOf(page, 'demo')

  // Act
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  // The mouse travels in ten small steps, as a hand does
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(
      grip.x + ((end.x - grip.x) * step) / 10,
      grip.y + ((end.y - grip.y) * step) / 10,
    )
  }
  await expect(page.locator('[data-ghost]')).toBeVisible()
  const slotWhileHeld = await page
    .locator('[data-item-id="invoice"] [data-item-row]')
    .getAttribute('data-status')
  await page.mouse.up()

  // Assert
  expect(slotWhileHeld).toBe('held')
  expect(await listOrder(page)).toEqual(['brief', 'files', 'demo', 'invoice'])
  await expect(page.getByRole('status')).toHaveText(
    'Send invoice moved to 4 of 4, the last place.',
  )
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await expect(gripOf(page, 'Send invoice')).toBeFocused()
})

test('Undo puts the order before a drag back', async ({ page }) => {
  // Arrange
  await openSpecimen(page)
  const grip = await centerOf(gripOf(page, 'Draft the brief'))
  const end = await belowMiddleOf(page, 'demo')
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  // The pointer travels in small steps, as a hand does
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(grip.x, grip.y + ((end.y - grip.y) * step) / 10)
  }
  await page.mouse.up()
  expect(await listOrder(page)).toEqual(['invoice', 'files', 'demo', 'brief'])

  // Act
  await page.getByRole('button', { name: 'Undo move' }).click()

  // Assert
  expect(await listOrder(page)).toEqual(START_ORDER)
  await expect(page.getByRole('status')).toHaveText('Move undone.')
})

test('Escape in the middle of a mouse drag puts the task back where it was', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const grip = await centerOf(gripOf(page, 'Review files'))
  const top = await centerOf(page.locator('[data-item-id="brief"]'))
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  // The pointer travels in small steps, as a hand does
  for (let step = 1; step <= 6; step += 1) {
    await page.mouse.move(grip.x, grip.y + ((top.y - 20 - grip.y) * step) / 6)
  }
  await expect(page.locator('[data-ghost]')).toBeVisible()

  // Act
  await page.keyboard.press('Escape')
  await page.mouse.up()

  // Assert
  expect(await listOrder(page)).toEqual(START_ORDER)
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(
    'Review files put back at 3 of 4.',
  )
})

test('a press on a grip that does not travel moves nothing', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)

  // Act
  await gripOf(page, 'Send invoice').click()

  // Assert
  expect(await listOrder(page)).toEqual(START_ORDER)
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Nothing moved yet.')
})

test('the keyboard picks a task up with Space, moves it with the arrows, drops it with Space, and the focus stays on its grip', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const grip = gripOf(page, 'Review files')
  await grip.focus()

  // Act
  await page.keyboard.press('Space')
  const pressedWhileHeld = await grip.getAttribute('aria-pressed')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('status')).toHaveText(
    'Review files at 1 of 4, the first place. Press Space to drop it.',
  )
  await page.keyboard.press('Space')

  // Assert
  expect(pressedWhileHeld).toBe('true')
  expect(await listOrder(page)).toEqual(['files', 'brief', 'invoice', 'demo'])
  await expect(page.getByRole('status')).toHaveText(
    'Review files moved to 1 of 4, the first place.',
  )
  await expect(grip).toBeFocused()
  await expect(grip).toHaveAttribute('aria-pressed', 'false')
})

test('Escape on a task picked up by the keyboard puts it back and leaves the focus on its grip', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const grip = gripOf(page, 'Send invoice')
  await grip.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('End')

  // Act
  await page.keyboard.press('Escape')

  // Assert
  expect(await listOrder(page)).toEqual(START_ORDER)
  await expect(grip).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    'Send invoice put back at 2 of 4.',
  )
})

test('the list passes axe on arrival and with a task in hand', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const arrival = await axeResultsOf(page)
  await gripOf(page, 'Send invoice').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')

  // Act
  const held = await axeResultsOf(page)

  // Assert
  expect(arrival.violations).toEqual([])
  expect(held.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  /**
   * Starts a finger on the page through the browser's own touch input, which a Playwright tap cannot hold down and
   * move. The browser turns the touches into pointer events of type touch, and into a scroll where the page allows one.
   *
   * @param page - The page.
   * @returns The finger: put it down, move it, lift it.
   */
  async function finger(page: Page): Promise<{
    down: (x: number, y: number) => Promise<void>
    move: (x: number, y: number) => Promise<void>
    up: () => Promise<void>
  }> {
    const session = await page.context().newCDPSession(page)
    return {
      down: async (x, y): Promise<void> => {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        })
      },
      move: async (x, y): Promise<void> => {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y }],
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
    'a finger drags a task by its grip to the top of the list',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const touch = await finger(page)
      const grip = await centerOf(gripOf(page, 'Book the demo'))
      const top = await page.locator('[data-item-id="brief"]').boundingBox()
      const aboveFirst = { x: grip.x, y: (top?.y ?? 0) + 6 }

      // Act
      await touch.down(grip.x, grip.y)
      // The finger travels in ten small steps, as a hand does
      for (let step = 1; step <= 10; step += 1) {
        await touch.move(grip.x, grip.y + ((aboveFirst.y - grip.y) * step) / 10)
      }
      await expect(page.locator('[data-ghost]')).toBeVisible()
      await touch.up()

      // Assert
      expect(await listOrder(page)).toEqual([
        'demo',
        'brief',
        'invoice',
        'files',
      ])
      await expect(page.getByRole('status')).toHaveText(
        'Book the demo moved to 1 of 4, the first place.',
      )
    },
  )

  test(
    'a finger that starts on the words of a task and moves scrolls the page and drags nothing',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const touch = await finger(page)
      const words = await centerOf(
        page
          .locator('[data-item-id="invoice"]')
          .getByText('Send invoice', { exact: true }),
      )

      // Act
      await touch.down(words.x, words.y)
      // The pointer travels in small steps, as a hand does
      for (let step = 1; step <= 6; step += 1) {
        await touch.move(words.x, words.y - step * 20)
      }
      await touch.up()

      // Assert
      expect(await listOrder(page)).toEqual(START_ORDER)
      await expect(page.locator('[data-ghost]')).toHaveCount(0)
      await expect(page.getByRole('status')).toHaveText('Nothing moved yet.')
    },
  )

  test(
    'the grip of a task is a 44px target and takes no scroll of its own',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const grip = gripOf(page, 'Send invoice')

      // Act
      const box = await grip.boundingBox()
      const touchAction = await grip.evaluate(
        (element) => getComputedStyle(element).touchAction,
      )

      // Assert
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.height).toBeGreaterThanOrEqual(44)
      expect(touchAction).toBe('none')
    },
  )
})

test('a focused grip draws its outline inside the row clear of the task title, and the Dragging over a target sample puts the drop dot on the line’s start', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const grip = gripOf(page, 'Draft the brief')

  // Act
  await grip.focus()
  await pressTab(page)
  await pressTab(page, 'back')
  const gripLook = await grip.evaluate((button) => {
    const style = getComputedStyle(button)
    const row = button.closest('[data-item-row]')
    const title = row?.querySelector('.flex-1')
    const buttonBox = button.getBoundingClientRect()
    const rowBox = row?.getBoundingClientRect()
    const titleBox = title?.getBoundingClientRect()
    return {
      outlineOffset: Number.parseFloat(style.outlineOffset),
      outlineWidth: Number.parseFloat(style.outlineWidth),
      leftClearance: Math.round(buttonBox.left - (rowBox?.left ?? 0)),
      gapToTitle: Math.round((titleBox?.left ?? 0) - buttonBox.right),
    }
  })
  const sampleLine = await page.evaluate(() => {
    const heading = Array.from(document.querySelectorAll('h3')).find(
      (element) => element.textContent.trim() === 'Dragging over a target',
    )
    const item = heading?.closest('li')
    const line = item?.querySelector<HTMLElement>('.bg-blue-300')
    // No blue drop line in the sample is a failure
    if (line === null || line === undefined) {
      return null
    }
    const lineStyle = getComputedStyle(line)
    const dotStyle = getComputedStyle(line, '::before')
    return {
      linePosition: lineStyle.position,
      dotTop: Number.parseFloat(dotStyle.top),
    }
  })

  // Assert
  expect(gripLook.outlineOffset).toBe(-2)
  expect(gripLook.outlineWidth).toBe(2)
  expect(gripLook.leftClearance).toBeGreaterThanOrEqual(4)
  expect(gripLook.gapToTitle).toBeGreaterThanOrEqual(8)
  expect(sampleLine).toEqual({ linePosition: 'relative', dotTop: -4 })
})
