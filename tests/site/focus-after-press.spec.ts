import { expect, test } from '@playwright/test'
import type {
  Browser,
  BrowserContext,
  FrameLocator,
  Locator,
  Page,
} from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { openSpecimen } from './specimen-feedback.ts'
import { pressTab } from './tab-key.ts'

/**
 * Focus never falls to the page body, and a focus that a script hands on says whose it is (`DESIGN.md`, "Focus never
 * falls to the page body", "A focus that a script hands on says whose it is" and "A popup that a press outside closes
 * gives the focus back to its button"). The presses of issue #574, each of a control that only a press or typing
 * brings, so that the sweep of every control shown on arrival (`specimen-presses.spec.ts`) cannot reach it: the phone
 * sheet's last row of the floating navbar (`pr562-dr-101`), the card grid's Clear search (`pr563-dr-106`), and a press
 * outside the HUD panel's settings and an Escape from inside them (`pr563-dr-104`, `pr563-mi-104`, `pr563-dr-102`,
 * `pr563-mi-101`). The controls of issue #605, which hand the focus to the button that opened the thing or to what takes
 * its place. Then the hand-overs of issue #655, whose new focus draws the keyboard's ring after a key and none after a
 * press of a mouse or a finger, on the specimen's page and in the entry's stage, and entering the stage itself; the
 * controls of #626 and #594 that dropped the focus to the page body; the first new note of Load more, which drew no ring
 * (#627); and the alerts' Close, which dropped the focus in WebKit (#628).
 */

/** How a reader presses: a mouse's click, Enter (or Space) on the focused control, or a finger's tap. */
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
 * Presses a control the way the reader does: a click, a key with the focus on it, or a tap.
 *
 * @param page - The page.
 * @param control - The control.
 * @param way - How the reader presses.
 * @param key - The key the keyboard presses: Enter for a button or a link, Space for a check box.
 */
async function press(
  page: Page,
  control: Locator,
  way: Way,
  key: 'Enter' | 'Space' = 'Enter',
): Promise<void> {
  // A mouse clicks, a finger taps, and the keyboard presses its key on the control it has reached
  if (way === 'mouse') {
    await control.click()
  } else if (way === 'touch') {
    await control.tap()
  } else {
    await control.focus()
    await page.keyboard.press(key)
  }
}

/**
 * Presses a control whose press hands the focus on, the way that tells a browser's guess from a script that says whose
 * the focus is: a mouse clicks once the keyboard's ring stands on the control, since a browser that guesses copies that
 * ring onto the next focus (`pr631-mi-102`, a Tab and then a click); a finger taps; the keyboard presses its key.
 *
 * @param page - The page.
 * @param control - The control.
 * @param way - How the reader presses.
 * @param key - The key the keyboard presses: Enter for a button, Space for a check box.
 */
async function pressHandingOn(
  page: Page,
  control: Locator,
  way: Way,
  key: 'Enter' | 'Space' = 'Enter',
): Promise<void> {
  // The keyboard's ring stands on the control before the mouse presses it
  if (way === 'mouse') {
    // Safari's own Tab skips buttons unless a setting is on, so the Tab sets the keyboard's mode and the focus moves by script
    await page.keyboard.press('Tab')
    await control.focus()
  }
  await press(page, control, way, key)
}

/**
 * Reads whether an element draws the keyboard's ring by the browser's own rule: whether it matches `:focus-visible`.
 *
 * @param element - The element that holds the focus.
 * @returns Whether it matches.
 */
async function drawsKeyboardRing(element: Locator): Promise<boolean> {
  return element.evaluate((node) => node.matches(':focus-visible'))
}

/**
 * Asserts that a control took the focus and that the focus says whose it is: the keyboard's ring after a key, none
 * after a press of a mouse or a finger.
 *
 * @param element - The control that should hold the focus.
 * @param way - How the reader pressed.
 */
