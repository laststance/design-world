import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { pageHasAnswered } from './page-clock.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'
import { touchPointers } from './touch-gesture.ts'

/** The page of the node graph specimen, which the tests open on its own. */
const GRAPH_PAGE = '/specimens/node-graph--canvas'

/** The page of the entry, whose stage frames the specimen. */
const ENTRY_PAGE = '/atlas/components/node-graph'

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
 * Opens the graph and waits until its island has run.
 *
 * @param page - The page.
 */
async function openGraph(page: Page): Promise<void> {
  await page.goto(GRAPH_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds a port's button by its node and its port: `tone-2:out`.
 *
 * @param page - The page.
 * @param key - The node's id, a colon and the port's id.
 * @returns The button.
 */
function portOf(page: Page, key: string): Locator {
  return page.locator(`[data-port="${key}"]`)
}

/**
 * Finds a node's title button by the node's id.
 *
 * @param page - The page.
 * @param nodeId - The node's id.
 * @returns The button.
 */
function titleOf(page: Page, nodeId: string): Locator {
  return page.locator(`[data-node-handle="${nodeId}"]`)
}

/**
 * Reads where each node stands, from the page: the left and top of its box on the canvas.
 *
 * @param page - The page.
 * @returns The node's place by its id.
 */
async function nodePlaces(
  page: Page,
): Promise<Record<string, { x: number; y: number }>> {
  return page.locator('[data-node-id]').evaluateAll((nodes) =>
    Object.fromEntries(
      nodes.map((node) => [
        node.getAttribute('data-node-id') ?? '',
        {
          x: Number.parseFloat(
            node instanceof HTMLElement ? node.style.left : '0',
          ),
          y: Number.parseFloat(
            node instanceof HTMLElement ? node.style.top : '0',
          ),
        },
      ]),
    ),
  )
}

/**
 * Reads the lines of the graph, from the page: each line's handle by the line's id, with its name.
 *
 * @param page - The page.
 * @returns The ids of the lines, in the order they stand.
 */
async function lineIds(page: Page): Promise<string[]> {
  return page
    .locator('[data-line-handle]')
    .evaluateAll((handles) =>
      handles.map((handle) => handle.getAttribute('data-line-handle') ?? ''),
    )
}

/**
 * Reads where a line starts and ends on the canvas: the first and the last point of its curve.
 *
 * @param page - The page.
 * @param lineId - The line's id.
 * @returns The two ends of the curve in the canvas's pixels.
 */
async function lineEnds(
  page: Page,
  lineId: string,
): Promise<{ start: { x: number; y: number }; end: { x: number; y: number } }> {
  const path = await page
    .locator(`path[data-line-id="${lineId}"]`)
    .getAttribute('d')
  const numbers = (path ?? '').match(/-?\d+(?:\.\d+)?/gu)?.map(Number) ?? []
  return {
    start: { x: numbers[0] ?? NaN, y: numbers[1] ?? NaN },
    end: { x: numbers.at(-2) ?? NaN, y: numbers.at(-1) ?? NaN },
  }
}

/**
 * Reads the sentence the live region says.
 *
 * @param page - The page.
 * @returns The locator of the status.
 */
function statusOf(page: Page): Locator {
  return page.getByRole('status')
}

/**
 * Reads the name of the graph's state from the page.
 *
 * @param page - The page.
 * @returns The locator of the state's name.
 */
function phaseOf(page: Page): Locator {
  return page.locator('[data-graph-phase]')
}

/**
 * Draws a line with the mouse: down on one port, a move in small steps to another, and up. It stops before the
 * release when `holdAtEnd` is set, so that a test reads the states on the way, and it ends once the page has answered
 * the last move or the release: the red of #1053 read the status right after a call of it with the button held.
 *
 * @param page - The page.
 * @param from - The port the line starts at.
 * @param to - The port it ends at.
 * @param holdAtEnd - Whether to leave the button down.
 */
async function dragLine(
  page: Page,
  from: Locator,
  to: Locator,
  holdAtEnd = false,
): Promise<void> {
  const start = await centerOf(from)
  const end = await centerOf(to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 12 })
  // The button stays down for a test that reads the states on the way
  if (!holdAtEnd) {
    await page.mouse.up()
  }
  // A caller's read waits for the page's answer to the last move: the phase and the status it draws (#1081)
  await pageHasAnswered(page)
}

test('a mouse drags a node by its title, the node is selected while it moves, and the lines joined to it follow it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const title = titleOf(page, 'mix-1')
  const start = await centerOf(title)
  const firstLineBefore = await lineEnds(page, 'line-1')

  // Act
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 40, start.y + 30, { steps: 10 })
  // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself): the reads
  // wait for the page's answer to the last move, the node at its new place, which the same render writes (#881, #1051)
  await expect
    .poll(async () => (await nodePlaces(page))['mix-1'])
    .toEqual({ x: 292, y: 114 })
  const phaseWhileDragging = await phaseOf(page).textContent()
  const nodeStatus = await page
    .locator('[data-node-id="mix-1"]')
    .getAttribute('data-status')
  const firstLineWhileDragging = await lineEnds(page, 'line-1')
  const secondLineWhileDragging = await lineEnds(page, 'line-2')
  await page.mouse.up()

  // Assert
  expect(phaseWhileDragging).toBe('Dragging a node')
  expect(nodeStatus).toBe('moving')
  expect(firstLineBefore).toEqual({
    start: { x: 158, y: 90 },
    end: { x: 252, y: 150 },
  })
  expect(firstLineWhileDragging).toEqual({
    start: { x: 158, y: 90 },
    end: { x: 292, y: 180 },
  })
  expect(secondLineWhileDragging).toEqual({
    start: { x: 428, y: 268 },
    end: { x: 482, y: 238 },
  })
  expect((await nodePlaces(page))['mix-1']).toEqual({ x: 292, y: 114 })
  expect(await lineEnds(page, 'line-1')).toEqual(firstLineWhileDragging)
  await expect(statusOf(page)).toHaveText('Moved Mix 1 to x 292, y 114.')
  await expect(phaseOf(page)).toHaveText('Selected')
  await expect(title).toBeFocused()
  await expect(title).toHaveAttribute('aria-pressed', 'true')
})

