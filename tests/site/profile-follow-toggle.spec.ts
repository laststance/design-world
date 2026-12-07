import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The Follow toggle of the profile page's specimen says what its state is (the visual scan of production, finding
 * `v1-scan-P03-5`): it read "Following" with its tick on a line of its own above the word before anyone pressed it, and
 * "Follow" on the white filled ground after a press, against the specimen's own sentence and the entry's check that the
 * label changes to Following.
 */

/** The specimen page with the profile at three widths. */
const PROFILE_PAGE = '/specimens/profile-page--states'

/** The windows a page is read in: the stage's phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens the profile page and waits until its specimen runs.
 *
 * @param page - The browser's page.
 */
async function openProfile(page: Page): Promise<void> {
  await page.goto(PROFILE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Each window in turn, in every project
for (const size of WINDOWS) {
  test(`the Follow toggle reads Follow with no tick before a press, and Following with its tick beside the word on the white ground after it, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    await openProfile(page)
    const toggle = page.locator('label.btn').first()

    // Act
    const wordsAtRest = (await toggle.innerText()).trim()
    const ticksAtRest = await toggle.locator('svg:visible').count()
    await expect(toggle).toHaveCSS('background-color', 'rgb(31, 31, 31)')
    await toggle.click()
    // The ground eases over 150ms, so it is read until it settles
    await expect(toggle).toHaveCSS('background-color', 'rgb(245, 245, 245)')
    const pressed = {
      words: (await toggle.innerText()).trim(),
      tick: await toggle.locator('svg:visible').boundingBox(),
      box: await toggle.boundingBox(),
    }

    // Assert
    expect(wordsAtRest).toBe('Follow')
    expect(ticksAtRest).toBe(0)
    expect(pressed.words).toBe('Following')
    // The tick stands level with the middle of the toggle, so it is no line above the word
    const tickMiddle = (pressed.tick?.y ?? 0) + (pressed.tick?.height ?? 0) / 2
    const toggleMiddle = (pressed.box?.y ?? 0) + (pressed.box?.height ?? 0) / 2
    expect(Math.abs(tickMiddle - toggleMiddle)).toBeLessThan(3)
  })
}
