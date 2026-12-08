import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { waitForScrollToSettle } from './scroll-settled.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

/** The page of the hide-on-scroll header specimen, which the tests open on its own. */
const HEADER_PAGE = '/specimens/hide-on-scroll-header--almanac'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(HEADER_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the made-up page that scrolls.
 *
 * @param page - The specimen page.
 * @returns The scroll container.
 */
function almanac(page: Page): Locator {
  return page.getByRole('region', { name: 'Almanac page, scrolls' })
}

/**
 * Scrolls the made-up page by a distance, at once, by the page's own call: the wheel is the way a reader asks for it, which
 * an iPhone and an iPad do not have (mobile WebKit takes no mouse wheel) and which WebKit eases over many small steps, and
 * the scroll is what the header answers.
 *
 * @param page - The specimen page.
 * @param distance - How far down to scroll, in CSS px; a negative distance scrolls up.
 */
async function scrollAlmanac(page: Page, distance: number): Promise<void> {
  await almanac(page).evaluate((element, by) => {
    element.scrollBy({ top: by, behavior: 'instant' })
  }, distance)
}

/**
 * Starts writing down every name the status panel shows for the header's state, in order, from the one it shows now.
 *
 * @param page - The specimen page.
 */
async function recordPhases(page: Page): Promise<void> {
  await page.evaluate(() => {
    const phases: string[] = []
    const target = document.querySelector('[data-header-phase]')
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
 * Reads how far the made-up page is scrolled.
 *
 * @param page - The specimen page.
 * @returns The scroll offset in px.
 */
async function offsetOf(page: Page): Promise<number> {
  return almanac(page).evaluate((element) => element.scrollTop)
}

/**
 * Reads whether the header is on screen: its bottom edge is below the top edge of the page it sticks to.
 *
 * @param page - The specimen page.
 * @returns Whether any of the header is inside the page's box.
 */
async function isHeaderOnScreen(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const header = document.querySelector('[data-header]')
    const region = document.querySelector('[role="region"]')
    return (
      header !== null &&
      region !== null &&
      header.getBoundingClientRect().bottom >
        region.getBoundingClientRect().top + 1
    )
  })
}

test('scrolling down with the wheel slides the header out, through Hiding to Hidden, and it leaves the top of the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await recordPhases(page)

  // Act
  await scrollAlmanac(page, 300)
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')

  // Assert
  expect(await phasesSeen(page)).toEqual(['At the top', 'Hiding', 'Hidden'])
  await expect.poll(async () => isHeaderOnScreen(page)).toBe(false)
  await expect(page.locator('[data-header]')).toHaveAttribute(
    'data-visible',
    'false',
  )
})

test('the first scroll up of more than a few pixels brings the header back from far down the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await scrollAlmanac(page, 700)
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await recordPhases(page)

  // Act
  await scrollAlmanac(page, -40)
  await expect(page.locator('[data-header-phase]')).toHaveText('Shown')

  // Assert
  expect(await phasesSeen(page)).toEqual(['Hidden', 'Returning', 'Shown'])
  await expect.poll(async () => isHeaderOnScreen(page)).toBe(true)
  expect(await offsetOf(page)).toBeGreaterThan(300)
})

test('a nudge of a few pixels at the top, or a bounce of a few pixels up far down the page, changes nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  await almanac(page).evaluate((element) => {
    element.scrollTop = 3
  })
  const nameAfterNudge = await page.locator('[data-header-phase]').textContent()
  await almanac(page).evaluate((element) => {
    element.scrollTop = 400
  })
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await almanac(page).evaluate((element) => {
    element.scrollTop = 395
  })

  // Assert
  expect(nameAfterNudge).toBe('At the top')
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await expect.poll(async () => isHeaderOnScreen(page)).toBe(false)
})

test('focus on the search field keeps the header on screen while the page scrolls down, and focus leaving lets it go', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await page.getByRole('searchbox', { name: 'Search the almanac' }).click()

  // Act
  await scrollAlmanac(page, 500)
  await expect.poll(async () => offsetOf(page)).toBeGreaterThan(400)
  const nameWhileFocused = await page
    .locator('[data-header-phase]')
    .textContent()
  const isOnScreenWhileFocused = await isHeaderOnScreen(page)
  await almanac(page).focus()

  // Assert
  expect(nameWhileFocused).toBe('Pinned by focus')
  expect(isOnScreenWhileFocused).toBe(true)
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await expect.poll(async () => isHeaderOnScreen(page)).toBe(false)
})

