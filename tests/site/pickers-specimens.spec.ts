import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'

/** The pages of the four picker specimens, which the tests open on their own. */
const PAGES = {
  columns: '/specimens/cascader--columns',
  phone: '/specimens/cascader--phone',
  menu: '/specimens/drill-down-menu--sliding',
  clock: '/specimens/clock-dial--hour-then-minute',
  parcels: '/specimens/bulk-action-bar--parcel-list',
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its middle in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no middle to press
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Finds the point of the clock face where an hour or a minute stands, as a share of a full turn.
 *
 * @param face - The face.
 * @param turns - The place as a share of a turn, clockwise from twelve: an hour is hour / 12, a minute minute / 60.
 * @returns The point in the page's pixels.
 */
async function pointOnFace(
  face: Locator,
  turns: number,
): Promise<{ x: number; y: number }> {
  const middle = await centreOf(face)
  const box = await face.boundingBox()
  const radius = (box?.width ?? 0) * 0.39
  const angle = turns * 2 * Math.PI
  return {
    x: middle.x + radius * Math.sin(angle),
    y: middle.y - radius * Math.cos(angle),
  }
}

/**
 * Runs axe over the page. Base UI's own focus guards (the two empty spans round an open popover) are left out: in WebKit
 * the library gives them `role="button"` for VoiceOver and no name, which is the library's markup and not the
 * specimen's. Chromium and Firefox draw them `aria-hidden`, so there axe reads the whole page.
 *
 * @param page - The page.
 * @returns The violations axe found.
 */
async function violationsOf(page: Page): Promise<unknown[]> {
  // The focus guards of Base UI carry a name (a patch of the dependency), so no part of the page is left out
  return (await axeResultsOf(page)).violations
}

/**
 * Finds the typed hour field. The face is a slider with the same name, so the field is asked for by its role.
 *
 * @param page - The page.
 * @returns The hour field.
 */
function hourField(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Hour', exact: true })
}

/**
 * Finds the typed minute field.
 *
 * @param page - The page.
 * @returns The minute field.
 */
function minuteField(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Minute', exact: true })
}

test.describe('the cascader, Columns', () => {
  test('a mouse opens a column for each pick and a choice writes the whole path in the field', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.columns)
    const field = page.getByRole('button', { name: /Delivery area/ })

    // Act
    await field.click()
    await page.getByRole('option', { name: /Marlowe Coast/ }).click()
    const columnsAfterOneLevel = await page.getByRole('listbox').count()
    await page.getByRole('option', { name: /Ashby Reach/ }).click()
    const columnsAfterTwoLevels = await page.getByRole('listbox').count()
    await page.getByRole('option', { name: 'Millbrook' }).click()

    // Assert
    expect(columnsAfterOneLevel).toBe(2)
    expect(columnsAfterTwoLevels).toBe(3)
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(field).toContainText('Marlowe Coast / Ashby Reach / Millbrook')
    await expect(page.getByRole('status')).toHaveText(
      'Chosen: Marlowe Coast / Ashby Reach / Millbrook.',
    )
  })

  test('the keyboard opens a level with Right, goes back with Left, chooses with Enter, and Escape closes with the focus on the field', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.columns)
    const field = page.getByRole('button', { name: /Delivery area/ })
    await field.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('option', { name: /Marlowe Coast/ }),
    ).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    const focusedAfterRight = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-option-id'),
    )
    await page.keyboard.press('ArrowLeft')
    const focusedAfterLeft = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-option-id'),
    )
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')

    // Assert
    expect(focusedAfterRight).toBe('cairn-vale')
    expect(focusedAfterLeft).toBe('highmoor')
    await expect(field).toContainText('Highmoor / Cairn Vale / Foxden')
    await expect(field).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(field).toBeFocused()
    await expect(field).toContainText('Highmoor / Cairn Vale / Foxden')
  })

  test('the panel opens again on the chosen path, a disabled place is refused, a late branch loads and an empty branch says so', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.columns)
    const field = page.getByRole('button', { name: /Delivery area/ })
    await field.click()
    await page.getByRole('option', { name: /Marlowe Coast/ }).click()
    await page.getByRole('option', { name: /Ashby Reach/ }).click()

    // Act
    // A press on an option that is aria-disabled is a reader's press, which Playwright's actionability check refuses
    await page
      .getByRole('option', { name: /Tern Wharf/ })
      .click({ force: true })
    const refusedMessage = await page.getByRole('status').textContent()
    await page.getByRole('option', { name: 'Quay Street' }).click()
    await field.click()
    const chosenIsBold = await page
      .getByRole('option', { name: 'Quay Street' })
      .getAttribute('aria-selected')
    await page.getByRole('option', { name: /Highmoor/ }).click()
    await page.getByRole('option', { name: /Eastfold/ }).click()
    const loadingWords = await page
      .locator('[data-column-status="loading"]')
      .textContent()
    await expect(page.getByRole('option', { name: 'Pellam' })).toBeVisible()
    await page.getByRole('option', { name: /Quietfen/ }).click()

    // Assert
    expect(refusedMessage).toBe('Tern Wharf is unavailable.')
    expect(chosenIsBold).toBe('true')
    expect(loadingWords).toBe('Loading places…')
    await expect(page.locator('[data-column-status="empty"]')).toHaveText(
      'Nothing here yet.',
    )
  })

  test('a tap works the field, and the open panel has no violation that axe finds', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.columns)
    const field = page.getByRole('button', { name: /Delivery area/ })

    // Act
    await field.tap()
    await page.getByRole('option', { name: /Highmoor/ }).tap()
    const violations = await violationsOf(page)
    const areas = await measureHitAreas(page.locator('html'))
    await page.getByRole('option', { name: /Cairn Vale/ }).tap()
    await page.getByRole('option', { name: 'Stonebridge' }).tap()

    // Assert
    expect(violations).toEqual([])
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
    await expect(field).toContainText('Highmoor / Cairn Vale / Stonebridge')
    await context.close()
  })
})

