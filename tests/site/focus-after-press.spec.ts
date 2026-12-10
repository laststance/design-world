import { expect, test } from '@playwright/test'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * Focus never falls to the page body (`DESIGN.md`, "Focus never falls to the page body" and "A popup that a press outside
 * closes gives the focus back to its button"): the presses of issue #574, each of a control that only a press or typing
 * brings, so that the sweep of every control shown on arrival (`specimen-presses.spec.ts`) cannot reach it. The phone
 * sheet's last row of the floating navbar (`pr562-dr-101`), the card grid's Clear search (`pr563-dr-106`), and a press
 * outside the HUD panel's settings and an Escape from inside them (`pr563-dr-104`, `pr563-mi-104`, `pr563-dr-102`,
 * `pr563-mi-101`), by a mouse, the keyboard and a finger. Then the controls of issue #605, which the sweep presses on
 * arrival by a mouse and a finger and never by the keyboard (and Load more, which the end of its list coming into view
 * can take away before the sweep's press): each hands the focus to the button that opened the thing or to what takes its
 * place, by all three.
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

/**
 * The window a way of pressing gets: a phone's for a finger, a laptop's for a mouse and the keyboard.
 *
 * @param way - How the reader presses.
 * @returns The window's width in px.
 */
function widthFor(way: Way): number {
  return way === 'touch' ? 390 : 1280
}

// One test for each way of pressing, for each control of issue #605
for (const way of WAYS) {
  test(`an item of the access key's Edit menu that runs closes the menu and gives the focus back to Edit (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
    const edit = page.getByRole('button', { name: 'Edit', exact: true })
    const cut = page
      .getByRole('list', { name: 'Edit menu' })
      .getByRole('button', { name: 'Cut' })
    await expect(cut).toBeVisible()

    // Act
    await press(page, cut, way)

    // Assert
    await expect(page.locator('[data-command]')).toHaveText('Last command: Cut')
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await expect(edit).toBeFocused()
    await expect(edit).toBeInViewport()
    await context.close()
  })

  test(`the access key's on-screen T, which runs Cut and so leaves the pad, hands the focus to E, the key in its place (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
    const keyT = page.getByRole('button', { name: 'Key T' })

    // Act
    await press(page, keyT, way)

    // Assert
    await expect(keyT).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Key E' })).toBeFocused()
    await context.close()
  })

  test(`the applied filters' Clear all goes with the chips it takes away and gives the focus to the Filter button (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--filter-chips')
    const clearAll = page.getByRole('button', { name: 'Clear all' })

    // Act
    await press(page, clearAll, way)

    // Assert
    await expect(clearAll).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Filter 0 applied' }),
    ).toBeFocused()
    await context.close()
  })

  test(`the preset bar's Clear goes with the filters it takes away and gives the focus to All, the period's first choice (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--preset-bar')
    const clear = page.getByRole('button', { name: 'Clear', exact: true })

    // Act
    await press(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    const all = page.getByRole('radio', { name: 'All' })
    await expect(all).toBeChecked()
    await expect(all).toBeFocused()
    await context.close()
  })

  test(`the two selects' Clear goes with the filters it takes away and gives the focus to the Period select it cleared (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--two-selects')
    const clear = page.getByRole('button', { name: 'Clear', exact: true })

    // Act
    await press(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    const period = page.getByRole('combobox', { name: 'Period' })
    await expect(period).toHaveValue('all')
    await expect(period).toBeFocused()
    await context.close()
  })

  test(`the standard bottom sheet's Close gives the focus to the pin of the trail it showed (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/bottom-sheet--standard')
    const map = page.getByRole('group', { name: 'Map of three trails' })
    const secondPin = map.getByRole('button').nth(1)
    await press(page, secondPin, way)
    await expect(secondPin).toHaveAttribute('aria-pressed', 'true')
    const close = page.getByRole('button', { name: 'Close', exact: true })

    // Act
    await press(page, close, way)

    // Assert
    await expect(close).toBeHidden()
    await expect(secondPin).toBeFocused()
    await expect(secondPin).toBeInViewport()
    await context.close()
  })

  test(`the recipe chips' Add Salt, which goes once Salt is added, hands the focus to Add Basil in its place (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/chip--recipe-chips')
    const addSalt = page.getByRole('button', { name: 'Add Salt' })

    // Act
    await press(page, addSalt, way)

    // Assert
    await expect(addSalt).toHaveCount(0)
    await expect(
      page.getByRole('list', { name: 'Ingredients' }).getByText('Salt'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add Basil' })).toBeFocused()
    await context.close()
  })

  test(`Load more hands the focus to the list it loads into while the placeholders stand, then to the first new note (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.clock.install()
    await openSpecimen(page, '/specimens/infinite-scroll--load-more')
    // The end coming into view would load by itself and take the button away before the press
    await page
      .getByRole('checkbox', { name: 'Load when the end comes into view' })
      .uncheck()
    const loadMore = page.getByRole('button', { name: 'Load more' })
    const list = page.getByRole('region', {
      name: 'Field notes, loads more as you scroll',
    })
    // The clock stands still, so that the load does not end before the focus is read
    await page.clock.pauseAt(Date.now() + 1_000)

    // Act
    await press(page, loadMore, way)

    // Assert
    await expect(loadMore).toHaveCount(0)
    await expect(list).toBeFocused()
    await page.clock.runFor(700)
    await expect(
      page.getByRole('listitem').filter({ hasText: 'Harbour recipe 9' }),
    ).toBeFocused()
    await context.close()
  })

  test(`the inspector's Detach goes with the token it takes off and gives the focus to the colour field in its place (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(
      page,
      '/specimens/inspector--token-aware-property-inspector',
    )
    const detach = page.getByRole('button', { name: 'Detach' })

    // Act
    await press(page, detach, way)

    // Assert
    await expect(detach).toHaveCount(0)
    const colour = page.getByRole('textbox', { name: 'Colour' })
    await expect(colour).toBeFocused()
    await expect(colour).toBeInViewport()
    await context.close()
  })

  test(`the combo gems' Next page gives the focus to the heading of the stage-clear card in its place (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/reading-progress--combo-gems')
    const nextPage = page.getByRole('button', { name: 'Next page' })

    // Act
    await press(page, nextPage, way)

    // Assert
    await expect(nextPage).toHaveCount(0)
    const stageClear = page.getByRole('heading', { name: 'Stage clear' })
    await expect(stageClear).toBeFocused()
    await expect(stageClear).toBeInViewport()
    await context.close()
  })
}
