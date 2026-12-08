import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** The page of the Rule editor specimen, which the tests open on their own. */
const EDITOR_PAGE = '/specimens/rule-editor--smart-folder'

/**
 * Opens the editor and waits until its island has run.
 *
 * @param page - The page.
 */
async function openEditor(page: Page): Promise<void> {
  await page.goto(EDITOR_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the pop-up button of the editor by its accessible name.
 *
 * @param page - The page.
 * @param name - The accessible name, such as "Operator of rule 2".
 * @returns The pop-up button.
 */
function popUp(page: Page, name: string): Locator {
  return page.getByRole('combobox', { name, exact: true })
}

/**
 * Reads the ids of the rows on the page, top to bottom.
 *
 * @param page - The page.
 * @returns The ids.
 */
async function rowIds(page: Page): Promise<string[]> {
  return page
    .locator('[data-condition-id]')
    .evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('data-condition-id') ?? ''),
    )
}

test('a mouse chooses Size in the criterion pop-up, types a number, and the files, the sentence and the status follow', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'One rule', exact: true }).click()

  // Act
  await popUp(page, 'Criterion of rule 1').click()
  await page.getByRole('option', { name: 'Size' }).click()
  await page.getByLabel('Value of rule 1 in KB').fill('100')

  // Assert
  await expect(popUp(page, 'Criterion of rule 1')).toHaveText('Size')
  await expect(popUp(page, 'Operator of rule 1')).toHaveText('is greater than')
  await expect(page.locator('[data-result-count]')).toHaveText('9 of 14')
  await expect(page.locator('[data-rule-sentence]')).toHaveText(
    'Show files that match all of the following: Size is greater than 100 KB.',
  )
  await expect(page.getByRole('status')).toHaveText('9 of 14 files match.')
  await expect(page.locator('[data-file-id]')).toHaveCount(9)
})

test('a keyboard opens a pop-up with Enter, moves with the arrows, chooses with Enter, and Escape closes it and gives focus back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'One rule', exact: true }).click()
  const operator = popUp(page, 'Operator of rule 1')
  await operator.focus()

  // Act
  await page.keyboard.press('Enter')
  const listWasOpen = await page.getByRole('listbox').isVisible()
  // The list takes the focus a moment after it is shown, and an arrow pressed before that is lost
  await expect(
    page.getByRole('option', { name: 'contains', exact: true }),
  ).toBeFocused()
  // Each arrow waits for the list to show where the highlight went
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('option', { name: 'does not contain' }),
  ).toHaveAttribute('data-highlighted')
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('option', { name: 'begins with' }),
  ).toHaveAttribute('data-highlighted')
  await page.keyboard.press('Enter')
  const afterChoice = await operator.textContent()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')

  // Assert
  expect(listWasOpen).toBe(true)
  expect(afterChoice).toBe('begins with')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(operator).toBeFocused()
  await expect(page.locator('[data-rule-sentence]')).toContainText(
    'Name begins with “report”',
  )
})

test('an Escape that closes an open pop-up is the pop-up’s: the page marks the list as an overlay while it is open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)

  // Act
  await popUp(page, 'Match of the rule').click()
  await expect(page.locator('[data-specimen-overlay][data-open]')).toHaveCount(
    1,
  )
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.locator('[data-specimen-overlay][data-open]')).toHaveCount(
    0,
  )
})

test('the plus of a row adds a row under it by keyboard and focuses the new criterion; the minus removes it and focuses the next row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'Several rules', exact: true }).click()
  await page.getByRole('button', { name: 'Add a rule below rule 1' }).focus()

  // Act
  await page.keyboard.press('Enter')
  const afterAdd = await rowIds(page)
  const focusAfterAdd = popUp(page, 'Criterion of rule 2')
  const focusedOnNewRow = await focusAfterAdd.evaluate(
    (element) => element === document.activeElement,
  )
  await page.getByRole('button', { name: 'Remove rule 2' }).focus()
  await page.keyboard.press('Enter')

  // Assert
  expect(afterAdd).toEqual(['r1', 'r100', 'r2', 'r3'])
  expect(focusedOnNewRow).toBe(true)
  expect(await rowIds(page)).toEqual(['r1', 'r2', 'r3'])
  await expect(
    page.getByRole('button', { name: 'Remove rule 2' }),
  ).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    'Rule 2 removed. 3 of 14 files match.',
  )
})

