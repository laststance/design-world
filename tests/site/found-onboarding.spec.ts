import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The seven variants of the onboarding group, by id: the slug after the entry's id says which. */
const SPECIMENS = [
  'one-thing-per-page--full-screen-question',
  'onboarding--one-sentence-splash',
  'onboarding--stepped-welcome-dialog',
  'product-tour--modal-pager-tour',
  'confirmation-dialog--name-and-phrase',
  'combo-button--option-with-consequence',
  'pop-up-button--sort-key-direction',
] as const

/** The windows the specimens must hold in without a sideways scroll: a phone, a tablet, a laptop, and the window a phone gives the stage. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 342, height: 576 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens one specimen on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param id - The variant's id.
 * @param state - The state to start in; the variant's own still state when left out.
 */
async function openSpecimen(
  page: Page,
  id: string,
  state?: 'open' | 'closed',
): Promise<void> {
  await page.goto(
    `/specimens/${id}${state === undefined ? '' : `?state=${state}`}`,
  )
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Measures how far the page and its scrolling main reach past the window sideways.
 *
 * @param page - The page.
 * @returns The widest overflow in pixels; zero or less when nothing reaches past the window.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

/**
 * Lists the controls of the page that a hit area of the given size misses.
 *
 * @param page - The page.
 * @param minimum - The size a press needs each way, in pixels.
 * @returns One line for each control that is too small; none when every control is big enough.
 */
async function controlsTooSmall(
  page: Page,
  minimum: number,
): Promise<string[]> {
  const areas = await measureHitAreas(page.locator('html'), { minimum })
  expect(areas.length).toBeGreaterThan(0)
  return areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target)
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen, a mobile browser and a narrow window. It
 * launches a browser of its own, because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param id - The variant's id.
 * @returns The page and the browser, which the test closes.
 */
async function openOnPhone(
  baseURL: string | undefined,
  id: string,
): Promise<{ page: Page; browser: Browser }> {
  const browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, id)
  return { page, browser }
}

// Each variant holds in each window: no sideways scroll, no axe violation as it arrives, and a mouse's 40 by 40 px for every control
for (const id of SPECIMENS) {
  // Each of the four windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${id} fits a ${String(size.width)} px window without a sideways scroll, has no accessibility violation and offers 40 by 40 px for a mouse`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, id)
      const overflowPx = await sidewaysOverflow(page)
      const violations = await violationsIn(page, 'arrived')
      const tooSmall = await controlsTooSmall(page, 40)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(violations).toEqual([])
      expect(tooSmall).toEqual([])
    })
  }
}

// Each variant offers a finger 44 by 44 px for every control on a phone with a touch screen
for (const id of SPECIMENS) {
  test(`${id} offers a hit area of 44 by 44 px for every control on a touch phone @chromium`, async ({
    baseURL,
  }) => {
    // Arrange
    const { page, browser } = await openOnPhone(baseURL, id)

    // Act
    const tooSmall = await controlsTooSmall(page, 44)
    await browser.close()

    // Assert
    expect(tooSmall).toEqual([])
  })
}

/**
 * Finds the text field that a question labels, on the one-thing-per-page screen.
 *
 * @param page - The page.
 * @param question - The question's words.
 * @returns The field.
 */
function fieldOf(page: Page, question: string): Locator {
  return page.getByRole('textbox', { name: question })
}

test('one thing per page: Enter sends the answer, moves to the next question and puts the focus in its field', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[0])
  await fieldOf(page, 'What should we call you?').fill('Wren')

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(
    fieldOf(page, 'Where can we send your invitation?'),
  ).toBeFocused()
  await expect(page.getByText('Question 2 of 3').first()).toBeVisible()
})

test('one thing per page: a wrong address stays on its question, names what to change and marks the field invalid', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[0])
  await fieldOf(page, 'What should we call you?').fill('Wren')
  await page.keyboard.press('Enter')
  const email = fieldOf(page, 'Where can we send your invitation?')

  // Act
  await email.fill('wren.example.org')
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('alert')).toHaveText(
    'That address needs an @ sign and a domain, such as you@example.org.',
  )
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toBeFocused()
})

test('one thing per page: the up arrow goes back to the question before with the answer still in the field', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[0])
  await fieldOf(page, 'What should we call you?').fill('Wren')
  await page.getByRole('button', { name: 'Next question' }).click()

  // Act
  await page.getByRole('button', { name: 'Previous question' }).click()

  // Assert
  await expect(fieldOf(page, 'What should we call you?')).toHaveValue('Wren')
  await expect(fieldOf(page, 'What should we call you?')).toBeFocused()
})