test('a node dragged past the top left of the canvas stops at its edge, with its ports still on the canvas', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const start = await centerOf(titleOf(page, 'tone-1'))

  // Act
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x - 60, start.y - 60, { steps: 8 })
  await page.mouse.up()

  // Assert
  expect((await nodePlaces(page))['tone-1']).toEqual({ x: 22, y: 0 })
  await expect(statusOf(page)).toHaveText('Moved Tone 1 to x 22, y 0.')
})

test('Escape during a mouse drag of a node puts it back where it was taken from and ends the drag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const start = await centerOf(titleOf(page, 'tone-2'))
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 120, start.y + 40, { steps: 8 })
  // The read waits for the page's answer to the last move, which React writes in a task of its own (#881, #1051)
  await expect
    .poll(async () => (await nodePlaces(page))['tone-2'])
    .toEqual({ x: 142, y: 208 })

  // Act
  await page.keyboard.press('Escape')
  await page.mouse.up()

  // Assert
  expect((await nodePlaces(page))['tone-2']).toEqual({ x: 22, y: 168 })
  await expect(statusOf(page)).toHaveText(
    'Cancelled. Tone 2 is back at x 22, y 168.',
  )
  await expect(phaseOf(page)).toHaveText('Selected')
  await expect(page.locator('[data-node-id="tone-2"]')).toHaveAttribute(
    'data-status',
    'selected',
  )
})

test('a press on a node’s title that moves less than a few pixels is a click: the node is selected and does not move', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const title = titleOf(page, 'tone-2')

  // Act
  await title.click()

  // Assert
  expect((await nodePlaces(page))['tone-2']).toEqual({ x: 22, y: 168 })
  await expect(statusOf(page)).toHaveText('Selected Tone 2.')
  await expect(title).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Rename' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Delete' })).toBeEnabled()
})

test('a mouse drags from an output port to a free input port, shows the target while it is over it, and joins the two with a line', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  await dragLine(
    page,
    portOf(page, 'tone-2:out'),
    portOf(page, 'mix-1:b'),
    true,
  )
  // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself): the reads
  // wait for the page's answer to the last move, the status line that the same render writes (#881, #1051)
  await expect(statusOf(page)).toHaveText(
    'Drop target: Mix 1 input B. Release to join.',
  )
  const phaseWhileOver = await phaseOf(page).textContent()
  const wordWhileOver = await page
    .locator('[data-port="mix-1:b"] [data-port-dot]')
    .getAttribute('data-port-dot')
  const rubberLines = await page.locator('[data-rubber-line]').count()
  await page.mouse.up()

  // Assert
  expect(phaseWhileOver).toBe('Valid drop target')
  expect(wordWhileOver).toBe('target')
  expect(rubberLines).toBe(1)
  expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
  await expect(statusOf(page)).toHaveText(
    'Joined Tone 2 output to Mix 1 input B.',
  )
  await expect(phaseOf(page)).toHaveText('Connected')
  await expect(page.locator('[data-rubber-line]')).toHaveCount(0)
  await expect(
    page.getByRole('button', {
      name: 'Line from Tone 2 output to Mix 1 input B',
    }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(portOf(page, 'mix-1:b')).toHaveAccessibleName(
    'Mix 1 input B, 1 line',
  )
})

test('over an input that already has a line the target is refused with the reason, and letting go draws nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  await dragLine(
    page,
    portOf(page, 'tone-2:out'),
    portOf(page, 'mix-1:a'),
    true,
  )
  // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself): the reads
  // wait for the page's answer to the last move, the status line that the same render writes; a loaded WebKit read
  // "Drawing a line" from a move before it (#881, #1051)
  await expect(statusOf(page)).toHaveText(
    'Refused: Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  const phaseWhileOver = await phaseOf(page).textContent()
  const wordWhileOver = await portOf(page, 'mix-1:a')
    .locator('xpath=..')
    .locator('[data-port-word]')
    .textContent()
  await page.mouse.up()

  // Assert
  expect(phaseWhileOver).toBe('Refused drop target')
  expect(wordWhileOver).toBe('Refused')
  expect(await lineIds(page)).toEqual(['line-1', 'line-2'])
  await expect(statusOf(page)).toHaveText(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
})

test('a line dropped on another output, on its own port or on the empty canvas is refused, each with its own reason, and no line is added', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const tone2 = portOf(page, 'tone-2:out')

  // Act
  await dragLine(page, tone2, portOf(page, 'tone-1:out'))
  const onOutput = await statusOf(page).textContent()
  await dragLine(page, tone2, portOf(page, 'mix-1:out'))
  const onMixOutput = await statusOf(page).textContent()
  const start = await centerOf(tone2)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 4 })
  await page.mouse.move(start.x + 1, start.y + 1, { steps: 2 })
  await page.mouse.up()
  const onItself = await statusOf(page).textContent()
  const canvas = await page.locator('[data-canvas]').boundingBox()
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move((canvas?.x ?? 0) + 560, (canvas?.y ?? 0) + 360, {
    steps: 10,
  })
  await page.mouse.up()
  const onNothing = await statusOf(page).textContent()

  // Assert
  expect(onOutput).toBe(
    'Refused. Tone 2 output and Tone 1 output are both outputs. A line joins an output to an input.',
  )
  expect(onMixOutput).toBe(
    'Refused. Tone 2 output and Mix 1 output are both outputs. A line joins an output to an input.',
  )
  expect(onItself).toBe(
    'Refused. Tone 2 output cannot join itself. A line runs between two ports.',
  )
  expect(onNothing).toBe('Dropped on the empty canvas. No line was drawn.')
  expect(await lineIds(page)).toEqual(['line-1', 'line-2'])
})

