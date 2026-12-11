import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * Opens a specimen page and waits until its island has finished hydrating and any one-shot intro animation has ended.
 *
 * @param page - The browser page.
 * @param address - The specimen route under `/specimens/`.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test('dock: pressing a tile by mouse, keyboard or tap visibly launches it, moves the running highlight and shows its name tag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/dock--states')
  const restCell = page
    .locator('section.cell.wide')
    .filter({ has: page.getByRole('heading', { name: 'Rest', level: 2 }) })
  const invoices = restCell.getByRole('button', { name: 'Invoices' })
  const tasks = restCell.getByRole('button', { name: 'Tasks' })
  const status = restCell.getByRole('status')
  const restBg = await invoices.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )

  // Act
  await invoices.click()
  // The tile's colour transitions over 150 ms where motion is welcome, so wait for it to reach the lit ground
  await expect(invoices).toHaveCSS('background-color', 'rgb(74, 100, 145)')
  const invoicesAfterClick = await invoices.evaluate((element) => ({
    bg: getComputedStyle(element).backgroundColor,
    dotDisplay: getComputedStyle(element, '::after').display,
    tagDisplay: getComputedStyle(element, '::before').display,
    tagText: getComputedStyle(element, '::before').content,
  }))
  const statusAfterInvoices = await status.innerText()
  await tasks.focus()
  await page.keyboard.press('Enter')
  const statusAfterTasks = await status.innerText()

  // Assert
  expect(invoicesAfterClick.bg).not.toBe(restBg)
  expect(invoicesAfterClick.dotDisplay).toBe('block')
  expect(invoicesAfterClick.tagDisplay).toBe('block')
  expect(invoicesAfterClick.tagText).toContain('Opening Invoices')
  expect(statusAfterInvoices).toBe('Opening Invoices…')
  expect(statusAfterTasks).toBe('Switched to Tasks.')
})

test('dock: Launching keeps Projects before Invoices, and Left and Right edge docks put the running dot on the screen edge', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/dock--states')
  const launchingCell = page
    .locator('section.cell')
    .filter({ has: page.getByRole('heading', { name: 'Launching', level: 2 }) })
  const edgeCell = page
    .locator('section.cell')
    .filter({ has: page.getByRole('heading', { name: 'Edge', level: 2 }) })

  // Act
  const launchingOrder = await launchingCell
    .locator('.tl')
    .evaluateAll((tiles) => tiles.map((tile) => tile.textContent?.trim() ?? ''))
  await edgeCell.getByText('Left', { exact: true }).click()
  const leftDot = await edgeCell.locator('.edge .tl.run').evaluate((tile) => ({
    left: getComputedStyle(tile, '::after').left,
    right: getComputedStyle(tile, '::after').right,
  }))
  await edgeCell.getByText('Right', { exact: true }).click()
  const rightDot = await edgeCell.locator('.edge .tl.run').evaluate((tile) => ({
    left: getComputedStyle(tile, '::after').left,
    right: getComputedStyle(tile, '::after').right,
  }))

  // Assert
  expect(launchingOrder).toEqual(['Pj', 'In'])
  // Left edge places the 5px dot at left -11px; Right edge mirrors it 6px past the 42px padding box (left 48px in every
  // browser, whereas Firefox's getComputedStyle(::after).right subtracts the button's 2px border and reports -13px)
  expect(leftDot.left).toBe('-11px')
  expect(Number.parseFloat(leftDot.right)).toBeGreaterThan(0)
  expect(rightDot.left).toBe('48px')
  expect(Number.parseFloat(rightDot.right)).toBeLessThan(0)
  expect((await axeResultsOf(page)).violations).toEqual([])
})

test('spinner breathing arc: Replay the load is a real button that restarts the load on every mouse and keyboard press', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpecimen(page, '/specimens/spinner--breathing-arc')
  const replay = page.getByRole('button', { name: 'Replay the load' })
  const waitLayer = page.locator('.ba-right .ba-wait')

  // Act
  const checkboxCount = await page.locator('input[type="checkbox"]').count()
  const beforeAnimation = await waitLayer.evaluate(
    (element) => getComputedStyle(element).animationName,
  )
  await replay.click()
  const afterFirstClick = await waitLayer.evaluate(
    (element) => getComputedStyle(element).animationName,
  )
  await replay.focus()
  await page.keyboard.press('Enter')
  const afterEnter = await waitLayer.evaluate(
    (element) => getComputedStyle(element).animationName,
  )
  await page.keyboard.press('Space')
  const afterSpace = await waitLayer.evaluate(
    (element) => getComputedStyle(element).animationName,
  )
  // Wait for the 2.1 s replay fade to reach full opacity before axe reads text contrast
  await expect(page.locator('.ba-right .ba-content')).toHaveCSS('opacity', '1')

  // Assert
  expect(checkboxCount).toBe(0)
  await expect(replay).toBeVisible()
  expect(beforeAnimation).toBe('ba-wait-a')
  expect(afterFirstClick).toBe('ba-wait-b')
  expect(afterEnter).toBe('ba-wait-a')
  expect(afterSpace).toBe('ba-wait-b')
  expect((await axeResultsOf(page)).violations).toEqual([])
})

