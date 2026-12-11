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
    await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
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

  // The press comes at a moment after Back: the switch's view transition then takes the router's, and its update runs
  // after the router has put the other page in place. Each moment is a test of its own: the five in one test took 20 to
  // 31 s in WebKit on CI, against a limit of 30 s (#711). The Drawer of the first came by a link, those of the others by
  // Forward, as when the five ran one after the other.
  for (const { pauseMs, drawerCameBy } of [
    { pauseMs: 0, drawerCameBy: 'a link' },
    { pauseMs: 5, drawerCameBy: 'Forward' },
    { pauseMs: 10, drawerCameBy: 'Forward' },
    { pauseMs: 15, drawerCameBy: 'Forward' },
    { pauseMs: 25, drawerCameBy: 'Forward' },
  ]) {
    test(`a tab pressed ${String(pauseMs)} ms after Back, while the router puts the page Back went to in place, changes nothing of that page: its address and its variant are its own (the Drawer came by ${drawerCameBy})`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/modal')
      await stageReady(page)
      await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
      await expect(page.locator('h1')).toHaveText('Drawer')
      // A Drawer that Forward came to: Back to the Modal, its stage ready once the move has run, then Forward again
      if (drawerCameBy === 'Forward') {
        await stageReady(page)
        await page.evaluate(() => history.back())
        await expect(page.locator('h1')).toHaveText('Modal')
        await stageReady(page)
        await page.evaluate(() => history.forward())
        await expect(page.locator('h1')).toHaveText('Drawer')
      }
      await stageReady(page)
      await page.locator('[data-variant-tab="drawer--overlay"]').focus()

      // Act
      await page.evaluate(() => history.back())
      await page.waitForTimeout(pauseMs)
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('h1')).toHaveText('Modal')
      await page.waitForTimeout(700)

      // Assert
      expect(
        `${new URL(page.url()).pathname}${new URL(page.url()).search} ${String(
          await page.evaluate(() =>
            document.documentElement.getAttribute('data-entry-variant'),
          ),
        )}`,
      ).toBe('/atlas/components/modal null')
      // Forward still brings the Drawer back after the press, as the next round of the loop these tests were cut from did
      await page.evaluate(() => history.forward())
      await expect(page.locator('h1')).toHaveText('Drawer')
    })
  }

  test("a tab pressed while the router puts the page Back went to in place leaves the router's view transition to run, and that page comes in it", async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/modal')
    await stageReady(page)
    await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
    await expect(page.locator('h1')).toHaveText('Drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The tab is pressed in the moment between the start of the router's view transition and the swap of the pages;
    // a browser without view transitions swaps at once, so it is pressed as the swap begins
    await page.evaluate(() => {
      const pressTheTab = (): void => {
        Reflect.set(
          window,
          'walkPressedWhileAsked',
          document.documentElement.hasAttribute('data-page-asked'),
        )
        document
          .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
          ?.click()
      }
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // A browser without view transitions has none to start: the tab is pressed as the swap begins
      if (typeof start !== 'function') {
        Reflect.set(window, 'walkRouterTransition', 'none')
        document.addEventListener('astro:before-swap', pressTheTab, {
          once: true,
        })
        return
      }
      Reflect.set(document, 'startViewTransition', (...input: unknown[]) => {
        Reflect.deleteProperty(document, 'startViewTransition')
        const transition: unknown = Reflect.apply(start, document, input)
        const ready: unknown = Reflect.get(Object(transition), 'ready')
        // The router's transition is ready once its new page is in place, unless a newer transition ended it
        if (ready instanceof Promise) {
          ready.then(
            () => Reflect.set(window, 'walkRouterTransition', 'ready'),
            (error: unknown) =>
              Reflect.set(
                window,
                'walkRouterTransition',
                error instanceof Error ? error.name : String(error),
              ),
          )
        }
        pressTheTab()
        return transition
      })
    })

    // Act
    await page.evaluate(() => history.back())
    await expect(page.locator('h1')).toHaveText('Modal')
    await expect
      .poll(async () =>
        page.evaluate(() => Reflect.get(window, 'walkRouterTransition')),
      )
      .not.toBeUndefined()
    await page.waitForTimeout(700)

    // Assert
    expect(
      await page.evaluate(() => [
        Reflect.get(window, 'walkPressedWhileAsked'),
        Reflect.get(window, 'walkRouterTransition'),
        `${location.pathname}${location.search}`,
        document.documentElement.getAttribute('data-entry-variant'),
      ]),
    ).toEqual([
      true,
      hasViewTransitions ? 'ready' : 'none',
      '/atlas/components/modal',
      // What the head line marks for an address that asks for no variant
      'null',
    ])
  })

  test('a tab switch still on its way when Back comes from a place on the page leaves the entry Back went to on its own variant, and one on its way when a link to a place is followed still comes', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The update of every view transition waits until the test lets it run, as a slow machine's would; a browser
    // without view transitions switches at once, and its pages end the same
    await page.evaluate(() => {
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // Without view transitions the switch happens at once, so there is no update to hold back
      if (typeof start !== 'function') {
        return
      }
      const held: (() => void)[] = []
      Reflect.set(window, 'walkHeldUpdates', held)
      Reflect.set(document, 'startViewTransition', (update: () => void) =>
        Reflect.apply(start, document, [
          async (): Promise<void> =>
            new Promise<void>((resolve) => {
              held.push(() => {
                update()
                resolve()
              })
            }),
        ]),
      )
    })
    // Lets the switch's update run once the browser has asked for it (a frame after the press, once it has its
    // picture), and tells how many updates ran: a press that started no switch shows as none in what is compared
    const runHeldUpdate = async (): Promise<number> => {
      await page
        .waitForFunction(
          () => {
            const held: unknown = Reflect.get(window, 'walkHeldUpdates')
            return !Array.isArray(held) || held.length > 0
          },
          undefined,
          { timeout: 2000 },
        )
        .catch(() => undefined)
      return page.evaluate(() => {
        const held: unknown = Reflect.get(window, 'walkHeldUpdates')
        const updates: unknown[] = Array.isArray(held) ? held.splice(0) : []
        // Each update runs once, in the order the switches asked
        for (const run of updates) {
          // The window hands its list back as unknown, so only an entry that is a function is run as an update
          if (typeof run === 'function') {
            Reflect.apply(run, undefined, [])
          }
        }
        return updates.length
      })
    }
    const where = async (): Promise<string> =>
      page.evaluate(
        () =>
          `${location.pathname}${location.search}${location.hash} ${String(document.documentElement.getAttribute('data-entry-variant'))}`,
      )
    const seen: string[] = []

    // Act
    // A place on the page, then Push pressed and Back before the switch's update runs
    await follow(page, '.stage-skip')
    await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
    await follow(page, '[data-variant-tab="drawer--push"]')
    await page.evaluate(() => history.back())
    await expect(page).toHaveURL(/\/atlas\/components\/drawer$/u)
    const updatesAfterBack = await runHeldUpdate()
    await page.waitForTimeout(700)
    seen.push(`${await where()} ${String(updatesAfterBack)}`)
    // Push pressed, then a link to a place on the page followed before the switch's update runs
    await follow(page, '[data-variant-tab="drawer--push"]')
    await follow(page, '.stage-skip')
    await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
    const updatesAfterLink = await runHeldUpdate()
    await page.waitForTimeout(700)
    seen.push(`${await where()} ${String(updatesAfterLink)}`)

    // Assert
    expect(seen).toEqual([
      `/atlas/components/drawer null ${hasViewTransitions ? '1' : '0'}`,
      `/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side drawer--push ${hasViewTransitions ? '1' : '0'}`,
    ])
  })

  test('a tab switch still on its way when Back comes to an entry without state, as the browser makes for a place on the page before the stage is there, is called off: that entry keeps its own variant', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The update of every view transition waits until the test lets it run, as a slow machine's would; a browser
    // without view transitions switches at once, and its pages end the same
    await page.evaluate(() => {
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // Without view transitions the switch happens at once, so there is no update to hold back
      if (typeof start !== 'function') {
        return
      }
      const held: (() => void)[] = []
      Reflect.set(window, 'walkHeldUpdates', held)
      Reflect.set(document, 'startViewTransition', (update: () => void) =>
        Reflect.apply(start, document, [
          async (): Promise<void> =>
            new Promise<void>((resolve) => {
              held.push(() => {
                update()
                resolve()
              })
            }),
        ]),
      )
    })
    // Two entries of places on the page that have no state, as the browser makes for links followed before the router
    // and the stage are there: Back from the second comes to the first
    await page.evaluate(() => {
      history.pushState(null, '', '#drawer-first-screen-side')
      history.pushState(null, '', '#check')
    })

    // Act
    await follow(page, '[data-variant-tab="drawer--push"]')
    await page.evaluate(() => history.back())
    await expect(page).toHaveURL(
      /\/atlas\/components\/drawer#drawer-first-screen-side$/u,
    )
    // The switch's update runs once the browser has asked for it (a frame after the press, once it has its picture)
    await page
      .waitForFunction(
        () => {
          const held: unknown = Reflect.get(window, 'walkHeldUpdates')
          return !Array.isArray(held) || held.length > 0
        },
        undefined,
        { timeout: 2000 },
      )
      .catch(() => undefined)
    const updates = await page.evaluate(() => {
      const held: unknown = Reflect.get(window, 'walkHeldUpdates')
      const waiting: unknown[] = Array.isArray(held) ? held.splice(0) : []
      // Each update runs once, in the order the switches asked
      for (const run of waiting) {
        // The window hands its list back as unknown, so only an entry that is a function is run as an update
        if (typeof run === 'function') {
          Reflect.apply(run, undefined, [])
        }
      }
      return waiting.length
    })
    await page.waitForTimeout(700)
    const where = await page.evaluate(
      () =>
        `${location.pathname}${location.search}${location.hash} ${String(document.documentElement.getAttribute('data-entry-variant'))}`,
    )

    // Assert
    expect(`${where} ${String(updates)}`).toBe(
      `/atlas/components/drawer#drawer-first-screen-side null ${hasViewTransitions ? '1' : '0'}`,
    )
  })

  test('a tab switch still on its way when Back comes to an entry without state, at the address of a link to a place on the page that the reader opened in another tab, is called off: that entry keeps its own variant', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The update of every view transition waits until the test lets it run, as a slow machine's would; a browser
    // without view transitions switches at once, and its pages end the same
    await page.evaluate(() => {
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // Without view transitions the switch happens at once, so there is no update to hold back
      if (typeof start !== 'function') {
        return
      }
      const held: (() => void)[] = []
      Reflect.set(window, 'walkHeldUpdates', held)
      Reflect.set(document, 'startViewTransition', (update: () => void) =>
        Reflect.apply(start, document, [
          async (): Promise<void> =>
            new Promise<void>((resolve) => {
              held.push(() => {
                update()
                resolve()
              })
            }),
        ]),
      )
    })
    // Two entries of places on the page that have no state, as the browser makes for links followed before the router
    // and the stage are there: Back from the second comes to the first
    await page.evaluate(() => {
      history.pushState(null, '', '#drawer-first-screen-side')
      history.pushState(null, '', '#check')
    })
    // A link to the first place, as an entry's text can hold one, which the reader opens in another tab with Ctrl (Meta
    // on a Mac): this tab stays where it is, and the other one is closed at once
    await page.evaluate(() => {
      const link = document.createElement('a')
      link.className = 'walk-place-link'
      link.href = '#drawer-first-screen-side'
      link.textContent = 'To Used for'
      document.querySelector('#blume-content article')?.prepend(link)
    })
    const otherTab = page.context().waitForEvent('page')
    await page
      .locator('.walk-place-link')
      .click({ modifiers: ['ControlOrMeta'] })
    await (await otherTab).close()
    await expect(page).toHaveURL(/\/atlas\/components\/drawer#check$/u)

    // Act
    await follow(page, '[data-variant-tab="drawer--push"]')
    await page.evaluate(() => history.back())
    await expect(page).toHaveURL(
      /\/atlas\/components\/drawer#drawer-first-screen-side$/u,
    )
    // The switch's update runs once the browser has asked for it (a frame after the press, once it has its picture)
    await page
      .waitForFunction(
        () => {
          const held: unknown = Reflect.get(window, 'walkHeldUpdates')
          return !Array.isArray(held) || held.length > 0
        },
        undefined,
        { timeout: 2000 },
      )
      .catch(() => undefined)
    const updates = await page.evaluate(() => {
      const held: unknown = Reflect.get(window, 'walkHeldUpdates')
      const waiting: unknown[] = Array.isArray(held) ? held.splice(0) : []
      // Each update runs once, in the order the switches asked
      for (const run of waiting) {
        // The window hands its list back as unknown, so only an entry that is a function is run as an update
        if (typeof run === 'function') {
          Reflect.apply(run, undefined, [])
        }
      }
      return waiting.length
    })
    await page.waitForTimeout(700)
    const where = await page.evaluate(
      () =>
        `${location.pathname}${location.search}${location.hash} ${String(document.documentElement.getAttribute('data-entry-variant'))}`,
    )

    // Assert
    expect(`${where} ${String(updates)}`).toBe(
      `/atlas/components/drawer#drawer-first-screen-side null ${hasViewTransitions ? '1' : '0'}`,
    )
  })

  test("a tab switch still on its way when a link to a place on the page whose target is this tab's own name is followed still comes, also where the browser moves there in a task after the press", async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The update of every view transition waits until the test lets it run, as a slow machine's would; a browser
    // without view transitions switches at once, and its pages end the same
    await page.evaluate(() => {
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // Without view transitions the switch happens at once, so there is no update to hold back
      if (typeof start !== 'function') {
        return
      }
      const held: (() => void)[] = []
      Reflect.set(window, 'walkHeldUpdates', held)
      Reflect.set(document, 'startViewTransition', (update: () => void) =>
        Reflect.apply(start, document, [
          async (): Promise<void> =>
            new Promise<void>((resolve) => {
              held.push(() => {
                update()
                resolve()
              })
            }),
        ]),
      )
    })
    // The tab bears a name, and a link to Used for, as an entry's text can hold one, names it as its target: the
    // router leaves such a link to the browser, which follows it in this tab (Firefox in a task after the press)
    await page.evaluate(() => {
      window.name = 'reader'
      const link = document.createElement('a')
      link.className = 'walk-place-link'
      link.href = '#drawer-first-screen-side'
      link.target = 'reader'
      link.textContent = 'To Used for'
      document.querySelector('#blume-content article')?.prepend(link)
    })

    // Act
    await follow(page, '[data-variant-tab="drawer--push"]')
    await follow(page, '.walk-place-link')
    await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
    // The switch's update runs once the browser has asked for it (a frame after the press, once it has its picture)
    await page
      .waitForFunction(
        () => {
          const held: unknown = Reflect.get(window, 'walkHeldUpdates')
          return !Array.isArray(held) || held.length > 0
        },
        undefined,
        { timeout: 2000 },
      )
      .catch(() => undefined)
    const updates = await page.evaluate(() => {
      const held: unknown = Reflect.get(window, 'walkHeldUpdates')
      const waiting: unknown[] = Array.isArray(held) ? held.splice(0) : []
      // Each update runs once, in the order the switches asked
      for (const run of waiting) {
        // The window hands its list back as unknown, so only an entry that is a function is run as an update
        if (typeof run === 'function') {
          Reflect.apply(run, undefined, [])
        }
      }
      return waiting.length
    })
    await page.waitForTimeout(700)
    const where = await page.evaluate(
      () =>
        `${location.pathname}${location.search}${location.hash} ${String(document.documentElement.getAttribute('data-entry-variant'))}`,
    )

    // Assert
    expect(`${where} ${String(updates)}`).toBe(
      `/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side drawer--push ${hasViewTransitions ? '1' : '0'}`,
    )
  })

  test("a tab switch still on its way when a link to a place on the page whose target is this tab's own name, and which says noopener and noreferrer, is followed still comes: the browser follows it in this tab all the same", async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await stageReady(page)
    const hasViewTransitions = await page.evaluate(
      () => typeof Reflect.get(document, 'startViewTransition') === 'function',
    )
    // The update of every view transition waits until the test lets it run, as a slow machine's would; a browser
    // without view transitions switches at once, and its pages end the same
    await page.evaluate(() => {
      const start: unknown = Reflect.get(document, 'startViewTransition')
      // Without view transitions the switch happens at once, so there is no update to hold back
      if (typeof start !== 'function') {
        return
      }
      const held: (() => void)[] = []
      Reflect.set(window, 'walkHeldUpdates', held)
      Reflect.set(document, 'startViewTransition', (update: () => void) =>
        Reflect.apply(start, document, [
          async (): Promise<void> =>
            new Promise<void>((resolve) => {
              held.push(() => {
                update()
                resolve()
              })
            }),
        ]),
      )
    })
    // The tab bears a name, and a link to Used for, as an entry's text can hold one, names it as its target and says
    // that the tab it opens gets no opener and no referrer: the router leaves such a link to the browser, which follows
    // a target that is this tab's own name in this tab, whatever the link says of a tab it would open
    await page.evaluate(() => {
      window.name = 'reader'
      const link = document.createElement('a')
      link.className = 'walk-place-link'
      link.href = '#drawer-first-screen-side'
      link.target = 'reader'
      link.rel = 'noopener noreferrer'
      link.textContent = 'To Used for'
      document.querySelector('#blume-content article')?.prepend(link)
    })

    // Act
    await follow(page, '[data-variant-tab="drawer--push"]')
    await follow(page, '.walk-place-link')
    await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
    // The switch's update runs once the browser has asked for it (a frame after the press, once it has its picture)
    await page
      .waitForFunction(
        () => {
          const held: unknown = Reflect.get(window, 'walkHeldUpdates')
          return !Array.isArray(held) || held.length > 0
        },
        undefined,
        { timeout: 2000 },
      )
      .catch(() => undefined)
    const updates = await page.evaluate(() => {
      const held: unknown = Reflect.get(window, 'walkHeldUpdates')
      const waiting: unknown[] = Array.isArray(held) ? held.splice(0) : []
      // Each update runs once, in the order the switches asked
      for (const run of waiting) {
        // The window hands its list back as unknown, so only an entry that is a function is run as an update
        if (typeof run === 'function') {
          Reflect.apply(run, undefined, [])
        }
      }
      return waiting.length
    })
    await page.waitForTimeout(700)
    const where = await page.evaluate(
      () =>
        `${location.pathname}${location.search}${location.hash} ${String(document.documentElement.getAttribute('data-entry-variant'))}`,
    )

    // Assert
    expect(`${where} ${String(updates)} ${page.context().pages().length}`).toBe(
      `/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side drawer--push ${hasViewTransitions ? '1' : '0'} 1`,
    )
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
  await expect(page).toHaveURL(/#drawer-first-screen-side$/u)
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

test("a second link pressed while the first one's page waits to be put in place calls that one off: its page never comes, the second is on its way, and Back calls that one off too", async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/modal')
  await stageReady(page)
  await follow(page, '.stage-skip')
  await expect(page).toHaveURL(/#modal-first-screen-side$/u)
  await follow(page, '.entry-near a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  const letTheIndexCome = await holdBack(page, '**/atlas/components')
  // The second link is pressed in the frame between the start of the first one's view transition and the moment its
  // page is put in place; a browser without view transitions puts the page in place at once, so it is pressed while
  // that page is still on its way
  await page.evaluate(() => {
    const pressTheSecond = (): void => {
      // The sidebar's link; the menu, which is closed, holds a copy of it
      ;[
        ...document.querySelectorAll<HTMLElement>(
          '[data-blume-nav-tree] a[href="/atlas/components"]',
        ),
      ]
        .find((link) => link.checkVisibility())
        ?.click()
    }
    const start: unknown = Reflect.get(document, 'startViewTransition')
    // Without view transitions there is none to wait for: the second link is pressed as the first page is asked for
    if (typeof start !== 'function') {
      document.addEventListener(
        'astro:before-preparation',
        () => {
          queueMicrotask(pressTheSecond)
        },
        { once: true },
      )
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
  await page.waitForTimeout(700)
  const meanwhile = [
    await page.locator('h1').textContent(),
    new URL(page.url()).pathname,
    await page.evaluate(() =>
      document.documentElement.hasAttribute('data-page-asked'),
    ),
  ]

  // Act
  // Back to the place on the Modal that the reader skipped to before
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL(/\/modal#modal-first-screen-side$/u)
  letTheIndexCome()
  await page.waitForTimeout(700)

  // Assert
  expect(meanwhile).toEqual(['Drawer', '/atlas/components/drawer', true])
  await expect(page).toHaveURL(/\/modal#modal-first-screen-side$/u)
  await expect(page.locator('h1')).toHaveText('Modal')
})

test('a link pressed again, and Back, each before the page of the move before them is in place, leave the page the address names on screen', async ({
  page,
}) => {
  // Arrange
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/atlas/components')
  await follow(page, 'main a[href="/atlas/components/drawer"]')
  await expect(page.locator('h1')).toHaveText('Drawer')
  await stageReady(page)
  // The router's update of each of the first two moves comes late, once a newer move has called that one off, as it
  // can on a busy machine; the link is pressed again, and Back, the moment each of those moves starts its transition
  await page.evaluate(() => {
    const start: unknown = Reflect.get(document, 'startViewTransition')
    // Without view transitions a move's page is put in place at once, so no later move can come before it
    if (typeof start !== 'function') {
      return
    }
    const signals: AbortSignal[] = []
    document.addEventListener('astro:before-preparation', (event) => {
      const signal: unknown = Reflect.get(event, 'signal')
      // The router gives each move a signal that a newer move aborts; it is kept to tell when a move is called off
      if (signal instanceof AbortSignal) {
        signals.push(signal)
      }
    })
    const nextMoves = [
      (): void => {
        // The sidebar's link; the menu, which is closed, holds a copy of it
        ;[
          ...document.querySelectorAll<HTMLElement>(
            '[data-blume-nav-tree] a[href="/atlas/components"]',
          ),
        ]
          .find((link) => link.checkVisibility())
          ?.click()
      },
      (): void => {
        history.back()
      },
    ]
    Reflect.set(
      document,
      'startViewTransition',
      (update: () => Promise<void>) => {
        const signal = signals.at(-1)
        const nextMove = nextMoves.shift()
        // The last move's transition runs as it comes
        if (nextMove === undefined || signal === undefined) {
          Reflect.deleteProperty(document, 'startViewTransition')
          return Reflect.apply(start, document, [update])
        }
        const calledOff = new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true })
        })
        const transition: unknown = Reflect.apply(start, document, [
          async (): Promise<void> => {
            await calledOff
            await update()
          },
        ])
        queueMicrotask(nextMove)
        return transition
      },
    )
  })

  // Act
  await follow(
    page,
    '[data-blume-nav-tree] a[href="/atlas/components"]:visible',
  )
  await page.waitForFunction(
    () => !document.documentElement.hasAttribute('data-page-asked'),
  )
  await page.waitForTimeout(700)

  // Assert
  expect([
    new URL(page.url()).pathname,
    await page.locator('h1').textContent(),
    errors,
  ]).toEqual(['/atlas/components', 'Components', []])
})

test('a change of page whose transition the browser skips, as it does when the tab is hidden, still shows that page and reports no error', async ({
  page,
}) => {
  // Arrange
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Only an error of the console counts: the page may log and warn as it likes
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // The browser skips the router's transition the moment it starts; one without view transitions has none to skip
  await page.evaluate(() => {
    const start: unknown = Reflect.get(document, 'startViewTransition')
    // Without view transitions there is none for the browser to skip: the change of page is the plain swap
    if (typeof start !== 'function') {
      return
    }
    Reflect.set(document, 'startViewTransition', (...input: unknown[]) => {
      Reflect.deleteProperty(document, 'startViewTransition')
      const transition: unknown = Reflect.apply(start, document, input)
      const skip: unknown = Reflect.get(Object(transition), 'skipTransition')
      queueMicrotask(() => {
        // A function of the transition's own, called on it
        if (typeof skip === 'function') {
          Reflect.apply(skip, transition, [])
        }
      })
      return transition
    })
  })

  // Act
  await follow(page, TO_MODAL)
  await expect(page.locator('h1')).toHaveText('Modal')
  await stageReady(page)
  await page.waitForTimeout(700)

  // Assert
  expect([new URL(page.url()).pathname, errors]).toEqual([
    '/atlas/components/modal',
    [],
  ])
})

test('a page left before React has hydrated its stage, as on a machine too busy to run it, reports no error, and the page Back comes to runs its stage', async ({
  page,
}) => {
  // Arrange
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Only an error of the console counts: the page may log and warn as it likes
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // React does its work in messages it posts to itself: held, that work waits, and the page goes on without it
  await page.evaluate(() => {
    const post: unknown = Reflect.get(MessagePort.prototype, 'postMessage')
    const held: (() => void)[] = []
    Reflect.set(window, 'walkHeldPosts', held)
    Reflect.set(window, 'letReactWork', () => {
      Reflect.set(MessagePort.prototype, 'postMessage', post)
      // Every message posted meanwhile, in its order
      for (const send of held.splice(0)) {
        send()
      }
    })
    Reflect.set(
      MessagePort.prototype,
      'postMessage',
      function (this: MessagePort, ...input: unknown[]): void {
        held.push(() => {
          // The port's own function, called on it
          if (typeof post === 'function') {
            Reflect.apply(post, this, input)
          }
        })
      },
    )
  })

  // Act
  await follow(page, TO_MODAL)
  await expect(page.locator('h1')).toHaveText('Modal')
  // The Modal's stage has handed React its hydration: the island no longer says that the server's markup waits for it
  await expect(
    page.locator('astro-island[component-export="EntryStage"]:not([ssr])'),
  ).toHaveCount(1)
  // What the page shows of React's work as Back comes: whether posts of it are held, and, of the Modal's stage, where
  // its view stands, how many frames it has (one comes only once the stage has hydrated and rendered again) and whether
  // React has taken in its view (React marks each element it hydrates with its fiber, `__reactFiber$…`): held work, and
  // a view still as the server rendered it, which React has not touched, is a hydration that never committed
  const asBackComes = await page.evaluate(() => {
    const held: unknown = Reflect.get(window, 'walkHeldPosts')
    const view = document.querySelector('.stage-view')
    return [
      Array.isArray(held) && held.length > 0,
      view?.getAttribute('data-phase'),
      document.querySelectorAll('iframe.stage-frame').length,
      Object.keys(view ?? {}).some((key) => key.startsWith('__reactFiber$')),
    ]
  })
  await page.evaluate(() => {
    history.back()
  })
  await expect(page.locator('h1')).toHaveText('Drawer')
  await page.evaluate(() => {
    const letReactWork: unknown = Reflect.get(window, 'letReactWork')
    // The function the page was given above
    if (typeof letReactWork === 'function') {
      Reflect.apply(letReactWork, window, [])
    }
  })
  await stageReady(page)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // The same mark on the Drawer's view, once React has done its work: what was looked for on the Modal's is there
  const isDrawerTakenIn = await page.evaluate(() =>
    Object.keys(document.querySelector('.stage-view') ?? {}).some((key) =>
      key.startsWith('__reactFiber$'),
    ),
  )

  // Assert
  expect([
    asBackComes,
    isDrawerTakenIn,
    new URL(page.url()).pathname,
    errors,
  ]).toEqual([[true, 'idle', 0, false], true, '/atlas/components/drawer', []])
})

test('a page that comes back through history by a full load runs its specimen, however late its still is', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // A page that holds no still of its own (the Atlas index has a picture for each area, so a reload of it would wait for
  // the stills this test holds back)
  await page.goto('/licence')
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
    // The first link under the first screen is the Drawer page's first name in a design system, under "In design systems"
    await expect(page.locator('.entry-facts a').first()).toBeFocused()
    await expect(page.locator('.entry-systems a').first()).toBeFocused()
  })
}