test('a line that would close a loop is refused: a second mixer fed by the first cannot feed the first back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'tone-2').click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Add Mix' }).click()
  await dragLine(page, portOf(page, 'mix-1:out'), portOf(page, 'node-1:a'))
  await expect(statusOf(page)).toHaveText(
    'Joined Mix 1 output to Mix 2 input A.',
  )

  // Act
  await dragLine(page, portOf(page, 'node-1:out'), portOf(page, 'mix-1:b'))

  // Assert
  await expect(statusOf(page)).toHaveText(
    'Refused. Mix 2 output to Mix 1 input B would make a loop: Mix 1 already feeds Mix 2.',
  )
  expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
})

test('selecting a line by its handle and deleting it removes only that line and frees its input for another line', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const handle = page.getByRole('button', {
    name: 'Line from Tone 1 output to Mix 1 input A',
  })

  // Act
  await handle.click()
  const selectedWords = await statusOf(page).textContent()
  await page.getByRole('button', { name: 'Delete' }).click()
  const afterDelete = await lineIds(page)
  await dragLine(page, portOf(page, 'tone-2:out'), portOf(page, 'mix-1:a'))

  // Assert
  expect(selectedWords).toBe(
    'Selected the line from Tone 1 output to Mix 1 input A.',
  )
  expect(afterDelete).toEqual(['line-2'])
  expect(await lineIds(page)).toEqual(['line-2', 'line-3'])
  await expect(statusOf(page)).toHaveText(
    'Joined Tone 2 output to Mix 1 input A.',
  )
})

test('a press on the bare canvas takes the selection off', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'tone-2').click()
  await expect(phaseOf(page)).toHaveText('Selected')

  // Act
  await page.locator('[data-canvas]').click({ position: { x: 560, y: 360 } })

  // Assert
  await expect(phaseOf(page)).toHaveText('Idle')
  await expect(statusOf(page)).toHaveText('Selection cleared.')
  await expect(page.getByRole('button', { name: 'Delete' })).toBeDisabled()
})

test('the keyboard moves a node with the arrows, 48 px with Shift, selects it with Space, and says where it stands', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const title = titleOf(page, 'tone-1')
  await title.focus()

  // Act
  await page.keyboard.press('ArrowRight')
  const afterRight = (await nodePlaces(page))['tone-1']
  await page.keyboard.press('Shift+ArrowDown')
  const afterShiftDown = (await nodePlaces(page))['tone-1']
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  const afterBack = (await nodePlaces(page))['tone-1']
  await page.keyboard.press('Space')

  // Assert
  expect(afterRight).toEqual({ x: 38, y: 24 })
  expect(afterShiftDown).toEqual({ x: 38, y: 72 })
  expect(afterBack).toEqual({ x: 22, y: 56 })
  await expect(title).toBeFocused()
  await expect(statusOf(page)).toHaveText('Selection cleared.')
  await page.keyboard.press('Space')
  await expect(statusOf(page)).toHaveText('Selected Tone 1.')
  expect(await lineEnds(page, 'line-1')).toEqual({
    start: { x: 158, y: 122 },
    end: { x: 252, y: 150 },
  })
})

test('a node pushed against the edge of the canvas by the arrows stays there and says it is at the edge', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'speaker-1').focus()

  // Act
  await page.keyboard.press('ArrowRight')

  // Assert
  expect((await nodePlaces(page))['speaker-1']).toEqual({ x: 482, y: 172 })
  await expect(statusOf(page)).toHaveText(
    'Speaker 1 is at the right edge of the canvas.',
  )
})

test('Enter renames a node in a field with its name selected, Enter keeps the new name, and the focus goes back to the node', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'mix-1').focus()

  // Act
  await page.keyboard.press('Enter')
  const field = page.getByRole('textbox', { name: 'Name of Mix 1' })
  const phaseWhileRenaming = await phaseOf(page).textContent()
  await expect(field).toBeFocused()
  await page.keyboard.type('Blend')
  await page.keyboard.press('Enter')

  // Assert
  expect(phaseWhileRenaming).toBe('Renaming')
  await expect(field).toHaveCount(0)
  await expect(statusOf(page)).toHaveText('Renamed Mix 1 to Blend.')
  await expect(
    page.getByRole('button', { name: 'Blend Selected' }),
  ).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'Blend input A, 1 line' }),
  ).toBeVisible()
})

