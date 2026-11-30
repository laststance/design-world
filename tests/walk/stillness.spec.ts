import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  isAtRest,
  isPageStill,
  observe,
  SCROLL_QUIET_MS,
  SETTLED_MS,
} from './walk-check.ts'
import { prepareWalkPage } from './walk-page.ts'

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

// What the walker waits for before it judges a page is a rule of its own: these hold it to what the page does with
// motion, where a scroll and a switch of the stage take their time
test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 720 },
})

test('the walker calls a page still only once its smooth scroll is over, not while the page scrolls', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  // A browser can begin a smooth scroll a few frames after it is asked for
  await page.waitForFunction(() => window.scrollY > 0)
  // The quiet time the walker asks of a page before it calls it still, wherever it judges one
  const isStillWhileScrolling = await page.evaluate(isPageStill, SETTLED_MS)
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isStillWhileScrolling,
    await page.evaluate(
      () =>
        Math.ceil(window.scrollY + window.innerHeight) >=
        document.documentElement.scrollHeight,
    ),
  ]).toEqual([false, true])
})

test('a fade that begins as a scroll ends, as the hover Firefox gives what the scroll carried under the pointer, has its time: the walker does not call it still moving once it is over', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // The first look at the page once its scroll is over starts a fade of the "Operate" label, 400ms long: the look
  // itself still finds the page before it, as the walker's first look after a scroll does in Firefox
  await page.evaluate((quietMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
      const isScrollOver =
        typeof lastScrollAt === 'number' &&
        performance.now() - lastScrollAt >= quietMs
      // Once, at the first look after the scroll
      if (!hasFaded && isScrollOver) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 400ms linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SCROLL_QUIET_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect([
    moving,
    await page
      .locator('.stage-operate .stage-pill')
      .evaluate((pill) => getComputedStyle(pill).opacity),
  ]).toEqual([[], '1'])
})

test('a fade that begins as a scroll ends and outlasts the time a movement may take is reported as still moving, not taken for a page at rest', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // The first look at the page once its scroll is over starts a fade of the "Operate" label that lasts six seconds
  await page.evaluate((quietMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
      const isScrollOver =
        typeof lastScrollAt === 'number' &&
        performance.now() - lastScrollAt >= quietMs
      // Once, at the first look after the scroll
      if (!hasFaded && isScrollOver) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 6s linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SCROLL_QUIET_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect(moving).toEqual(['opacity on span.stage-pill'])
})

test('what begins only once the page has stayed still for the whole time is left to the next step, not taken for a movement that never ended', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // The first look at the page once it has stayed still for the whole time starts a fade of the "Operate" label: the
  // look itself still finds the page before it
  await page.evaluate((settledMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastMotionAt: unknown = Reflect.get(window, 'walkLastMotionAt')
      const isSettled =
        typeof lastMotionAt === 'number' &&
        performance.now() - lastMotionAt >= settledMs
      // Once, at the first look that finds the page settled after the scroll
      if (!hasFaded && isSettled) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 400ms linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SETTLED_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect(moving).toEqual([])
})

test('the walk of crossing steps calls a page at rest only once the variant pressed runs on the stage, not while the stage still shows the one it leaves', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // The switch, and the frame of the variant pressed, wait until the first look has been taken: however long the test
  // takes to look, the stage has not come to that variant by then
  let releaseFrame = (): void => undefined
  const isFrameReleased = new Promise<void>((resolve) => {
    releaseFrame = resolve
  })
  await page.route(
    (url) => url.pathname === '/specimens/drawer--push',
    async (route) => {
      await isFrameReleased
      await route.continue()
    },
  )
  await page.evaluate(() => {
    // Without view transitions the stage switches at once, and only the frame waits
    if (typeof document.startViewTransition !== 'function') {
      return
    }
    const start = document.startViewTransition.bind(document)
    let release = (): void => undefined
    const isReleased = new Promise<void>((resolve) => {
      release = resolve
    })
    Reflect.set(window, 'walkReleaseSwitch', release)
    // A transition asked for with an update waits with it; one asked for with options goes as it is
    document.startViewTransition = (callbackOptions) =>
      typeof callbackOptions === 'function'
        ? start(async () => {
            await isReleased
            await callbackOptions()
          })
        : start(callbackOptions)
  })
  await page.locator('[data-variant-tab="drawer--push"]').focus()

  // Act
  await page.keyboard.press('Enter')
  const isAtRestAtOnce = await page.evaluate(isAtRest)
  await page.evaluate(() => {
    const release: unknown = Reflect.get(window, 'walkReleaseSwitch')
    // The switch waits only where the engine has view transitions
    if (typeof release === 'function') {
      release()
    }
  })
  releaseFrame()
  await page.waitForFunction(isAtRest)

  // Assert
  expect([
    isAtRestAtOnce,
    await page.locator('.stage-view').getAttribute('data-phase'),
    await page
      .locator('[data-variant-tab="drawer--push"]')
      .getAttribute('aria-selected'),
    (await page.locator('iframe.stage-frame').getAttribute('src'))?.split(
      '?',
    )[0],
  ]).toEqual([false, 'ready', 'true', '/specimens/drawer--push'])
})