async function expectFocusSaysWhose(element: Locator, way: Way): Promise<void> {
  await expect(element).toBeFocused()
  expect(await drawsKeyboardRing(element)).toBe(way === 'keyboard')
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
    await expectFocusSaysWhose(menu, way)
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
    test(`a press outside the HUD panel's ${surface.toLowerCase()} on the bar's state folds it and gives the focus back to Settings with no ring, not the page body (${way})`, async ({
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
      await expectFocusSaysWhose(settings, way)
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

// One test for each way of pressing, for each control of issue #605 (and the ring of its hand-over, issue #655)
for (const way of WAYS) {
  test(`an item of the access key's Edit menu that runs closes the menu and gives the focus back to Edit, with the keyboard's ring only after a key (${way})`, async ({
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
    await pressHandingOn(page, cut, way)

    // Assert
    await expect(page.locator('[data-command]')).toHaveText('Last command: Cut')
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await expectFocusSaysWhose(edit, way)
    await expect(edit).toBeInViewport()
    await context.close()
  })

  test(`the access key's on-screen T, which runs Cut and so leaves the pad, hands the focus to E, the key in its place, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
    const keyT = page.getByRole('button', { name: 'Key T' })

    // Act
    await pressHandingOn(page, keyT, way)

    // Assert
    await expect(keyT).toHaveCount(0)
    await expectFocusSaysWhose(page.getByRole('button', { name: 'Key E' }), way)
    await context.close()
  })

  test(`the applied filters' Clear all goes with the chips it takes away and gives the focus to the Filter button, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--filter-chips')
    const clearAll = page.getByRole('button', { name: 'Clear all' })

    // Act
    await pressHandingOn(page, clearAll, way)

    // Assert
    await expect(clearAll).toHaveCount(0)
    await expectFocusSaysWhose(
      page.getByRole('button', { name: 'Filter 0 applied' }),
      way,
    )
    await context.close()
  })

  test(`the preset bar's Clear goes with the filters it takes away and gives the focus to All, the period's first choice, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--preset-bar')
    const clear = page.getByRole('button', { name: 'Clear', exact: true })

    // Act
    await pressHandingOn(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    const all = page.getByRole('radio', { name: 'All' })
    await expect(all).toBeChecked()
    await expectFocusSaysWhose(all, way)
    await context.close()
  })

  test(`the two selects' Clear goes with the filters it takes away and gives the focus to the Period select it cleared, whose label draws the ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/applied-filters--two-selects')
    const clear = page.getByRole('button', { name: 'Clear', exact: true })
    const period = page.getByRole('combobox', { name: 'Period' })
    const periodLabel = page.locator('label').filter({ has: period })

    // Act
    await pressHandingOn(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    await expect(period).toHaveValue('all')
    await expectFocusSaysWhose(period, way)
    await expect(periodLabel).toHaveCSS(
      'outline-style',
      way === 'keyboard' ? 'solid' : 'none',
    )
    await context.close()
  })

  test(`the standard bottom sheet's Close gives the focus to the pin of the trail it showed, with the keyboard's ring only after a key (${way})`, async ({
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
    await pressHandingOn(page, close, way)

    // Assert
    await expect(close).toBeHidden()
    await expectFocusSaysWhose(secondPin, way)
    await expect(secondPin).toBeInViewport()
    await context.close()
  })

  test(`the recipe chips' Add Salt, which goes once Salt is added, hands the focus to Add Basil in its place, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/chip--recipe-chips')
    const addSalt = page.getByRole('button', { name: 'Add Salt' })

    // Act
    await pressHandingOn(page, addSalt, way)

    // Assert
    await expect(addSalt).toHaveCount(0)
    await expect(
      page.getByRole('list', { name: 'Ingredients' }).getByText('Salt'),
    ).toBeVisible()
    await expectFocusSaysWhose(
      page.getByRole('button', { name: 'Add Basil' }),
      way,
    )
    await context.close()
  })

  test(`Load more hands the focus to the list it loads into while the placeholders stand, then to the first new note, which draws the white ring only after a key (${way})`, async ({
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
    await holdThePageClock(page)

    // Act
    await pressHandingOn(page, loadMore, way)

    // Assert
    await expect(loadMore).toHaveCount(0)
    await expectFocusSaysWhose(list, way)
    await turnThePageClock(page, 700)
    const firstNewNote = page
      .getByRole('listitem')
      .filter({ hasText: 'Harbour recipe 9' })
    await expectFocusSaysWhose(firstNewNote, way)
    await expect(firstNewNote).toHaveCSS(
      'outline-style',
      way === 'keyboard' ? 'solid' : 'none',
    )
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
    await pressHandingOn(page, detach, way)

    // Assert
    await expect(detach).toHaveCount(0)
    const colour = page.getByRole('textbox', { name: 'Colour' })
    await expect(colour).toBeFocused()
    await expect(colour).toBeInViewport()
    await context.close()
  })

  test(`the combo gems' Next page gives the focus to the heading of the stage-clear card in its place, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/reading-progress--combo-gems')
    const nextPage = page.getByRole('button', { name: 'Next page' })

    // Act
    await pressHandingOn(page, nextPage, way)

    // Assert
    await expect(nextPage).toHaveCount(0)
    const stageClear = page.getByRole('heading', { name: 'Stage clear' })
    await expectFocusSaysWhose(stageClear, way)
    await expect(stageClear).toBeInViewport()
    await context.close()
  })
}

// One test for each way of pressing, for each hand-over of issue #655 outside issue #605
for (const way of WAYS) {
  // Save keeps the change and Cancel throws it away: both give the focus back to the value
  for (const ending of ['Save', 'Cancel'] as const) {
    test(`the inline edit's ${ending} gives the focus back to the value, with the keyboard's ring only after a key (${way})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await openSpecimen(page, '/specimens/inline-edit--project-details')
      const row = page.locator('[data-row="project name"]')
      await press(page, row.getByRole('button', { name: /Project name/ }), way)
      // The reader types the new value key by key, as the reviews did, over the value the open edit selected
      await row.getByRole('textbox').pressSequentially('Harbour Cup final')
      const button = row.getByRole('button', { name: ending })

      // Act
      // The field the reader typed in holds the focus, with the ring a field always draws, while Save or Cancel is
      // pressed: no Tab first, which leaves the field and so keeps the change in Safari, whose Tab skips buttons
      await press(page, button, way)

      // Assert
      await expect(row.getByRole('textbox')).toHaveCount(0)
      await expectFocusSaysWhose(
        row.getByRole('button', { name: /Project name/ }),
        way,
      )
      await context.close()
    })
  }

  test(`the legal strip banner's Close the notice hands the focus to the Drafts heading, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/banner--legal-strip-dismiss')
    const close = page.getByRole('button', { name: 'Close the notice' })

    // Act
    await pressHandingOn(page, close, way)

    // Assert
    await expectFocusSaysWhose(
      page.getByRole('heading', { name: 'Drafts', level: 1 }),
      way,
    )
    await context.close()
  })

  // The push drawer and the inline drawer close the same way, from the panel beside the list
  for (const drawer of ['push', 'inline'] as const) {
    test(`the ${drawer} drawer's Close gives the focus back to Release notes, the row that opened it, with the keyboard's ring only after a key (${way})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await openSpecimen(page, `/specimens/drawer--${drawer}?state=open`)
      const close = page.getByRole('button', { name: 'Close', exact: true })

      // Act
      await pressHandingOn(page, close, way)

      // Assert
      await expectFocusSaysWhose(
        page.getByRole('button', { name: 'Release notes' }),
        way,
      )
      await context.close()
    })
  }
}

/**
 * The static specimens whose press on a row takes the row away and hands the focus on (issue #614, the static rule of
 * `specimens/press-focus.ts`), each with the check box its row draws and the control that takes the focus: the first of
 * each name on the page.
 */
const STATIC_ROW_HAND_OVERS = [
  {
    page: 'settings--list-and-detail',
    pressed: 'Application',
    successor: { role: 'button', name: 'Sections' },
  },
] as const

// One test for each static hand-over of a row and each way of pressing
for (const { page: variant, pressed, successor } of STATIC_ROW_HAND_OVERS) {
  // A mouse, the keyboard's Space and a finger
  for (const way of WAYS) {
    test(`a press that takes "${pressed}" away on ${variant} hands the focus to ${successor.name}, with the keyboard's ring only after a key (${way})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await openSpecimen(page, `/specimens/${variant}`)
      // A row's name begins with its section's name and goes on with what the section holds
      const checkBox = page
        .getByRole('checkbox', { name: new RegExp(`^${pressed}`, 'u') })
        .first()
      const label = page.locator('label').filter({ has: checkBox }).first()
      // The keyboard's ring stands on the check box before the mouse presses the label that draws it
      if (way === 'mouse') {
        // Safari's own Tab skips controls unless a setting is on, so the Tab sets the keyboard's mode and the focus moves by script
        await page.keyboard.press('Tab')
        await checkBox.focus()
      }

      // Act
      // The keyboard reaches the check box itself, a pointer the label that draws it
      await press(page, way === 'keyboard' ? checkBox : label, way, 'Space')

      // Assert
      await expectFocusSaysWhose(
        page
          .getByRole(successor.role, { name: successor.name, exact: true })
          .first(),
        way,
      )
      await context.close()
    })
  }
}

