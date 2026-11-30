import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The longest a reduced-motion animation lasts: theme.css turns transitions off and cuts animations to 0.01 ms. */
const INSTANT_MS = 0.01

/**
 * Starts recording, on every frame, the animations and transitions the page runs: their name and duration.
 *
 * @param page - The page.
 */
async function startRecordingAnimations(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = new Set<string>()
    Reflect.set(window, 'recordedAnimations', seen)
    const record = (): void => {
      for (const animation of document.getAnimations()) {
        const name =
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation instanceof CSSTransition
              ? animation.transitionProperty
              : 'script'
        seen.add(`${name}:${animation.effect?.getComputedTiming().duration}`)
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
}

/**
 * Reads what {@link startRecordingAnimations} recorded.
 *
 * @param page - The page.
 * @returns Each animation or transition seen, as `name:durationMs`.
 */
async function recordedAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen: unknown = Reflect.get(window, 'recordedAnimations')
    return seen instanceof Set ? [...seen].map(String) : []
  })
}

test.describe('for a reader who asked for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('nothing of the site moves when the stage switches variant', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await startRecordingAnimations(page)

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await page.waitForTimeout(600)
    const animations = await recordedAnimations(page)

    // Assert
    expect(
      animations.filter(
        (animation) => Number(animation.split(':').at(-1)) > INSTANT_MS,
      ),
    ).toEqual([])
  })

  test('nothing of the site moves on a navigation between documentation pages', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await startRecordingAnimations(page)

    // Act
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await page.waitForTimeout(600)
    const animations = await recordedAnimations(page)

    // Assert
    expect(
      animations.filter(
        (animation) => Number(animation.split(':').at(-1)) > INSTANT_MS,
      ),
    ).toEqual([])
  })
})

test.describe('for a reader who welcomes motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a navigation moves the content in and out while the top bar stays still', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await startRecordingAnimations(page)

    // Act
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await page.waitForTimeout(600)
    const animations = await recordedAnimations(page)

    // Assert
    expect(animations).toEqual(
      expect.arrayContaining(['site-content-out:160', 'site-content-in:320']),
    )
    expect(
      animations.some((animation) => animation.includes('site-header')),
    ).toBe(false)
  })

  test('a switch of variant cross-fades the stage', async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await startRecordingAnimations(page)

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await page.waitForTimeout(600)
    const animations = await recordedAnimations(page)

    // Assert
    expect(animations).toEqual(
      expect.arrayContaining([
        '-ua-view-transition-fade-out:280',
        '-ua-view-transition-fade-in:280',
      ]),
    )
  })
})