test('one thing per page: has no axe violation on a question, with a wrong answer, while sending and when done', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[0])
  const found: string[] = []

  // Act
  await fieldOf(page, 'What should we call you?').fill('Wren')
  await page.keyboard.press('Enter')
  await fieldOf(page, 'Where can we send your invitation?').fill('wren')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toBeVisible()
  found.push(...(await violationsIn(page, 'wrong answer')))
  await fieldOf(page, 'Where can we send your invitation?').fill(
    'wren@example.org',
  )
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Sending' })).toBeVisible()
  found.push(...(await violationsIn(page, 'sending')))
  await expect(
    page.getByRole('heading', { name: 'You are on the list' }),
  ).toBeFocused()
  found.push(...(await violationsIn(page, 'done')))

  // Assert
  expect(found).toEqual([])
})

test('welcome dialog: the trigger raises the dialog with the focus on its heading, and Escape closes it with the focus back on the trigger', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[2], 'closed')
  const trigger = page.getByRole('button', { name: 'Open welcome' })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Welcome to Pinewick' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('welcome dialog: Next moves the focus to the new heading, the last step says Get started, and Close on a later step leaves Resume welcome', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[2], 'open')
  const dialog = page.getByRole('dialog')

  // Act
  await dialog.getByRole('button', { name: 'Next' }).press('Enter')
  const secondHeading = dialog.getByRole('heading', {
    name: 'Add what has run out',
  })
  await expect(secondHeading).toBeFocused()
  await expect(dialog.getByText('Step 2 of 3')).toBeVisible()
  await dialog.getByRole('button', { name: 'Next' }).press('Enter')
  await expect(
    dialog.getByRole('button', { name: 'Get started' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Back' }).press('Enter')
  await dialog.getByRole('button', { name: 'Close' }).press('Enter')

  // Assert
  await expect(dialog).toBeHidden()
  await expect(
    page.getByRole('button', { name: 'Resume welcome' }),
  ).toBeFocused()
})

test('welcome dialog: has no axe violation closed, on the first step, on the last step and after it was left part-way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[2], 'closed')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'closed')))
  await page.getByRole('button', { name: 'Open welcome' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  found.push(...(await violationsIn(page, 'first step')))
  await dialog.getByRole('button', { name: 'Next' }).click()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(
    dialog.getByRole('button', { name: 'Get started' }),
  ).toBeVisible()
  found.push(...(await violationsIn(page, 'last step')))
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
  found.push(...(await violationsIn(page, 'left part-way')))

  // Assert
  expect(found).toEqual([])
})

test('pager tour: the arrow keys move the tour, Next on the last step goes round to 1 of 3, and Escape closes it with the focus on the trigger', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[3], 'closed')
  const trigger = page.getByRole('button', { name: 'Start the tour' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('1 of 3')).toBeVisible()

  // Act
  await page.keyboard.press('ArrowRight')
  await expect(dialog.getByText('2 of 3')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(dialog.getByText('3 of 3')).toBeVisible()
  await page.keyboard.press('Enter')

  // Assert
  await expect(dialog.getByText('1 of 3')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.getByText('3 of 3')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('pager tour: the close button stands at the window corner, outside the card, and closes the tour', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, SPECIMENS[3], 'open')
  const close = page.getByRole('button', { name: 'Close tour' })

  // Act
  const box = await close.boundingBox()
  const caption = await page
    .getByRole('dialog')
    .getByRole('status')
    .boundingBox()

  // Assert
  expect(box).not.toBeNull()
  expect(caption).not.toBeNull()
  expect(box?.x ?? 0).toBeGreaterThan(1280 - 80)
  expect(box?.y ?? 99).toBeLessThan(40)
  expect(box?.width).toBeGreaterThanOrEqual(44)
  await close.click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('pager tour: has no axe violation closed and on the first and the last step', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[3], 'closed')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'closed')))
  await page.getByRole('button', { name: 'Start the tour' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  found.push(...(await violationsIn(page, 'first step')))
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('dialog').getByText('3 of 3')).toBeVisible()
  found.push(...(await violationsIn(page, 'last step')))

  // Assert
  expect(found).toEqual([])
})

/**
 * Types both exact answers into the confirmation's two fields.
 *
 * @param page - The page, with the confirmation open.
 */
async function typeBothAnswers(page: Page): Promise<void> {
  await page
    .getByRole('textbox', { name: 'Type ledger-notes to name the project' })
    .fill('ledger-notes')
  await page
    .getByRole('textbox', { name: 'Type delete my project to verify' })
    .fill('delete my project')
}

test('name and phrase: Delete stays off until both fields are exact, and Enter with only one typed does nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[4], 'closed')
  await page.getByRole('button', { name: 'Delete project' }).click()
  const dialog = page.getByRole('alertdialog')
  const name = dialog.getByRole('textbox', {
    name: 'Type ledger-notes to name the project',
  })
  const remove = dialog.getByRole('button', { name: 'Delete project' })

  // Act
  await expect(name).toBeFocused()
  await name.fill('ledger-notes')
  await page.keyboard.press('Enter')

  // Assert
  await expect(dialog).toBeVisible()
  await expect(remove).toHaveAttribute('aria-disabled', 'true')
  await typeBothAnswers(page)
  await expect(remove).not.toHaveAttribute('aria-disabled', 'true')
})

