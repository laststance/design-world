import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The page of the specimen. */
const SPECIMEN_PAGE = '/specimens/empty-state--states'

/** Each view of the specimen: its main action, what the empty view says, and what shows once the action is done. */
const VIEWS = [
  {
    state: 'First use',
    action: 'Create a project',
    empty: 'No projects yet',
    after: 'Untitled project',
  },
  {
    state: 'No search results',
    action: 'Clear the search',
    empty: 'No results for "roadmap"',
    after: 'Garden plan',
  },
  {
    state: 'All done',
    action: 'Add a task',
    empty: 'All tasks are done',
    after: 'New task',
  },
  {
    state: 'Error loading',
    action: 'Try again',
    empty: 'Tasks did not load',
    after: 'Water the plants',
  },
] as const

/**
 * Opens the specimen once its document says it is ready.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds one view of the specimen by the words of its state.
 *
 * @param page - The specimen's page.
 * @param state - The view's state, as its small heading says it.
 * @returns The view.
 */
function viewOf(page: Page, state: string): Locator {
  return page.locator('.cell', {
    has: page.getByRole('heading', { name: state, exact: true }),
  })
}

/**
 * Says where a control stands in the window, in px from its top.
 *
 * @param control - The control.
 * @returns Its top in the window.
 */
async function topOf(control: Locator): Promise<number> {
  return control.evaluate((element) =>
    Math.round(element.getBoundingClientRect().top),
  )
}

// Each view is a test of its own
for (const { state, action, empty, after } of VIEWS) {
  // protects=each view's main action does what it says, as an empty state's one main action does (#988, the reviews'
  // v1-vl-500: "Create a project", "Clear the search", "Add a task" and "Try again" took a press, the keyboard and a
  // finger and changed nothing); fails_when=a view draws a live button that answers nothing; no_claim=the stills, which
  // stills.spec.ts compares
  test(`a press on “${action}” in the view ${state} shows what comes after it in the empty view’s place, the button where it was, and a second press brings the empty view back (#988)`, async ({
    page,
  }, testInfo) => {
    // Arrange
    const hasTouch = testInfo.project.use.hasTouch === true
    await openSpecimen(page)
    const view = viewOf(page, state)
    // The control that holds the action's words, whatever words it shows now
    const button = view.locator('button', { hasText: action })
    await button.scrollIntoViewIfNeeded()
    const before = await topOf(button)

    // Act
    // A finger taps on a touch screen; a mouse clicks
    await (hasTouch ? button.tap() : button.click())
    await expect(view.getByText(after)).toBeVisible()
    const emptyAfterThePress = await view
      .getByRole('heading', { name: empty })
      .isVisible()
    const movedBy = (await topOf(button)) - before
    await (hasTouch ? button.tap() : button.click())

    // Assert
    expect([emptyAfterThePress, movedBy]).toEqual([false, 0])
    await expect(view.getByRole('heading', { name: empty })).toBeVisible()
    await expect(view.getByText(after)).toBeHidden()
  })
}

// protects=the keyboard does what a press does on each view's main action, Enter and Space alike (#988, and CodeRabbit's
// review of the pull request: a hidden check box took no Enter); fails_when=Enter or Space on the main action changes
// nothing; no_claim=the order of the Tab stops, which specimen-keyboard.spec.ts walks
test('Enter on a view’s main action shows what comes after it, and Space brings the empty view back (#988)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const view = viewOf(page, 'First use')
  const button = view.getByRole('button', { name: 'Create a project' })
  await button.focus()

  // Act
  await page.keyboard.press('Enter')
  const afterEnter = await view.getByText('Untitled project').isVisible()
  await page.keyboard.press('Space')

  // Assert
  expect(afterEnter).toBe(true)
  await expect(
    view.getByRole('heading', { name: 'No projects yet' }),
  ).toBeVisible()
})

// protects=the search view's field and its "Clear the search" work together (#988: typing "roadmap lamp" left the heading
// at No results for "roadmap", and Clear the search left the field's value as it was); fails_when=the field takes words
// that its heading does not name, or Clear leaves the word in the field; no_claim=what a real search would find
test('the search view’s word cannot be typed over, and “Clear the search” empties the field (#988)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const view = viewOf(page, 'No search results')
  const field = view.getByRole('searchbox', { name: 'Search projects' })

  // Act
  await field.first().click()
  await page.keyboard.type(' lamp')
  const typed = await field.first().inputValue()
  await view.locator('button', { hasText: 'Clear the search' }).click()

  // Assert
  expect(typed).toBe('roadmap')
  await expect(field).toHaveCount(1)
  await expect(field).toHaveValue('')
  await expect(
    view.getByRole('heading', { name: 'No results for "roadmap"' }),
  ).toBeHidden()
})
