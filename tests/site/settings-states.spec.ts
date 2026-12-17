import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'
import { openSpecimen } from './specimen-feedback.ts'

/**
 * The five settings specimens' Saving, Error, and held-on Focus and Press cells (#1093, #1138, #1139, #1144), plus
 * representative held-on label checks on other static specimens. The Saving row keeps its switch beside its words at
 * narrow widths (342 and 700 px as well as 390, 768 and 1280 px) by placing `Saving…` inside `.txt`; the Error frame
 * is an `inert` picture whose note says this page saves nothing; and every held-on picture puts `inert` on its label or
 * whole frame so clicking or tapping anywhere on it neither flips the control nor dims the row (DESIGN.md, "A held-on
 * state is a picture").
 */

/** Every settings variant, by the part of its id after `settings--`. */
const VARIANTS = [
  'disclosure',
  'list-and-detail',
  'section-menu',
  'sticky-headings',
  'tabs',
] as const

/** Every width the Saving row is measured at: phone stage, phone, narrow two-column, tablet and laptop. */
const SAVING_WIDTHS = [342, 390, 700, 768, 1280] as const

/** The note every settings Error cell carries to mark its frame as a picture. */
const ERROR_PICTURE_NOTE =
  'A picture: a change that did not stick says so next to the setting and offers one way to try again. This page saves nothing.'

/**
 * Locates a state cell by its exact heading text.
 *
 * @param page - The specimen page.
 * @param heading - The state heading (`Saving` or `Error`).
 * @returns The matching `section.cell` locator.
 */
function stateCell(page: Page, heading: string): Locator {
  return page.locator('section.cell').filter({
    has: page.getByRole('heading', { name: heading, exact: true }),
  })
}

/**
 * Reads the horizontal and vertical geometry of `.txt` and `.swt` plus `Saving…` visibility at one viewport width.
 *
 * @param page - The specimen page.
 * @param width - The viewport width in CSS pixels.
 * @returns Whether the switch stands beside `.txt` and `Saving…` is visible at that width.
 */
async function readSavingRowAtWidth(
  page: Page,
  width: number,
): Promise<{
  readonly width: number
  readonly besideWords: boolean
  readonly aboveBottom: boolean
  readonly savingVisible: boolean
}> {
  await page.setViewportSize({ width, height: 900 })
  const cell = stateCell(page, 'Saving')
  const row = cell.locator('label.row')
  const place = await row.evaluate((element) => {
    const words = element.querySelector('.txt')?.getBoundingClientRect()
    const toggle = element.querySelector('.swt')?.getBoundingClientRect()
    return {
      wordsRight: words?.right ?? Number.NaN,
      wordsBottom: words?.bottom ?? Number.NaN,
      switchLeft: toggle?.left ?? Number.NaN,
      switchTop: toggle?.top ?? Number.NaN,
    }
  })
  return {
    width,
    besideWords: place.switchLeft >= place.wordsRight,
    aboveBottom: place.switchTop < place.wordsBottom,
    savingVisible: await cell.getByText('Saving…').isVisible(),
  }
}

/**
 * Finds the viewport centre of a locator after scrolling it into view.
 *
 * @param target - The locator to measure.
 * @returns The x and y coordinates of the locator's centre.
 * @throws When the locator has no rendered box.
 */
