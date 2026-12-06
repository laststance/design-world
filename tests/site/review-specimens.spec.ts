import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

/**
 * Holds what the four visual reviews of batch 8 (#143) measured on its specimens (V2 to V17 of their record): each test
 * takes the measure the review took and wants it to come out right. A page of the specimens that holds the same
 * promise for its own sake has its test in its own spec.
 */

/**
 * Opens a specimen page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on a field of the contact card brings the keys into the window, with the field still in it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')

    // Act
    await page.getByRole('textbox', { name: 'Email' }).tap()
    const places = await page.evaluate(() => ({
      windowHeight: window.innerHeight,
      keysBottom:
        document
          .querySelector('section[aria-label="On-screen keyboard"]')
          ?.getBoundingClientRect().bottom ?? 0,
      fieldTop:
        document
          .querySelector('input[type="text"][inputmode="email"]')
          ?.getBoundingClientRect().top ?? -1,
    }))

    // Assert
    expect(places.keysBottom).toBeLessThanOrEqual(places.windowHeight)
    expect(places.fieldTop).toBeGreaterThanOrEqual(0)
  })

  test('the mode switch of the action list stands in one row, so that its round edge holds one row of choices', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/action-list--project-actions')

    // Act
    const height = await page
      .getByRole('radiogroup', { name: 'Use the list for' })
      .evaluate((group) => group.getBoundingClientRect().height)

    // Assert
    expect(height).toBe(54)
  })

  test('the first code of the blame view shows beside the line numbers, and a line says that the file scrolls sideways', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/blame-view--file')

    // Act
    const places = await page.evaluate(() => {
      const region = document.querySelector('#bv-region')
      const code = region?.querySelector('td.code')
      return {
        regionRight: region?.getBoundingClientRect().right ?? 0,
        codeLeft: code?.getBoundingClientRect().left ?? Infinity,
      }
    })

    // Assert
    expect(places.codeLeft).toBeLessThan(places.regionRight - 20)
    await expect(page.locator('.hint').first()).toBeVisible()
  })

  test('the "Archived" badge of the tree grid stands beside or under the name of its task, never over it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/tree-grid--project-tasks')

    // Act
    const overlap = await page.evaluate(() => {
      const row = Array.from(document.querySelectorAll('[role="row"]')).find(
        (candidate) => candidate.textContent?.includes('Legal check'),
      )
      const badge = Array.from(row?.querySelectorAll('span') ?? []).find(
        (span) => span.textContent === 'Archived',
      )
      const name = Array.from(row?.querySelectorAll('span') ?? []).find(
        (span) => span.textContent === 'Legal check',
      )
      const badgeBox = badge?.getBoundingClientRect()
      const nameBox = name?.getBoundingClientRect()
      // The two boxes cross where each starts before the other ends, in both directions
      return (
        badgeBox !== undefined &&
        nameBox !== undefined &&
        badgeBox.left < nameBox.right - 1 &&
        badgeBox.right > nameBox.left + 1 &&
        badgeBox.top < nameBox.bottom - 1 &&
        badgeBox.bottom > nameBox.top + 1
      )
    })

    // Assert
    expect(overlap).toBe(false)
  })

  test('the deepest comments of the thread keep 190 px or more for their text, and a time stays in one piece', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/comment--thread')

    // Act
    const measures = await page.evaluate(() => {
      const texts = Array.from(document.querySelectorAll('.text')).map(
        (text) => text.getBoundingClientRect().width,
      )
      const time = document.querySelector('.tomb .when')
      return {
        narrowestText: Math.min(...texts.slice(0, 5)),
        timeLines: time === null ? 0 : time.getClientRects().length,
      }
    })

    // Assert
    expect(measures.narrowestText).toBeGreaterThanOrEqual(190)
    expect(measures.timeLines).toBe(1)
  })

  test('the link field of the copy button ends its text with an ellipsis when it does not fit', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/copy-button--code-and-links')

    // Act
    const overflow = await page
      .locator('input[readonly]')
      .first()
      .evaluate((field) => getComputedStyle(field).textOverflow)

    // Assert
    expect(overflow).toBe('ellipsis')
  })
})

test('the app shortcut keeps three icons to a row where its panel shares the width with a card, so that no two names meet', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 768, height: 1024 })
  await openSpecimen(page, '/specimens/app-shortcut--home-screen')

  // Act
  const columns = await page.evaluate(() => {
    const icon = Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Tidewatch'),
    )
    const grid = icon?.closest('.grid')
    return grid === null || grid === undefined
      ? 0
      : getComputedStyle(grid).gridTemplateColumns.split(' ').length
  })

  // Assert
  expect(columns).toBe(3)
})

test('the navigation rail itself never changes width through a transition, so that its icons and labels are never squeezed: only the window in front of it moves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, '/specimens/navigation-rail--workspace')

  // Act
  const transition = await page
    .getByRole('navigation', { name: 'Main' })
    .evaluate((rail) => getComputedStyle(rail).transitionDuration)

  // Assert
  expect(transition).toBe('0s')
})

test('the footer places its two selects at one left edge in a stacked footer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 900 })
  await openSpecimen(page, '/specimens/footer--site-footers')

  // Act
  const lefts = await page.evaluate(() =>
    ['ft-lang', 'ft-theme'].map(
      (id) => document.getElementById(id)?.getBoundingClientRect().left ?? -1,
    ),
  )

  // Assert
  expect(lefts[0]).toBe(lefts[1])
})

test('the disabled rating draws its stars dimmer than the enabled one', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, '/specimens/rating--stars')

  // Act
  const opacities = await page.evaluate(() => {
    const opacityOf = (group: Element | undefined): string =>
      group === undefined
        ? 'none'
        : getComputedStyle(group.querySelector('.gl') ?? group).opacity
    const groups = Array.from(document.querySelectorAll('fieldset.rate'))
    const isDisabled = (group: Element): boolean =>
      group instanceof HTMLFieldSetElement && group.disabled
    return {
      enabled: opacityOf(groups.find((group) => !isDisabled(group))),
      disabled: opacityOf(groups.find((group) => isDisabled(group))),
    }
  })

  // Assert
  expect(opacities.enabled).toBe('1')
  expect(opacities.disabled).toBe('0.4')
})

test('the German line of the quote marks stands as the English and French ones do, its words beside its label', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 900 })
  await openSpecimen(page, '/specimens/quote--forms')

  // Act
  const rows = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.langs li')).map((row) => ({
      labelLeft: row.querySelector('.tag')?.getBoundingClientRect().left ?? 0,
      quoteLeft: row.querySelector('q')?.getBoundingClientRect().left ?? 0,
    })),
  )

  // Assert
  expect(rows).toHaveLength(3)
  expect(rows[2]).toEqual(rows[0])
  expect(rows[1]).toEqual(rows[0])
})

test('the calendar keeps the day it names when the month buttons turn the month, and every month is as tall as six weeks', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/calendar--booking-month')
  await page
    .getByRole('button', { name: /^Wednesday 16 December 2026/ })
    .click()
  const december = await page
    .getByRole('grid')
    .evaluate((grid) => grid.getBoundingClientRect().height)

  // Act
  await page.getByRole('button', { name: /^Next month/ }).click()
  const january = await page
    .getByRole('grid')
    .evaluate((grid) => grid.getBoundingClientRect().height)
  await page.getByRole('button', { name: /^Next month/ }).click()
  const february = await page
    .getByRole('grid')
    .evaluate((grid) => grid.getBoundingClientRect().height)

  // Assert
  await expect(
    page.getByRole('heading', { name: 'Wednesday 16 December 2026' }),
  ).toBeVisible()
  expect(january).toBe(december)
  expect(february).toBe(december)
})

test('the charts and the cards of the 1280 pages use the width they are given', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/chart--sales-three-ways')

  // Act
  const chartWidth = await page.evaluate(
    () => document.querySelector('svg')?.getBoundingClientRect().width ?? 0,
  )
  await openSpecimen(page, '/specimens/activity-rings--goals')
  const cardHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.cell')).map((cell) =>
      Math.round(cell.getBoundingClientRect().height),
    ),
  )

  // Assert
  expect(chartWidth).toBeGreaterThan(560)
  expect(new Set(cardHeights).size).toBeGreaterThan(1)
})

/**
 * Presses the thing a specimen offers to press with the mouse, holds the press, and reads the transform it has then.
 *
 * @param browser - The browser, which makes a window of its own for the reader's preference.
 * @param address - The specimen's address.
 * @param selector - The thing to press.
 * @param reducedMotion - What the reader asks of motion.
 * @returns The computed transform of the pressed thing.
 */