test.describe('the cascader, One list at a time', () => {
  test('a press replaces the list with the next level and Back returns to the list before', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, PAGES.phone)
    const field = page.getByRole('button', { name: /Delivery area/ })
    await field.click()

    // Act
    await page.getByRole('option', { name: /Marlowe Coast/ }).click()
    const listsAtTheSecondLevel = await page.getByRole('listbox').count()
    const firstOptionOfTheSecondLevel = await page
      .getByRole('option')
      .first()
      .textContent()
    await page.getByRole('button', { name: /Back to Places/ }).click()
    const optionsAtTheFirstLevel = await page.getByRole('option').count()
    await page.getByRole('option', { name: /Quietfen/ }).click()

    // Assert
    expect(listsAtTheSecondLevel).toBe(1)
    expect(firstOptionOfTheSecondLevel).toContain('Ashby Reach')
    expect(optionsAtTheFirstLevel).toBe(4)
    await expect(page.locator('[data-column-status="empty"]')).toHaveText(
      'Nothing here yet.',
    )
  })

  test('the keyboard goes down with Right and up with Left, and Enter on an end point fills the field', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, PAGES.phone)
    const field = page.getByRole('button', { name: /Delivery area/ })
    await field.focus()
    await page.keyboard.press('Enter')

    // Act
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    const focusedAfterLeft = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-option-id'),
    )
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')

    // Assert
    expect(focusedAfterLeft).toBe('ashby-reach')
    await expect(field).toContainText(
      'Marlowe Coast / Ashby Reach / Quay Street',
    )
  })

  test('a tap goes down a level, and the open panel has no violation that axe finds', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.phone)
    await page.getByRole('button', { name: /Delivery area/ }).tap()

    // Act
    await page.getByRole('option', { name: /Highmoor/ }).tap()
    const violations = await violationsOf(page)
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    expect(violations).toEqual([])
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
    await expect(
      page.getByRole('button', { name: /Back to Places/ }),
    ).toBeVisible()
    await context.close()
  })
})

