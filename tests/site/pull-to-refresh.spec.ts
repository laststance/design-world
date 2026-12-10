import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

/** The page of the pull to refresh specimen, which the tests open on its own. */
const BOARD_PAGE = '/specimens/pull-to-refresh--notice-board'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(BOARD_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the scroller of notices that a finger or a mouse pulls.
 *
 * @param page - The specimen page.
 * @returns The scroller.
 */
function board(page: Page): Locator {
  return page.getByRole('region', {
    name: 'Workshop notices, pull down to refresh',
  })
}

/**
 * Finds the name of the phase in the status panel.
 *
 * @param page - The specimen page.
 * @returns The phase's name.
 */
function phase(page: Page): Locator {
  return page.locator('[data-refresh-phase]')
}

/**
 * Starts writing down every name the status panel shows for the board's phase, in order, from the one it shows now.
 *
 * @param page - The specimen page.
 */
async function recordPhases(page: Page): Promise<void> {
  await page.evaluate(() => {
    const phases: string[] = []
    const target = document.querySelector('[data-refresh-phase]')
    // A page without the panel has nothing to record
    if (target === null) {
      throw new Error('The page has no status panel.')
    }
    phases.push(target.textContent)
    new MutationObserver(() => {
      phases.push(target.textContent)
    }).observe(target, { childList: true, characterData: true, subtree: true })
    Reflect.set(window, 'recordedPhases', phases)
  })
}

/**
 * Reads what {@link recordPhases} wrote down, with a name that repeats right after itself kept once.
 *
 * @param page - The specimen page.
 * @returns The names in the order the panel showed them.
 */
async function phasesSeen(page: Page): Promise<string[]> {
  const phases = await page.evaluate(() => {
    const recorded: unknown = Reflect.get(window, 'recordedPhases')
    return Array.isArray(recorded) ? recorded.map(String) : []
  })
  return phases.filter((name, index) => name !== phases[index - 1])
}

/**
 * Finds the point a pull starts from: the middle of the board, a little below its top edge.
 *
 * @param page - The specimen page.
 * @returns The point, in the page's CSS px.
 * @throws When the board is not on the screen.
 */
async function pullStart(page: Page): Promise<{ x: number; y: number }> {
  const box = await board(page).boundingBox()
  // A board that is not on the screen has nothing to pull
  if (box === null) {
    throw new Error('The board has no box on the screen.')
  }
  return { x: box.x + box.width / 2, y: box.y + 40 }
}

test('a mouse that drags the list down past the threshold and lets go refreshes the board, and the new notices come to the top', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  await recordPhases(page)
  const start = await pullStart(page)

  // Act
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x, start.y + 260, { steps: 12 })
  await expect(phase(page)).toHaveText('Ready to release')
  await page.mouse.up()
  await expect(phase(page)).toHaveText('Refreshed')

  // Assert
  expect(await phasesSeen(page)).toEqual([
    'Resting',
    'Pulling',
    'Ready to release',
    'Refreshing',
    'Refreshed',
  ])
  await expect(page.getByRole('status')).toHaveText('3 new notices at the top.')
  await expect(board(page).getByRole('listitem').first()).toContainText(
    'Glaze test tiles are out of the kiln',
  )
})

test('a mouse drag let go short of the threshold springs the list back to its place without a refresh', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  await recordPhases(page)
  const start = await pullStart(page)

  // Act
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x, start.y + 80, { steps: 6 })
  await expect(phase(page)).toHaveText('Pulling')
  await page.mouse.up()
  await expect(phase(page)).toHaveText('Resting')

  // Assert
  expect(await phasesSeen(page)).toEqual(['Resting', 'Pulling', 'Resting'])
  await expect(page.getByRole('status')).toHaveText('')
  await expect(board(page).getByRole('listitem')).toHaveCount(8)
})

test('the keyboard reaches Refresh first, and Enter and then Space refresh the board twice, the status line saying what came', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true })

  // Act
  await pressTab(page)
  await expect(refresh).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('3 new notices at the top.')
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('2 new notices at the top.')
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'No new notices since the last refresh.',
  )
  await expect(phase(page)).toHaveText('Nothing new')
  await expect(refresh).toBeFocused()
})

test('a refresh asked to fail keeps the notices and offers Try again, and Try again refreshes once the switch is off', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const failSwitch = page.getByRole('checkbox', {
    name: 'Make the next refresh fail',
  })

  // Act
  await failSwitch.check()
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(phase(page)).toHaveText('Failed')
  await expect(page.getByRole('status')).toHaveText(
    'The refresh failed. The notices below are as they were. Try again.',
  )
  await failSwitch.uncheck()
  await page.getByRole('button', { name: 'Try again' }).click()

  // Assert
  await expect(phase(page)).toHaveText('Refreshed')
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expect(board(page).getByRole('listitem')).toHaveCount(11)
})

test(
  'the page has no accessibility violations that axe finds, at rest and with a failed refresh',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page)

    // Act
    const atRest = await axeResultsOf(page)
    await page
      .getByRole('checkbox', { name: 'Make the next refresh fail' })
      .check()
    await page.getByRole('button', { name: 'Refresh', exact: true }).click()
    await expect(phase(page)).toHaveText('Failed')
    const failed = await axeResultsOf(page)

    // Assert
    expect(atRest.violations).toEqual([])
    expect(failed.violations).toEqual([])
  },
)

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Stays @chromium: a finger's pull through the browser's own touch input needs Chromium's DevTools touch events
  test(
    'a finger that pulls the list down past the threshold and lifts refreshes the board, and the page itself never reloads',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await recordPhases(page)
      await page.evaluate(() => {
        Reflect.set(window, 'samePage', true)
      })
      const start = await pullStart(page)

      // Act
      await swipe(page, start, { x: 0, y: 260 })
      await expect(phase(page)).toHaveText('Refreshed')

      // Assert
      expect(await phasesSeen(page)).toEqual([
        'Resting',
        'Pulling',
        'Ready to release',
        'Refreshing',
        'Refreshed',
      ])
      await expect(page.getByRole('status')).toHaveText(
        '3 new notices at the top.',
      )
      expect(
        await page.evaluate(() => Reflect.get(window, 'samePage') === true),
      ).toBe(true)
    },
  )

  // Stays @chromium: a finger's pull through the browser's own touch input needs Chromium's DevTools touch events
  test(
    'a short pull of a finger springs the list back without a refresh',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await recordPhases(page)
      const start = await pullStart(page)

      // Act
      await swipe(page, start, { x: 0, y: 80 })
      await expect(phase(page)).toHaveText('Resting')

      // Assert
      expect(await phasesSeen(page)).toEqual(['Resting', 'Pulling', 'Resting'])
      await expect(page.getByRole('status')).toHaveText('')
    },
  )

  test('a tap on Refresh refreshes the board', async ({ page }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await page.getByRole('button', { name: 'Refresh', exact: true }).tap()

    // Assert
    await expect(phase(page)).toHaveText('Refreshed')
    await expect(page.getByRole('status')).toHaveText(
      '3 new notices at the top.',
    )
  })
})