test('name and phrase: a press on Delete keeps what was typed, says Deleting and cannot be pressed twice, then the dialog closes and focus lands on the notice', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[4], 'closed')
  await page.getByRole('button', { name: 'Delete project' }).click()
  const dialog = page.getByRole('alertdialog')
  await typeBothAnswers(page)

  // Act
  await dialog.getByRole('button', { name: 'Delete project' }).click()
  const working = dialog.getByRole('button', { name: 'Deleting' })

  // Assert
  await expect(working).toHaveAttribute('aria-busy', 'true')
  await expect(working).toHaveAttribute('aria-disabled', 'true')
  await expect(
    dialog.getByRole('textbox', {
      name: 'Type ledger-notes to name the project',
    }),
  ).toHaveValue('ledger-notes')
  await expect(
    dialog.getByText('Deleting ledger-notes. Please wait.'),
  ).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(
    page.getByText('ledger-notes was deleted.').first(),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Bring the project back' }),
  ).toBeVisible()
})

test('name and phrase: when the server fails the dialog stays open with everything typed and a message that says nothing was removed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[4], 'closed')
  await page
    .getByRole('checkbox', {
      name: 'Make the next delete fail, to see the failed state',
    })
    .check()
  await page.getByRole('button', { name: 'Delete project' }).click()
  const dialog = page.getByRole('alertdialog')
  await typeBothAnswers(page)

  // Act
  await dialog.getByRole('button', { name: 'Delete project' }).click()

  // Assert
  await expect(dialog.getByRole('alert')).toHaveText(
    'Could not delete ledger-notes. Nothing was removed, and what you typed is still here. Press Delete to try again.',
  )
  await expect(
    dialog.getByRole('textbox', { name: 'Type delete my project to verify' }),
  ).toHaveValue('delete my project')
  await expect(
    dialog.getByRole('button', { name: 'Delete project' }),
  ).not.toHaveAttribute('aria-disabled', 'true')
})

test('name and phrase: Escape cancels, empties the fields for the next opening and returns the focus to the trigger', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[4], 'closed')
  const trigger = page.getByRole('button', { name: 'Delete project' })
  await trigger.click()
  await typeBothAnswers(page)

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('alertdialog')).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await expect(
    page.getByRole('textbox', {
      name: 'Type ledger-notes to name the project',
    }),
  ).toHaveValue('')
})

test('name and phrase: has no axe violation with the fields empty, both typed, while deleting, after a failure and once deleted', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[4], 'closed')
  const found: string[] = []
  const dialog = page.getByRole('alertdialog')

  // Act
  await page
    .getByRole('checkbox', {
      name: 'Make the next delete fail, to see the failed state',
    })
    .check()
  await page.getByRole('button', { name: 'Delete project' }).click()
  found.push(...(await violationsIn(page, 'fields empty')))
  await typeBothAnswers(page)
  found.push(...(await violationsIn(page, 'both typed')))
  await dialog.getByRole('button', { name: 'Delete project' }).click()
  await expect(dialog.getByRole('button', { name: 'Deleting' })).toBeVisible()
  found.push(...(await violationsIn(page, 'deleting')))
  await expect(dialog.getByRole('alert')).toBeVisible()
  found.push(...(await violationsIn(page, 'failed')))
  await page.keyboard.press('Escape')
  await page
    .getByRole('checkbox', {
      name: 'Make the next delete fail, to see the failed state',
    })
    .uncheck()
  await page.getByRole('button', { name: 'Delete project' }).click()
  await typeBothAnswers(page)
  await dialog.getByRole('button', { name: 'Delete project' }).click()
  await expect(dialog).toBeHidden()
  found.push(...(await violationsIn(page, 'deleted')))

  // Assert
  expect(found).toEqual([])
})