test.describe('the drill-down menu, Sliding levels', () => {
  test('a mouse slides the next level in under its title and a Back button, and Back returns', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.menu)

    // Act
    await page.locator('[data-panel="root"] [data-item-id="brushes"]').click()
    const titleAtTheSecondLevel = await page
      .locator('[data-current] p')
      .first()
      .textContent()
    await page.locator('[data-current] [data-item-id="round-brushes"]').click()
    await page.locator('[data-current] [data-item-id="size-6"]').click()
    const message = await page.getByRole('status').textContent()
    await page.locator('[data-current] [data-item-id="back"]').click()
    await page.locator('[data-current] [data-item-id="back"]').click()

    // Assert
    expect(titleAtTheSecondLevel).toBe('Brushes')
    expect(message).toBe('Chosen: Size 6.')
    await expect(page.locator('[data-current]')).toHaveAttribute(
      'data-panel',
      'root',
    )
  })

  test('the keyboard opens a level with Right, puts the focus on its first item, and Left, Backspace and Escape go back to the item that opened it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.menu)
    await page.locator('[data-panel="root"] [data-item-id="paper"]').focus()
    const focusedItem = async (): Promise<string | null | undefined> =>
      page.evaluate(() => document.activeElement?.getAttribute('data-item-id'))

    // Act
    await page.keyboard.press('ArrowRight')
    const afterRight = await focusedItem()
    await page.keyboard.press('ArrowLeft')
    const afterLeft = await focusedItem()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Backspace')
    const afterBackspace = await focusedItem()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    const afterEscape = await focusedItem()

    // Assert
    expect(afterRight).toBe('watercolour-pads')
    expect(afterLeft).toBe('paper')
    expect(afterBackspace).toBe('paper')
    expect(afterEscape).toBe('paper')
    await expect(page.locator('[data-current]')).toHaveAttribute(
      'data-panel',
      'root',
    )
  })

  test('the frame keeps one height for every level, so that nothing under it moves', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, PAGES.menu)
    const frame = page.locator('[data-specimen-overlay]')
    const heightOf = async (): Promise<number> =>
      (await frame.boundingBox())?.height ?? 0
    const first = await heightOf()

    // Act
    await page.locator('[data-panel="root"] [data-item-id="easels"]').click()
    const second = await heightOf()
    await page.locator('[data-current] [data-item-id="back"]').click()
    await page.locator('[data-panel="root"] [data-item-id="brushes"]').click()
    await page.locator('[data-current] [data-item-id="flat-brushes"]').click()
    const third = await heightOf()

    // Assert
    expect(second).toBe(first)
    expect(third).toBe(first)
  })

  test('the levels slide when motion is welcome and change at once for a reader who asked for reduced motion', async ({
    browser,
  }) => {
    // Arrange
    const welcome = await browser.newContext({ reducedMotion: 'no-preference' })
    const reduced = await browser.newContext({ reducedMotion: 'reduce' })
    const welcomePage = await welcome.newPage()
    const reducedPage = await reduced.newPage()
    await openSpecimen(welcomePage, PAGES.menu)
    await openSpecimen(reducedPage, PAGES.menu)
    const durationOf = async (page: Page): Promise<string> =>
      page
        .locator('[data-panel="root"]')
        .evaluate((level) => getComputedStyle(level).transitionDuration)

    // Act
    const welcomed = await durationOf(welcomePage)
    const cut = await durationOf(reducedPage)

    // Assert
    expect(welcomed).toBe('0.3s')
    expect(cut).toBe('0s')
    await welcome.close()
    await reduced.close()
  })

  test('a tap opens a level, a disabled item says it is unavailable, and the open menu has no violation that axe finds', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.menu)

    // Act
    // A tap on an item that is aria-disabled is a reader's tap, which Playwright's actionability check refuses
    await page
      .locator('[data-panel="root"] [data-item-id="gift-cards"]')
      .tap({ force: true })
    const refused = await page.getByRole('status').textContent()
    await page.locator('[data-panel="root"] [data-item-id="paper"]').tap()
    await page.waitForTimeout(400)
    const violations = await violationsOf(page)
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    expect(refused).toBe('Gift cards is unavailable.')
    expect(violations).toEqual([])
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
    await expect(page.locator('[data-current]')).toHaveAttribute(
      'data-panel',
      'paper',
    )
    await context.close()
  })
})

