import { expect, test } from '@playwright/test'

/**
 * The window's states page shows pictures of a window's states, not windows that act (#939, `v1-dr-107`): its red,
 * yellow and green dots showed a glyph under the pointer, took the focus and a press and did nothing, so a reader who
 * tried one was left pressing a control that answered none of it, and a drag of a title bar selected its words.
 * `DESIGN.md`, "Specimens", holds a held copy of a state as a picture, which takes no focus and no press.
 */

/** The window of a laptop, where the reviewer pressed the dots. */
const LAPTOP = { width: 1280, height: 800 } as const

test(
  "the window's states page draws its windows' dots as a picture that holds no control, a press on a dot finds none, and a drag over a title bar selects no words (#939)",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await page.goto('/specimens/window--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const dotBox = await page.locator('.win .zoom').first().boundingBox()
    const titleBox = await page.locator('.win .title').first().boundingBox()
    const barBox = await page.locator('.win .tb').first().boundingBox()
    expect(dotBox).not.toBeNull()
    expect(titleBox).not.toBeNull()
    expect(barBox).not.toBeNull()
    const dotCentre = {
      x: (dotBox?.x ?? 0) + (dotBox?.width ?? 0) / 2,
      y: (dotBox?.y ?? 0) + (dotBox?.height ?? 0) / 2,
    }
    const barMiddle = (barBox?.y ?? 0) + (barBox?.height ?? 0) / 2

    // Act
    const controlsInWindows = await page
      .locator('.win')
      .locator('button, a[href], input, select, textarea, [tabindex]')
      .count()
    const controlUnderDot = await page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest('button, a[href], input, select, textarea, [tabindex]')
          ?.localName ?? null,
      dotCentre,
    )
    await page.mouse.click(dotCentre.x, dotCentre.y)
    await page.mouse.move((titleBox?.x ?? 0) + 1, barMiddle)
    await page.mouse.down()
    await page.mouse.move(
      (barBox?.x ?? 0) + (barBox?.width ?? 0) - 4,
      barMiddle,
      { steps: 8 },
    )
    await page.mouse.up()
    const selected = await page.evaluate(
      () => window.getSelection()?.toString() ?? '',
    )

    // Assert
    expect(controlsInWindows).toBe(0)
    expect(controlUnderDot).toBeNull()
    expect(selected).toBe('')
  },
)
