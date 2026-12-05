import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the Kanban board specimen, which the tests open on its own. */
const BOARD_PAGE = '/specimens/kanban-board--columns'

/** The id of every card in each column, top to bottom, as the board starts. */
const START_ORDER = {
  todo: ['outline', 'palette', 'checklist'],
  doing: ['layout', 'review'],
  done: [],
}

/**
 * Reads which card stands in each column, top to bottom, from the page: the order the reader sees.
 *
 * @param page - The specimen page.
 * @returns The ids of the cards of each column by the column's id.
 */
async function boardOrder(page: Page): Promise<Record<string, string[]>> {
  return page
    .locator('[data-column-id]')
    .evaluateAll((columns) =>
      Object.fromEntries(
        columns.map((column) => [
          column.getAttribute('data-column-id') ?? '',
          Array.from(
            column.querySelectorAll('[data-card-id]'),
            (card) => card.getAttribute('data-card-id') ?? '',
          ),
        ]),
      ),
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
 * Opens the board and waits until its island has run.
 *
 * @param page - The page.
 */
async function openBoard(page: Page): Promise<void> {
  await page.goto(BOARD_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test('a mouse drags a card to an empty column, lights the column up on the way, and drops it there', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = page.getByRole('button', { name: 'Pick the palette' })
  const start = await centerOf(palette)
  const done = await centerOf(page.locator('[data-column-id="done"]'))

  // Act
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(done.x, done.y, { steps: 12 })
  const phaseWhileOver = await page.locator('[data-board-phase]').textContent()
  const doneIsLit = await page
    .locator('[data-column-id="done"]')
    .getAttribute('data-target')
  await expect(page.locator('[data-ghost]')).toBeVisible()
  await expect(palette).toHaveAttribute('data-status', 'dragging')
  await expect(page.getByRole('status')).toHaveText(
    'Drop target: Done, position 1.',
  )
  await page.mouse.up()

  // Assert
  expect(phaseWhileOver).toBe('Drop target')
  expect(doneIsLit).toBe('')
  expect(await boardOrder(page)).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['layout', 'review'],
    done: ['palette'],
  })
  await expect(page.getByRole('status')).toHaveText(
    'Dropped Pick the palette at position 1 of 1 in Done.',
  )
  await expect(page.locator('[data-board-phase]')).toHaveText('After drop')
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Pick the palette' }),
  ).toHaveAttribute('data-status', 'dropped')
  await expect(
    page.getByRole('button', { name: 'Pick the palette' }),
  ).toBeFocused()
})

test('a mouse drags a card up within its own column, and it lands above the card it was dropped over', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const checklist = await centerOf(
    page.getByRole('button', { name: 'Draft the checklist' }),
  )
  const outline = await page
    .getByRole('button', { name: 'Write the outline' })
    .boundingBox()
  const aboveTheFirstCard = { x: checklist.x, y: (outline?.y ?? 0) + 4 }

  // Act
  await page.mouse.move(checklist.x, checklist.y)
  await page.mouse.down()
  await page.mouse.move(aboveTheFirstCard.x, aboveTheFirstCard.y, { steps: 10 })
  await expect(page.getByRole('status')).toHaveText(
    'Drop target: To do, position 1.',
  )
  await page.mouse.up()

  // Assert
  expect(await boardOrder(page)).toEqual({
    todo: ['checklist', 'outline', 'palette'],
    doing: ['layout', 'review'],
    done: [],
  })
  await expect(page.getByRole('status')).toHaveText(
    'Dropped Draft the checklist at position 1 of 3 in To do.',
  )
})

test('a mouse drag released over no column leaves every card where it was and says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = await centerOf(
    page.getByRole('button', { name: 'Pick the palette' }),
  )

  // Act
  await page.mouse.move(palette.x, palette.y)
  await page.mouse.down()
  await page.mouse.move(600, 40, { steps: 10 })
  await expect(page.locator('[data-board-phase]')).toHaveText(
    'Drag in progress',
  )
  await page.mouse.up()

  // Assert
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(page.getByRole('status')).toHaveText(
    'Pick the palette was not moved. It stays at position 2 of 3 in To do.',
  )
})