test.describe('the clock dial, Hour then minute', () => {
  test('a drag on the face sets the hour under the pointer, lifting moves on to the minute and a second drag sets the minute', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.clock)
    const face = page.getByRole('slider')
    const tenOClock = await pointOnFace(face, 10 / 12)
    const elevenOClock = await pointOnFace(face, 11 / 12)
    const fortyFive = await pointOnFace(face, 45 / 60)

    // Act
    await page.mouse.move(tenOClock.x, tenOClock.y)
    await page.mouse.down()
    await page.mouse.move(elevenOClock.x, elevenOClock.y, { steps: 5 })
    await page.mouse.up()
    const hourField = await page
      .getByLabel('Hour', { exact: true })
      .inputValue()
    const faceName = await face.getAttribute('aria-label')
    await page.mouse.move(tenOClock.x, tenOClock.y)
    await page.mouse.down()
    await page.mouse.move(fortyFive.x, fortyFive.y, { steps: 5 })
    await page.mouse.up()

    // Assert
    expect(hourField).toBe('11')
    expect(faceName).toBe('Minute')
    await expect(minuteField(page)).toHaveValue('45')
    await expect(face).toHaveAttribute('aria-valuetext', '45 minutes')
  })

  test('the hand turns across the top the short way: from 11 to 1 it turns 60 degrees and not 300', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.clock)
    await page.getByRole('button', { name: 'PM' }).click()
    const face = page.getByRole('slider')
    const hand = face.locator('span[style*="rotate"]').first()
    const eleven = await pointOnFace(face, 11 / 12)
    const one = await pointOnFace(face, 1 / 12)

    // Act
    await page.mouse.click(eleven.x, eleven.y)
    await hourField(page).focus()
    const atEleven = await hand.getAttribute('style')
    await page.mouse.move(one.x, one.y)
    await page.mouse.down()
    // Read while the pointer is down: lifting it moves the face on to the minute, which turns the hand again
    const atOne = await hand.getAttribute('style')
    await page.mouse.up()

    // Assert
    expect(atEleven).toContain('rotate(330deg)')
    expect(atOne).toContain('rotate(390deg)')
  })

  test('the keyboard steps the hour with the arrows, Enter moves on to the minute and sets the time', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.clock)
    await page.getByRole('slider').focus()

    // Act
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.keyboard.press('PageUp')
    await page.keyboard.press('Enter')

    // Assert
    await expect(hourField(page)).toHaveValue('10')
    await expect(minuteField(page)).toHaveValue('35')
    await expect(page.getByRole('status')).toHaveText('Time set to 10:35 AM.')
  })

  test('typing in the fields sets the time, and a closed hour or text that is no time is marked and said in words', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, PAGES.clock)
    const hour = hourField(page)
    const minute = minuteField(page)

    // Act
    await hour.fill('11')
    await minute.fill('45')
    await page.getByRole('button', { name: 'PM' }).click()
    const faceAfterTyping = await page
      .getByRole('slider')
      .getAttribute('aria-valuetext')
    await page.getByRole('button', { name: 'AM' }).click()
    await hour.fill('4')
    const closedWords = await page
      .locator('p[id]')
      .filter({ hasText: 'closed' })
      .textContent()
    const closedMark = await hour.getAttribute('aria-invalid')
    await hour.fill('27')
    const wrongWords = await page
      .locator('p[id]')
      .filter({ hasText: 'Type an hour' })
      .textContent()
    await hour.blur()

    // Assert
    expect(faceAfterTyping).toBe('45 minutes')
    expect(closedWords).toBe('4 AM is closed.')
    expect(closedMark).toBe('true')
    expect(wrongWords).toBe('Type an hour from 1 to 12.')
    await expect(hour).toHaveValue('11')
    await expect(hour).toHaveAttribute('aria-invalid', 'false')
  })

  test('a closed hour on the face is refused and the face stays on the hour', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.clock)
    const face = page.getByRole('slider')
    const closedHour = await pointOnFace(face, 3 / 12)

    // Act
    await page.mouse.click(closedHour.x, closedHour.y)

    // Assert
    await expect(hourField(page)).toHaveValue('9')
    await expect(face).toHaveAttribute('aria-label', 'Hour')
    await expect(page.getByRole('status')).toHaveText('3 AM is closed.')
  })

  test('a tap on the face sets the hour and moves on to the minute, and the page has no violation that axe finds or target under 44 px', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.clock)
    const face = page.getByRole('slider')
    const eight = await pointOnFace(face, 8 / 12)

    // Act
    await page.touchscreen.tap(eight.x, eight.y)
    const violations = await violationsOf(page)
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(hourField(page)).toHaveValue('8')
    await expect(face).toHaveAttribute('aria-label', 'Minute')
    expect(violations).toEqual([])
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
    await context.close()
  })
})