test('Escape in the name field keeps the old name, and a name another node has, or none, is refused with its reason and keeps the field open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'mix-1').click()
  await page.getByRole('button', { name: 'Rename' }).click()
  const field = page.getByRole('textbox', { name: 'Name of Mix 1' })

  // Act
  await field.fill('tone 1')
  await page.keyboard.press('Enter')
  const duplicate = await statusOf(page).textContent()
  await field.fill('   ')
  await page.keyboard.press('Enter')
  const empty = await statusOf(page).textContent()
  const stillOpen = await field.count()
  await page.keyboard.press('Escape')

  // Assert
  expect(duplicate).toBe('Refused. Another node is already called tone 1.')
  expect(empty).toBe('Refused. A node needs a name.')
  expect(stillOpen).toBe(1)
  await expect(field).toHaveCount(0)
  await expect(statusOf(page)).toHaveText('Cancelled. Mix 1 keeps its name.')
  await expect(
    page.getByRole('button', { name: 'Mix 1 Selected' }),
  ).toBeFocused()
})

test('Delete removes the node with the focus and its lines, says how many went, and moves the focus to the next node', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await titleOf(page, 'mix-1').focus()

  // Act
  await page.keyboard.press('Delete')

  // Assert
  await expect(statusOf(page)).toHaveText('Deleted Mix 1 and its 2 lines.')
  expect(await lineIds(page)).toEqual([])
  await expect(page.locator('[data-node-id]')).toHaveCount(3)
  await expect(titleOf(page, 'speaker-1')).toBeFocused()
  await expect(page.locator('[data-port="speaker-1:in"]')).toHaveAccessibleName(
    'Speaker 1 input, no line',
  )
})

test('the keyboard draws a line: Enter on a port starts it, Tab reaches the other ports, a refusal says why and keeps the line open, and Enter on a free input joins', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  await portOf(page, 'tone-2:out').focus()

  // Act
  await page.keyboard.press('Enter')
  const phaseAfterStart = await phaseOf(page).textContent()
  const nameWhileDrawing = await portOf(page, 'mix-1:b').getAttribute(
    'aria-label',
  )
  await pressTab(page)
  await expect(titleOf(page, 'mix-1')).toBeFocused()
  await pressTab(page)
  await expect(portOf(page, 'mix-1:a')).toBeFocused()
  await page.keyboard.press('Enter')
  const refusal = await statusOf(page).textContent()
  const phaseAfterRefusal = await phaseOf(page).textContent()
  await pressTab(page)
  await expect(portOf(page, 'mix-1:b')).toBeFocused()
  const phaseOnFreeInput = await phaseOf(page).textContent()
  await page.keyboard.press('Enter')

  // Assert
  expect(phaseAfterStart).toBe('Drawing a line')
  expect(nameWhileDrawing).toBe('Mix 1 input B, can join')
  expect(refusal).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(phaseAfterRefusal).toBe('Refused drop target')
  expect(phaseOnFreeInput).toBe('Valid drop target')
  expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
  await expect(statusOf(page)).toHaveText(
    'Joined Tone 2 output to Mix 1 input B.',
  )
  await expect(portOf(page, 'mix-1:b')).toBeFocused()
})

test('Enter on the port a line started at again is refused as a port joined to itself, and Escape calls the line off', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const port = portOf(page, 'tone-2:out')
  await port.focus()
  await page.keyboard.press('Enter')

  // Act
  await page.keyboard.press('Enter')
  const refusal = await statusOf(page).textContent()
  await page.keyboard.press('Escape')

  // Assert
  expect(refusal).toBe(
    'Refused. Tone 2 output cannot join itself. A line runs between two ports.',
  )
  await expect(statusOf(page)).toHaveText('Cancelled. No line was drawn.')
  await expect(phaseOf(page)).toHaveText('Idle')
  expect(await lineIds(page)).toEqual(['line-1', 'line-2'])
})

test('the keyboard selects a line by its handle and Delete removes it, with the focus going to the node it came from', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const handle = page.getByRole('button', {
    name: 'Line from Mix 1 output to Speaker 1 input',
  })
  await handle.focus()

  // Act
  await page.keyboard.press('Space')
  const pressedAfterSpace = await handle.getAttribute('aria-pressed')
  await page.keyboard.press('Delete')

  // Assert
  expect(pressedAfterSpace).toBe('true')
  expect(await lineIds(page)).toEqual(['line-1'])
  await expect(statusOf(page)).toHaveText(
    'Deleted the line from Mix 1 output to Speaker 1 input.',
  )
  await expect(titleOf(page, 'mix-1')).toBeFocused()
})

test('the Add buttons put a node of each kind on a free place, select it and give it the focus, and Delete empties the graph into the empty state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  await page.getByRole('button', { name: 'Add Tone' }).click()
  const addedTone = (await nodePlaces(page))['node-1']
  await expect(titleOf(page, 'node-1')).toBeFocused()
  await expect(statusOf(page)).toHaveText('Added Tone 3 at x 22, y 272.')
  await page.getByRole('button', { name: 'Delete' }).click()
  const remaining = ['tone-1', 'tone-2', 'mix-1', 'speaker-1']
  // Each node that is left is selected and deleted in turn
  for (const nodeId of remaining) {
    await titleOf(page, nodeId).click()
    await page.getByRole('button', { name: 'Delete' }).click()
  }

  // Assert
  expect(addedTone).toEqual({ x: 22, y: 272 })
  await expect(page.locator('[data-node-id]')).toHaveCount(0)
  await expect(phaseOf(page)).toHaveText('Empty graph')
  await expect(page.locator('[data-empty-graph]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add Tone' })).toBeFocused()
})