test('removing every row leaves only an Add button with the focus, and the Add button starts the list again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'One rule', exact: true }).click()

  // Act
  await page.getByRole('button', { name: 'Remove rule 1' }).click()
  const addButton = page.getByRole('button', {
    name: 'Add a rule',
    exact: true,
  })
  await expect(addButton).toBeFocused()
  await expect(page.locator('[data-rule-phase]')).toHaveText('No rules')
  await expect(
    page.getByText('No rules yet, so every file is shown.'),
  ).toBeVisible()
  await expect(page.locator('[data-file-id]')).toHaveCount(14)
  await addButton.click()

  // Assert
  expect(await rowIds(page)).toEqual(['r100'])
  await expect(popUp(page, 'Criterion of rule 1')).toBeFocused()
})

test('the group button nests a group, the Match pop-up of the group says any, and the results follow the nested group', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'One rule', exact: true }).click()

  // Act
  await page.getByRole('button', { name: 'Add a group below rule 1' }).click()
  await page.getByLabel('Value of rule 2').fill('notes')
  await popUp(page, 'Match of group 1').click()
  await page.getByRole('option', { name: 'none' }).click()

  // Assert
  await expect(page.locator('[data-rule-phase]')).toHaveText('Nested group')
  await expect(page.locator('[data-group-id]')).toHaveCount(2)
  await expect(page.locator('[data-rule-sentence]')).toHaveText(
    'Show files that match all of the following: Name contains “report”; (none of: Name contains “notes”).',
  )
  await expect(page.locator('[data-result-count]')).toHaveText('3 of 14')
  await expect(
    page.getByRole('button', { name: 'Remove group 1' }),
  ).toBeVisible()
})

test('a size that cannot be used turns the field invalid, points it to a sentence that says why, and the row is left out of the results', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page
    .getByRole('button', { name: 'Value that fails', exact: true })
    .click()
  const field = page.getByLabel('Value of rule 2 in KB')

  // Act
  const describedBy = await field.getAttribute('aria-describedby')

  // Assert
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator(`[id="${describedBy ?? ''}"]`)).toHaveText(
    'Size must be a whole number from 0 to 1,000,000 KB.',
  )
  await expect(page.locator('[data-rule-phase]')).toHaveText('Invalid value')
  await expect(page.locator('[data-result-count]')).toHaveText('2 of 14')
  await expect(page.locator('[data-rule-sentence]')).toContainText(
    '1 row is left out until its value is usable.',
  )
  await field.fill('50')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect(page.locator('[data-rule-phase]')).toHaveText('Several rules')
})

test('a rule no file passes says so in words under the heading, and the state says No match', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)

  // Act
  await page
    .getByRole('button', { name: 'No file matches', exact: true })
    .click()

  // Assert
  await expect(page.locator('[data-rule-phase]')).toHaveText('No match')
  await expect(page.locator('[data-result-count]')).toHaveText('0 of 14')
  await expect(page.locator('[data-no-results]')).toBeVisible()
  await expect(page.locator('[data-no-results]')).toHaveText(
    'No file matches these rules. Remove a rule or change a value to see files again.',
  )
})

test('a locked row has its pop-ups, its field and its minus disabled, says Locked in words, and keeps both add buttons', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)

  // Act
  await page.getByRole('button', { name: 'Locked rule', exact: true }).click()

  // Assert
  await expect(popUp(page, 'Criterion of rule 1')).toBeDisabled()
  await expect(popUp(page, 'Operator of rule 1')).toBeDisabled()
  await expect(
    page.getByRole('combobox', { name: 'Value of rule 1' }),
  ).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Remove rule 1' }),
  ).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Add a rule below rule 1' }),
  ).toBeEnabled()
  await expect(
    page.getByText(
      'Locked: the folder sets this rule, so it cannot be changed or removed.',
    ),
  ).toBeVisible()
})

test('at ten rows the add buttons are dimmed but keep the focus, and a press says the rule is full', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await page.getByRole('button', { name: 'Several rules', exact: true }).click()
  const add = page.getByRole('button', { name: 'Add a rule to the rule' })
  // Seven more rows bring the three of the example to ten
  for (let added = 0; added < 7; added += 1) {
    await add.click()
  }

  // Act
  await add.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(add).toHaveAttribute('aria-disabled', 'true')
  await expect(add).toBeFocused()
  await expect(page.getByText('10 of 10 rules used.')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'The rule is full: it holds at most 10 rows. Remove one to add another.',
  )
  expect(await rowIds(page)).toHaveLength(10)
})