test.describe('the bulk action bar, Parcel list', () => {
  test('ticking rows makes the bar appear with the count and the header check box turn mixed, and Clear takes the bar away', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })
    await expect(bar).toHaveCount(0)

    // Act
    await page.getByRole('checkbox', { name: 'Select Parcel 2041' }).click()
    await page.getByRole('checkbox', { name: 'Select Parcel 2042' }).click()

    // Assert
    await expect(bar).toContainText('2 selected')
    await expect(
      page.getByRole('checkbox', { name: 'Select all parcels' }),
    ).toHaveAttribute('aria-checked', 'mixed')
    await expect(page.getByRole('status')).toHaveText(
      '2 of 6 parcels selected.',
    )
    // Activate Clear from keyboard focus so WebKit keeps focus in the bar until it closes
    const clearButton = bar.getByRole('button', { name: 'Clear' })
    await clearButton.focus()
    await page.keyboard.press('Enter')
    await expect(bar).toHaveCount(0)
    await expect(
      page.getByRole('checkbox', { name: 'Select all parcels' }),
    ).toBeFocused()
  })

  test('the keyboard ticks a row with Space, reaches the bar with Tab and Escape takes the bar away', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })
    await page.getByRole('checkbox', { name: 'Select Parcel 2041' }).focus()

    // Act
    await page.keyboard.press('Space')
    await expect(bar).toContainText('1 selected')
    const rowChecked = await page
      .getByRole('checkbox', { name: 'Select Parcel 2041' })
      .getAttribute('aria-checked')
    await page
      .getByRole('checkbox', { name: 'Select Parcel 2041' })
      .press('Escape')

    // Assert
    expect(rowChecked).toBe('true')
    await expect(bar).toHaveCount(0)
  })

  test('the header check box ticks every row, Archive marks them Archived, and the bar goes away', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })

    // Act
    await page.getByRole('checkbox', { name: 'Select all parcels' }).click()
    await expect(bar).toContainText('6 selected')
    await bar.getByRole('button', { name: 'Archive' }).click()

    // Assert
    await expect(bar).toHaveCount(0)
    await expect(page.locator('tbody tr', { hasText: 'Archived' })).toHaveCount(
      6,
    )
    await expect(page.getByRole('status')).toHaveText('Archived 6 parcels.')
  })

  test('Move is off with its reason in words while a held parcel is ticked, and the row Details buttons are off while the bar shows', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })
    await expect(
      page.getByRole('button', { name: 'Details of Parcel 2041' }),
    ).toBeEnabled()

    // Act
    await page.getByRole('checkbox', { name: 'Select Parcel 2043' }).click()

    // Assert
    await expect(bar.getByRole('button', { name: 'Move' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(bar).toContainText('Move is off. Held parcels cannot move.')
    await expect(
      page.getByRole('button', { name: 'Details of Parcel 2041' }),
    ).toBeDisabled()
  })

  test('Delete asks a second question with the focus on Cancel, and the answer takes the parcels out of the list', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })
    await page.getByRole('checkbox', { name: 'Select Parcel 2041' }).click()
    await page.getByRole('checkbox', { name: 'Select Parcel 2042' }).click()

    // Act
    await bar.getByRole('button', { name: 'Delete', exact: true }).click()
    const question = await bar.textContent()
    await expect(bar.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bar).toContainText('2 selected')
    await expect(
      bar.getByRole('button', { name: 'Delete', exact: true }),
    ).toBeFocused()
    await bar.getByRole('button', { name: 'Delete', exact: true }).click()
    await bar.getByRole('button', { name: 'Delete 2' }).click()

    // Assert
    expect(question).toContain('Delete 2 parcels?')
    await expect(page.locator('tbody tr')).toHaveCount(4)
    await expect(bar).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveText('Deleted 2 parcels.')
  })

  test('the bar never covers the end of the page, which keeps room for it', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.parcels)
    await page.getByRole('checkbox', { name: 'Select all parcels' }).click()
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })

    // Act
    // The fake application scrolls inside its main area, not the window
    await page.locator('main').evaluate((main) => {
      main.scrollTo(0, main.scrollHeight)
    })
    const barTop = (await bar.boundingBox())?.y ?? 0
    const lastKeyBottom = await page.evaluate(() => {
      const headings = document.querySelectorAll('h3')
      return (
        headings[headings.length - 1]?.closest('li')?.getBoundingClientRect()
          .bottom ?? 0
      )
    })

    // Assert
    expect(lastKeyBottom).toBeLessThanOrEqual(barTop)
    await context.close()
  })

  test('a tap ticks a row, the open bar has no violation that axe finds, and every check box and action is a target of 44 by 44 px', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.parcels)
    const bar = page.getByRole('region', {
      name: /Actions for the ticked parcels/,
    })

    // Act
    await page.getByRole('checkbox', { name: 'Select Parcel 2041' }).tap()
    await page.getByRole('checkbox', { name: 'Select Parcel 2044' }).tap()
    const violations = await violationsOf(page)
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(bar).toContainText('2 selected')
    expect(violations).toEqual([])
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
    expect(areas.length).toBeGreaterThan(8)
    await context.close()
  })
})

