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
    // The toggle's name follows its words, Follow and then Following, so it is found by the start they share
    const toggle = page.getByRole('button', { name: /^Follow/u }).first()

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

// Each window in turn, in every project
for (const size of WINDOWS) {
  test(`a press on each of the three Follow toggles leaves it where it stood and as wide as it was, so that nothing moves from under the pointer, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    await openProfile(page)
    const toggles = page.getByRole('button', { name: /^Follow/u })
    const boxesAtRest = []
    const boxesPressed = []

    // Act
    // Each profile's toggle in turn, read before and after its press
    for (let index = 0; index < 3; index += 1) {
      const toggle = toggles.nth(index)
      // The toggle is in the window before it is read, so that the click scrolls nothing between the two reads
      await toggle.scrollIntoViewIfNeeded()
      boxesAtRest.push(await toggle.boundingBox())
      await toggle.click()
      await expect(toggle).toHaveText('Following', { useInnerText: true })
      boxesPressed.push(await toggle.boundingBox())
    }

    // Assert
    expect(boxesPressed).toEqual(boxesAtRest)
  })
}
