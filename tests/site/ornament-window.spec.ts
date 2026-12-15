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

/**
 * Reads the window of the held copy beside its strip held widened, and again with the strip put at rest for the read
 * (its `is-hover` class taken off and put back, with motion reduced so that nothing moves between the two reads).
 *
 * @param assembly - The box that holds the held copy's strip and its window.
 * @returns The two reads: the strip held widened, and the same strip at rest.
 */
async function heldAndAtRest(
  assembly: Locator,
): Promise<{ readonly held: StripBeside; readonly atRest: StripBeside }> {
  return assembly.evaluate((box) => {
    const strip = box.querySelector('.orn.side')
    const shownWindow = box.querySelector('.win')
    const read = (): { windowWidth: number; overlap: number } => {
      const stripBox = strip?.getBoundingClientRect()
      const windowBox = shownWindow?.getBoundingClientRect()
      return {
        windowWidth: Math.round(windowBox?.width ?? -1),
        overlap: Math.round((stripBox?.right ?? 0) - (windowBox?.left ?? 0)),
      }
    }
    const held = read()
    strip?.classList.remove('is-hover')
    const atRest = read()
    strip?.classList.add('is-hover')
    return { held, atRest }
  })
}

// A phone, a tablet and a laptop
for (const width of [390, 768, 1280]) {
  test(
    `the leading strip widens under the pointer and the keyboard and its window keeps its width, clear of the strip, as the held copy draws it, at ${String(width)} px (v1-dr-850)`,
    { tag: '@desktop' },
    async ({ page }) => {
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
      await expect(leading.locator('.orn.side .lab').nth(1)).toHaveCSS(
        'opacity',
        '1',
      )
      const focused = await stripBeside(leading)
      const heldCopy = await heldAndAtRest(held)

      // Assert
      expect(atRest.overlap).toBeLessThanOrEqual(0)
      expect([hovered, focused]).toEqual([atRest, atRest])
      expect(heldCopy.atRest.overlap).toBeLessThanOrEqual(0)
      expect(heldCopy.held).toEqual(heldCopy.atRest)
    },
  )
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  test('a tap on the leading strip leaves its window the width it has at rest, clear of the strip, at 390 px (v1-dr-850)', async ({
    page,
  }) => {
    // Arrange
    await openOrnament(page, 390)
    const leading = page.locator('.cell').nth(1).locator('.room > div')
    const atRest = await stripBeside(leading)

    // Act
    await leading.locator('.orn.side .ob').first().tap()
    await page.evaluate(
      async () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve)
          })
        }),
    )
    const tapped = await stripBeside(leading)

    // Assert
    expect(atRest.overlap).toBeLessThanOrEqual(0)
    expect(tapped).toEqual(atRest)
  })
})

test(
  'the strip that travels with the window lies over no part of its window under the pointer, at 1280 px (v1-dr-850)',
  { tag: '@desktop' },
  async ({ page }) => {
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
  },
)

// A phone's stage and a phone, where the room is narrowest
for (const width of [342, 390]) {
  test(`the window that travels with its ornaments stays inside its room, 13 px or more from its edge, at Left, Centre and Right, at ${String(width)} px (slice-dr-1)`, async ({
    page,
  }) => {
    // Arrange
    await openOrnament(page, width)
    const room = page.locator('.moves .room')
    const places: string[] = []

    // Act
    // Each place the window can be moved to
    for (const place of ['left', 'centre', 'right']) {
      await room
        .locator('xpath=..')
        .locator(`label:has(> #sp-or-${place})`)
        .click()
      const inside = await room.evaluate((box) => {
        const edge = box.getBoundingClientRect()
        const parts = [
          ...box.querySelectorAll('.win, .orn.bottom, .orn.side'),
        ].map((part) => part.getBoundingClientRect())
        return Math.round(
          Math.min(
            ...parts.map((part) =>
              Math.min(part.left - edge.left, edge.right - part.right),
            ),
          ),
        )
      })
      places.push(
        `${place}: ${inside >= 13 ? 'inside' : `${String(inside)}px in`}`,
      )
    }

    // Assert
    expect(places).toEqual(['left: inside', 'centre: inside', 'right: inside'])
  })
}