test('Tab from the page into a hidden header brings the header back and pins it by focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await scrollAlmanac(page, 500)
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await almanac(page).focus()

  // Act
  await pressTab(page)

  // Assert
  await expect(
    page.getByRole('searchbox', { name: 'Search the almanac' }),
  ).toBeFocused()
  await expect(page.locator('[data-header-phase]')).toHaveText(
    'Pinned by focus',
  )
  await expect.poll(async () => isHeaderOnScreen(page)).toBe(true)
})

test('an open menu holds the header while the page is scrolled under it, Escape closes the menu and puts focus back on its button, and a chosen section names the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const sections = page.getByRole('button', { name: /^Sections/u })
  await sections.click()
  await expect(page.getByRole('menuitemradio', { name: 'Saved' })).toBeVisible()

  // Act
  // A modal menu locks the wheel, but a touch screen still scrolls the page under it: the scroll is set directly
  await almanac(page).evaluate((element) => {
    element.scrollTop = 500
  })
  await expect.poll(async () => offsetOf(page)).toBe(500)
  const nameWhileOpen = await page.locator('[data-header-phase]').textContent()
  const isOnScreenWhileOpen = await isHeaderOnScreen(page)
  await page.keyboard.press('Escape')

  // Assert
  expect(nameWhileOpen).toBe('Pinned by a menu')
  expect(isOnScreenWhileOpen).toBe(true)
  await expect(page.getByRole('menuitemradio')).toHaveCount(0)
  await expect(sections).toBeFocused()
  await expect(page.locator('[data-header-phase]')).toHaveText(
    'Pinned by focus',
  )

  // Act
  await sections.click()
  await page.getByRole('menuitemradio', { name: 'Saved' }).click()

  // Assert
  await expect(page.locator('[data-page-title]')).toHaveText('Saved')
  await expect(page.getByRole('menuitemradio')).toHaveCount(0)
})

test('the keyboard scrolls the page: Page Down sends the header away, Page Up brings it back, and Home returns to the top', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await almanac(page).focus()

  // Act
  await page.keyboard.press('PageDown')
  // WebKit eases a scroll that a key asks for, and a second key pressed in the middle of it is lost
  await expect.poll(async () => offsetOf(page)).toBeGreaterThan(0)
  await waitForScrollToSettle(page)
  await page.keyboard.press('PageDown')
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await waitForScrollToSettle(page)
  const offsetDown = await offsetOf(page)
  await page.keyboard.press('PageUp')
  await expect(page.locator('[data-header-phase]')).toHaveText('Shown')
  await waitForScrollToSettle(page)
  await page.keyboard.press('Home')
  await expect(page.locator('[data-header-phase]')).toHaveText('At the top')

  // Assert
  expect(offsetDown).toBeGreaterThan(300)
  // The browser eases the scroll that Home asks for, and the phase is named a frame before it arrives
  await expect.poll(async () => offsetOf(page)).toBe(0)
})

test('the tool buttons scroll the page, Scroll up and Back to top are disabled at the top, and Back to top goes home', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const scrollDown = page.getByRole('button', { name: 'Scroll down 240 px' })
  const scrollUp = page.getByRole('button', { name: 'Scroll up 120 px' })
  const backToTop = page.getByRole('button', { name: 'Back to top' })

  // Act
  const upDisabledAtTop = await scrollUp.getAttribute('aria-disabled')
  const backDisabledAtTop = await backToTop.getAttribute('aria-disabled')
  await scrollDown.click()
  await expect.poll(async () => offsetOf(page)).toBe(240)
  await scrollDown.click()
  await expect.poll(async () => offsetOf(page)).toBe(480)
  await scrollUp.click()
  await expect.poll(async () => offsetOf(page)).toBe(360)
  await backToTop.click()
  await expect.poll(async () => offsetOf(page)).toBe(0)

  // Assert
  expect(upDisabledAtTop).toBe('true')
  expect(backDisabledAtTop).toBe('true')
  await expect(page.locator('[data-header-phase]')).toHaveText('At the top')
  await expect(backToTop).toHaveAttribute('aria-disabled', 'true')
  await backToTop.focus()
  await expect(backToTop).toBeFocused()
})