test('a press on a card that moves less than a few pixels is no drag: nothing moves and no copy appears', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = await centerOf(
    page.getByRole('button', { name: 'Pick the palette' }),
  )

  // Act
  await page.mouse.move(palette.x, palette.y)
  await page.mouse.down()
  await page.mouse.move(palette.x + 2, palette.y + 1)
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await page.mouse.up()

  // Assert
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(page.locator('[data-board-phase]')).toHaveText('Rest')
})

test('Escape during a mouse drag puts the card back and ends the drag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = await centerOf(
    page.getByRole('button', { name: 'Pick the palette' }),
  )
  const done = await centerOf(page.locator('[data-column-id="done"]'))
  await page.mouse.move(palette.x, palette.y)
  await page.mouse.down()
  await page.mouse.move(done.x, done.y, { steps: 8 })
  await expect(page.locator('[data-ghost]')).toBeVisible()

  // Act
  await page.keyboard.press('Escape')
  await page.mouse.up()

  // Assert
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(
    'Cancelled. Pick the palette is back at position 2 of 3 in To do.',
  )
})

test('the keyboard picks a card up with Space, moves it with the arrows, drops it with Enter, and says each step', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = page.getByRole('button', { name: 'Pick the palette' })
  await pressTabToControl(page)
  await expect(
    page.getByRole('button', { name: 'Write the outline' }),
  ).toBeFocused()
  await pressTab(page)
  await expect(palette).toBeFocused()

  // Act
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText(
    'Picked up Pick the palette, position 2 of 3 in To do. Arrow keys move it, Space or Enter drops it, Escape cancels.',
  )
  await expect(palette).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-board-phase]')).toHaveText('Picked up')
  await page.keyboard.press('ArrowRight')
  const afterFirstArrow = await boardOrder(page)
  await expect(page.getByRole('status')).toHaveText(
    'Moved Pick the palette to position 2 of 3 in In progress.',
  )
  await page.keyboard.press('ArrowRight')
  const afterSecondArrow = await boardOrder(page)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  const beforeDrop = await boardOrder(page)
  await page.keyboard.press('Enter')

  // Assert
  expect(afterFirstArrow).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['layout', 'palette', 'review'],
    done: [],
  })
  expect(afterSecondArrow).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['layout', 'review'],
    done: ['palette'],
  })
  expect(beforeDrop).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['palette', 'layout', 'review'],
    done: [],
  })
  expect(await boardOrder(page)).toEqual(beforeDrop)
  await expect(page.getByRole('status')).toHaveText(
    'Dropped Pick the palette at position 1 of 3 in In progress.',
  )
  await expect(palette).toBeFocused()
  await expect(palette).toHaveAttribute('data-status', 'dropped')
  await expect(page.locator('[data-board-phase]')).toHaveText('After drop')
})

test('Escape puts a card picked up with the keyboard back where it was, with focus on it, and says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const outline = page.getByRole('button', { name: 'Write the outline' })
  await outline.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await boardOrder(page)).toEqual({
    todo: ['palette', 'checklist'],
    doing: ['layout', 'review'],
    done: ['outline'],
  })

  // Act
  await page.keyboard.press('Escape')

  // Assert
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(page.getByRole('status')).toHaveText(
    'Cancelled. Write the outline is back at position 1 of 3 in To do.',
  )
  await expect(outline).toBeFocused()
  await expect(page.locator('[data-board-phase]')).toHaveText('Rest')
})

test('a card at the top of the board says it cannot move further instead of leaving the board', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const outline = page.getByRole('button', { name: 'Write the outline' })
  await outline.focus()
  await page.keyboard.press('Space')

  // Act
  await page.keyboard.press('ArrowUp')

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Write the outline cannot move further. It stays at position 1 of 3 in To do.',
  )
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(outline).toHaveAttribute('aria-pressed', 'true')
})