async function centerPointOf(
  target: Locator,
): Promise<{ readonly x: number; readonly y: number }> {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  // A missing bounding box means the element is not rendered on screen
  if (box === null) {
    throw new Error('Target element has no bounding box.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Presses both the text and switch coordinates of a held-on settings picture with a mouse and reads whether the row
 * dimmed while pressed, whether the switch toggled, and whether focus entered the frame.
 *
 * @param page - The open specimen page.
 * @param heading - The state cell heading ("Focus" or "Press").
 * @param ariaLabel - The held frame's `aria-label` (`Focus, held on` or `Press, held on`).
 * @returns The measured frame inertness, row filter during press, switch state after clicks, and focus containment.
 */
async function pressHeldSettingsPicture(
  page: Page,
  heading: string,
  ariaLabel: string,
): Promise<{
  readonly frameInert: boolean
  readonly rowFilterDuringPress: string
  readonly checkedAfterLabelClick: boolean
  readonly checkedAfterSwitchClick: boolean
  readonly focusInside: boolean
}> {
  const frame = stateCell(page, heading).locator(
    `div.win[aria-label="${ariaLabel}"]`,
  )
  const row = frame.locator('label.row')
  const words = row.locator('.txt')
  const toggle = frame.locator('input.swt[role="switch"]')
  const wordsPoint = await centerPointOf(words)
  await page.mouse.move(wordsPoint.x, wordsPoint.y)
  await page.mouse.down()
  await pageHasAnswered(page)
  const rowFilterDuringPress = await row.evaluate(
    (el) => getComputedStyle(el).filter,
  )
  await page.mouse.up()
  const checkedAfterLabelClick = await toggle.isChecked()
  const rowBox = await row.boundingBox()
  // Press on the row background beside the switch to ensure row clicks are inert too
  if (rowBox !== null) {
    await page.mouse.click(rowBox.x + 4, rowBox.y + rowBox.height / 2)
  }
  const togglePoint = await centerPointOf(toggle)
  await page.mouse.click(togglePoint.x, togglePoint.y)
  const checkedAfterSwitchClick = await toggle.isChecked()
  const focusInside = await frame.evaluate((el) =>
    el.contains(document.activeElement),
  )
  return {
    frameInert: await frame.evaluate((el) => el.hasAttribute('inert')),
    rowFilterDuringPress,
    checkedAfterLabelClick,
    checkedAfterSwitchClick,
    focusInside,
  }
}

/**
 * Taps both the text and switch coordinates of a held-on settings picture on a touch viewport.
 *
 * @param page - The open specimen page.
 * @param heading - The state cell heading ("Focus" or "Press").
 * @param ariaLabel - The held frame's `aria-label` (`Focus, held on` or `Press, held on`).
 * @returns The measured frame inertness, switch state after both taps, and focus containment.
 */
async function tapHeldSettingsPicture(
  page: Page,
  heading: string,
  ariaLabel: string,
): Promise<{
  readonly frameInert: boolean
  readonly checkedAfterLabelTap: boolean
  readonly checkedAfterSwitchTap: boolean
  readonly focusInside: boolean
}> {
  const frame = stateCell(page, heading).locator(
    `div.win[aria-label="${ariaLabel}"]`,
  )
  const words = frame.locator('label.row .txt')
  const toggle = frame.locator('input.swt[role="switch"]')
  const wordsPoint = await centerPointOf(words)
  await page.touchscreen.tap(wordsPoint.x, wordsPoint.y)
  const checkedAfterLabelTap = await toggle.isChecked()
  const togglePoint = await centerPointOf(toggle)
  await page.touchscreen.tap(togglePoint.x, togglePoint.y)
  const checkedAfterSwitchTap = await toggle.isChecked()
  const focusInside = await frame.evaluate((el) =>
    el.contains(document.activeElement),
  )
  return {
    frameInert: await frame.evaluate((el) => el.hasAttribute('inert')),
    checkedAfterLabelTap,
    checkedAfterSwitchTap,
    focusInside,
  }
}

test.describe('the Saving row keeps its switch beside its words across all five settings specimens (#1139)', () => {
  // Each settings variant is measured across all five widths
  for (const variant of VARIANTS) {
    test(`settings--${variant} keeps the Saving switch beside its words at 342, 390, 700, 768 and 1280 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const savingCell = stateCell(page, 'Saving')
      const results = []

      // Act
      // Step through each width on the open specimen
      for (const width of SAVING_WIDTHS) {
        results.push(await readSavingRowAtWidth(page, width))
      }

      // Assert
      expect(results).toEqual([
        {
          width: 342,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 390,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 700,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 768,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 1280,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
      ])
      await expect(savingCell.getByText('Saving…')).toBeVisible()
    })
  }
})

test.describe('the Error frame is an inert picture across all five settings specimens on desktop (#1138)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
  })

  // Each settings variant must hold its Error frame inert against focus, click and keys
  for (const variant of VARIANTS) {
    test(`settings--${variant} Error frame is inert so Try again and Open at login ignore focus, click, Enter and Space`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const cell = stateCell(page, 'Error')
      const frame = cell.locator('div.win[aria-label="Error"]')
      const tryAgain = frame.locator('button', { hasText: 'Try again' })
      const toggle = frame.locator('input.swt[role="switch"]')
      const beforeHtml = await frame.innerHTML()

      // Act
      await tryAgain.focus()
      const tryAgainFocused = await tryAgain.evaluate(
        (el) => el === document.activeElement,
      )
      const tryAgainPoint = await centerPointOf(tryAgain)
      await page.mouse.click(tryAgainPoint.x, tryAgainPoint.y)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Space')

      await toggle.focus()
      const toggleFocused = await toggle.evaluate(
        (el) => el === document.activeElement,
      )
      const togglePoint = await centerPointOf(toggle)
      await page.mouse.click(togglePoint.x, togglePoint.y)
      await page.keyboard.press('Space')
      const note = (await cell.locator('.note').innerText())
        .replace(/\s+/gu, ' ')
        .trim()

      // Assert
      await expect(frame).toHaveAttribute('inert', '')
      expect(tryAgainFocused).toBe(false)
      expect(toggleFocused).toBe(false)
      await expect(toggle).not.toBeChecked()
      expect(await frame.innerHTML()).toBe(beforeHtml)
      await expect(
        frame.getByText('Could not save. The change was not kept.'),
      ).toBeVisible()
      expect(note).toBe(ERROR_PICTURE_NOTE)
    })
  }
})

test.describe('the Error frame ignores touch taps on a phone across all five settings specimens (#1138)', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Each settings variant must hold its Error frame inert against touch taps at 390 px
  for (const variant of VARIANTS) {
    test(`settings--${variant} Error frame ignores taps on Try again and Open at login at 390 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const frame = stateCell(page, 'Error').locator(
        'div.win[aria-label="Error"]',
      )
      const tryAgain = frame.locator('button', { hasText: 'Try again' })
      const toggle = frame.locator('input.swt[role="switch"]')

      // Act
      const tryAgainPoint = await centerPointOf(tryAgain)
      await page.touchscreen.tap(tryAgainPoint.x, tryAgainPoint.y)
      const togglePoint = await centerPointOf(toggle)
      await page.touchscreen.tap(togglePoint.x, togglePoint.y)
      const frameContainsFocus = await frame.evaluate((el) =>
        el.contains(document.activeElement),
      )

      // Assert
      await expect(frame).toHaveAttribute('inert', '')
      expect(frameContainsFocus).toBe(false)
      await expect(toggle).not.toBeChecked()
      await expect(
        frame.getByText('Could not save. The change was not kept.'),
      ).toBeVisible()
    })
  }
})

test.describe('held-on Focus and Press pictures ignore clicks and never dim their row across all five settings specimens (#1144)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
  })

  // Each settings variant must keep its Focus, held on and Press, held on pictures still on click
  for (const variant of VARIANTS) {
    test(`settings--${variant} Focus and Press held-on pictures ignore clicks and keep row filter none at 1280 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)

      // Act
      const focusResult = await pressHeldSettingsPicture(
        page,
        'Focus',
        'Focus, held on',
      )
      const pressResult = await pressHeldSettingsPicture(
        page,
        'Press',
        'Press, held on',
      )

      // Assert
      expect(focusResult).toEqual({
        frameInert: true,
        rowFilterDuringPress: 'none',
        checkedAfterLabelClick: true,
        checkedAfterSwitchClick: true,
        focusInside: false,
      })
      expect(pressResult).toEqual({
        frameInert: true,
        rowFilterDuringPress: 'none',
        checkedAfterLabelClick: false,
        checkedAfterSwitchClick: false,
        focusInside: false,
      })
    })
  }
})

test.describe('held-on Focus and Press pictures ignore touch taps at 390 px across all five settings specimens (#1144)', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Each settings variant must keep its Focus, held on and Press, held on pictures still on touch tap
  for (const variant of VARIANTS) {
    test(`settings--${variant} Focus and Press held-on pictures ignore taps at 390 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)

      // Act
      const focusResult = await tapHeldSettingsPicture(
        page,
        'Focus',
        'Focus, held on',
      )
      const pressResult = await tapHeldSettingsPicture(
        page,
        'Press',
        'Press, held on',
      )

      // Assert
      expect(focusResult).toEqual({
        frameInert: true,
        checkedAfterLabelTap: true,
        checkedAfterSwitchTap: true,
        focusInside: false,
      })
      expect(pressResult).toEqual({
        frameInert: true,
        checkedAfterLabelTap: false,
        checkedAfterSwitchTap: false,
        focusInside: false,
      })
    })
  }
})

