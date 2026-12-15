import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The ornament's strip of sections, which widens to show its labels (#1030, `v1-dr-850`): what tells an ornament from a
 * toolbar is that it leaves its window whole (the entry's check 3, "Not the same as: Toolbar"), so the window keeps the
 * width it has at rest while the strip is widened by a pointer, the keyboard or a finger, and no part of the strip lies
 * over it. The held copy "Gaze or hover held" draws the same window, and so does the window that travels with its
 * ornaments.
 */

/** The ornament's specimen page. */
const ORNAMENT_PAGE = '/specimens/ornament--window-edges'

/** Where a strip and its window stand, in px. */
interface StripBeside {
  /** The window's width. */
  readonly windowWidth: number
  /** How far the strip reaches over the window: 0 or less while it stands clear of it. */
  readonly overlap: number
}

/**
 * Opens the ornament's page in a window of a width and waits for it to run, with motion reduced so that a widened strip
 * is read at its end.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openOrnament(page: Page, width: number): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width, height: 900 })
  await page.goto(ORNAMENT_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads the width of the window beside a strip and how far the strip reaches over it.
 *
 * @param assembly - The box that holds a strip of sections and its window.
 * @returns The window's width and the strip's overlap of it.
 */
async function stripBeside(assembly: Locator): Promise<StripBeside> {
  return assembly.evaluate((box) => {
    const strip = box.querySelector('.orn.side')?.getBoundingClientRect()
    const shownWindow = box.querySelector('.win')?.getBoundingClientRect()
    return {
      windowWidth: Math.round(shownWindow?.width ?? -1),
      overlap: Math.round((strip?.right ?? 0) - (shownWindow?.left ?? 0)),
    }
  })
}

// A phone, a tablet and a laptop
for (const width of [390, 768, 1280]) {
  test(`the leading strip widens under the pointer and the keyboard and its window keeps its width, clear of the strip, as the held copy draws it, at ${String(width)} px (v1-dr-850)`, async ({
    page,
  }) => {
    // Arrange
    await openOrnament(page, width)
    const leading = page.locator('.cell').nth(1).locator('.room > div')
    const held = page.locator('.cell').nth(2).locator('.room > div')
    const atRest = await stripBeside(leading)

    // Act
    await leading.locator('.orn.side .ob').first().hover()
    await expect(leading.locator('.orn.side .lab').first()).toHaveCSS(
      'opacity',
      '1',
    )
    const hovered = await stripBeside(leading)
    await page.mouse.move(0, 0)
    await leading
      .locator('.orn.side .ob')
      .nth(1)
      .evaluate((button) => {
        button.focus()
      })
    const focused = await stripBeside(leading)
    const heldCopy = await stripBeside(held)

    // Assert
    expect(atRest.overlap).toBeLessThanOrEqual(0)
    expect([hovered, focused, heldCopy]).toEqual([atRest, atRest, atRest])
  })
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  test('a tap widens the leading strip and its window keeps its width, clear of the strip, at 390 px (v1-dr-850)', async ({
    page,
  }) => {
    // Arrange
    await openOrnament(page, 390)
    const leading = page.locator('.cell').nth(1).locator('.room > div')
    const atRest = await stripBeside(leading)

    // Act
    await leading.locator('.orn.side .ob').first().tap()
    await expect(leading.locator('.orn.side .lab').first()).toHaveCSS(
      'opacity',
      '1',
    )
    const tapped = await stripBeside(leading)

    // Assert
    expect(atRest.overlap).toBeLessThanOrEqual(0)
    expect(tapped).toEqual(atRest)
  })
})

test('the strip that travels with the window widens under the pointer and lies over no part of its window, at 1280 px (v1-dr-850)', async ({
  page,
}) => {
  // Arrange
  await openOrnament(page, 1280)
  const travelling = page.locator('.moves .assembly')
  const atRest = await stripBeside(travelling)

  // Act
  await travelling.locator('.orn.side .ob').first().hover()
  const hovered = await stripBeside(travelling)

  // Assert
  expect(atRest.overlap).toBeLessThanOrEqual(0)
  expect(hovered).toEqual(atRest)
})