test('inline autocomplete: typing past the initial line keeps every guess within maxLength, announces the limit when full, and covers no words at 342 px', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 342, height: 844 })
  await openSpecimen(
    page,
    '/specimens/inline-autocomplete--completion-list-caret',
  )
  const field = page.getByRole('combobox', { name: 'Note line' })
  const list = page.getByRole('listbox', { name: 'Completions' })
  const status = page.getByRole('status')

  // Act
  const overlapAtArrival = await page.evaluate(() => {
    const popup = document
      .querySelector('[role="listbox"]')
      ?.closest('[data-open]')
    const keyHeading = document.querySelector('#states-heading')
    const statusLine = document.querySelector('[role="status"]')
    // Verify both elements exist to measure clearance
    if (
      popup === null ||
      popup === undefined ||
      keyHeading === null ||
      statusLine === null
    ) {
      return { aboveClear: false, belowClear: false }
    }
    const popupBox = popup.getBoundingClientRect()
    const statusBox = statusLine.getBoundingClientRect()
    const keyBox = keyHeading.getBoundingClientRect()
    return {
      aboveClear: statusBox.bottom <= popupBox.top,
      belowClear: popupBox.bottom <= keyBox.top,
    }
  })
  await field.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.type(' wh')
  const afterWh = await field.inputValue()
  const maxLength = await field.evaluate(
    (element) => (element as HTMLInputElement).maxLength,
  )
  await page.keyboard.press('Enter')
  await page.keyboard.type(' to go')
  const atLimitValue = await field.inputValue()
  const atLimitStatus = await status.textContent()

  // Assert
  await expect(list).toBeHidden()
  expect(overlapAtArrival).toEqual({ aboveClear: true, belowClear: true })
  expect(maxLength).toBe(30)
  expect(afterWh).toBe('Bring the cards, and when')
  expect(afterWh.length).toBeLessThanOrEqual(30)
  expect(atLimitValue).toBe('Bring the cards, and when to g')
  expect(atLimitValue.length).toBe(30)
  expect(atLimitStatus).toBe(
    'Line limit of 30 characters reached. Erase to type more.',
  )
})

test('microcopy: every sample button answers click and Enter with a status line without shifting the buttons', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/microcopy--states')
  const submit = page.getByRole('button', { name: 'Submit' })
  const saveDraft = page.getByRole('button', { name: 'Save draft' })
  const ok = page.getByRole('button', { name: 'OK' })
  const cancel = page.getByRole('button', { name: 'Cancel' })
  const deleteFiles = page.getByRole('button', { name: 'Delete files' })
  const keepFiles = page.getByRole('button', { name: 'Keep files' })
  const buttons = [submit, saveDraft, ok, cancel, deleteFiles, keepFiles]
  // Where each button stands in the page, apart from the window's scroll: the focus that a key gives OK may scroll the
  // window to show it whole with the specimens' 64px of scroll padding, and that moves no button in its page
  const placesOfButtons = async (): Promise<string[]> =>
    Promise.all(
      buttons.map(async (button) =>
        button.evaluate((element) => {
          const box = element.getBoundingClientRect()
          return `${String(Math.round(box.left))},${String(Math.round(box.top + window.scrollY))} ${String(Math.round(box.width))}x${String(Math.round(box.height))}`
        }),
      ),
    )
  const placesBefore = await placesOfButtons()

  // Act
  await submit.click()
  await saveDraft.click()
  await ok.focus()
  await page.keyboard.press('Enter')
  const okStatus = await ok
    .locator('xpath=ancestor::div[contains(@class,"dlg")]')
    .getByRole('status')
    .innerText()
  await cancel.click()
  const cancelStatus = await cancel
    .locator('xpath=ancestor::div[contains(@class,"dlg")]')
    .getByRole('status')
    .innerText()
  await deleteFiles.click()
  const deleteStatus = await deleteFiles
    .locator('xpath=ancestor::div[contains(@class,"dlg")]')
    .getByRole('status')
    .innerText()
  await keepFiles.click()
  const keepStatus = await keepFiles
    .locator('xpath=ancestor::div[contains(@class,"dlg")]')
    .getByRole('status')
    .innerText()
  const placesAfter = await placesOfButtons()

  // Assert
  await expect(
    submit
      .locator('xpath=ancestor::div[contains(@class,"slot")]')
      .getByRole('status'),
  ).toHaveText(
    'Submitted — the label did not say whether this saved or sent.',
    { useInnerText: true },
  )
  await expect(
    saveDraft
      .locator('xpath=ancestor::div[contains(@class,"slot")]')
      .getByRole('status'),
  ).toHaveText('Draft saved. Nothing was sent.', { useInnerText: true })
  expect(okStatus).toBe('Confirmed — the dialog did not say what OK would do.')
  expect(cancelStatus).toBe(
    'Cancelled — the dialog did not say what it cancelled.',
  )
  expect(deleteStatus).toBe('3 files deleted.')
  expect(keepStatus).toBe('Kept all 3 files. Nothing was deleted.')
  expect(placesAfter).toEqual(placesBefore)
  expect((await axeResultsOf(page)).violations).toEqual([])
})

test.describe('with a finger, on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('dock and microcopy answer a finger tap with visible names and status lines', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/dock--states')
    const restCell = page
      .locator('section.cell.wide')
      .filter({ has: page.getByRole('heading', { name: 'Rest', level: 2 }) })
    const invoices = restCell.getByRole('button', { name: 'Invoices' })

    // Act
    await invoices.tap()
    const dockTag = await invoices.evaluate((element) => ({
      display: getComputedStyle(element, '::before').display,
      content: getComputedStyle(element, '::before').content,
    }))
    const dockStatus = await restCell.getByRole('status').innerText()
    await openSpecimen(page, '/specimens/microcopy--states')
    await page.getByRole('button', { name: 'Save draft' }).tap()
    const saveStatus = await page
      .getByRole('button', { name: 'Save draft' })
      .locator('xpath=ancestor::div[contains(@class,"slot")]')
      .getByRole('status')
      .innerText()

    // Assert
    expect(dockTag.display).toBe('block')
    expect(dockTag.content).toContain('Opening Invoices')
    expect(dockStatus).toBe('Opening Invoices…')
    expect(saveStatus).toBe('Draft saved. Nothing was sent.')
  })
})