test('when the canvas has no free place left an Add button says so and adds nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const add = page.getByRole('button', { name: 'Add Tone' })

  // Act
  // Four tones fit beside the sample graph, and the fifth press finds no room
  for (let press = 0; press < 5; press += 1) {
    await add.click()
  }

  // Assert
  await expect(page.locator('[data-node-id]')).toHaveCount(8)
  await expect(statusOf(page)).toHaveText(
    'There is no free place for another node. Delete one or move one first.',
  )
})

test('while a line waits for its second port the other ports say Can join or Cannot join in words, and a refused port says why in its name', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  await portOf(page, 'tone-2:out').click()
  const words = await page
    .locator('[data-port-word]')
    .evaluateAll((elements) =>
      elements.map((element) => element.textContent ?? ''),
    )
  const nameOfTakenInput = await portOf(page, 'mix-1:a').getAttribute(
    'aria-label',
  )
  const nameOfOutput = await portOf(page, 'mix-1:out').getAttribute(
    'aria-label',
  )

  // Assert
  expect(words).toEqual([
    'Cannot join',
    'Start',
    'Cannot join',
    'Can join',
    'Cannot join',
    'Cannot join',
  ])
  expect(nameOfTakenInput).toBe(
    'Mix 1 input A, cannot join: already has a line',
  )
  expect(nameOfOutput).toBe('Mix 1 output, cannot join: same kind of port')
  await expect(statusOf(page)).toHaveText(
    'Line started at Tone 2 output. Choose another port with Enter, a click or a tap, or press Escape to cancel.',
  )
})

test('a click on one port and a click on another joins them, which is the way a line is drawn where a drag is hard', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  await portOf(page, 'mix-1:b').click()
  await portOf(page, 'tone-2:out').click()

  // Assert
  expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
  await expect(statusOf(page)).toHaveText(
    'Joined Tone 2 output to Mix 1 input B.',
  )
})

test('every button of the graph has a name a screen reader reads: each node, each port with how it stands, each line by its two ends', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  const canvas = page.locator('[data-canvas]')

  // Assert
  await expect(canvas).toMatchAriaSnapshot(`
    - button "Tone 1 Source"
    - button "Tone 1 output, 1 line"
    - button "Tone 2 Source"
    - button "Tone 2 output, no line"
    - button "Mix 1 Mixer"
    - button "Mix 1 input A, 1 line"
    - button "Mix 1 input B, no line"
    - button "Mix 1 output, 1 line"
    - button "Speaker 1 Output"
    - button "Speaker 1 input, 1 line"
    - button "Line from Tone 1 output to Mix 1 input A"
    - button "Line from Mix 1 output to Speaker 1 input"
  `)
  await expect(canvas.getByRole('button')).toHaveCount(12)
})

test('the graph page loads the script of its own specimen and of no other specimen', async ({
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
  await openGraph(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns|DropAndPaste)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/Canvas\.[\w-]+\.js$/u.test(path))).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the graph names all twelve states under it, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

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
  await expect(page.getByRole('heading', { name: 'Hover' })).toBeVisible()
})

test('the status line names the state the graph is in with the key’s own words as a reader works it: Idle, Selected, Dragging a node, Valid drop target and Connected', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const seen: string[] = [(await phaseOf(page).textContent()) ?? '']

  // Act
  await titleOf(page, 'tone-2').click()
  seen.push((await phaseOf(page).textContent()) ?? '')
  const start = await centerOf(titleOf(page, 'tone-2'))
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 20, start.y + 20, { steps: 4 })
  // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself): each read
  // after a move waits for the page's answer to it (#881, #1051)
  await expect(phaseOf(page)).toHaveText('Dragging a node')
  seen.push((await phaseOf(page).textContent()) ?? '')
  await page.mouse.up()
  await dragLine(
    page,
    portOf(page, 'tone-2:out'),
    portOf(page, 'mix-1:b'),
    true,
  )
  await expect(statusOf(page)).toHaveText(
    'Drop target: Mix 1 input B. Release to join.',
  )
  seen.push((await phaseOf(page).textContent()) ?? '')
  await page.mouse.up()
  seen.push((await phaseOf(page).textContent()) ?? '')

  // Assert
  expect(seen).toEqual([
    'Idle',
    'Selected',
    'Dragging a node',
    'Valid drop target',
    'Connected',
  ])
})