/**
 * The ways a reader presses a static specimen's button: a mouse's click, Enter and Space on the focused button, and a
 * finger's tap. A button answers all four, where the label of a hidden check box it replaced took no Enter (#1039).
 */
const BUTTON_PRESSES = [
  { way: 'mouse', key: 'Enter', name: 'mouse' },
  { way: 'keyboard', key: 'Enter', name: 'Enter' },
  { way: 'keyboard', key: 'Space', name: 'Space' },
  { way: 'touch', key: 'Enter', name: 'touch' },
] as const

/**
 * The static specimens' buttons whose press takes the button away and hands the focus on (issues #614 and #1039, the
 * static rule of `specimens/press-focus.ts`): a cross that removes its pill, tag or token, and a toast's Dismiss. Each
 * names the button pressed, the first of its name on the page, and the button that takes the focus: the next cross,
 * after the last item the button that brings the items back, and after a toast's Dismiss its Show again.
 */
const STATIC_BUTTON_HAND_OVERS = [
  {
    page: 'pill--label-filter-button',
    pressed: 'Remove Zone 7',
    successor: 'Remove Shade',
  },
  {
    page: 'pill--label-filter-button',
    pressed: 'Remove Quarterly seed order for the school garden',
    successor: 'Restore pills',
  },
  { page: 'tag--states', pressed: 'Remove design', successor: 'Remove urgent' },
  { page: 'tag--states', pressed: 'Remove billing', successor: 'Restore tags' },
  {
    page: 'token-field--states',
    pressed: 'Remove design@example.com',
    successor: 'Remove billing@example.com',
  },
  { page: 'toast--states', pressed: 'Dismiss', successor: 'Show again' },
] as const

