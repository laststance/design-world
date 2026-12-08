import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { waitForScrollToSettle } from './scroll-settled.ts'
import { swipe } from './swipe.ts'
import { pressTabToControl } from './tab-key.ts'

/** The page of the scroll reveal specimen, which the tests open on its own. */
const REVEAL_PAGE = '/specimens/scroll-reveal--trail-guide'

/** The ids of the blocks, in page order. */
const BLOCK_IDS = [
  'route',
  'pack',
  'tide',
  'lamp',
  'bridge',
  'keeper',
  'log',
  'dawn',
]

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(REVEAL_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the made-up page that scrolls.
 *
 * @param page - The specimen page.
 * @returns The scroll container.
 */
function trailGuide(page: Page): Locator {
  return page.getByRole('region', { name: 'Trail guide page, scrolls' })
}

/**
 * Scrolls the trail guide's page by a distance, by the page's own call: the wheel is the way a reader asks for it, which
 * an iPhone and an iPad do not have (mobile WebKit takes no mouse wheel), and the scroll is what the specimen answers.
 *
 * @param page - The specimen page.
 * @param distance - How far down to scroll, in CSS px; a negative distance scrolls up.
 */
async function scrollTrailGuide(page: Page, distance: number): Promise<void> {
  await trailGuide(page).evaluate((element, by) => {
    element.scrollBy(0, by)
  }, distance)
}

/**
 * Finds a block by its id.
 *
 * @param page - The specimen page.
 * @param id - The block's id.
 * @returns The block.
 */
function blockOf(page: Page, id: string): Locator {
  return page.locator(`[data-block-id="${id}"]`)
}

/**
 * Finds the card inside a block, the part that fades and lifts.
 *
 * @param page - The specimen page.
 * @param id - The block's id.
 * @returns The card.
 */
function cardOf(page: Page, id: string): Locator {
  return blockOf(page, id).locator('article')
}

/**
 * Reads where every block stands, in page order.
 *
 * @param page - The specimen page.
 * @returns The status of each block: waiting, revealing or revealed.
 */
async function statuses(page: Page): Promise<string[]> {
  return page
    .locator('[data-block-id]')
    .evaluateAll((blocks) =>
      blocks.map((block) => block.getAttribute('data-reveal') ?? ''),
    )
}

/**
 * Puts the pointer over the middle of the made-up page, so that the wheel scrolls it.
 *
 * @param page - The specimen page.
 */
async function pointAtPage(page: Page): Promise<void> {
  const box = await trailGuide(page).boundingBox()
  // A page that is not on the screen has no middle to point at
  if (box === null) {
    throw new Error('The trail guide page has no box on the screen.')
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

/**
 * Starts writing down every status a block takes, in order, from the one it has now.
 *
 * @param page - The specimen page.
 * @param id - The block's id.
 */
async function recordStatuses(page: Page, id: string): Promise<void> {
  await page.evaluate((blockId) => {
    const seen: string[] = []
    const target = document.querySelector(`[data-block-id="${blockId}"]`)
    // A page without the block has nothing to record
    if (target === null) {
      throw new Error(`The page has no block ${blockId}.`)
    }
    seen.push(target.getAttribute('data-reveal') ?? '')
    new MutationObserver(() => {
      seen.push(target.getAttribute('data-reveal') ?? '')
    }).observe(target, {
      attributes: true,
      attributeFilter: ['data-reveal'],
    })
    Reflect.set(window, `statusesOf-${blockId}`, seen)
  }, id)
}

/**
 * Reads what {@link recordStatuses} wrote down for a block, with a status that repeats right after itself kept once.
 *
 * @param page - The specimen page.
 * @param id - The block's id.
 * @returns The statuses in the order the block took them.
 */
async function statusesSeen(page: Page, id: string): Promise<string[]> {
  const seen = await page.evaluate((blockId) => {
    const recorded: unknown = Reflect.get(window, `statusesOf-${blockId}`)
    return Array.isArray(recorded) ? recorded.map(String) : []
  }, id)
  return seen.filter((status, index) => status !== seen[index - 1])
}

/**
 * Reads how far the made-up page is scrolled.
 *
 * @param page - The specimen page.
 * @returns The scroll offset in px.
 */
async function offsetOf(page: Page): Promise<number> {
  return trailGuide(page).evaluate((element) => element.scrollTop)
}

test('once the script has run, the three blocks in view are shown and the five below the fold wait invisible and 24 px low', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  const found = await statuses(page)
  const waitingLook = await cardOf(page, 'dawn').evaluate((element) => ({
    opacity: getComputedStyle(element).opacity,
    translate: getComputedStyle(element).translate,
  }))
  const shownLook = await cardOf(page, 'route').evaluate((element) => ({
    opacity: getComputedStyle(element).opacity,
    translate: getComputedStyle(element).translate,
  }))

  // Assert
  expect(found).toEqual([
    'revealed',
    'revealed',
    'revealed',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
  ])
  expect(waitingLook).toEqual({ opacity: '0', translate: '0px 24px' })
  expect(shownLook.opacity).toBe('1')
  await expect(page.locator('[data-reveal-phase]')).toHaveText('Waiting')
  await expect(page.locator('[data-reveal-counts]')).toHaveText(
    '5 waiting · 0 revealing · 3 revealed',
  )
})

test('scrolling with the wheel fades a block up when it crosses the line near the bottom, through revealing to revealed, and rests it in place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await recordStatuses(page, 'lamp')
  await pointAtPage(page)

  // Act
  await scrollTrailGuide(page, 250)
  await expect(blockOf(page, 'lamp')).toHaveAttribute('data-reveal', 'revealed')

  // Assert
  expect(await statusesSeen(page, 'lamp')).toEqual([
    'waiting',
    'revealing',
    'revealed',
  ])
  const restingLook = await cardOf(page, 'lamp').evaluate((element) => ({
    opacity: getComputedStyle(element).opacity,
    translate: getComputedStyle(element).translate,
  }))
  expect(restingLook).toEqual({ opacity: '1', translate: 'none' })
})

test('a block fades by a transition of half a second, and blocks that come in together start 90 ms after one another', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpecimen(page)
  await page.evaluate(() => {
    const delays: Record<string, string> = {}
    // Each block writes down its wait at the moment it starts to fade
    for (const block of document.querySelectorAll<HTMLElement>(
      '[data-block-id]',
    )) {
      new MutationObserver(() => {
        // Only the start of a fade is written down
        if (block.dataset.reveal === 'revealing') {
          delays[block.dataset.blockId ?? ''] =
            block.querySelector('article')?.style.transitionDelay ?? ''
        }
      }).observe(block, { attributes: true, attributeFilter: ['data-reveal'] })
    }
    Reflect.set(window, 'revealDelays', delays)
  })
  const duration = await cardOf(page, 'route').evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  )

  // Act
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(blockOf(page, 'tide')).toHaveAttribute('data-reveal', 'revealed')
  const delays = await page.evaluate(() => Reflect.get(window, 'revealDelays'))

  // Assert
  expect(duration).toBe('0.5s')
  expect(delays).toEqual({ route: '0ms', pack: '90ms', tide: '180ms' })
})