test('the locked card stays in the tab order, says Locked in words, and does not pick up with the keyboard or drag with the mouse', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const locked = page.getByRole('button', { name: 'Wait for sign-off' })

  // Act
  await locked.focus()
  await page.keyboard.press('Enter')
  const messageAfterKey = await page.getByRole('status').textContent()
  const start = await centerOf(locked)
  const done = await centerOf(page.locator('[data-column-id="done"]'))
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(done.x, done.y, { steps: 8 })
  await page.mouse.up()

  // Assert
  await expect(locked).toBeFocused()
  await expect(locked).toHaveAttribute('aria-disabled', 'true')
  await expect(locked).toContainText('Locked')
  expect(messageAfterKey).toBe(
    'Wait for sign-off is locked and cannot be moved.',
  )
  expect(await boardOrder(page)).toEqual(START_ORDER)
  await expect(page.locator('[data-ghost]')).toHaveCount(0)
})

test('a card with the keyboard in its hand keeps Escape for itself: the stage stays open, and a second Escape leaves it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/patterns/kanban-board')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const specimen = page.locator('iframe.stage-frame').contentFrame()
  const outline = specimen.getByRole('button', { name: 'Write the outline' })
  await expect(outline).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(specimen.getByRole('status')).toHaveText(
    'Moved Write the outline to position 1 of 3 in In progress.',
  )

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(specimen.getByRole('status')).toHaveText(
    'Cancelled. Write the outline is back at position 1 of 3 in To do.',
  )
  await expect(view).toHaveAttribute('data-entered', '')
  await page.keyboard.press('Escape')
  await expect(view).not.toHaveAttribute('data-entered')
})

test('the board page loads the script of its own specimen and of no other specimen', async ({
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
  await openBoard(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/Columns\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
  expect(otherSpecimens).toEqual([])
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
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Drag in progress',
    'Drop target',
    'After drop',
    'Empty column',
  ])
  await expect(page.getByRole('heading', { name: 'Hover' })).toBeVisible()
})

test(
  'the pinned sample of the key for hover looks like a real card under the mouse pointer',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openBoard(page)
    /** What a state paints on a card: the surface, the border and the outline. */
    const paintOf = async (card: Locator): Promise<string[]> =>
      card.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.borderTopStyle,
          style.outlineStyle,
          style.outlineWidth,
          style.outlineColor,
          style.opacity,
        ]
      })
    const outline = page.getByRole('button', { name: 'Write the outline' })

    // Act
    await page.mouse.move(5, 5)
    await outline.hover()
    const hover = await paintOf(outline)

    // Assert
    expect(await paintOf(page.locator('[data-sample="hover"]'))).toEqual(hover)
  },
)

test('each pinned sample of the key looks like a real card in the same state: rest, press, focus, locked, dragging and dropped', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  /** What a state paints on a card: the surface, the border and the outline. */
  const paintOf = async (card: Locator): Promise<string[]> =>
    card.evaluate((element) => {
      const style = getComputedStyle(element)
      return [
        style.backgroundColor,
        style.borderTopColor,
        style.borderTopStyle,
        style.outlineStyle,
        style.outlineWidth,
        style.outlineColor,
        style.opacity,
      ]
    })
  /** What a state paints apart from the focus ring: the surface, the border and the opacity. */
  const surfaceOf = (paint: string[]): string[] =>
    paint.filter((_, index) => index < 3 || index === 6)
  const sample = (name: string): Locator =>
    page.locator(`[data-sample="${name}"]`)
  const outline = page.getByRole('button', { name: 'Write the outline' })
  const palette = page.getByRole('button', { name: 'Pick the palette' })
  const locked = page.getByRole('button', { name: 'Wait for sign-off' })

  // Act
  await page.mouse.move(5, 5)
  const rest = await paintOf(palette)
  const outlineMiddle = await centerOf(outline)
  await page.mouse.move(outlineMiddle.x, outlineMiddle.y)
  await page.mouse.down()
  const press = await paintOf(outline)
  await page.mouse.up()
  await page.mouse.move(5, 5)
  await pressTab(page)
  const focus = await paintOf(page.locator('[data-card-id]:focus'))
  const lockedPaint = await paintOf(locked)
  const start = await centerOf(palette)
  const done = await centerOf(page.locator('[data-column-id="done"]'))
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(done.x, done.y, { steps: 8 })
  const dragging = await paintOf(palette)
  await page.mouse.up()
  const dropped = await paintOf(
    page.getByRole('button', { name: 'Pick the palette' }),
  )

  // Assert
  expect(await paintOf(sample('rest'))).toEqual(rest)
  expect(await paintOf(sample('press'))).toEqual(press)
  expect((await paintOf(sample('focus'))).slice(3, 6)).toEqual(
    focus.slice(3, 6),
  )
  expect(await paintOf(sample('disabled'))).toEqual(lockedPaint)
  // A card that is dragged or just dropped may also hold the focus ring, so its surface, border and dimming are compared
  expect(surfaceOf(await paintOf(sample('drag-in-progress')))).toEqual(
    surfaceOf(dragging),
  )
  expect(surfaceOf(await paintOf(sample('after-drop')))).toEqual(
    surfaceOf(dropped),
  )
})