test(
  'each pinned sample of the key looks like the real thing in the same state: a node at rest, under a pointer, pressed, selected and dragged, and a port that is the target and one that is refused',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGraph(page)
    /** What a state paints on a box: the surface, the shadow ring, the outline and the dimming. */
    const paintOf = async (box: Locator): Promise<string[]> =>
      box.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.boxShadow,
          style.outlineStyle,
          style.outlineWidth,
          style.outlineColor,
          style.opacity,
        ]
      })
    /** What a port's dot paints: its surface, its border and its ring. */
    const dotPaintOf = async (dot: Locator): Promise<string[]> =>
      dot.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.borderTopStyle,
          style.boxShadow,
        ]
      })
    const sample = (name: string): Locator =>
      page.locator(`[data-sample="${name}"]`)
    const header = (name: string): Locator =>
      page.locator(`[data-sample-header="${name}"]`)
    const realNode = page.locator('[data-node-id="mix-1"]')
    const realTitle = titleOf(page, 'mix-1')

    // Act
    await page.mouse.move(5, 5)
    const restNode = await paintOf(realNode)
    const restTitle = await paintOf(realTitle)
    await realTitle.hover()
    const hoverTitle = await paintOf(realTitle)
    await page.mouse.down()
    const pressTitle = await paintOf(realTitle)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    const selectedNode = await paintOf(realNode)
    const start = await centerOf(realTitle)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + 30, start.y + 10, { steps: 4 })
    // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself): the
    // paint of a state that a move brings is read once the page has that state (#881, #1051)
    await expect(realNode).toHaveAttribute('data-status', 'moving')
    const draggedNode = await paintOf(realNode)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await dragLine(
      page,
      portOf(page, 'tone-2:out'),
      portOf(page, 'mix-1:b'),
      true,
    )
    await expect(
      page.locator('[data-port="mix-1:b"] [data-port-dot]'),
    ).toHaveAttribute('data-port-dot', 'target')
    const targetDot = await dotPaintOf(
      page.locator('[data-port="mix-1:b"] [data-port-dot]'),
    )
    const startDot = await dotPaintOf(
      page.locator('[data-port="tone-2:out"] [data-port-dot]'),
    )
    await page.mouse.move(
      (await centerOf(portOf(page, 'mix-1:a'))).x,
      (await centerOf(portOf(page, 'mix-1:a'))).y,
      { steps: 6 },
    )
    await expect(
      page.locator('[data-port="mix-1:a"] [data-port-dot]'),
    ).toHaveAttribute('data-port-dot', 'refused')
    const refusedDot = await dotPaintOf(
      page.locator('[data-port="mix-1:a"] [data-port-dot]'),
    )
    await page.mouse.up()

    // Assert
    expect(await paintOf(sample('idle'))).toEqual(restNode)
    expect(await paintOf(header('idle'))).toEqual(restTitle)
    expect(await paintOf(header('hover'))).toEqual(hoverTitle)
    expect(await paintOf(header('press'))).toEqual(pressTitle)
    expect(await paintOf(sample('selected'))).toEqual(selectedNode)
    expect(await paintOf(sample('dragging-a-node'))).toEqual(draggedNode)
    expect(
      await dotPaintOf(sample('valid-drop-target').locator('[data-port-dot]')),
    ).toEqual(targetDot)
    expect(
      await dotPaintOf(
        sample('refused-drop-target').locator('[data-port-dot]'),
      ),
    ).toEqual(refusedDot)
    expect(
      await dotPaintOf(sample('drawing-a-line').locator('[data-port-dot]')),
    ).toEqual(startDot)
  },
)

test('no two states of the key look alike: each differs from the others in its words or its paint', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)

  // Act
  const looks = await page.locator('[data-sample]').evaluateAll((samples) =>
    samples.map((sample) => {
      const style = getComputedStyle(sample)
      const inner = sample.querySelector(
        '[data-sample-header], [data-port-dot]',
      )
      const innerStyle = inner === null ? style : getComputedStyle(inner)
      return [
        sample.textContent,
        style.boxShadow,
        style.opacity,
        innerStyle.backgroundColor,
        innerStyle.borderTopColor,
        innerStyle.outlineStyle,
        innerStyle.boxShadow,
      ].join(' | ')
    }),
  )
  const ids = await page
    .locator('[data-sample]')
    .evaluateAll((samples) =>
      samples.map((sample) => sample.getAttribute('data-sample') ?? ''),
    )

  // Assert
  expect(ids).toEqual([
    'idle',
    'hover',
    'hover-port',
    'focus',
    'press',
    'selected',
    'disabled',
    'dragging-a-node',
    'drawing-a-line',
    'valid-drop-target',
    'refused-drop-target',
    'connected',
    'empty-graph',
  ])
  expect(new Set(looks).size).toBe(13)
})

test('a node and a port change with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openGraph(page)
  const title = titleOf(page, 'tone-2')
  const durationOf = async (): Promise<string> =>
    title.evaluate((element) => getComputedStyle(element).transitionDuration)

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.15s')
  expect(withReducedMotion).toBe('0s')
})

// One test for each width the graph has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, the canvas ${width < 768 ? 'scrolls sideways inside its own box' : 'shows every node'}, and every port, line handle and title is a target at least 44 by 44 px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openGraph(page)

    // Act
    const layout = await page.evaluate(() => {
      const scroller = document.querySelector('[data-specimen-overlay]')
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        canvasScrolls:
          scroller !== null && scroller.scrollWidth > scroller.clientWidth,
      }
    })
    const areas = await measureHitAreas(page.locator('[data-canvas]'))

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.canvasScrolls).toBe(width < 768)
    expect(areas).toHaveLength(12)
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
  })
}