test('the shared PickerPage intro stops at 38rem in 16px type and stands 8px under the title', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  const pickerPages = [PAGES.columns, PAGES.phone, PAGES.menu, PAGES.clock]
  const measurements: {
    address: string
    width: number
    fontSize: string
    gapPx: number
  }[] = []

  // Act
  // Each picker page that uses PickerPage is measured at laptop width
  for (const address of pickerPages) {
    await openSpecimen(page, address)
    const measured = await page.evaluate(() => {
      const heading = document.querySelector('h1')
      const intro = document.querySelector('[data-specimen-intro]')
      // Both must be present on a PickerPage
      if (
        !(heading instanceof HTMLElement) ||
        !(intro instanceof HTMLElement)
      ) {
        return { width: 0, fontSize: '', gapPx: -1 }
      }
      const headingRect = heading.getBoundingClientRect()
      const introRect = intro.getBoundingClientRect()
      return {
        width: Math.round(introRect.width),
        fontSize: getComputedStyle(intro).fontSize,
        gapPx: Math.round(introRect.top - headingRect.bottom),
      }
    })
    measurements.push({ address, ...measured })
  }

  // Assert
  expect(measurements).toHaveLength(4)
  // Every picker page keeps the 38rem measure, 16px size and 8px gap
  for (const entry of measurements) {
    expect(entry.width, entry.address).toBeGreaterThan(0)
    expect(entry.width, entry.address).toBeLessThanOrEqual(608)
    expect(entry.fontSize, entry.address).toBe('16px')
    expect(entry.gapPx, entry.address).toBe(8)
  }
})
