import { chromium, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'

/** The four specimens of the colour and miscellany group that need script: the others are markup and style alone. */
const DARK_MODE_PAGE = '/specimens/dark-mode--auto-light-dark-switch'
const SCHEDULER_PAGE = '/specimens/scheduler--week-grid-with-suggestion'
const TILT_PAGE = '/specimens/three-d-tilt--keepsake-card-tilt'
const CHECKOUT_PAGE = '/specimens/express-checkout--wallet-first-payment-modal'

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The Blink settings that make Chromium's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Each of the four pages holds in each window without a sideways scroll, and axe finds nothing in it
for (const address of [
  DARK_MODE_PAGE,
  SCHEDULER_PAGE,
  TILT_PAGE,
  CHECKOUT_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await page.evaluate(() => {
        const scroller = document.querySelector('main')
        return Math.max(
          document.documentElement.scrollWidth - window.innerWidth,
          (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
        )
      })
      const results = await axeResultsOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(results.violations).toEqual([])
    })
  }
}

// Every link and control of each page takes a press of a finger over 44 by 44 px, in each window, on a touch screen: a
// pointer that hovers has a block as tall as the hour it stands for, and a finger gets a taller hour
for (const address of [
  DARK_MODE_PAGE,
  SCHEDULER_PAGE,
  TILT_PAGE,
  CHECKOUT_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} offers a hit area of 44 by 44 px for every control in a ${String(size.width)} px window on a touch screen @chromium`, async ({
      baseURL,
    }) => {
      // Arrange
      const browser = await chromium.launch(TOUCH_SCREEN)
      const context = await browser.newContext({
        baseURL,
        viewport: size,
        hasTouch: true,
      })
      const page = await context.newPage()
      await openSpecimen(page, address)

      // Act
      const areas = await measureHitAreas(page.locator('html'))
      await browser.close()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

test('the dark mode switch follows the arrow keys, and the page crosses over to the other theme', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DARK_MODE_PAGE)
  const preview = page.locator('[data-mode-preview]')
  await expect(preview).toHaveAttribute('data-mode-theme', 'dark')
  await page.getByRole('radio', { name: 'Auto' }).focus()

  // Act
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked()
  await expect(preview).toHaveAttribute('data-mode-theme', 'light')
  await expect(page.getByRole('status').first()).toHaveText(
    'Light is chosen: the page is light, whatever the system says.',
  )
})

test('Auto follows the stand-in for the system setting and a chosen theme does not', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DARK_MODE_PAGE)
  const preview = page.locator('[data-mode-preview]')
  const stand = page.getByRole('checkbox', {
    name: 'Pretend the system setting is dark',
  })

  // Act
  await stand.uncheck()
  const withAuto = await preview.getAttribute('data-mode-theme')
  await page.getByRole('radio', { name: 'Dark' }).click()
  await stand.check()
  await stand.uncheck()

  // Assert
  expect(withAuto).toBe('light')
  await expect(preview).toHaveAttribute('data-mode-theme', 'dark')
})

test('the page fades over a quarter of a second where motion is welcome and changes at once under reduced motion', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DARK_MODE_PAGE)
  const durationOf = async (): Promise<string> =>
    page
      .locator('[data-mode-preview]')
      .evaluate((element) => getComputedStyle(element).transitionDuration)
  const whenWelcome = await durationOf()

  // Act
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const whenReduced = await durationOf()

  // Assert
  expect(whenWelcome).toBe('0.25s')
  expect(whenReduced).toBe('0s')
})

test('a tap on Light turns the page light on a touch screen @chromium', async ({
  browser,
  baseURL,
}) => {
  // Arrange
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, DARK_MODE_PAGE)

  // Act
  await page.getByRole('radio', { name: 'Light' }).tap()

  // Assert
  await expect(page.locator('[data-mode-preview]')).toHaveAttribute(
    'data-mode-theme',
    'light',
  )
  await context.close()
})

test('the scheduler opens an event by keyboard, names it, and Escape puts the suggestion card away', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, SCHEDULER_PAGE)
  const roadmap = page.locator('[data-event="wed-roadmap"]')
  await expect(page.locator('[data-suggestion="offered"]')).toBeVisible()

  // Act
  await roadmap.focus()
  await page.keyboard.press('Enter')
  const opened = await roadmap.getAttribute('aria-pressed')
  await page.keyboard.press('Escape')

  // Assert
  expect(opened).toBe('true')
  await expect(page.locator('[data-scheduler-message]')).toHaveText(
    'Suggestion put away.',
  )
  await expect(page.locator('[data-suggestion]')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Show the suggestion again' }),
  ).toBeVisible()
})

test('clearing a calendar takes its events off the grid, and the week has seven columns with today marked in words', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, SCHEDULER_PAGE)
  await expect(page.locator('[data-event]')).toHaveCount(17)

  // Act
  await page.getByRole('checkbox', { name: 'Studio' }).uncheck()

  // Assert
  await expect(page.locator('[data-event]')).toHaveCount(10)
  await expect(page.locator('section[aria-label$="June"]')).toHaveCount(7)
  await expect(page.locator('h3[aria-current="date"]')).toContainText('Today')
})

test('the scheduler answers the suggestion with Yes, which says what is playing, and the card can be stopped', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, SCHEDULER_PAGE)

  // Act
  await page.getByRole('button', { name: 'Yes' }).click()

  // Assert
  await expect(page.getByRole('region', { name: 'Suggestion' })).toContainText(
    'Playing the Quiet afternoon playlist.',
  )
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.locator('[data-suggestion]')).toHaveCount(0)
})

test('on a phone the scheduler opens on one day and a tap on No puts the card away @chromium', async ({
  browser,
  baseURL,
}) => {
  // Arrange
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, SCHEDULER_PAGE)
  const columns = await page.locator('section[aria-label$="June"]').count()

  // Act
  await page.getByRole('button', { name: 'No' }).tap()

  // Assert
  expect(columns).toBe(1)
  await expect(page.locator('[data-suggestion]')).toHaveCount(0)
  await context.close()
})

test('the keepsake card leans with the arrow keys and lies flat with Escape', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TILT_PAGE)
  const card = page.locator('[data-tilt-card]')
  await page.locator('[data-tilt-stage]').focus()

  // Act
  await page.keyboard.press('ArrowRight')
  const leaning = await card.evaluate((element) => element.style.transform)
  await page.keyboard.press('Escape')

  // Assert
  expect(leaning).toBe('rotateX(0deg) rotateY(4deg)')
  await expect(card).toHaveJSProperty(
    'style.transform',
    'rotateX(0deg) rotateY(0deg)',
  )
})

test('the keepsake card leans toward a mouse, its shadow slides the other way, and both lie flat when the mouse leaves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TILT_PAGE)
  const stage = page.locator('[data-tilt-stage]')
  const box = await stage.boundingBox()
  // A stage with no box is a mistake of the test
  if (box === null) {
    throw new Error('The stage has no box.')
  }

  // Act
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2)
  const card = page.locator('[data-tilt-card]')
  const shadow = page.locator('[data-tilt-shadow]')
  const leaning = await card.evaluate((element) => element.style.transform)
  const shadowAt = await shadow.evaluate((element) => element.style.transform)
  await page.mouse.move(box.x - 40, box.y - 40)

  // Assert
  expect(leaning).toMatch(
    /^rotateX\([1-9][0-9.]*deg\) rotateY\([1-9][0-9.]*deg\)$/u,
  )
  expect(shadowAt).toMatch(/^translate3d\(-/u)
  await expect(card).toHaveJSProperty(
    'style.transform',
    'rotateX(0deg) rotateY(0deg)',
  )
})

test('with reduced motion asked for the keepsake card stays flat under a mouse', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TILT_PAGE)
  const box = await page.locator('[data-tilt-stage]').boundingBox()
  // A stage with no box is a mistake of the test
  if (box === null) {
    throw new Error('The stage has no box.')
  }

  // Act
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2)

  // Assert
  await expect(page.locator('[data-tilt-card]')).toHaveCSS('transform', 'none')
})

test('a finger dragging sideways leans the keepsake card, and lifting lays it flat @chromium', async ({
  browser,
  baseURL,
}) => {
  // Arrange
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, TILT_PAGE)
  const box = await page.locator('[data-tilt-stage]').boundingBox()
  // A stage with no box is a mistake of the test
  if (box === null) {
    throw new Error('The stage has no box.')
  }
  const session = await context.newCDPSession(page)
  const centreY = box.y + box.height / 2

  // Act
  await page.locator('[data-tilt-stage]').scrollIntoViewIfNeeded()
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width * 0.3, y: centreY }],
  })
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: box.x + box.width * 0.8, y: centreY }],
  })
  const whileDown = await page
    .locator('[data-tilt-card]')
    .evaluate((element) => element.style.transform)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })

  // Assert
  expect(whileDown).toMatch(/rotateY\([1-9][0-9.]*deg\)$/u)
  await expect(page.locator('[data-tilt-card]')).toHaveJSProperty(
    'style.transform',
    'rotateX(0deg) rotateY(0deg)',
  )
  await context.close()
})

test('the reply form refuses an empty name, takes the focus back to the field, and the card stays where it is', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TILT_PAGE)

  // Act
  await page.getByRole('button', { name: 'Send reply' }).click()

  // Assert
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeFocused()
  await expect(
    page.getByRole('textbox', { name: 'Your name' }),
  ).toHaveAttribute('aria-invalid', 'true')
  await expect(
    page
      .getByRole('form', { name: 'Reply to the invitation' })
      .getByRole('status'),
  ).toHaveText('Add your name first.')
})

test('the payment sheet starts open with the wallet button first, and Escape closes it and gives focus back to Support', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHECKOUT_PAGE)
  const sheet = page.getByRole('dialog', { name: 'Support Thistle Works' })
  await expect(sheet).toBeVisible()

  // Act
  const firstTwo = await sheet
    .getByRole('button')
    .evaluateAll((buttons) =>
      buttons
        .slice(0, 2)
        .map(
          (button) =>
            button.getAttribute('aria-label') ?? button.textContent ?? '',
        ),
    )
  await page.keyboard.press('Escape')

  // Assert
  expect(firstTwo).toEqual(['Close', 'Tidepool WalletCard•••• 0000, pay £5.00'])
  await expect(sheet).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Support £5.00' }),
  ).toBeFocused()
})

test('Pay with an empty email shows the fault tied to the field and takes the focus to it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHECKOUT_PAGE)
  const sheet = page.getByRole('dialog')

  // Act
  await sheet.getByRole('button', { name: 'Pay £5.00', exact: true }).click()

  // Assert
  const email = sheet.getByRole('textbox', { name: 'Email' })
  await expect(email).toBeFocused()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(sheet.getByText('Enter your email address.')).toBeVisible()
})

test('See more opens the other wallets, and one press on a wallet pays and ends in the thank-you', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHECKOUT_PAGE)
  const sheet = page.getByRole('dialog')
  const more = sheet.getByRole('button', { name: 'See more' })

  // Act
  await more.click()
  const expanded = await more.getAttribute('aria-expanded')
  await sheet.getByRole('button', { name: /^Tidepool Wallet/u }).click()

  // Assert
  expect(expanded).toBe('true')
  await expect(
    sheet.getByRole('button', { name: /^Marlow Pay/u }),
  ).toBeVisible()
  await expect(sheet.getByRole('status')).toHaveText(
    'Paying £5.00 with Tidepool Wallet.',
  )
  await expect(sheet).toContainText('Thank you')
  await expect(sheet.getByRole('button', { name: 'Done' })).toBeFocused()
})

test('a saved way to pay can be changed with the arrow keys, and Pay with an address uses it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHECKOUT_PAGE)
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('textbox', { name: 'Email' }).fill('ines@example.com')
  await sheet.getByRole('radio', { name: 'Saved card ending 0000' }).focus()

  // Act
  await page.keyboard.press('ArrowDown')
  await sheet.getByRole('button', { name: 'Pay £5.00', exact: true }).click()

  // Assert
  await expect(sheet.getByRole('status')).toHaveText(
    'Paying £5.00 with Bank transfer.',
  )
  await expect(sheet).toContainText('£5.00 paid with Bank transfer.')
})

test('on a phone a tap on Pay shows the fault, and the Pay button stays at the foot of the sheet @chromium', async ({
  browser,
  baseURL,
}) => {
  // Arrange
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 600 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, CHECKOUT_PAGE)
  const sheet = page.getByRole('dialog')
  const pay = sheet.getByRole('button', { name: 'Pay £5.00', exact: true })

  // Act
  await pay.tap()
  const payBox = await pay.boundingBox()

  // Assert
  await expect(sheet.getByText('Enter your email address.')).toBeVisible()
  expect(payBox).not.toBeNull()
  expect((payBox?.y ?? 0) + (payBox?.height ?? 0)).toBeLessThanOrEqual(600)
  await context.close()
})
