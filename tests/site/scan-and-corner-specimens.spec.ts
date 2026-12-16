import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Two specimens that are known by a shape and by a place (version 1's round of the four reviews, parts C and D): the
 * Z pattern draws its Z, four numbered anchors at the corners and a dashed path through them, at every width a reader
 * has, a phone's stage too (#954); and the corner link mark's sample page scrolls in every window, so that the mark is
 * seen to stay in its corner while the page moves under it (#964).
 */

/** The Z pattern's live sample, a sparse landing page. */
const Z_PAGE = '/specimens/z-pattern--landing-scan'

/** The corner link mark's sample page. */
const CORNER_PAGE = '/specimens/fixed-positioning--corner-link-mark'

/**
 * Opens a specimen page in a window of a width and waits for it to run.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 * @param size - The window's width and height, in px.
 */
async function openSpecimen(
  page: Page,
  address: string,
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** A box on the screen, in the page's px. */
interface ScreenBox {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Reads the box of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its box.
 * @throws When the element has no box on the screen.
 */
async function boxOf(locator: Locator): Promise<ScreenBox> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no place to read
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Finds the middle of a box.
 *
 * @param box - The box.
 * @returns Its middle, in the page's px.
 */
function middleOf(box: ScreenBox): { x: number; y: number } {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Tells which side of the stage a box stands at: the side whose edge it lies nearer, the left for a box as wide as the
 * stage's line (the third anchor, whose words fill a narrow line, starts at the left as a line of text does).
 *
 * @param box - The box of an anchor.
 * @param stage - The box of the stage.
 * @returns `left` or `right`.
 */
function sideOf(box: ScreenBox, stage: ScreenBox): 'left' | 'right' {
  const roomLeft = box.x - stage.x
  const roomRight = stage.x + stage.width - (box.x + box.width)
  return roomLeft <= roomRight + 1 ? 'left' : 'right'
}

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the Z pattern stands its four anchors at the corners of a Z and draws the path from the first to the closing action, in a window ${String(width)}px wide (v1-mi-201)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, Z_PAGE, { width, height: 900 })

    // Act
    const stage = await boxOf(page.locator('.z-stage'))
    const anchors = page.locator('.z-stage .anchor')
    const first = await boxOf(anchors.nth(0))
    const second = await boxOf(anchors.nth(1))
    const third = await boxOf(anchors.nth(2))
    const fourth = await boxOf(anchors.nth(3))
    const path = await boxOf(page.locator('.z-overlay'))

    // Assert
    const sides = [first, second, third, fourth].map((anchor) =>
      sideOf(anchor, stage),
    )
    // 1 and 3 stand at the left, 2 and the closing action, 4, at the right
    expect(sides).toEqual(['left', 'right', 'left', 'right'])
    // 1 and 2 share the top row, 3 stands below them and 4 on the last line
    expect(Math.abs(middleOf(first).y - middleOf(second).y)).toBeLessThan(2)
    expect(middleOf(third).y).toBeGreaterThan(middleOf(first).y)
    expect(middleOf(fourth).y).toBeGreaterThanOrEqual(middleOf(third).y)
    // The path is drawn, from the top row's middle to the closing action's
    await expect(page.locator('.z-overlay')).toHaveCSS('opacity', '0.72')
    expect(Math.abs(path.y - middleOf(first).y)).toBeLessThan(4)
    expect(Math.abs(path.y + path.height - middleOf(fourth).y)).toBeLessThan(4)
  })
}

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the Z pattern's Zigzag rows cross from side to side as their line says, row 5 copy then picture and row 6 picture then copy, in a window ${String(width)}px wide (v1-vl-653)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, Z_PAGE, { width, height: 900 })

    // Act
    await page.locator('label:has(> #z-zigzag)').click()
    const rows = page.locator('.zig-row')
    const fifthCopy = await boxOf(rows.nth(0).locator('.zig-copy'))
    const fifthArt = await boxOf(rows.nth(0).locator('.zig-art'))
    const sixthArt = await boxOf(rows.nth(1).locator('.zig-art'))
    const sixthCopy = await boxOf(rows.nth(1).locator('.zig-copy'))

    // Assert
    await expect(page.locator('.summary-zigzag')).toBeVisible()
    await expect(page.locator('.summary-zigzag')).toContainText(
      'the eye crosses from side to side',
    )
    // Row 5 stands its copy at the left of its picture, in one line
    expect(fifthCopy.x + fifthCopy.width).toBeLessThanOrEqual(fifthArt.x)
    expect(fifthArt.y).toBeLessThan(fifthCopy.y + fifthCopy.height)
    expect(fifthCopy.y).toBeLessThan(fifthArt.y + fifthArt.height)
    // Row 6 swaps them: the picture at the left of the copy, in one line
    expect(sixthArt.x + sixthArt.width).toBeLessThanOrEqual(sixthCopy.x)
    expect(sixthArt.y).toBeLessThan(sixthCopy.y + sixthCopy.height)
    expect(sixthCopy.y).toBeLessThan(sixthArt.y + sixthArt.height)
  })
}

test('the Z pattern\'s "Path off" takes the path away in a phone\'s stage, so that the choice changes what a reader sees (v1-dr-200)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, Z_PAGE, { width: 342, height: 900 })
  await expect(page.locator('.z-overlay')).toBeVisible()

  // Act
  await page.locator('label:has(> #z-path-off)').click()

  // Assert
  await expect(page.locator('.z-overlay')).toHaveCSS('opacity', '0')
})

test(
  'the corner link mark stays in its corner while a mouse wheel scrolls its sample page under it, in a window of 1280 by 800 (v1-wd-205)',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSpecimen(page, CORNER_PAGE, { width: 1280, height: 800 })
    const mark = page.locator('a.cl-corner')
    const title = page.locator('.cl-title')
    const markBefore = await mark.boundingBox()
    const titleBefore = await title.boundingBox()

    // Act
    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, 200)
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(200)
    const markAfter = await mark.boundingBox()
    const titleAfter = await title.boundingBox()

    // Assert
    expect(markAfter?.y).toBe(markBefore?.y)
    expect(markAfter?.x).toBe(markBefore?.x)
    expect((titleBefore?.y ?? 0) - (titleAfter?.y ?? 0)).toBe(200)
  },
)

// The specimen page alone in a laptop's, a larger laptop's and a tablet's window
for (const size of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
]) {
  test(`the corner link mark's sample page holds more than a window of ${String(size.width)} by ${String(size.height)} shows, so that it scrolls (v1-wd-205)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CORNER_PAGE, size)

    // Act
    const reach = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    )

    // Assert
    expect(reach).toBeGreaterThan(200)
  })
}