async function transformWhilePressed(
  browser: Browser,
  address: string,
  selector: string,
  reducedMotion: 'no-preference' | 'reduce',
): Promise<string> {
  const context = await browser.newContext({
    reducedMotion,
    viewport: { width: 1280, height: 900 },
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  const target = page.locator(selector).first()
  // The thing to press may stand below the first screen
  await target.scrollIntoViewIfNeeded()
  await target.hover()
  await page.mouse.down()
  await page.waitForTimeout(400)
  const transform = await target.evaluate(
    (element) => getComputedStyle(element).transform,
  )
  await page.mouse.up()
  await context.close()
  return transform
}

test.describe('the press of a specimen', () => {
  const PRESSED = [
    ['complication--families', 'a.cp'],
    ['activity-rings--goals', 'a.rl .rg'],
    ['widget--sizes', 'a.wd'],
  ] as const

  // Each of the three specimens, in the same two windows of preference
  for (const [variant, selector] of PRESSED) {
    test(`${variant} sinks to 0.96 for a reader who allows motion, and stays put for one who asks for less`, async ({
      browser,
    }) => {
      // Arrange
      const address = `/specimens/${variant}`

      // Act
      const allowed = await transformWhilePressed(
        browser,
        address,
        selector,
        'no-preference',
      )
      const asked = await transformWhilePressed(
        browser,
        address,
        selector,
        'reduce',
      )

      // Assert
      expect(allowed).toBe('matrix(0.96, 0, 0, 0.96, 0, 0)')
      expect(asked).toBe('none')
    })
  }
})

test('the action sheet and the modal bottom sheet start closed, so that the first screen is the page and not a scrim', async ({
  page,
}) => {
  // Arrange
  const addresses = [
    '/specimens/action-sheet--note-actions',
    '/specimens/bottom-sheet--modal',
  ]
  const opened: number[] = []

  // Act
  // Each page in turn, counting the dialogs it holds on arrival
  for (const address of addresses) {
    await openSpecimen(page, address)
    opened.push(await page.getByRole('dialog').count())
  }

  // Assert
  expect(opened).toEqual([0, 0])
})