test.describe('held-on labels on switch, track, hud-panel and aqua stay inert on click and tap (#1144)', () => {
  test('switch--states and track--grooves held-on switch labels do not flip their switches on click at 1280 px', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, '/specimens/switch--states')
    const switchLabel = page.locator('label.sw', {
      hasText: 'File sync (focus held on)',
    })
    const switchInput = switchLabel.locator('input[role="switch"]')

    // Act
    const switchPoint = await centerPointOf(switchLabel)
    await page.mouse.click(switchPoint.x, switchPoint.y)
    const switchChecked = await switchInput.isChecked()
    const switchLabelInert = await switchLabel.evaluate(
      (el) => el.closest('[inert]') !== null,
    )

    await openSpecimen(page, '/specimens/track--grooves')
    const trackLabel = page.locator('label.swrow', { hasText: 'Focus held' })
    const trackInput = trackLabel.locator('input[role="switch"]')
    const trackPoint = await centerPointOf(trackLabel)
    await page.mouse.click(trackPoint.x, trackPoint.y)
    const trackChecked = await trackInput.isChecked()
    const trackLabelInert = await trackLabel.evaluate(
      (el) => el.closest('[inert]') !== null,
    )

    // Assert
    expect(switchLabelInert).toBe(true)
    expect(switchChecked).toBe(false)
    expect(trackLabelInert).toBe(true)
    expect(trackChecked).toBe(false)
  })

  test('hud-panel--states and aqua--states held-on labels stay inert on click at 1280 px', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, '/specimens/hud-panel--states')
    const hudFrame = page.locator('div.hud[aria-label="Focus, held on"]')
    const hudLabel = hudFrame.locator('label.rg2')
    const hudSlider = hudFrame.locator('input[type="range"]')

    // Act
    const hudPoint = await centerPointOf(hudLabel)
    await page.mouse.click(hudPoint.x, hudPoint.y)
    const hudInert = await hudLabel.evaluate(
      (el) => el.closest('[inert]') !== null,
    )
    const hudValue = await hudSlider.inputValue()
    const hudFocused = await hudFrame.evaluate((el) =>
      el.contains(document.activeElement),
    )

    await openSpecimen(page, '/specimens/aqua--states')
    const aquaLabel = page.locator('label.field:has(input.is-focus)')
    const aquaPoint = await centerPointOf(aquaLabel)
    await page.mouse.click(aquaPoint.x, aquaPoint.y)
    const aquaInert = await aquaLabel.evaluate(
      (el) => el.closest('[inert]') !== null,
    )
    const aquaFocused = await aquaLabel.evaluate((el) =>
      el.contains(document.activeElement),
    )

    // Assert
    expect(hudInert).toBe(true)
    expect(hudValue).toBe('60')
    expect(hudFocused).toBe(false)
    expect(aquaInert).toBe(true)
    expect(aquaFocused).toBe(false)
  })
})