test(
  'on the entry page a line in progress keeps Escape for itself: the stage stays open, and a second Escape leaves it',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto(ENTRY_PAGE)
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-phase', 'ready')
    await page.getByRole('button', { name: 'Operate the specimen' }).click()
    await expect(view).toHaveAttribute('data-entered', '')
    const specimen = page.locator('iframe.stage-frame').contentFrame()
    await expect(
      specimen.getByRole('button', { name: 'Tone 1 Source' }),
    ).toBeFocused()
    await specimen.locator('[data-port="tone-2:out"]').focus()
    await page.keyboard.press('Enter')
    await expect(specimen.getByRole('status')).toHaveText(
      'Line started at Tone 2 output. Choose another port with Enter, a click or a tap, or press Escape to cancel.',
    )

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(specimen.getByRole('status')).toHaveText(
      'Cancelled. No line was drawn.',
    )
    await expect(view).toHaveAttribute('data-entered', '')
    await page.keyboard.press('Escape')
    await expect(view).not.toHaveAttribute('data-entered')
  },
)

/**
 * Finds the point of a node's title that a press can land on while the node is half outside the sideways scroller: the
 * middle of the title, or the last few pixels the scroller shows when the middle lies outside it.
 *
 * @param page - The graph page at a phone's width.
 * @param nodeId - The node's id.
 * @returns The point in the page's pixels.
 * @throws When the title has no box on the screen.
 */
async function pointOnPartlyHiddenNode(
  page: Page,
  nodeId: string,
): Promise<{ x: number; y: number }> {
  const title = await centerOf(titleOf(page, nodeId))
  const scrollerRight = await page
    .locator('[data-specimen-overlay]')
    .evaluate((element) => element.getBoundingClientRect().right)
  return { x: Math.min(title.x, scrollerRight - 6), y: title.y }
}

test('a mouse press on a node that is half outside the sideways scroller at 390 px selects it and leaves the canvas where it is', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openGraph(page)
  const scroller = page.locator('[data-specimen-overlay]')
  const press = await pointOnPartlyHiddenNode(page, 'mix-1')

  // Act
  await page.mouse.move(press.x, press.y)
  await page.mouse.down()
  await page.mouse.up()
  // The canvas would slide in the few hundred milliseconds after a press, if the press moved it
  await page.waitForTimeout(500)

  // Assert
  expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(0)
  await expect(titleOf(page, 'mix-1')).toHaveAttribute('aria-pressed', 'true')
})

test('dragging a node or a line near the right edge of the narrow canvas scrolls the canvas automatically across its full width', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openGraph(page)
  const scroller = page.locator('[data-specimen-overlay]')
  const scrollerBox = await scroller.boundingBox()
  // A scroller must be visible to measure its right edge
  if (scrollerBox === null) {
    throw new Error('The scroller has no box on the screen.')
  }
  const nearRightEdgeX = scrollerBox.x + scrollerBox.width - 8
  const startNode = await centerOf(titleOf(page, 'tone-2'))

  // Act
  await page.mouse.move(startNode.x, startNode.y)
  await page.mouse.down()
  await page.mouse.move(nearRightEdgeX, startNode.y, { steps: 10 })
  await expect
    .poll(async () => scroller.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(100)
  await page.mouse.up()
  const nodeAfterScroll = (await nodePlaces(page))['tone-2']

  // Reset scroll to the start, delete line-2 so Speaker 1 input is free, and drag a line from Tone 2 across the scrolled canvas
  await openGraph(page)
  await page
    .getByRole('button', { name: 'Line from Mix 1 output to Speaker 1 input' })
    .focus()
  await page.keyboard.press('Delete')
  await scroller.evaluate((element) => {
    element.scrollLeft = 0
  })
  const startPort = await centerOf(portOf(page, 'tone-2:out'))
  await page.mouse.move(startPort.x, startPort.y)
  await page.mouse.down()
  await page.mouse.move(nearRightEdgeX, startPort.y, { steps: 10 })
  // Wait for auto-scroll to reach the right edge before reading Speaker 1's coordinates so the port is no longer sliding under the pointer
  await expect
    .poll(async () =>
      scroller.evaluate(
        (element) =>
          element.scrollLeft > 150 &&
          element.scrollLeft >= element.scrollWidth - element.clientWidth - 2,
      ),
    )
    .toBe(true)
  const speakerIn = await centerOf(portOf(page, 'speaker-1:in'))
  await page.mouse.move(speakerIn.x, speakerIn.y, { steps: 8 })
  await page.mouse.up()

  // Assert
  expect(nodeAfterScroll?.x ?? 0).toBeGreaterThan(280)
  await expect(statusOf(page)).toHaveText(
    'Joined Tone 2 output to Speaker 1 input.',
  )
})

