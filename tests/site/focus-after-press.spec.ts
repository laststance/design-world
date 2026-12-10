import { expect, test } from '@playwright/test'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * Focus never falls to the page body (`DESIGN.md`, "Focus never falls to the page body" and "A popup that a press outside
 * closes gives the focus back to its button"): the presses of issue #574, each of a control that only a press or typing
 * brings, so that the sweep of every control shown on arrival (`specimen-presses.spec.ts`) cannot reach it. The phone
 * sheet's last row of the floating navbar (`pr562-dr-101`), the card grid's Clear search (`pr563-dr-106`), and a press
 * outside the HUD panel's settings and an Escape from inside them (`pr563-dr-104`, `pr563-mi-104`, `pr563-dr-102`,
 * `pr563-mi-101`), by a mouse, the keyboard and a finger.
 */

/** How a reader presses: a mouse's click, Enter on the focused control, or a finger's tap. */
type Way = 'mouse' | 'keyboard' | 'touch'

/** The three ways, each test run once for each. */
const WAYS: readonly Way[] = ['mouse', 'keyboard', 'touch']

/**
 * Opens a page in a window of its own, with a touch screen when the reader presses with a finger.
 *
 * @param browser - The project's browser.
 * @param way - How the reader presses.
 * @param width - The window's width in px.
 * @returns The context, to close at the end, and its page.
 */
async function windowFor(
  browser: Browser,
  way: Way,
  width: number,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    hasTouch: way === 'touch',
    reducedMotion: 'reduce',
  })
  return { context, page: await context.newPage() }
}

/**
 * Presses a control the way the reader does: a click, Enter with the focus on it, or a tap.
 *
 * @param page - The page.
 * @param control - The control.
 * @param way - How the reader presses.
 */
async function press(page: Page, control: Locator, way: Way): Promise<void> {
  // A mouse clicks, a finger taps, and the keyboard presses Enter on the control it has reached
  if (way === 'mouse') {
    await control.click()
  } else if (way === 'touch') {
    await control.tap()
  } else {
    await control.focus()
    await page.keyboard.press('Enter')
  }
}

// One test for each way of pressing
for (const way of WAYS) {
  test(`the floating navbar's phone sheet gives the focus back to Menu when its last row, Get Cindermoth, closes it (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, 390)
    await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
    const menu = page.getByRole('button', { name: 'Menu' })
    await press(page, menu, way)
    const lastRow = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Get Cindermoth' })
    await expect(lastRow).toBeVisible()

    // Act
    await press(page, lastRow, way)

    // Assert
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeFocused()
    await expect(menu).toBeInViewport()
    await context.close()
  })

  test(`the card grid's Clear search hands the focus to the search field it cleared as it goes with the empty result (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(
      browser,
      way,
      way === 'touch' ? 390 : 1280,
    )
    await openSpecimen(
      page,
      '/specimens/card-grid--catalogue-with-category-rail',
    )
    const search = page.getByRole('searchbox', { name: 'Search connectors' })
    await search.fill('zzzz')
    const clear = page.getByRole('button', { name: 'Clear search' })

    // Act
    await press(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await expect(search).toBeInViewport()
    await context.close()
  })
}

/** The HUD panel's three variants whose settings float over the bar as a popover, with the surface each one opens. */
const HUD_SURFACES = [
  { variant: 'card', surface: 'Settings card' },
  { variant: 'menu', surface: 'Settings menu' },
  { variant: 'panel', surface: 'Settings panel' },
] as const

// One test for each of the three HUD surfaces
for (const { variant, surface } of HUD_SURFACES) {
  // A press outside by a mouse and by a finger; the keyboard has Escape instead
  for (const way of ['mouse', 'touch'] as const) {
    test(`a press outside the HUD panel's ${surface.toLowerCase()} on the bar's state folds it and gives the focus back to Settings, not the page body (${way})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(
        browser,
        way,
        way === 'touch' ? 390 : 1280,
      )
      await openSpecimen(page, `/specimens/hud-panel--settings-${variant}`)
      const rest = page.locator('.cell.wide')
      const settings = rest.getByRole('button', {
        name: 'Settings',
        exact: true,
      })
      const opened = rest.getByRole('group', { name: surface })
      await press(page, settings, way)
      await expect(opened).toBeVisible()

      // Act
      await press(page, rest.locator('.hudbar .chip'), way)

      // Assert
      await expect(opened).toBeHidden()
      await expect(settings).toBeFocused()
      await expect(settings).toBeInViewport()
      await context.close()
    })
  }

  // A laptop's window and a phone's
  for (const width of [1280, 390]) {
    test(`Escape from inside the HUD panel's ${surface.toLowerCase()} folds it and leaves the ring on Settings inside the window at ${String(width)} px`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, 'keyboard', width)
      await openSpecimen(page, `/specimens/hud-panel--settings-${variant}`)
      const rest = page.locator('.cell.wide')
      const settings = rest.getByRole('button', {
        name: 'Settings',
        exact: true,
      })
      const opened = rest.getByRole('group', { name: surface })
      await press(page, settings, 'keyboard')
      await expect(opened).toBeVisible()
      // Safari's own Tab skips buttons unless a setting is on, so the Tab sets the keyboard's mode and the focus moves by script
      await page.keyboard.press('Tab')
      await opened.locator('input').first().focus()

      // Act
      await page.keyboard.press('Escape')

      // Assert
      await expect(opened).toBeHidden()
      await expect(settings).toBeFocused()
      await expect(settings).toBeInViewport({ ratio: 1 })
      await expect(settings).toHaveCSS('outline-style', 'solid')
      await context.close()
    })
  }
}