test('no two samples of the key look alike: each state differs from the others in its surface, border, outline or opacity', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const paintOf = async (name: string): Promise<string> =>
    page
      .locator(`[data-sample="${name}"]`)
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.borderTopStyle,
          style.outlineStyle,
          style.opacity,
        ].join(' | ')
      })

  // Act
  const names = [
    'rest',
    'hover',
    'focus',
    'press',
    'disabled',
    'drag-in-progress',
    'after-drop',
    'drop-target',
    'empty-column',
  ]
  const paints = await Promise.all(names.map(paintOf))

  // Assert
  expect(new Set(paints).size).toBe(9)
})

test('a card and a column change colour with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const card = page.getByRole('button', { name: 'Pick the palette' })
  const durationOf = async (): Promise<string> =>
    card.evaluate((element) => getComputedStyle(element).transitionDuration)

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.15s')
  expect(withReducedMotion).toBe('0s')
})

// One test for each width the board has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, every card is a target at least 44 px tall, and the columns ${width < 768 ? 'scroll sideways inside the board' : 'all stand in view'}`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openBoard(page)

    // Act
    const layout = await page.evaluate(() => {
      const board = document.querySelector('[data-specimen-overlay]')
      const columns = Array.from(document.querySelectorAll('[data-column-id]'))
      const cards = Array.from(document.querySelectorAll('[data-card-id]'))
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        boardScrolls: board !== null && board.scrollWidth > board.clientWidth,
        columnsInView: columns.map(
          (column) => column.getBoundingClientRect().right <= innerWidth,
        ),
        shortestCard: Math.min(
          ...cards.map((card) => card.getBoundingClientRect().height),
        ),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.shortestCard).toBeGreaterThanOrEqual(44)
    expect(layout.boardScrolls).toBe(width < 768)
    expect(layout.columnsInView).toEqual(
      width < 768 ? [true, false, false] : [true, true, true],
    )
  })
}