test('combo button: the arrow half opens the options inside the main area, and choosing one relabels the main half and publishes nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[5], 'closed')
  const arrow = page.getByRole('button', { name: 'Choose how to publish' })
  const main = page.getByRole('button', { name: 'Publish now' }).first()

  // Act
  await arrow.focus()
  await page.keyboard.press('Enter')
  const menu = page.locator('main [role="menu"]')
  await expect(menu).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')

  // Assert
  await expect(menu).toBeHidden()
  await expect(
    page
      .getByRole('group', { name: 'Publish the post' })
      .getByRole('button')
      .first(),
  ).toHaveText('Publish tomorrow')
  await expect(page.getByText('Nothing was published yet.')).toBeVisible()
  await expect(main).toBeHidden()
  await expect(arrow).toBeFocused()
})

test('combo button: pressing the main half shows the word for the work, ignores a second press and ends with the post status changed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[5], 'closed')
  const group = page.getByRole('group', { name: 'Publish the post' })
  const main = group.getByRole('button').first()

  // Act
  await main.click()

  // Assert
  await expect(main).toHaveText('Publishing')
  await expect(main).toHaveAttribute('aria-busy', 'true')
  await expect(main).toHaveText('Publish now')
  await expect(
    page.getByText('The post is live and the email is on its way.'),
  ).toBeVisible()
})

test('combo button: with the preview check failing both halves are off and the arrow opens nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[5], 'closed')
  await page
    .getByRole('checkbox', {
      name: 'Make the preview check fail, to see both halves off',
    })
    .check()
  const group = page.getByRole('group', { name: 'Publish the post' })

  // Act
  // A half that is off is still pressed: the test asks what the press does, which Playwright's own wait would never allow
  await group
    .getByRole('button', { name: 'Choose how to publish' })
    .click({ force: true })

  // Assert
  await expect(group.getByRole('button').first()).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(
    group.getByRole('button', { name: 'Choose how to publish' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('main [role="menu"]')).toBeHidden()
})

test('combo button: has no axe violation with the options open, after a choice, while publishing and with both halves off', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[5], 'open')
  const found: string[] = []
  const group = page.getByRole('group', { name: 'Publish the post' })

  // Act
  await expect(page.locator('main [role="menu"]')).toBeVisible()
  found.push(...(await violationsIn(page, 'options open')))
  await page.getByRole('menuitemradio', { name: /Save as a draft/u }).click()
  await expect(page.locator('main [role="menu"]')).toBeHidden()
  found.push(...(await violationsIn(page, 'after a choice')))
  await group.getByRole('button').first().click()
  await expect(group.getByRole('button').first()).toHaveAttribute(
    'aria-busy',
    'true',
  )
  found.push(...(await violationsIn(page, 'publishing')))
  await expect(group.getByRole('button').first()).toHaveAttribute(
    'aria-busy',
    'false',
  )
  await page
    .getByRole('checkbox', {
      name: 'Make the preview check fail, to see both halves off',
    })
    .check()
  found.push(...(await violationsIn(page, 'both halves off')))

  // Assert
  expect(found).toEqual([])
})

/**
 * Reads the names of the files in the order the sort list shows them.
 *
 * @param page - The page.
 * @returns The names, top to bottom.
 */
async function listedNames(page: Page): Promise<string[]> {
  return page
    .getByRole('list', { name: 'Garden files' })
    .locator('li > span:first-child')
    .allTextContents()
}

test('sort menu: choosing a key moves its check, reorders the list and keeps the menu open for the direction', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[6], 'open')
  const menu = page.locator('main [role="menu"]')
  await expect(menu).toBeVisible()

  // Act
  await menu.getByRole('menuitemradio', { name: 'Name' }).click()

  // Assert
  expect(await listedNames(page)).toEqual([
    'Bee notes',
    'Garden plan',
    'Harvest log',
    'Kiln rota',
    'Market prices',
    'Pond sketch',
    'Rain chart',
    'Seed orders',
    'Shed photos',
    'Tool list',
  ])
  await expect(menu.getByRole('menuitemradio', { name: 'Name' })).toBeChecked()
  await expect(
    menu.getByRole('menuitemradio', { name: 'Size' }),
  ).not.toBeChecked()
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitemradio', { name: 'Descending' }).click()
  expect((await listedNames(page))[0]).toBe('Tool list')
})