// One test for each static hand-over of a button and each way of pressing
for (const { page: variant, pressed, successor } of STATIC_BUTTON_HAND_OVERS) {
  // A mouse, Enter, Space and a finger
  for (const { way, key, name } of BUTTON_PRESSES) {
    test(`a press that takes "${pressed}" away on ${variant} hands the focus to ${successor}, with the keyboard's ring only after a key (${name})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await openSpecimen(page, `/specimens/${variant}`)
      // The pressed button is read again once it is hidden, so hidden buttons are counted too
      const button = page
        .getByRole('button', {
          name: pressed,
          exact: true,
          includeHidden: true,
        })
        .first()

      // Act
      await pressHandingOn(page, button, way, key)

      // Assert
      await expect(button).toBeHidden()
      await expectFocusSaysWhose(
        page.getByRole('button', { name: successor, exact: true }).first(),
        way,
      )
      await context.close()
    })
  }
}

// One test for each way of pressing the last recipient's cross
for (const { way, key, name } of BUTTON_PRESSES) {
  test(`a press that takes the last recipient away hands the focus to the Add a recipient field after it (${name})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/token-field--states')
    const cross = page.getByRole('button', {
      name: 'Remove support@example.com',
      exact: true,
      includeHidden: true,
    })

    // Act
    await pressHandingOn(page, cross, way, key)

    // Assert
    await expect(cross).toBeHidden()
    // A text field draws its ring on every focus, so only the focus itself is read
    await expect(
      page.getByRole('textbox', { name: 'Add a recipient', exact: true }),
    ).toBeFocused()
    await context.close()
  })
}

test("Enter on a removable tag's cross takes the tag away and hands the focus to the next cross, with the keyboard's ring (#1039)", async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 1280)
  await openSpecimen(page, '/specimens/tag--states')
  const removableDesign = page.locator('form').getByText('Design', {
    exact: true,
  })
  await expect(removableDesign).toBeVisible()
  await page.getByRole('button', { name: 'Remove design', exact: true }).focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(removableDesign).toBeHidden()
  await expectFocusSaysWhose(
    page.getByRole('button', { name: 'Remove urgent', exact: true }),
    'keyboard',
  )
  await context.close()
})

test("Enter on a toast's Dismiss takes the toast away and hands the focus to Show again, with the keyboard's ring (#1039)", async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 1280)
  await openSpecimen(page, '/specimens/toast--states')
  const restToast = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Rest', exact: true }) })
    .getByRole('status', { includeHidden: true })
  await expect(restToast).toBeVisible()
  await page
    .getByRole('button', { name: 'Dismiss', exact: true })
    .first()
    .focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(restToast).toBeHidden()
  await expectFocusSaysWhose(
    page.getByRole('button', { name: 'Show again', exact: true }).first(),
    'keyboard',
  )
  await context.close()
})

test("Enter on the profile's Follow turns it to Following and keeps the focus on it with the keyboard's ring, and a second Enter turns it back (#1039)", async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 1280)
  await openSpecimen(page, '/specimens/profile-page--states')
  await page
    .getByRole('button', { name: 'Follow', exact: true })
    .first()
    .focus()

  // Act
  await page.keyboard.press('Enter')
  const following = page
    .getByRole('button', { name: 'Following', exact: true })
    .first()
  await expect(following).toBeVisible()
  await expectFocusSaysWhose(following, 'keyboard')
  await page.keyboard.press('Enter')

  // Assert
  await expectFocusSaysWhose(
    page.getByRole('button', { name: 'Follow', exact: true }).first(),
    'keyboard',
  )
  await expect(page.getByText('Following', { exact: true })).toHaveCount(3)
  await expect(
    page.getByText('Following', { exact: true }).first(),
  ).toBeHidden()
  await context.close()
})