test('with Reveal once on, blocks that have come in stay shown after they leave the view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await pointAtPage(page)

  // Act
  await scrollTrailGuide(page, 300)
  await expect(blockOf(page, 'lamp')).toHaveAttribute('data-reveal', 'revealed')
  await scrollTrailGuide(page, 2000)
  await expect(blockOf(page, 'dawn')).toHaveAttribute('data-reveal', 'revealed')
  await scrollTrailGuide(page, -2000)
  await expect.poll(async () => offsetOf(page)).toBe(0)

  // Assert
  const found = await statuses(page)
  expect([found[0], found[1], found[2], found[3], found[7]]).toEqual([
    'revealed',
    'revealed',
    'revealed',
    'revealed',
    'revealed',
  ])
})

test('with Reveal once off, a block that leaves the view waits again and fades up again when it comes back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const revealOnce = page.getByRole('switch', { name: 'Reveal once' })
  await revealOnce.click()
  await expect(revealOnce).toHaveAttribute('aria-checked', 'false')
  await recordStatuses(page, 'route')
  await pointAtPage(page)

  // Act
  await scrollTrailGuide(page, 1000)
  await expect(blockOf(page, 'route')).toHaveAttribute('data-reveal', 'waiting')
  await scrollTrailGuide(page, -1000)
  await expect(blockOf(page, 'route')).toHaveAttribute(
    'data-reveal',
    'revealed',
  )

  // Assert
  expect(await statusesSeen(page, 'route')).toEqual([
    'revealed',
    'waiting',
    'revealing',
    'revealed',
  ])
})

test('the switch works by keyboard: Space turns Reveal once off and on again, and its ring shows while the keyboard is on it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const revealOnce = page.getByRole('switch', { name: 'Reveal once' })

  // Act
  await pressTabToControl(page)
  await expect(revealOnce).toBeFocused()
  const ring = await revealOnce.evaluate((element) => ({
    style: getComputedStyle(element).outlineStyle,
    width: getComputedStyle(element).outlineWidth,
  }))
  await page.keyboard.press('Space')
  const afterFirst = await revealOnce.getAttribute('aria-checked')
  await page.keyboard.press('Space')
  const afterSecond = await revealOnce.getAttribute('aria-checked')

  // Assert
  expect(ring).toEqual({ style: 'solid', width: '2px' })
  expect(afterFirst).toBe('false')
  expect(afterSecond).toBe('true')
})