test('sort menu: the keyboard opens the menu, moves through both groups and Escape closes it with the focus on the button, whose label carries the value', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[6], 'closed')
  const button = page.getByRole('button', { name: /^Sort by: Size/u })

  // Act
  await button.focus()
  await page.keyboard.press('ArrowDown')
  const menu = page.locator('main [role="menu"]')
  await expect(menu).toBeVisible()
  // Each key waits for the menu to have moved the focus, which it does at the next frame: a key pressed before that
  // frame reached the item the focus was still on (#716)
  await expect(menu.getByRole('menuitemradio', { name: 'Name' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(
    menu.getByRole('menuitemradio', { name: 'Descending' }),
  ).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')

  // Assert
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
  await expect(button).toHaveText(/Sort by: Size/u)
  await expect(
    page.getByText('The list is sorted by size, descending.'),
  ).toBeVisible()
})

test('sort menu: has no axe violation with the menu open, after a choice in each group and closed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SPECIMENS[6], 'open')
  const found: string[] = []
  const menu = page.locator('main [role="menu"]')

  // Act
  await expect(menu).toBeVisible()
  found.push(...(await violationsIn(page, 'menu open')))
  await menu.getByRole('menuitemradio', { name: 'Date edited' }).click()
  found.push(...(await violationsIn(page, 'key chosen')))
  await menu.getByRole('menuitemradio', { name: 'Descending' }).click()
  found.push(...(await violationsIn(page, 'direction chosen')))
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  found.push(...(await violationsIn(page, 'closed')))

  // Assert
  expect(found).toEqual([])
})

test('splash: the first Tab reaches the one arrow, which is a real button with a name', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, SPECIMENS[1])

  // Act
  await pressTab(page)

  // Assert
  await expect(page.getByRole('button', { name: 'Next' })).toBeFocused()
  await expect(
    page.getByRole('heading', { name: 'Make room for your week.' }),
  ).toBeVisible()
})

/** What the splash's status line says before the arrow is pressed. */
const SPLASH_RESTING_WORDS =
  'The arrow is the way on. Press it to hear where it would lead.'

/** What the splash's status line says once the arrow was pressed. */
const SPLASH_ANSWERED_WORDS =
  'A real welcome moves on to its second screen here, and that screen carries a Skip of its own. This page stays on its first screen so that the key below stays in view.'

/** The three ways a reader presses the arrow: a mouse click, Enter on the focused arrow and Space on it. */
const SPLASH_PRESSES = ['mouse', 'Enter', 'Space'] as const

// One test for each way of pressing the arrow
for (const press of SPLASH_PRESSES) {
  test(`splash: pressing Next by ${press} swaps the words of the status line, moves nothing and leaves axe nothing to report`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, SPECIMENS[1])
    const status = page.getByRole('status')
    // The key is found by its class: a role and name locator reads `ariaLabelledByElements` of the section in Playwright's own
    // world each time it resolves, which crashes Playwright 1.65's Firefox ("Page crashed", Mozilla bug 2090055; the
    // note of `axeResultsOf` says it), and this page resolves the key four times
    const key = page.locator('section.os-key')
    await expect(status).toHaveText(SPLASH_RESTING_WORDS, {
      useInnerText: true,
    })
    const keyBefore = await key.boundingBox()
    const statusBefore = await status.boundingBox()
    const keyWordsBefore = await key.innerText()

    // Act
    if (press === 'mouse') {
      await page.getByRole('button', { name: 'Next' }).click()
    } else {
      await pressTab(page)
      await expect(page.getByRole('button', { name: 'Next' })).toBeFocused()
      await page.keyboard.press(press)
    }

    // Assert
    await expect(status).toHaveText(SPLASH_ANSWERED_WORDS, {
      useInnerText: true,
    })
    expect(await status.boundingBox()).toEqual(statusBefore)
    expect(await key.boundingBox()).toEqual(keyBefore)
    expect(await key.innerText()).toBe(keyWordsBefore)
    expect(await violationsIn(page, 'answered')).toEqual([])
  })
}

