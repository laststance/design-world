import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

/**
 * Holds back every answer to an address until the test lets them go.
 *
 * @param page - The page.
 * @param address - The address, as a pattern.
 * @returns What lets the answers go.
 */
async function holdBack(page: Page, address: string): Promise<() => void> {
  let letGo = (): void => undefined
  const gone = new Promise<void>((resolve) => {
    letGo = resolve
  })
  await page.route(address, async (route: Route) => {
    await gone
    // A request the browser has called off meanwhile has nobody to answer
    await route.continue().catch(() => undefined)
  })
  return letGo
}

/**
 * Waits until the stage runs its specimen.
 *
 * @param page - The page.
 */
async function stageReady(page: Page): Promise<void> {
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
    { timeout: 15_000 },
  )
}

/**
 * Presses a link with the keyboard.
 *
 * @param page - The page.
 * @param selector - The link.
 */
async function follow(page: Page, selector: string): Promise<void> {
  await page.locator(selector).first().focus()
  await page.keyboard.press('Enter')
}

/** The link from the Drawer to the Modal. */
const TO_MODAL = '.entry-near a[href="/atlas/components/modal"]'

test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })

// What can come between the press on a slow link and the Back that calls it off
for (const { what, held } of [
  {
    what: 'the window finishes loading',
    held: '**/stills/drawer--inline.png',
  },
  { what: 'the stage arrives', held: '**/_astro/EntryStage*.js' },
]) {
  test(`Back calls off a slow link also when ${what} in between: the reader stays on the entry`, async ({
    page,
  }) => {
    // Arrange
    const letThatCome = await holdBack(page, held)
    await page.goto('/atlas/components/drawer', {
      waitUntil: 'domcontentloaded',
    })
    // The router has put its state into the history entry: from here on it takes the links
    await page.waitForFunction(() => history.state !== null)
    await follow(page, '.stage-skip')
    await expect(page).toHaveURL(/#drawer-first-screen-prompt$/u)
    const letModalCome = await holdBack(page, '**/atlas/components/modal')

    // Act
    await follow(page, TO_MODAL)
    letThatCome()
    await page.waitForLoadState('load')
    await stageReady(page)
    await page.evaluate(() => history.back())
    await expect(page).toHaveURL('/atlas/components/drawer')
    letModalCome()
    await page.waitForTimeout(700)

    // Assert
    await expect(page).toHaveURL('/atlas/components/drawer')
    await expect(page.locator('h1')).toHaveText('Drawer')
  })
}

test("a tab pressed while Back to another page is on its way changes nothing of that page's address", async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/modal')
  await stageReady(page)
  await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  const letModalCome = await holdBack(page, '**/atlas/components/modal')

  // Act
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL('/atlas/components/modal')
  await follow(page, '[data-variant-tab="drawer--push"]')
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  const addressMeanwhile = new URL(page.url())
  letModalCome()
  await expect(page.locator('h1')).toHaveText('Modal')

  // Assert
  expect([
    addressMeanwhile.pathname + addressMeanwhile.search,
    new URL(page.url()).pathname + new URL(page.url()).search,
  ]).toEqual(['/atlas/components/modal', '/atlas/components/modal'])
})

test('a link to a place on the page, pressed while Back to another page is on its way, leaves address and page together', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/modal')
  await stageReady(page)
  await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  const letModalCome = await holdBack(page, '**/atlas/components/modal')

  // Act
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL('/atlas/components/modal')
  await follow(page, '.stage-skip')
  letModalCome()
  await page.waitForTimeout(700)

  // Assert
  await expect(page.locator('h1')).toHaveText(
    new URL(page.url()).pathname.endsWith('/modal') ? 'Modal' : 'Drawer',
  )
})

test('a page that comes back through history by a full load runs its specimen, however late its still is', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.goto('/specimens/drawer--push')
  // The page goes on loading until its stills are there, which a browser asks for again when it has been told to
  const letTheStillsCome = await holdBack(page, '**/stills/**')
  await page.reload()

  // Act
  await page.goBack({ waitUntil: 'commit' })
  await expect(page).toHaveURL('/atlas/components/drawer')
  await stageReady(page)
  letTheStillsCome()

  // Assert
  await expect(page.getByText('Could not load')).toHaveCount(0)
})

test('a stage below the fold is ready before the reader comes to it, and never says that it could not load', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 320, height: 300 })

  // Act
  await page.goto('/atlas/components/drawer')

  // Assert
  await expect(page.locator('.stage-view')).not.toBeInViewport()
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
    { timeout: 6000 },
  )
})

// The drawers that stand in the layout, run on the stage: nothing holds the keyboard in them
for (const title of ['Push', 'Inline']) {
  test(`with ${title} open on the stage, the keyboard goes through the specimen and out of it to the page`, async ({
    page,
    browserName,
  }) => {
    // Arrange
    // Safari's own key for every control on a page; Tab alone stops at the fields there
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
    const id = `drawer--${title.toLowerCase()}`
    await page.goto(`/atlas/components/drawer?variant=${id}`)
    await stageReady(page)
    await follow(page, '.stage-operate')
    const specimen = page.frameLocator('iframe.stage-frame')
    await expect(specimen.getByRole('button', { name: 'Close' })).toBeFocused()

    // Act
    await page.keyboard.press(tab)
    await expect(specimen.getByRole('textbox', { name: 'Notes' })).toBeFocused()
    await page.keyboard.press(tab)

    // Assert
    await expect(
      page.getByRole('button', {
        name: `Copy prompt for ${title} + 4 checks`,
      }),
    ).toBeFocused()
  })
}
