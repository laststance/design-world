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

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a tab pressed while the router puts the page Back went to in place changes nothing of that page: its address and its variant are its own', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/modal')
    await stageReady(page)
    await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
    await expect(page.locator('h1')).toHaveText('Drawer')
    const seen: string[] = []

    // Act
    // The press comes at a moment after Back: the switch's view transition then takes the router's, and its update
    // runs after the router has put the other page in place
    for (const pauseMs of [0, 5, 10, 15, 25]) {
      await stageReady(page)
      await page.locator('[data-variant-tab="drawer--overlay"]').focus()
      await page.evaluate(() => history.back())
      await page.waitForTimeout(pauseMs)
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('h1')).toHaveText('Modal')
      await page.waitForTimeout(700)
      seen.push(
        `${new URL(page.url()).pathname}${new URL(page.url()).search} ${String(
          await page.evaluate(() =>
            document.documentElement.getAttribute('data-entry-variant'),
          ),
        )}`,
      )
      await page.evaluate(() => history.forward())
      await expect(page.locator('h1')).toHaveText('Drawer')
    }

    // Assert
    expect(seen).toEqual([
      '/atlas/components/modal null',
      '/atlas/components/modal null',
      '/atlas/components/modal null',
      '/atlas/components/modal null',
      '/atlas/components/modal null',
    ])
  })
})

test('a link to a place on the page, pressed while Back to another page is on its way, leaves address and page together, and the router shows that page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/modal')
  await stageReady(page)
  await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  const letModalCome = await holdBack(page, '**/atlas/components/modal')
  // A full load would forget this: the page's last resort, not the router's way there
  await page.evaluate(() => Reflect.set(window, 'walkSameDocument', true))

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
  expect(
    await page.evaluate(() => Reflect.get(window, 'walkSameDocument')),
  ).toBe(true)
})

test("Back to an entry the router knows nothing of, because a link was pressed before the router came, shows that entry's page", async ({
  page,
}) => {
  // Arrange
  const letTheRouterCome = await holdBack(page, '**/_astro/ClientRouter*')
  await page.goto('/atlas/components/drawer', { waitUntil: 'commit' })
  await expect(page.locator('.stage-skip')).toBeAttached()
  await follow(page, '.stage-skip')
  await expect(page).toHaveURL(/#drawer-first-screen-prompt$/u)
  letTheRouterCome()
  await page.waitForFunction(() => history.state !== null)
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL('/atlas/components/drawer')
  await follow(page, TO_MODAL)
  await expect(page.locator('h1')).toHaveText('Modal')

  // Act
  await page.evaluate(() => history.back())

  // Assert
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(page.locator('h1')).toHaveText('Drawer')
})

test('a second link pressed while the first one waits to be shown is still on its way once the first page is there, and Back calls it off', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/modal')
  await stageReady(page)
  await follow(page, '.stage-skip')
  await expect(page).toHaveURL(/#modal-first-screen-prompt$/u)
  await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  const letTheIndexCome = await holdBack(page, '**/atlas/components')
  // The second link is pressed in the frame between the start of the first one's view transition and the moment its
  // page is put in place; a browser without view transitions puts the page in place at once, so it is pressed then
  await page.evaluate(() => {
    const pressTheSecond = (): void => {
      document
        .querySelector<HTMLElement>(
          '[data-blume-nav-tree] a[href="/atlas/components"]',
        )
        ?.click()
    }
    const start: unknown = Reflect.get(document, 'startViewTransition')
    if (typeof start !== 'function') {
      document.addEventListener('astro:before-swap', pressTheSecond, {
        once: true,
      })
      return
    }
    Reflect.set(document, 'startViewTransition', (...input: unknown[]) => {
      Reflect.deleteProperty(document, 'startViewTransition')
      const transition: unknown = Reflect.apply(start, document, input)
      queueMicrotask(pressTheSecond)
      return transition
    })
  })
  await follow(page, TO_MODAL)
  await expect(page.locator('h1')).toHaveText('Modal')
  await stageReady(page)
  const isAsked = await page.evaluate(() =>
    document.documentElement.hasAttribute('data-page-asked'),
  )

  // Act
  // Back to the place on this page that the reader skipped to before
  await page.evaluate(() => history.go(-2))
  await expect(page).toHaveURL(/\/modal#modal-first-screen-prompt$/u)
  letTheIndexCome()
  await page.waitForTimeout(700)

  // Assert
  expect(isAsked).toBe(true)
  await expect(page).toHaveURL(/\/modal#modal-first-screen-prompt$/u)
  await expect(page.locator('h1')).toHaveText('Modal')
})

test('a page that comes back through history by a full load runs its specimen, however late its still is', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.goto('/atlas')
  // The entry's page goes on loading until its stills are there, which a browser asks for again after a reload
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
