import { expect, test } from '@playwright/test'

import { pressTab } from './tab-key.ts'

test('from the page, Tab passes the stage in one stop: from the bar\'s last tool, "All variants", to "Operate the specimen", then the first link of the facts under the first screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page
    .locator('.stage-bar')
    .getByRole('link', { name: 'Open in a new tab' })
    .focus()

  // Act
  await pressTab(page)
  await expect(
    page.locator('.stage-bar').getByRole('link', { name: 'All variants' }),
  ).toBeFocused()
  await pressTab(page)
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toBeFocused()
  await pressTab(page)

  // Assert
  // The first link of the facts is Drawer's first name in a design system, under "In design systems"
  await expect(page.locator('.entry-facts a').first()).toBeFocused()
  await expect(page.locator('.entry-systems a').first()).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('"Skip the specimen" precedes the stage and moves on to Used for and the checks', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await page
    .locator('#blume-content nav')
    .getByRole('link', { name: 'Components' })
    .focus()

  // Act
  await pressTab(page)
  const skip = page.getByRole('link', { name: 'Skip the specimen' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.locator('#drawer-first-screen-side')).toBeFocused()
})

test('Used for and the checks show the focus mark when "Skip the specimen" takes the reader there', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('link', { name: 'Skip the specimen' }).focus()

  // Act
  await page.keyboard.press('Enter')
  const target = page.locator('#drawer-first-screen-side')
  await expect(target).toBeFocused()
  const focusMark = await target.evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.outlineStyle, style.outlineWidth, style.outlineColor]
  })

  // Assert
  expect(focusMark).toEqual(['solid', '2px', 'rgb(255, 255, 255)'])
})

test('once the stage has switched variant, "Skip the specimen" still stays on the page: the running specimen is not loaded again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(
    page
      .frameLocator('iframe[title="Drawer, the Push variant, running"]')
      .getByRole('button', { name: 'Close' }),
  ).toBeVisible()
  const frameBeforeTheLink = await page
    .locator('iframe.stage-frame')
    .getAttribute('src')
  // Astro's router swaps a page in when it takes a link for another page; the count shows whether it did
  await page.evaluate(() => {
    Reflect.set(window, 'pageSwaps', 0)
    document.addEventListener('astro:after-swap', () => {
      Reflect.set(
        window,
        'pageSwaps',
        Number(Reflect.get(window, 'pageSwaps')) + 1,
      )
    })
  })
  await page.getByRole('link', { name: 'Skip the specimen' }).focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.locator('#drawer-first-screen-side')).toBeFocused()
  await expect(page).toHaveURL(
    '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side',
  )
  expect(await page.evaluate(() => Reflect.get(window, 'pageSwaps'))).toBe(0)
  expect(await page.locator('iframe.stage-frame').getAttribute('src')).toBe(
    frameBeforeTheLink,
  )
})

test('Back from another entry shows the entry the address names, also when the address ends in a place on it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('link', { name: 'Skip the specimen' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  await page.locator('.entry-near').getByRole('link', { name: 'Modal' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Modal' }),
  ).toBeVisible()

  // Act
  await page.goBack()

  // Assert
  await expect(page).toHaveURL(
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

test('with the keyboard alone: "Operate the specimen" enters, Escape closes the drawer, the next Escape returns to the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()

  // Act
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(frame.getByRole('dialog')).toHaveCount(0)
  const focusAfterFirstEscape = frame.getByRole('button', {
    name: 'Release notes',
  })
  await expect(focusAfterFirstEscape).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('entering a specimen again once its drawer is closed puts focus on the first row of its list', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(frame.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(operate).toBeFocused()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(
    frame.getByRole('button', { name: 'Quarterly plan' }),
  ).toBeFocused()
})

test('the arrow keys move the variant switch and the stage follows', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('tab', { name: 'Overlay' }).focus()

  // Act
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(page.getByRole('tab', { name: 'Inline' })).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Inline' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page).toHaveURL(
    '/atlas/components/drawer?variant=drawer--inline',
  )
  await expect(
    page
      .frameLocator('iframe[title="Drawer, the Inline variant, running"]')
      .getByRole('region', {
        name: 'Release notes',
      }),
  ).toBeVisible()
})

test(
  'after a press on a tab the down arrow still scrolls the page, and the variant stays',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect(page).toHaveURL(
      '/atlas/components/drawer?variant=drawer--push',
    )

    // Act
    // The arrow is held until the page moves, as a reader's press lasts a moment: WebKit on a Mac scrolls while the key
    // is down, and two presses let go at once, as Playwright's are, moved nothing in 2 runs of 10 (#907)
    await page.keyboard.down('ArrowDown')
    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0)
    await page.keyboard.up('ArrowDown')

    // Assert
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await expect(page.getByRole('tab', { name: 'Push' })).toBeFocused()
    await expect(page).toHaveURL(
      '/atlas/components/drawer?variant=drawer--push',
    )
  },
)

test('an entry whose specimen opens with a drawer keeps focus on the page: the first Tab reaches "Skip to content"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await pressTab(page)

  // Assert
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused()
})

test('an entry whose specimen opens with a dialog that traps focus keeps focus on the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/modal')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await pressTab(page)

  // Assert
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused()
  await expect(
    page.frameLocator('iframe.stage-frame').locator('html'),
  ).toHaveAttribute('inert', '')
})

test('a press on the page leaves the specimen: nothing in it holds focus or can take it back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()

  // Act
  await page.getByRole('heading', { name: 'Drawer', level: 1 }).click()

  // Assert
  await expect(frame.locator('html')).toHaveAttribute('inert', '')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
  await expect(page.locator('iframe.stage-frame')).not.toBeFocused()
})