test('the header slides by a transition of 0.2 s, and with less motion asked for it moves at once and is never named Hiding or Returning', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpecimen(page)
  const transitionOf = async (): Promise<{
    property: string
    duration: string
  }> =>
    page.locator('[data-header]').evaluate((element) => ({
      property: getComputedStyle(element).transitionProperty,
      duration: getComputedStyle(element).transitionDuration,
    }))
  const withMotion = await transitionOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await transitionOf()
  // The specimen takes the new preference from its media query's change event, which reaches it within two frames
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
  await recordPhases(page)

  // Act
  await scrollAlmanac(page, 400)
  await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
  await scrollAlmanac(page, -40)
  await expect(page.locator('[data-header-phase]')).toHaveText('Shown')

  // Assert
  expect(withMotion.property).toContain('transform')
  expect(withMotion.duration).toBe('0.2s')
  expect(withReducedMotion.duration).toBe('0s')
  expect(await phasesSeen(page)).toEqual(['At the top', 'Hidden', 'Shown'])
})

// One test for each width of a screen
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, and every control is a target at least 44 px tall`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openSpecimen(page)

    // Act
    const layout = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll('button, input'),
      ).filter((element) => element.getAttribute('aria-hidden') !== 'true')
      const heights = controls
        .filter((element) => element.closest('[aria-hidden="true"]') === null)
        .map((element) => element.getBoundingClientRect().height)
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        shortestControl: Math.min(...heights),
        controls: heights.length,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.shortestControl).toBeGreaterThanOrEqual(44)
    expect(layout.controls).toBe(5)
  })
}

test('the key names every state of the header, with a picture of each that is hidden from assistive technology', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  const names = await page
    .locator('section[aria-labelledby="states-heading"] h3')
    .allTextContents()
  const visibleSamples = await page
    .locator('[data-sample]:not([aria-hidden="true"] [data-sample])')
    .count()

  // Assert
  expect(names).toEqual([
    'At the top',
    'Shown',
    'Hiding',
    'Hidden',
    'Returning',
    'Pinned by focus',
    'Pinned by a menu',
    'Hover',
    'Press',
    'Disabled',
    'Reduced motion',
  ])
  expect(visibleSamples).toBe(0)
})

test(
  'the page has no accessibility violations that axe finds, at the top, with the header hidden, and with the menu open',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page)

    // Act
    const atTop = await axeResultsOf(page)
    await scrollAlmanac(page, 500)
    await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
    const hidden = await axeResultsOf(page)
    await scrollAlmanac(page, -60)
    await expect(page.locator('[data-header-phase]')).toHaveText('Shown')
    await page.getByRole('button', { name: /^Sections/u }).click()
    await expect(
      page.getByRole('menuitemradio', { name: 'Saved' }),
    ).toBeVisible()
    const menuOpen = await axeResultsOf(page)

    // Assert
    expect(atTop.violations).toEqual([])
    expect(hidden.violations).toEqual([])
    expect(menuOpen.violations).toEqual([])
  },
)

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  /**
   * Swipes a finger over the made-up page through the browser's own touch input, as a person scrolls a phone: the
   * browser turns the touches into a scroll of the page.
   *
   * @param page - The page.
   * @param distance - How far the content moves in px: negative scrolls down the page, positive up it.
   */
  async function swipeOverPage(page: Page, distance: number): Promise<void> {
    const box = await almanac(page).boundingBox()
    // A page that is not on the screen has nothing to swipe
    if (box === null) {
      throw new Error('The almanac page has no box on the screen.')
    }
    await swipe(
      page,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      { x: 0, y: distance },
    )
  }

  // Stays @chromium: proving that a finger swipe triggers native scroll-driven header hiding and return requires Chromium's DevTools touch input
  test(
    'a finger that sweeps up the page sends the header away, and a short sweep back down brings it back',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await recordPhases(page)

      // Act
      await swipeOverPage(page, -300)
      await expect(page.locator('[data-header-phase]')).toHaveText('Hidden')
      await swipeOverPage(page, 80)
      await expect(page.locator('[data-header-phase]')).toHaveText('Shown')

      // Assert
      expect(await phasesSeen(page)).toEqual([
        'At the top',
        'Shown',
        'Hiding',
        'Hidden',
        'Returning',
        'Shown',
      ])
    },
  )

  test('a tap on Scroll down scrolls the page and a tap on Back to top returns it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await page.getByRole('button', { name: 'Scroll down 240 px' }).tap()
    await expect.poll(async () => offsetOf(page)).toBe(240)
    await page.getByRole('button', { name: 'Back to top' }).tap()
    await expect.poll(async () => offsetOf(page)).toBe(0)

    // Assert
    await expect(page.locator('[data-header-phase]')).toHaveText('At the top')
  })
})
