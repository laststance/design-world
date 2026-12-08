import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Verifies the two `<details>` classes of fault (`DESIGN.md`, "Motion and place in a specimen" and "Specimens:
 * feedback, motion and states"):
 * 1. Static specimens that open a popup, menu or choice list (`#369`) use the Popover API instead of `<details>`, so
 *    Enter opens them, Escape closes them with focus back on the trigger, and picking an action closes where the
 *    pattern closes on a pick.
 * 2. Static specimens with an interactive `<details>` (`#285`) fold over 200ms on `no-preference` and in one step
 *    under `reduce`.
 */

/**
 * Opens a specimen page at a given viewport and motion preference and waits for it to be ready.
 *
 * @param page - The browser page.
 * @param slug - The specimen slug after `/specimens/`.
 * @param viewport - The window size in pixels.
 * @param reducedMotion - Whether reduced motion is active.
 */
async function openSpecimen(
  page: Page,
  slug: string,
  viewport: { readonly width: number; readonly height: number },
  reducedMotion: 'no-preference' | 'reduce',
): Promise<void> {
  await page.emulateMedia({ reducedMotion })
  await page.setViewportSize(viewport)
  await page.goto(`/specimens/${slug}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Samples the bounding-box height of a `<details>` element across animation frames while it opens.
 *
 * @param details - The `<details>` locator to measure.
 * @param frameCount - How many animation frames to record.
 * @returns The rounded height on each sampled frame.
 */
async function sampleHeightsWhileOpening(
  details: Locator,
  frameCount: number,
): Promise<number[]> {
  return details.evaluate(async (element, frames) => {
    const heights: number[] = []
    const summary = element.querySelector('summary')
    // Record height before the press
    heights.push(Math.round(element.getBoundingClientRect().height))
    summary?.click()
    // Sample each subsequent animation frame
    for (let index = 0; index < frames; index += 1) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
      heights.push(Math.round(element.getBoundingClientRect().height))
    }
    return heights
  }, frameCount)
}

test('popover--states opens by Enter, closes on Escape with focus back on the button, and closes on Done (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'popover--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="pop-closed"]').first()
  const popover = page.locator('#pop-closed')
  const doneButton = popover.getByRole('button', { name: 'Done' })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await popover.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await popover.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )
  await page.keyboard.press('Enter')
  const reopened = await popover.isVisible()
  await doneButton.click()
  const closedByDone = !(await popover.isVisible())

  // Assert
  expect(openedByEnter).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
  expect(reopened).toBe(true)
  expect(closedByDone).toBe(true)
})

test('multi-select--states opens by Enter, stays open on a pick, and closes on Escape with focus back on the button (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'multi-select--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="ms-list"]')
  const list = page.locator('#ms-list')
  const billingCheckbox = list.locator('input[type="checkbox"][value="b"]')

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await list.isVisible()
  await billingCheckbox.focus()
  await page.keyboard.press('Space')
  const checkedAfterPick = await billingCheckbox.isChecked()
  const stayedOpenAfterPick = await list.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await list.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )

  // Assert
  expect(openedByEnter).toBe(true)
  expect(checkedAfterPick).toBe(true)
  expect(stayedOpenAfterPick).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
})

test('sidebar-layout--states phone menu opens by Enter, closes on Escape with focus back on Menu, and closes on a pick (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'sidebar-layout--states',
    { width: 390, height: 844 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="sb-drawer"]').first()
  const panel = page.locator('#sb-drawer')
  const projectsButton = panel.getByRole('button', { name: 'Projects' })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await panel.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await panel.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )
  await page.keyboard.press('Enter')
  const reopened = await panel.isVisible()
  await projectsButton.click()
  const closedByPick = !(await panel.isVisible())

  // Assert
  expect(openedByEnter).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
  expect(reopened).toBe(true)
  expect(closedByPick).toBe(true)
})

test('disclosure--states folds smoothly over 200ms on no-preference and opens in one step under reduce (#285)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'disclosure--states',
    { width: 1280, height: 800 },
    'no-preference',
  )
  const details = page.locator('details.disc:not([open])').first()
  // Slow the fold to 1.5s so even a loaded runner captures intermediate heights across frames
  await page.addStyleTag({
    content: `@media (prefers-reduced-motion: no-preference) {
      details::details-content { transition: grid-template-rows 1500ms linear, content-visibility 1500ms allow-discrete !important; }
    }`,
  })

  // Act
  const motionFrames = await sampleHeightsWhileOpening(details, 8)
  await openSpecimen(
    page,
    'disclosure--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const reducedDetails = page.locator('details.disc:not([open])').first()
  const reducedFrames = await sampleHeightsWhileOpening(reducedDetails, 3)

  // Assert
  const closedHeight = motionFrames[0] ?? 0
  const maxMotionHeight = Math.max(...motionFrames)
  const reducedOpenedHeight = reducedFrames[1] ?? 0
  const reducedFinalHeight = reducedFrames.at(-1) ?? 0
  // Under no-preference, height grows across frames while still below its full open height
  expect(maxMotionHeight).toBeGreaterThan(closedHeight)
  expect(maxMotionHeight).toBeLessThan(reducedFinalHeight)
  // Under reduce, it reaches full height in one step
  expect(reducedOpenedHeight).toBe(reducedFinalHeight)
  expect(reducedFinalHeight).toBeGreaterThan(reducedFrames[0] ?? 0)
})