// Each row of the hidden affordance in turn: the one with no sign and the one with its chevron
for (const { row, details } of [
  { row: 'Order #4821', details: 'Delivered 3 May. 2 items.' },
  { row: 'Order #4822', details: 'Delivered 5 May. 1 item.' },
]) {
  test(`Enter on the affordance's row ${row} opens its details and keeps the focus on the row with the keyboard's ring, and a second Enter folds them (#1039)`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, 'keyboard', 1280)
    await openSpecimen(page, '/specimens/affordance--signs')
    const orderRow = page.getByRole('button', { name: row, exact: true })
    const orderDetails = page.getByText(details, { exact: true })
    await expect(orderDetails).toBeHidden()
    await orderRow.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(orderDetails).toBeVisible()
    await expectFocusSaysWhose(orderRow, 'keyboard')
    await page.keyboard.press('Enter')

    // Assert
    await expect(orderDetails).toBeHidden()
    await expectFocusSaysWhose(orderRow, 'keyboard')
    await context.close()
  })
}

test('Show again under the stacked toasts brings back all three once each was dismissed, and hands the focus to the last Dismiss (#1039)', async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 1280)
  await openSpecimen(page, '/specimens/toast--states')
  const stack = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Stacked' }) })
  const toasts = stack.getByRole('status')
  const dismissOf = (words: string): Locator =>
    toasts
      .filter({ hasText: words })
      .getByRole('button', { name: 'Dismiss', exact: true })
  const showAgain = stack.getByRole('button', {
    name: 'Show again',
    exact: true,
    includeHidden: true,
  })
  await dismissOf('Invoice sent').focus()
  // Each toast of the stack in turn, by Enter on its Dismiss: the focus goes to the next toast's Dismiss, and from the
  // last one to Show again, before the next key
  for (const next of [
    dismissOf('Draft saved'),
    dismissOf('Link copied'),
    showAgain,
  ]) {
    await page.keyboard.press('Enter')
    await expect(next).toBeFocused()
  }
  await expect(toasts).toHaveCount(0)

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(toasts.filter({ hasText: 'Invoice sent' })).toBeVisible()
  await expect(toasts.filter({ hasText: 'Draft saved' })).toBeVisible()
  await expect(toasts.filter({ hasText: 'Link copied' })).toBeVisible()
  await expect(showAgain).toBeHidden()
  await expectFocusSaysWhose(dismissOf('Link copied'), 'keyboard')
  await context.close()
})

/**
 * Enters an entry's stage the way the reader does: a click or a tap on the stage ("Operate the specimen" lies over the
 * whole of it), or Enter on it.
 *
 * @param page - The entry page.
 * @param way - How the reader presses.
 * @returns The stage's frame.
 */
async function enterStage(page: Page, way: Way): Promise<FrameLocator> {
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached({ timeout: 15_000 })
  await press(page, operate, way)
  const frame = page.frameLocator('iframe.stage-frame')
  // Wait for the frame root to drop inert once the asynchronous enter message arrives (tests/site/stage.spec.ts)
  await expect(frame.locator('html')).not.toHaveAttribute('inert')
  return frame
}

/** The entries whose stage a reader enters, with the control where the work starts (issue #655, `pr608-mi-104`). */
const STAGE_ENTRIES = [
  {
    address:
      '/atlas/components/choice-cards?variant=choice-cards--billing-period-bar',
    start: { role: 'button', name: /Upgrade and pay/ },
  },
  {
    address:
      '/atlas/components/inline-edit?variant=inline-edit--project-details',
    start: { role: 'button', name: /Project name/ },
  },
  {
    address: '/atlas/components/drawer?variant=drawer--push',
    start: { role: 'button', name: 'Close' },
  },
  {
    address: '/atlas/components/banner?variant=banner--legal-strip-dismiss',
    start: { role: 'button', name: 'Close the notice' },
  },
] as const