test('Tab to a node that is half outside the sideways scroller at 390 px slides the canvas until the whole node shows', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openGraph(page)
  const scroller = page.locator('[data-specimen-overlay]')

  // Act
  // Tab walks the first stops of the page until it comes to Mix 1's title
  for (let stop = 0; stop < 12; stop += 1) {
    await pressTab(page)
    const isMix = await titleOf(page, 'mix-1').evaluate(
      (element) => element === document.activeElement,
    )
    // The walk ends at the node that holds the focus
    if (isMix) {
      break
    }
  }
  await expect(titleOf(page, 'mix-1')).toBeFocused()
  const title = await titleOf(page, 'mix-1').boundingBox()
  const scrollerRight = await scroller.evaluate(
    (element) => element.getBoundingClientRect().right,
  )

  // Assert
  expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(98)
  expect((title?.x ?? 0) + (title?.width ?? 0)).toBeLessThanOrEqual(
    scrollerRight,
  )
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on one port and a tap on another joins them with a line, which is how a line is drawn with a finger without dragging', async ({
    page,
  }) => {
    // Arrange
    await openGraph(page)

    // Act
    await portOf(page, 'tone-2:out').tap()
    await expect(phaseOf(page)).toHaveText('Drawing a line')
    await portOf(page, 'mix-1:b').tap()

    // Assert
    expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
    await expect(statusOf(page)).toHaveText(
      'Joined Tone 2 output to Mix 1 input B.',
    )
    await expect(phaseOf(page)).toHaveText('Connected')
  })

  test('a finger drags from an output port to an input port and joins them, and a drag onto a taken input is refused with the reason', async ({
    page,
  }) => {
    // Arrange
    await openGraph(page)
    const touch = touchPointers(page)
    const from = await centerOf(portOf(page, 'tone-2:out'))
    const toFree = await centerOf(portOf(page, 'mix-1:b'))
    const toTaken = await centerOf(portOf(page, 'mix-1:a'))

    // Act
    await touch.down([from])
    // The finger travels to the taken input in ten small steps, as a hand does
    for (let step = 1; step <= 10; step += 1) {
      await touch.move([
        {
          x: from.x + ((toTaken.x - from.x) * step) / 10,
          y: from.y + ((toTaken.y - from.y) * step) / 10,
        },
      ])
    }
    // React writes a pointer's move in a task of its own after the move's event (a press, in the event itself):
    // the read waits for the page's answer to the last move, the status line that the same render writes (#881, #1051)
    await expect(statusOf(page)).toHaveText(
      'Refused: Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
    )
    const phaseOverTaken = await phaseOf(page).textContent()
    await touch.up()
    const refusal = await statusOf(page).textContent()
    await touch.down([from])
    // Then to the free input
    for (let step = 1; step <= 10; step += 1) {
      await touch.move([
        {
          x: from.x + ((toFree.x - from.x) * step) / 10,
          y: from.y + ((toFree.y - from.y) * step) / 10,
        },
      ])
    }
    await expect(statusOf(page)).toHaveText(
      'Drop target: Mix 1 input B. Release to join.',
    )
    const phaseOverFree = await phaseOf(page).textContent()
    await touch.up()

    // Assert
    expect(phaseOverTaken).toBe('Refused drop target')
    expect(refusal).toBe(
      'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
    )
    expect(phaseOverFree).toBe('Valid drop target')
    expect(await lineIds(page)).toEqual(['line-1', 'line-2', 'line-3'])
    await expect(statusOf(page)).toHaveText(
      'Joined Tone 2 output to Mix 1 input B.',
    )
  })

  test('a finger drags a node by its title and the lines follow it', async ({
    page,
  }) => {
    // Arrange
    await openGraph(page)
    const touch = touchPointers(page)
    const title = await centerOf(titleOf(page, 'tone-2'))

    // Act
    await touch.down([title])
    // The finger travels right and up in eight small steps
    for (let step = 1; step <= 8; step += 1) {
      await touch.move([{ x: title.x + step * 10, y: title.y - step * 5 }])
    }
    await touch.up()
    const afterNodeDrag = (await nodePlaces(page))['tone-2']

    // Assert
    expect(afterNodeDrag).toEqual({ x: 102, y: 128 })
    expect(Object.values(await nodePlaces(page)).length).toBe(4)
  })

  // Stays @chromium: proving that a finger on the bare canvas triggers native sideways scrolling requires Chromium's DevTools touch input
  test(
    'a finger on the bare canvas scrolls the canvas sideways and drags nothing',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openGraph(page)
      const scroller = page.locator('[data-specimen-overlay]')
      const beforePlaces = await nodePlaces(page)
      const ground = await centerOf(page.locator('[data-node-id="tone-2"]'))

      // Act
      await swipe(page, { x: 300, y: ground.y + 60 }, { x: -240, y: 0 })

      // Assert
      expect(await nodePlaces(page)).toEqual(beforePlaces)
      await expect
        .poll(async () => scroller.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(50)
    },
  )

  test('a tap on a node that is half outside the sideways scroller selects it and leaves the canvas where it is', async ({
    page,
  }) => {
    // Arrange
    await openGraph(page)
    const scroller = page.locator('[data-specimen-overlay]')
    const tap = await pointOnPartlyHiddenNode(page, 'mix-1')

    // Act
    await page.touchscreen.tap(tap.x, tap.y)
    // The canvas would slide in the few hundred milliseconds after a tap, if the tap moved it
    await page.waitForTimeout(500)

    // Assert
    expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(0)
    await expect(titleOf(page, 'mix-1')).toHaveAttribute('aria-pressed', 'true')
  })

  test('ports, line handles and titles are targets that a finger presses over 44 by 44 px, as it lands on them', async ({
    page,
  }) => {
    // Arrange
    await openGraph(page)
    const targets = [
      portOf(page, 'tone-2:out'),
      portOf(page, 'mix-1:a'),
      portOf(page, 'mix-1:b'),
      portOf(page, 'mix-1:out'),
      portOf(page, 'speaker-1:in'),
      titleOf(page, 'mix-1'),
      page.getByRole('button', {
        name: 'Line from Tone 1 output to Mix 1 input A',
      }),
    ]

    // Act
    const areas = []
    // Each target is measured where a finger lands on it
    for (const target of targets) {
      areas.push(await hitAreaOf(target))
    }

    // Assert
    expect(areas).toHaveLength(7)
    expect(areas.filter((area) => area === null || !area.isEnough)).toEqual([])
  })
})