test('the key names the thirteen states under the editor, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'No rules',
    'One rule',
    'Several rules',
    'Nested group',
    'Empty value',
    'Invalid value',
    'No match',
    'Locked row',
    'Rule full',
    'Pop-up open',
    'Hover',
    'Focus',
    'Press',
  ])
  await expect(page.getByRole('heading', { name: 'Locked row' })).toBeVisible()
})

test(
  'the pinned samples of the key look like a real pop-up button in the same state: hover, press and focus',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openEditor(page)
    /** What a state paints on a pop-up button: the surface, the border, the filter and the outline. */
    const paintOf = async (button: Locator): Promise<string[]> =>
      button.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.borderTopColor,
          style.filter,
          style.outlineStyle,
          style.outlineWidth,
          style.outlineColor,
        ]
      })
    const sample = (name: string): Locator =>
      page.locator(`[data-sample="${name}"]`)
    const button = page.getByRole('button', { name: 'Add a rule below rule 1' })
    const popUpButton = popUp(page, 'Operator of rule 1')

    // Act
    await page.mouse.move(5, 5)
    await button.hover()
    const hover = await paintOf(button)
    await page.mouse.down()
    const press = await paintOf(button)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    // Tab is a keyboard press, so that the pop-up button that it reaches shows its focus ring
    await popUp(page, 'Criterion of rule 1').focus()
    await pressTab(page)
    const focus = await paintOf(popUpButton)

    // Assert
    expect((await paintOf(sample('hover'))).slice(0, 3)).toEqual(
      hover.slice(0, 3),
    )
    expect((await paintOf(sample('press'))).slice(0, 3)).toEqual(
      press.slice(0, 3),
    )
    expect((await paintOf(sample('focus'))).slice(3)).toEqual(focus.slice(3))
  },
)

test('a pop-up and a button change colour with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  const durationOf = async (): Promise<string> =>
    popUp(page, 'Operator of rule 1').evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.15s')
  expect(withReducedMotion).toBe('0s')
})

// One test for each width the editor has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, and every pop-up, field and button is a target of at least 44 by 44 px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openEditor(page)

    // Act
    const layout = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll(
          '[data-editor] button, [data-editor] input:not([aria-hidden]), [data-editor] [role="combobox"]',
        ),
      ).filter((control) => control.getBoundingClientRect().width > 0)
      const sizes = controls.map((control) => {
        const box = control.getBoundingClientRect()
        return Math.min(box.width, box.height)
      })
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        controlCount: controls.length,
        smallest: Math.min(...sizes),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.controlCount).toBeGreaterThan(20)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the editor page has no accessibility violations that axe finds at rest, with a list open, and with an invalid value', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)

  // Act
  const atRest = await axeResultsOf(page)
  await popUp(page, 'Operator of rule 1').click()
  const withListOpen = await axeResultsOf(page)
  await page.keyboard.press('Escape')
  // The list is gone from the page, not still fading out, before the next analysis
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Value that fails', exact: true })
    .click()
  const withInvalidValue = await axeResultsOf(page)
  await page.getByRole('button', { name: 'Locked rule', exact: true }).click()
  const withLockedRow = await axeResultsOf(page)

  // Assert
  expect(atRest.violations).toEqual([])
  expect(withListOpen.violations).toEqual([])
  expect(withInvalidValue.violations).toEqual([])
  expect(withLockedRow.violations).toEqual([])
})

test('the editor page loads the code of its own specimen and no other', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only scripts say which specimen's code the page loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openEditor(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|DropAndPaste|Overlay|Push|Inline|Confirmation|StaticSpecimen|FormAndQueryLine|TimeField)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/RuleEditor\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
  expect(otherSpecimens).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a finger taps a pop-up, taps an item, and taps the plus and the minus of a row', async ({
    page,
  }) => {
    // Arrange
    await openEditor(page)
    await page.getByRole('button', { name: 'One rule', exact: true }).tap()

    // Act
    await popUp(page, 'Operator of rule 1').tap()
    await page.getByRole('option', { name: 'ends with' }).tap()
    await page.getByRole('button', { name: 'Add a rule below rule 1' }).tap()
    const afterAdd = await rowIds(page)
    await page.getByRole('button', { name: 'Remove rule 1' }).tap()

    // Assert
    await expect(page.locator('[data-rule-sentence]')).toContainText(
      'No rule filters yet',
    )
    expect(afterAdd).toEqual(['r1', 'r100'])
    expect(await rowIds(page)).toEqual(['r100'])
    await expect(page.locator('[data-result-count]')).toHaveText('14 of 14')
  })
})