// One test for each entry and each way of entering
for (const { address, start } of STAGE_ENTRIES) {
  // A mouse, the keyboard and a finger
  for (const way of WAYS) {
    test(`entering the stage of ${address} puts the focus on where the work starts, with the keyboard's ring only after a key and no scroll after a press (${way})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await page.goto(address)
      const operate = page.getByRole('button', { name: 'Operate the specimen' })
      await expect(operate).toBeAttached({ timeout: 15_000 })
      await operate.scrollIntoViewIfNeeded()
      const scrollBefore = await page.evaluate(() => window.scrollY)

      // Act
      const frame = await enterStage(page, way)

      // Assert
      await expectFocusSaysWhose(
        frame.getByRole(start.role, { name: start.name, exact: true }),
        way,
      )
      // A press scrolls nothing; the keyboard's ring is brought into the entry page's window, frame and all
      if (way !== 'keyboard') {
        expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
      } else {
        const windowHeight = page.viewportSize()?.height ?? 0
        // The entry page may scroll smoothly to the control: read its place until the scroll has brought it in
        await expect
          .poll(async () => {
            const box = await frame
              .getByRole(start.role, { name: start.name, exact: true })
              .boundingBox()
            // Half a pixel of rounding: the frame stands at a fraction of a pixel (Upgrade and pay's foot at 844.14 of 844)
            return [
              (box?.y ?? -1) >= -0.5,
              (box?.y ?? 0) + (box?.height ?? 0) <= windowHeight + 0.5,
            ]
          })
          .toEqual([true, true])
      }
      await context.close()
    })
  }
}

test("a key that enters the choice cards' stage while Upgrade and pay stands under the window's foot brings it into the window with the keyboard's ring", async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 1280)
  await page.goto(
    '/atlas/components/choice-cards?variant=choice-cards--billing-period-bar',
  )
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached({ timeout: 15_000 })
  await operate.focus()
  // The reader scrolls back to the page's top with the focus on the stage, so its start control lies under the foot
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  const frame = page.frameLocator('iframe.stage-frame')
  const upgrade = frame.getByRole('button', { name: /Upgrade and pay/ })

  // Act
  await page.keyboard.press('Enter')

  // Assert
  // A focus that kept the page still left the ring under the window's foot, measured in the frame's window alone
  await expectFocusSaysWhose(upgrade, 'keyboard')
  const windowHeight = page.viewportSize()?.height ?? 0
  await expect
    .poll(async () => {
      const box = await upgrade.boundingBox()
      return [
        (box?.y ?? -1) >= -0.5,
        (box?.y ?? 0) + (box?.height ?? 0) <= windowHeight + 0.5,
      ]
    })
    .toEqual([true, true])
  await context.close()
})

// One test for each way of pressing, for the hand-overs that the reviews found in the entry's stage
for (const way of WAYS) {
  test(`in the drawer's stage, the push drawer's Close gives the focus back to Release notes, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.goto('/atlas/components/drawer?variant=drawer--push')
    const frame = await enterStage(page, way)
    const close = frame.getByRole('button', { name: 'Close', exact: true })
    await expect(close).toBeFocused()

    // Act
    await press(page, close, way)

    // Assert
    await expectFocusSaysWhose(
      frame.getByRole('button', { name: 'Release notes' }),
      way,
    )
    await context.close()
  })

  test(`in the inline edit's stage, Save gives the focus back to the value, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.goto(
      '/atlas/components/inline-edit?variant=inline-edit--project-details',
    )
    const frame = await enterStage(page, way)
    const row = frame.locator('[data-row="project name"]')
    await press(page, row.getByRole('button', { name: /Project name/ }), way)
    // The reader types the new value key by key, as the reviews did, over the value the open edit selected
    await row.getByRole('textbox').pressSequentially('Harbour Cup final')

    // Act
    await press(page, row.getByRole('button', { name: 'Save' }), way)

    // Assert
    await expect(row.getByRole('textbox')).toHaveCount(0)
    await expectFocusSaysWhose(
      row.getByRole('button', { name: /Project name/ }),
      way,
    )
    await context.close()
  })

  test(`in the banner's stage, the legal strip's Close the notice hands the focus to the Drafts heading, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.goto(
      '/atlas/components/banner?variant=banner--legal-strip-dismiss',
    )
    const frame = await enterStage(page, way)
    const close = frame.getByRole('button', { name: 'Close the notice' })
    await expect(close).toBeFocused()

    // Act
    await press(page, close, way)

    // Assert
    await expectFocusSaysWhose(
      frame.getByRole('heading', { name: 'Drafts', level: 1 }),
      way,
    )
    await context.close()
  })

  test(`in the applied filters' stage, the two selects' Clear gives the focus to the Period select, whose label draws the ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.goto(
      '/atlas/patterns/applied-filters?variant=applied-filters--two-selects',
    )
    const frame = await enterStage(page, way)
    const clear = frame.getByRole('button', { name: 'Clear', exact: true })
    const period = frame.getByRole('combobox', { name: 'Period' })

    // Act
    await press(page, clear, way)

    // Assert
    await expectFocusSaysWhose(period, way)
    await expect(frame.locator('label').filter({ has: period })).toHaveCSS(
      'outline-style',
      way === 'keyboard' ? 'solid' : 'none',
    )
    await context.close()
  })
}

// One test for each way of pressing, for each control of issue #626
for (const way of WAYS) {
  test(`the inspector's token button binds the fill and gives the focus to Detach in its place, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(
      page,
      '/specimens/inspector--token-aware-property-inspector',
    )
    await press(page, page.getByRole('button', { name: 'Detach' }), way)
    const bind = page.getByRole('button', { name: 'surface-primary' })

    // Act
    await pressHandingOn(page, bind, way)

    // Assert
    await expect(bind).toHaveCount(0)
    await expectFocusSaysWhose(
      page.getByRole('button', { name: 'Detach' }),
      way,
    )
    await context.close()
  })

  test(`the combo gems' Read again goes with the stage-clear card and gives the focus to Next page in its place, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/reading-progress--combo-gems')
    await press(page, page.getByRole('button', { name: 'Next page' }), way)
    const readAgain = page.getByRole('button', { name: 'Read again' })

    // Act
    await pressHandingOn(page, readAgain, way)

    // Assert
    await expect(readAgain).toHaveCount(0)
    await expectFocusSaysWhose(
      page.getByRole('button', { name: 'Next page' }),
      way,
    )
    await context.close()
  })

  test(`Load more's Clear search goes with the empty result and gives the focus to the search field it cleared (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/infinite-scroll--load-more')
    const search = page.getByRole('searchbox', { name: 'Search the notes' })
    await search.fill('zzz')
    const clear = page.getByRole('button', { name: 'Clear search' })

    // Act
    await pressHandingOn(page, clear, way)

    // Assert
    await expect(clear).toHaveCount(0)
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await context.close()
  })

  test(`the recipe chips' Clear filters goes with the filters it clears and gives the focus to the first filter chip, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/chip--recipe-chips')
    await press(page, page.getByRole('button', { name: 'Spicy' }), way)
    const clearFilters = page.getByRole('button', { name: 'Clear filters' })

    // Act
    await pressHandingOn(page, clearFilters, way)

    // Assert
    await expect(clearFilters).toHaveCount(0)
    await expectFocusSaysWhose(
      page.getByRole('button', { name: 'Vegetarian' }),
      way,
    )
    await context.close()
  })
}

// The keys that close the access key's Edit menu from inside it: a letter that runs an item, and Escape
for (const { key, outcome } of [
  { key: 't', outcome: 'runs Cut' },
  { key: 'Escape', outcome: 'closes the menu' },
] as const) {
  test(`the access key's physical ${key} from inside the open Edit menu ${outcome} and gives the focus to Edit with the keyboard's ring`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, 'keyboard', 1280)
    await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
    const edit = page.getByRole('button', { name: 'Edit', exact: true })
    await page.keyboard.press('c')
    await expect(
      page
        .getByRole('list', { name: 'Edit menu' })
        .getByRole('button', { name: 'Copy' }),
    ).toBeFocused()

    // Act
    await page.keyboard.press(key)

    // Assert
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await expectFocusSaysWhose(edit, 'keyboard')
    await context.close()
  })
}

// One test for each way of pressing, for the floating navbar's controls of issue #594
for (const way of WAYS) {
  test(`a pick in the floating navbar's Product dropdown closes it and gives the focus back to Product, with the keyboard's ring only after a key (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, 1280)
    await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
    const product = page.getByRole('button', { name: 'Product' })
    await press(page, product, way)
    const pick = page
      .getByRole('list', { name: 'Product pages' })
      .getByRole('link')
      .first()
    await expect(pick).toBeVisible()

    // Act
    await pressHandingOn(page, pick, way)

    // Assert
    await expect(product).toHaveAttribute('aria-expanded', 'false')
    await expectFocusSaysWhose(product, way)
    await context.close()
  })

  test(`the floating navbar's Get Cindermoth in the bar leads nowhere and keeps the focus (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, 1280)
    await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
    const getIt = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Get Cindermoth' })
    // The keyboard reaches the link as a Tab does, so that its focus is the keyboard's before Enter
    if (way === 'keyboard') {
      await page.keyboard.press('Tab')
    }

    // Act
    await press(page, getIt, way)

    // Assert
    await expectFocusSaysWhose(getIt, way)
    expect(await page.evaluate(() => window.location.hash)).toBe('')
    await context.close()
  })
}

test("Escape inside the floating navbar's phone sheet closes it and gives the focus back to Menu with the keyboard's ring", async ({
  browser,
}) => {
  // Arrange
  const { context, page } = await windowFor(browser, 'keyboard', 390)
  await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
  const menu = page.getByRole('button', { name: 'Menu' })
  await press(page, menu, 'keyboard')
  const row = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Contact us' })
  await expect(row).toBeVisible()
  await row.focus()

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expectFocusSaysWhose(menu, 'keyboard')
  await context.close()
})

/**
 * The static alerts whose close icon hides the alert and leaves Show it again, which brings it back (issues #628 and
 * #1039): the focus goes from the close icon to Show it again and back, never to the page body.
 */
const ALERT_CLOSES = [
  { page: 'inline-alert--states', close: 'Close the message' },
  { page: 'alert--states', close: 'Close the alert' },
  { page: 'banner--states', close: 'Close the banner' },
] as const

// One test for each alert and each way of pressing
for (const { page: variant, close } of ALERT_CLOSES) {
  // A mouse, Enter, Space and a finger
  for (const { way, key, name } of BUTTON_PRESSES) {
    test(`the close icon of ${variant} hides the alert and hands the focus to Show it again, which brings the alert back and hands the focus back, never to the page body (${name})`, async ({
      browser,
    }) => {
      // Arrange
      const { context, page } = await windowFor(browser, way, widthFor(way))
      await openSpecimen(page, `/specimens/${variant}`)
      // Each button is read again once it is hidden, so hidden buttons are counted too
      const closeIcon = page.getByRole('button', {
        name: close,
        exact: true,
        includeHidden: true,
      })
      const showAgain = page.getByRole('button', {
        name: 'Show it again',
        exact: true,
        includeHidden: true,
      })

      // Act
      await pressHandingOn(page, closeIcon, way, key)
      await expect(closeIcon).toBeHidden()
      await expectFocusSaysWhose(showAgain, way)
      await pressHandingOn(page, showAgain, way, key)

      // Assert
      await expect(showAgain).toBeHidden()
      await expect(closeIcon).toBeVisible()
      await expectFocusSaysWhose(closeIcon, way)
      await context.close()
    })
  }
}

/**
 * Goes into the search field states' Empty field the reader's way and types two letters, so that its Clear search
 * shows (#1129).
 *
 * @param page - The page, whose keyboard types.
 * @param scope - The page, or the stage's frame, that holds the specimen.
 * @param way - How the reader presses.
 * @returns The Empty field and its Clear search.
 */
async function typeIntoTheEmptyField(
  page: Page,
  scope: Page | FrameLocator,
  way: Way,
): Promise<{ field: Locator; clear: Locator }> {
  const form = scope.getByRole('search', { name: 'Search, empty' })
  // The Empty field has a native datalist, so its role is combobox rather than searchbox
  const field = form.getByLabel('Search invoices')
  // A mouse clicks the field and a finger taps it; the keyboard's focus stands in it
  if (way === 'keyboard') {
    await field.focus()
  } else {
    await press(page, field, way)
  }
  await expect(field).toBeFocused()
  await page.keyboard.type('ab')
  const clear = form.getByRole('button', { name: 'Clear search' })
  await expect(clear).toBeVisible()
  return { field, clear }
}

/**
 * Uses a field's Clear search the reader's way: a click, a tap, or Tab from the field to it and then Enter.
 *
 * @param page - The page, whose keyboard presses.
 * @param clear - The Clear search.
 * @param way - How the reader presses.
 */
async function useClearSearch(
  page: Page,
  clear: Locator,
  way: Way,
): Promise<void> {
  // The keyboard reaches Clear search by Tab from its field, as a reader does, and presses Enter on it
  if (way === 'keyboard') {
    await pressTab(page)
    await expect(clear).toBeFocused()
  }
  await press(page, clear, way)
}

// One test for each way of pressing, on the specimen's page and in the entry's stage (#1129, v1-wd-1200)
for (const way of WAYS) {
  test(`the search field states' Clear search gives the focus back to the Empty field it emptied, so that the next letters land there and no other state's words change (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await openSpecimen(page, '/specimens/search-field--states')
    const { field, clear } = await typeIntoTheEmptyField(page, page, way)

    // Act
    await useClearSearch(page, clear, way)

    // Assert
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
    await page.keyboard.type('cd')
    await expect(field).toHaveValue('cd')
    await expect(
      page
        .getByRole('search', { name: 'Search, with text' })
        .getByRole('searchbox'),
    ).toHaveValue('invoice 1041')
    await expect(
      page
        .getByRole('search', { name: 'Search, no result' })
        .getByRole('searchbox'),
    ).toHaveValue('invoce')
    await context.close()
  })

  test(`in the search field's stage, the states' Clear search gives the focus back to the Empty field it emptied, so that the next letters land there and no other state's words change (${way})`, async ({
    browser,
  }) => {
    // Arrange
    const { context, page } = await windowFor(browser, way, widthFor(way))
    await page.goto(
      '/atlas/components/search-field?variant=search-field--states',
    )
    const frame = await enterStage(page, way)
    const { field, clear } = await typeIntoTheEmptyField(page, frame, way)

    // Act
    await useClearSearch(page, clear, way)

    // Assert
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
    await page.keyboard.type('cd')
    await expect(field).toHaveValue('cd')
    await expect(
      frame
        .getByRole('search', { name: 'Search, with text' })
        .getByRole('searchbox'),
    ).toHaveValue('invoice 1041')
    await expect(
      frame
        .getByRole('search', { name: 'Search, no result' })
        .getByRole('searchbox'),
    ).toHaveValue('invoce')
    await context.close()
  })
}