test.describe('held-on labels on switch, track, hud-panel and aqua stay inert on touch tap at 390 px (#1144)', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('switch--states, track--grooves, hud-panel--states and aqua--states ignore touch taps at 390 px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/switch--states')
    const switchLabel = page.locator('label.sw', {
      hasText: 'File sync (focus held on)',
    })
    const switchInput = switchLabel.locator('input[role="switch"]')

    // Act
    const switchPoint = await centerPointOf(switchLabel)
    await page.touchscreen.tap(switchPoint.x, switchPoint.y)
    const switchChecked = await switchInput.isChecked()

    await openSpecimen(page, '/specimens/track--grooves')
    const trackLabel = page.locator('label.swrow', { hasText: 'Focus held' })
    const trackPoint = await centerPointOf(trackLabel)
    await page.touchscreen.tap(trackPoint.x, trackPoint.y)
    const trackChecked = await trackLabel
      .locator('input[role="switch"]')
      .isChecked()

    await openSpecimen(page, '/specimens/hud-panel--states')
    const hudFrame = page.locator('div.hud[aria-label="Focus, held on"]')
    const hudPoint = await centerPointOf(hudFrame.locator('label.rg2'))
    await page.touchscreen.tap(hudPoint.x, hudPoint.y)
    const hudValue = await hudFrame.locator('input[type="range"]').inputValue()

    await openSpecimen(page, '/specimens/aqua--states')
    const aquaLabel = page.locator('label.field:has(input.is-focus)')
    const aquaPoint = await centerPointOf(aquaLabel)
    await page.touchscreen.tap(aquaPoint.x, aquaPoint.y)
    const aquaFocused = await aquaLabel.evaluate((el) =>
      el.contains(document.activeElement),
    )

    // Assert
    expect(switchChecked).toBe(false)
    expect(trackChecked).toBe(false)
    expect(hudValue).toBe('60')
    expect(aquaFocused).toBe(false)
  })
})