// One test for each width the columns stand side by side at
for (const { width, height } of [
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the three columns are one height, with their bottom edges on one line, at rest and after a card moves`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openBoard(page)
    const heightsOfColumns = async (): Promise<number[]> =>
      page
        .locator('[data-column-id]')
        .evaluateAll((columns) =>
          columns.map((column) => column.getBoundingClientRect().height),
        )
    const bottomsOfColumns = async (): Promise<number[]> =>
      page
        .locator('[data-column-id]')
        .evaluateAll((columns) =>
          columns.map((column) => column.getBoundingClientRect().bottom),
        )

    // Act
    const heightsAtRest = await heightsOfColumns()
    const bottomsAtRest = await bottomsOfColumns()
    // Moving the last card of the first column to the empty one leaves two and two and one: the tallest changes
    await page.getByRole('button', { name: 'Draft the checklist' }).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    const heightsAfterMove = await heightsOfColumns()
    const bottomsAfterMove = await bottomsOfColumns()

    // Assert
    expect(heightsAtRest).toEqual([250, 250, 250])
    expect(bottomsAtRest[1]).toBe(bottomsAtRest[0])
    expect(bottomsAtRest[2]).toBe(bottomsAtRest[0])
    expect(heightsAfterMove).toEqual([224, 224, 224])
    expect(bottomsAfterMove[1]).toBe(bottomsAfterMove[0])
    expect(bottomsAfterMove[2]).toBe(bottomsAfterMove[0])
  })
}

/**
 * Reads the State panel and the first column, as the reader sees them: the room that the panel leaves empty under the
 * last line of its words (beyond its own padding), and where the first column starts.
 *
 * @param page - The board page.
 * @returns The two numbers, in the page's pixels.
 * @throws When the panel or a column is missing.
 */
async function readStatePanel(
  page: Page,
): Promise<{ emptyUnderWords: number; columnTop: number }> {
  return page.evaluate(() => {
    const panel = document
      .querySelector('[data-board-phase]')
      ?.closest('p')?.parentElement
    const status = document.querySelector('[role="status"]')
    const column = document.querySelector('[data-column-id]')
    // A page without the panel or a column has nothing to read
    if (!panel || !status || !column) {
      throw new Error('The State panel or a column is missing.')
    }
    const style = getComputedStyle(panel)
    return {
      emptyUnderWords:
        panel.getBoundingClientRect().bottom -
        Number.parseFloat(style.paddingBottom) -
        Number.parseFloat(style.borderBottomWidth) -
        status.getBoundingClientRect().bottom,
      columnTop: column.getBoundingClientRect().top,
    }
  })
}

// One test for each width the status panel has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px no part of the State panel is empty, at rest and with the longest sentence the board says (a card picked up), and that sentence moves the columns by 0 px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openBoard(page)
    const atRest = await readStatePanel(page)

    // Act
    await page.getByRole('button', { name: 'Draft the checklist' }).focus()
    await page.keyboard.press('Space')
    await expect(page.getByRole('status')).toContainText(
      'Picked up Draft the checklist, position 3 of 3 in To do.',
    )
    const withLongestSentence = await readStatePanel(page)

    // Assert
    expect(atRest.emptyUnderWords).toBeCloseTo(0, 1)
    expect(withLongestSentence.emptyUnderWords).toBeCloseTo(0, 1)
    expect(withLongestSentence.columnTop - atRest.columnTop).toBe(0)
  })
}

test('the columns have concentric corners: the column is 21 px round (8 px of a card, 12 px of padding and 1 px of border), and so is the sample of a column on the key', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)

  // Act
  const radii = await page.evaluate(() => {
    const radiusOf = (selector: string): string => {
      const element = document.querySelector(selector)
      // A missing part has no radius to read
      if (!element) {
        throw new Error(`${selector} is missing.`)
      }
      return getComputedStyle(element).borderTopLeftRadius
    }
    const column = document.querySelector('[data-column-id="todo"]')
    const style = column ? getComputedStyle(column) : null
    return {
      column: radiusOf('[data-column-id="todo"]'),
      card: radiusOf('[data-column-id="todo"] [data-card-id]'),
      emptySlot: radiusOf('[data-empty-column]'),
      sampleColumn: radiusOf('[data-sample="drop-target"]'),
      sampleCard: radiusOf('[data-sample="drop-target-card"]'),
      inset:
        Number.parseFloat(style?.paddingTop ?? '0') +
        Number.parseFloat(style?.borderTopWidth ?? '0'),
    }
  })

  // Assert
  expect(radii).toEqual({
    column: '21px',
    card: '8px',
    emptySlot: '8px',
    sampleColumn: '21px',
    sampleCard: '8px',
    inset: 13,
  })
})

test('the board page has no accessibility violations that axe finds, with a card in hand by keyboard', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  await page.getByRole('button', { name: 'Pick the palette' }).focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the board page has no accessibility violations that axe finds, in the middle of a mouse drag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openBoard(page)
  const palette = await centerOf(
    page.getByRole('button', { name: 'Pick the palette' }),
  )
  const done = await centerOf(page.locator('[data-column-id="done"]'))
  await page.mouse.move(palette.x, palette.y)
  await page.mouse.down()
  await page.mouse.move(done.x, done.y, { steps: 8 })
  await expect(page.locator('[data-ghost]')).toBeVisible()

  // Act
  const results = await axeResultsOf(page)
  await page.mouse.up()

  // Assert
  expect(results.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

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
    'a finger drags a card by its grip into the next column, which shows at the edge of a phone',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await finger(page)
      const grip = await centerOf(
        page
          .getByRole('button', { name: 'Pick the palette' })
          .locator('[data-grip]'),
      )
      const layoutCard = await page
        .getByRole('button', { name: 'Sketch the layout' })
        .boundingBox()
      const intoNextColumn = {
        x: 372,
        y: (layoutCard?.y ?? 0) + (layoutCard?.height ?? 0) / 2 + 10,
      }

      // Act
      await touch.down(grip.x, grip.y)
      // The finger travels in ten small steps, as a hand does
      for (let step = 1; step <= 10; step += 1) {
        await touch.move(
          grip.x + ((intoNextColumn.x - grip.x) * step) / 10,
          grip.y + ((intoNextColumn.y - grip.y) * step) / 10,
        )
      }
      await expect(page.locator('[data-ghost]')).toBeVisible()
      await expect(page.getByRole('status')).toHaveText(
        'Drop target: In progress, position 2.',
      )
      await touch.up()

      // Assert
      expect(await boardOrder(page)).toEqual({
        todo: ['outline', 'checklist'],
        doing: ['layout', 'palette', 'review'],
        done: [],
      })
      await expect(page.getByRole('status')).toHaveText(
        'Dropped Pick the palette at position 2 of 3 in In progress.',
      )
    },
  )

  test(
    'a finger held at the edge scrolls the board by itself until the column beyond it is under the finger, and drops the card there',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await finger(page)
      const board = page.locator('[data-specimen-overlay]')
      const grip = await centerOf(
        page
          .getByRole('button', { name: 'Pick the palette' })
          .locator('[data-grip]'),
      )
      await touch.down(grip.x, grip.y)
      // The finger travels to the right edge in six steps
      for (let step = 1; step <= 6; step += 1) {
        await touch.move(grip.x + ((386 - grip.x) * step) / 6, grip.y)
      }

      // Act
      // The board keeps scrolling while the finger rests at the edge, until the last column is wholly in view
      await expect
        .poll(async () =>
          board.evaluate(
            (element) =>
              element.scrollLeft >=
              element.scrollWidth - element.clientWidth - 1,
          ),
        )
        .toBe(true)
      const done = await centerOf(page.locator('[data-column-id="done"]'))
      await touch.move(done.x, done.y)
      await touch.up()

      // Assert
      await expect(page.getByRole('status')).toHaveText(
        'Dropped Pick the palette at position 1 of 1 in Done.',
      )
      expect(await boardOrder(page)).toEqual({
        todo: ['outline', 'checklist'],
        doing: ['layout', 'review'],
        done: ['palette'],
      })
    },
  )

  test(
    'a finger that starts on the body of a card scrolls the board and drags nothing, while the grip alone takes the finger',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openBoard(page)
      const touch = await finger(page)
      const board = page.locator('[data-specimen-overlay]')
      const palette = page.getByRole('button', { name: 'Pick the palette' })
      const body = await palette.boundingBox()
      const bodyPoint = { x: (body?.x ?? 0) + 200, y: (body?.y ?? 0) + 28 }
      const gripWidth = await palette
        .locator('[data-grip]')
        .evaluate((element) => element.getBoundingClientRect().width)
      const gripTouchAction = await palette
        .locator('[data-grip]')
        .evaluate((element) => getComputedStyle(element).touchAction)

      // Act
      await touch.down(bodyPoint.x, bodyPoint.y)
      // The finger sweeps to the left in twelve steps along the card
      for (let step = 1; step <= 12; step += 1) {
        await touch.move(bodyPoint.x - step * 14, bodyPoint.y)
      }
      await touch.up()

      // Assert
      expect(await boardOrder(page)).toEqual(START_ORDER)
      await expect(page.locator('[data-ghost]')).toHaveCount(0)
      await expect
        .poll(async () => board.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(50)
      expect(gripTouchAction).toBe('none')
      expect(gripWidth).toBeGreaterThanOrEqual(44)
    },
  )
})