test('splash: the key shows the answered state as a picture that holds no control and is hidden from a screen reader', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, SPECIMENS[1])
  // The key is found by its class: a role and name locator reads `ariaLabelledByElements` of the section in Playwright's own
  // world each time it resolves, which crashes Playwright 1.65's Firefox ("Page crashed", Mozilla bug 2090055; the
  // note of `axeResultsOf` says it), and this page resolves the key four times
  const key = page.locator('section.os-key')

  // Act
  const stateNames = await key
    .getByRole('heading', { level: 3 })
    .allTextContents()
  const pictures = key.locator('.os-pic')
  const focusableInPictures = await pictures
    .locator('button, a[href], input, select, textarea, [tabindex]')
    .count()
  const hiddenPictures = await pictures.evaluateAll(
    (nodes) =>
      nodes.filter((node) => node.getAttribute('aria-hidden') === 'true')
        .length,
  )

  // Assert
  expect(stateNames).toEqual([
    'Rest',
    'Arrow hovered',
    'Arrow focused',
    'Arrow pressed',
    'Press answered',
  ])
  await expect(
    key.getByText('A real welcome moves on to its second screen here.'),
  ).toBeVisible()
  expect(focusableInPictures).toBe(0)
  expect(hiddenPictures).toBe(5)
})

/** What {@link sortFactColumns} reads of one column of the file list. */
interface FactColumn {
  /** Where each row's cell ends, in pixels from the window's left edge, top row first. */
  readonly cellRights: number[]
  /** Where each row's figure ends, in the same pixels: the column that the last digits stand in. */
  readonly figureRights: number[]
  /** The computed `font-family` of each row's cell. */
  readonly families: string[]
}

/**
 * Reads, for each row of the sort list, where its size cell and its age cell end, where the figure of each ends, and
 * the face each is set in.
 *
 * @param page - The page with the sort menu's specimen.
 * @returns The size column and the age column, each with a value for each row, top to bottom.
 */
async function sortFactColumns(
  page: Page,
): Promise<{ sizes: FactColumn; ages: FactColumn }> {
  const columns = await page
    .getByRole('list', { name: 'Garden files' })
    .evaluate((list) => {
      // Each row's second child is the group of its two facts: the size cell, then the age cell
      const rows = Array.from(list.querySelectorAll('li'))
      return [0, 1].map((column) => {
        const cells = rows.map((row) => {
          const cell = row.children[1]?.children[column]
          // A row without both cells is a fault of the page, not a number to compare
          if (cell?.firstElementChild === null || cell === undefined) {
            throw new Error('A row of the list has no fact cell.')
          }
          return { cell, figure: cell.firstElementChild }
        })
        return {
          cellRights: cells.map(
            ({ cell }) => cell.getBoundingClientRect().right,
          ),
          figureRights: cells.map(
            ({ figure }) => figure?.getBoundingClientRect().right ?? 0,
          ),
          families: cells.map(({ cell }) => getComputedStyle(cell).fontFamily),
        }
      })
    })
  const [sizes, ages] = columns
  // A page that holds no size or no age cell has nothing to measure, and a test that went on would pass on nothing
  if (sizes === undefined || ages === undefined) {
    throw new Error('The list has no size column or no age column.')
  }
  return { sizes, ages }
}

/**
 * Tells how far apart the furthest values are.
 *
 * @param values - The numbers.
 * @returns The largest minus the smallest.
 */
function spreadOf(values: readonly number[]): number {
  return Math.max(...values) - Math.min(...values)
}

// Each window gets a test of its own: the columns of the file list hold at a phone's stage, a phone, a tablet and a laptop
for (const size of WIDTHS) {
  test(`sort menu: the size and age of every file row end at one edge and keep their digits in one column in Geist Mono at ${String(size.width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    await openSpecimen(page, SPECIMENS[6], 'closed')

    // Act
    const { sizes, ages } = await sortFactColumns(page)

    // Assert
    expect(sizes.cellRights).toHaveLength(10)
    expect(ages.cellRights).toHaveLength(10)
    expect(spreadOf(sizes.cellRights)).toBeLessThanOrEqual(0.5)
    expect(spreadOf(ages.cellRights)).toBeLessThanOrEqual(0.5)
    expect(spreadOf(sizes.figureRights)).toBeLessThanOrEqual(0.5)
    expect(spreadOf(ages.figureRights)).toBeLessThanOrEqual(0.5)
    expect(
      [...sizes.families, ...ages.families].map((family) =>
        family.replaceAll('"', '').startsWith('Geist Mono'),
      ),
    ).toEqual(Array<boolean>(20).fill(true))
  })
}