test('Replay makes every block wait, goes back to the top, and fades the first blocks up again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await pointAtPage(page)
  await scrollTrailGuide(page, 700)
  await expect.poll(async () => offsetOf(page)).toBeGreaterThan(600)
  await recordStatuses(page, 'route')

  // Act
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(blockOf(page, 'route')).toHaveAttribute(
    'data-reveal',
    'revealed',
  )

  // Assert
  expect(await offsetOf(page)).toBe(0)
  expect(await statusesSeen(page, 'route')).toEqual([
    'revealed',
    'waiting',
    'revealing',
    'revealed',
  ])
  await expect(page.locator('[data-reveal-message]')).toHaveText(
    'Revealing 3 blocks.',
  )
  expect((await statuses(page)).slice(3)).toEqual([
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
  ])
})

test('the keyboard scrolls the page and the blocks that come in fade up: Page Down reveals the blocks below the fold', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await trailGuide(page).focus()

  // Act
  await page.keyboard.press('PageDown')
  // WebKit eases a scroll that a key asks for, and a second key pressed in the middle of it is lost
  await expect.poll(async () => offsetOf(page)).toBeGreaterThan(0)
  await waitForScrollToSettle(page)
  await page.keyboard.press('PageDown')

  // Assert
  await expect(blockOf(page, 'bridge')).toHaveAttribute(
    'data-reveal',
    'revealed',
  )
  expect(await offsetOf(page)).toBeGreaterThan(300)
})

test('with less motion asked for, every block is shown at once, nothing fades, and Replay says it changes nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page)

  // Act
  const found = await statuses(page)
  const lastBlock = await cardOf(page, 'dawn').evaluate((element) => ({
    opacity: getComputedStyle(element).opacity,
    translate: getComputedStyle(element).translate,
    duration: getComputedStyle(element).transitionDuration,
  }))
  await page.getByRole('button', { name: 'Replay' }).click()

  // Assert
  expect(found).toEqual(BLOCK_IDS.map(() => 'revealed'))
  expect(lastBlock).toEqual({
    opacity: '1',
    translate: 'none',
    duration: '0s',
  })
  await expect(page.locator('[data-reveal-phase]')).toHaveText('Reduced motion')
  await expect(page.locator('[data-reveal-message]')).toHaveText(
    'Replay changes nothing with less motion: every block stays shown.',
  )
  expect(await statuses(page)).toEqual(BLOCK_IDS.map(() => 'revealed'))
})

// One test for each width of a screen
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, and the switch and Replay are targets at least 44 px tall`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openSpecimen(page)

    // Act
    const layout = await page.evaluate(() => {
      const label = document.querySelector('label')
      const replay = Array.from(document.querySelectorAll('button')).find(
        (button) => button.textContent.includes('Replay'),
      )
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        labelHeight: label?.getBoundingClientRect().height ?? 0,
        replayHeight: replay?.getBoundingClientRect().height ?? 0,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.labelHeight).toBeGreaterThanOrEqual(44)
    expect(layout.replayHeight).toBeGreaterThanOrEqual(44)
  })
}

test('the key names every state of the reveal, with a picture of each that is hidden from assistive technology', async ({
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
    'Waiting',
    'Revealing',
    'Revealed',
    'Reveal every time',
    'Replay',
    'Before the script runs',
    'Reduced motion',
    'Hover',
    'Focus',
    'Press',
  ])
  expect(visibleSamples).toBe(0)
})

test('the page has no accessibility violations that axe finds, with blocks waiting and with every block shown', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  const waiting = await axeResultsOf(page)
  await pointAtPage(page)
  await scrollTrailGuide(page, 2000)
  await expect(blockOf(page, 'dawn')).toHaveAttribute('data-reveal', 'revealed')
  const shown = await axeResultsOf(page)

  // Assert
  expect(waiting.violations).toEqual([])
  expect(shown.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Stays @chromium: proving that a finger swipe triggers native scroll-driven reveal requires Chromium's DevTools touch input
  test(
    'a finger that sweeps up the page fades the blocks below the fold up as they come in',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const box = await trailGuide(page).boundingBox()
      // A page that is not on the screen has nothing to swipe
      if (box === null) {
        throw new Error('The trail guide page has no box on the screen.')
      }

      // Act
      await swipe(
        page,
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        { x: 0, y: -400 },
      )

      // Assert
      await expect(blockOf(page, 'bridge')).toHaveAttribute(
        'data-reveal',
        'revealed',
      )
      expect(await offsetOf(page)).toBeGreaterThan(300)
    },
  )

  test('a tap on Replay and a tap on the switch work', async ({ page }) => {
    // Arrange
    await openSpecimen(page)
    const revealOnce = page.getByRole('switch', { name: 'Reveal once' })

    // Act
    await revealOnce.tap()
    await page.getByRole('button', { name: 'Replay' }).tap()

    // Assert
    await expect(revealOnce).toHaveAttribute('aria-checked', 'false')
    await expect(page.locator('[data-reveal-message]')).toHaveText(
      'Revealing 3 blocks.',
    )
  })
})
