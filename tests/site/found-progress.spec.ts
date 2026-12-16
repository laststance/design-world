import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import {
  holdThePageClock,
  turnThePageClock,
  walkThePageClock,
} from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/** The six running specimens of the waiting and status group, by the id of their variant. */
const VARIANTS = [
  'live-activity--agent-working-pill',
  'progress-bar--pinned-terminal-bar',
  'progress-bar--setup-wait-with-tip',
  'spinner--breathing-glyph-status',
  'steps--task-steps-with-results',
  'visibility-of-system-status--agent-takeover-cues',
] as const

/** The windows the specimens must hold in without a sideways scroll: a phone, a tablet, a laptop, and the window a phone gives the stage. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 342, height: 576 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens one specimen on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param variantId - The variant's id.
 */
async function openSpecimen(page: Page, variantId: string): Promise<void> {
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Measures how far the page and its scrolling main reach past the window sideways.
 *
 * @param page - The page.
 * @returns The widest overflow in pixels; zero or less when nothing reaches past the window.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

// Each specimen holds in each window: no sideways scroll, and a mouse's 40 by 40 px for every control
for (const variantId of VARIANTS) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${variantId} fits a ${String(size.width)} px window without a sideways scroll and offers 40 by 40 px for a mouse`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, variantId)
      const overflowPx = await sidewaysOverflow(page)
      const areas = await measureHitAreas(page.locator('html'), {
        minimum: 40,
      })

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

// Each specimen also holds with reduced motion, where it arrives standing still
for (const variantId of VARIANTS) {
  test(`${variantId} arrives standing still for a reader who asked for reduced motion`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, variantId)
    const before = await page.locator('main').innerText()

    // Act
    await page.waitForTimeout(1500)
    const after = await page.locator('main').innerText()

    // Assert
    expect(after).toBe(before)
  })
}

/**
 * Tabs through the open page, once round, and lists the stops that lie outside the window or that something covers.
 *
 * It ends when the focus leaves the page, returns to a stop it has been at, or has gone through thirty stops.
 *
 * @param page - The page, with the focus on the document.
 * @returns How many stops the page has, and what is wrong with them, one line for each.
 */
async function walkTabStops(
  page: Page,
): Promise<{ stops: number; problems: string[] }> {
  const seen = new Set<string>()
  const problems: string[] = []
  // One Tab for each stop, up to thirty
  for (let tab = 0; tab < 30; tab++) {
    await pressTab(page)
    const stop = await page.evaluate(() => {
      const element = document.activeElement
      // The focus is on the page itself or nowhere
      if (element === null || element === document.body) {
        return null
      }
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return {
        name: (element.getAttribute('aria-label') ?? element.textContent)
          .replace(/\s+/gu, ' ')
          .trim()
          .slice(0, 30),
        tag: element.localName,
        isInside:
          box.left >= -1 &&
          box.top >= -1 &&
          box.right <= window.innerWidth + 1 &&
          box.bottom <= window.innerHeight + 1,
        isReached: hit !== null && element.contains(hit),
      }
    })
    // The focus has left the page for the browser
    if (stop === null) {
      return { stops: seen.size, problems }
    }
    const label = `${stop.tag} "${stop.name}"`
    // The focus is round again to a stop it was at
    if (seen.has(label)) {
      return { stops: seen.size, problems }
    }
    seen.add(label)
    // A stop that lies outside the window cannot be seen by the reader who tabs to it
    if (!stop.isInside) {
      problems.push(`${label} lies outside the window`)
    }
    // A stop whose centre another element holds cannot be pressed where the reader sees it
    if (!stop.isReached) {
      problems.push(`${label} is covered at its centre`)
    }
  }
  return { stops: seen.size, problems }
}

// Each specimen gets a Tab walk in a laptop's window and in a phone's
for (const variantId of VARIANTS) {
  // A laptop's window and a phone's
  for (const size of [WIDTHS[2], WIDTHS[0]]) {
    test(`every Tab stop of ${variantId} lies inside a ${String(size.width)} px window and is not covered`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(size)
      await openSpecimen(page, variantId)

      // Act
      const walked = await walkTabStops(page)

      // Assert
      expect(walked.stops).toBeGreaterThan(0)
      expect(walked.problems).toEqual([])
    })
  }
}

// Each specimen gets a phone of its own, a browser whose one pointer is a touch screen
for (const variantId of VARIANTS) {
  test(`${variantId} offers 44 by 44 px to a finger for each control, in a 390 px phone window with a touch screen @chromium`, async ({
    baseURL,
  }) => {
    // Arrange
    const browser: Browser = await chromium.launch(TOUCH_SCREEN)
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await openSpecimen(page, variantId)

    // Act
    const areas = await measureHitAreas(page.locator('html'))
    await browser.close()

    // Assert
    expect(areas.length).toBeGreaterThan(0)
    expect(
      areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
    ).toEqual([])
  })
}

test('the working pill stops by the keyboard alone: Stop says Stopping, then Resume stands in the same place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  // Stopping lasts the 900 ms of a timer of the page, which the test holds and turns: on a clock that runs, an expect
  // that retries on the wall's clock can miss a state that short on a loaded runner (#1081)
  await page.clock.install()
  await openSpecimen(page, 'live-activity--agent-working-pill')
  await holdThePageClock(page)
  const pill = page.getByRole('group', { name: 'Brindle status' })

  // Act
  const stop = pill.getByRole('button', { name: 'Stop' })
  const stopBox = await stop.boundingBox()
  await stop.focus()
  await page.keyboard.press('Enter')
  await expect(pill.getByRole('button', { name: 'Stopping' })).toBeFocused()
  await turnThePageClock(page, 1200)
  const resume = pill.getByRole('button', { name: 'Resume' })
  await expect(resume).toBeFocused()
  const resumeBox = await resume.boundingBox()
  await page.keyboard.press('Enter')

  // Assert
  expect(resumeBox).toEqual(stopBox)
  await expect(pill.getByRole('button', { name: 'Stop' })).toBeVisible()
})

test('the pinned bar keeps its row at the foot while the lines scroll, counts finished steps, and ends with the bar erased and the prompt back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await openSpecimen(page, 'progress-bar--pinned-terminal-bar')
  // The page's clock stands still from here and moves only as the test moves it, so that no machine's speed adds time
  await holdThePageClock(page)
  const bar = page
    .getByRole('progressbar', { name: 'Upgrade progress' })
    .first()

  // Act
  await turnThePageClock(page, 2000)
  const whileRunning = await bar.innerText()
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Play' }).click()
  // Each line of the upgrade arms the next a task after it is drawn: one walk runs them all (#1061)
  await walkThePageClock(page, 30000)
  const afterTheEnd = await page
    .getByRole('log', { name: 'Upgrade output' })
    .first()
    .innerText()

  // Assert
  expect(whileRunning).toMatch(/^Upgrade: \[ \d\d%\] \[#+\.*\]$/u)
  expect(afterTheEnd).toContain('Done. 10 packages upgraded.')
  await expect(page.getByRole('button', { name: 'Run again' })).toBeVisible()
  await expect(
    page.getByRole('progressbar', { name: 'Upgrade progress' }).first(),
  ).toBeHidden()
})

test('the pinned bar has sixteen cells in a narrow terminal and forty in a wide one, so its row never wraps', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 342, height: 576 })
  await openSpecimen(page, 'progress-bar--pinned-terminal-bar')

  // Act
  const narrowBar = await page
    .getByRole('progressbar', { name: 'Upgrade progress' })
    .first()
    .innerText()
  await page.setViewportSize({ width: 1280, height: 720 })
  const wideBar = await page
    .getByRole('progressbar', { name: 'Upgrade progress' })
    .first()
    .innerText()

  // Assert
  expect(narrowBar.split('[').at(-1)).toBe(`${'#'.repeat(12)}${'.'.repeat(4)}]`)
  expect(wideBar.split('[').at(-1)).toBe(`${'#'.repeat(29)}${'.'.repeat(11)}]`)
})

test('the setup wait starts a third full and creeps', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  // The page's clock is held from its first moment, so that the wait creeps only as far as the test moves it: on a
  // running clock a slow machine added its own time, and the job ended by itself before Finish now was pressed, and the
  // first value read 30 only for the 1.8 s before the sixth tick of 300 ms took the share past 40 (#1061)
  await page.clock.install()
  await holdThePageClock(page)
  await page.goto('/specimens/progress-bar--setup-wait-with-tip')
  const bar = page.getByRole('progressbar', { name: 'Saving setup' })
  // React reveals the specimen from its Suspense boundary on a timer, which a held clock fires only as far as it is
  // turned: a frame's 16 ms at a time until the bar shows, so that the wait has crept no further than its first tick.
  // The island's code comes on the wall's time, which no count of turns stands for, so only the test's limit bounds the
  // loop (#1069)
  while (!(await bar.isVisible())) {
    await turnThePageClock(page, 16)
  }
  await expect(bar).toBeVisible()

  // Act
  const first = await bar.getAttribute('aria-valuenow')
  await walkThePageClock(page, 20000)
  const later = await bar.getAttribute('aria-valuenow')
  await page.getByRole('button', { name: 'Finish now' }).click()
  await page.getByRole('button', { name: 'Restart' }).click()
  await page.getByRole('button', { name: 'Fail', exact: true }).click()
  await expect(page.getByText('Could not save setup of')).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()

  // Assert
  expect(first).toBe('30')
  expect(Number(later)).toBeGreaterThan(60)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused()
})

test('the glyph status line pauses, stops with its final figures and runs again, and the focus stays on a control', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  // Each second of the line stands for the 1 s of a timer of the page, which the test holds from before the page opens
  // and turns: on a clock that runs, the line has counted on from its first second by the time the test reads it, and an
  // expect that retries on the wall's clock can miss a state of 1 s on a loaded runner (#1081)
  await page.clock.install()
  await holdThePageClock(page)
  await page.goto('/specimens/spinner--breathing-glyph-status')
  const label = page.getByRole('status').first()
  // React reveals the specimen from its Suspense boundary on a timer, which a held clock fires only as far as it is
  // turned: a frame's 16 ms at a time until the line shows, so that it stands on its first second. The island's code
  // comes on the wall's time, which no count of turns stands for, so only the test's limit bounds the loop (#1069)
  while (!(await label.isVisible())) {
    await turnThePageClock(page, 16)
  }

  // Act
  // Each second arms the next a task after it is drawn, so the clock turns one second at a time
  for (let second = 0; second < 3; second += 1) {
    await turnThePageClock(page, 1000)
  }
  await expect(page.getByText('(16s')).toBeVisible()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(label).toHaveText('Indexing notes, paused')
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(label).toHaveText('Indexed notes')
  await page.getByRole('button', { name: 'Run again' }).click()

  // Assert
  await expect(label).toHaveText('Indexing notes…')
  await expect(page.getByText('(0s')).toBeVisible()
})

test('the task card moves one row along on Advance by the keyboard and says each change', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'steps--task-steps-with-results')

  // Act
  await page.getByRole('button', { name: 'Advance' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText(
    'Step 4 of 4 is running: Sending the highlights to #studio, 2 of 5 highlights.',
  )
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('All 4 steps are done.')
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Fail this step' }).click()
  await expect(page.getByText('Not run').first()).toBeVisible()

  // Assert
  await expect(page.getByRole('button', { name: 'Advance' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
})

test('the All done sample in the task steps state key shows the Done pill and all four finished rows with checks and figures', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 1200 })
  await openSpecimen(page, 'steps--task-steps-with-results')

  // Act
  const allDone = await page.evaluate(() => {
    const item = Array.from(
      document.querySelectorAll('section[aria-labelledby="states-heading"] li'),
    ).find(
      (candidate) => candidate.querySelector('h3')?.textContent === 'All done',
    )
    const sample = item?.firstElementChild
    return {
      text: sample?.textContent ?? '',
      checkCount: sample?.querySelectorAll('svg').length ?? 0,
    }
  })

  // Assert
  expect(allDone.checkCount).toBe(4)
  expect(allDone.text).toContain('Done')
  expect(allDone.text).toContain('41 sources')
  expect(allDone.text).toContain('24 rows')
  expect(allDone.text).toContain('12 slides')
  expect(allDone.text).toContain('5 highlights')
})

test(
  'the take-over cues hand the page over: the hint follows the mouse, a click takes control, Pause holds, Cancel stops and a run finishes',
  // The hint that follows the mouse is the desktop's: a touch screen gets the chip at the page foot (the test below)
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.clock.install()
    await openSpecimen(page, 'visibility-of-system-status--agent-takeover-cues')
    const windowElement = page.getByRole('region', {
      name: 'Browser window the assistant is working in',
    })

    // Act
    await turnThePageClock(page, 1500)
    await page.mouse.move(700, 300)
    await page.mouse.move(720, 320)
    const hint = windowElement.getByText('A click takes over')
    await expect(hint).toBeVisible()
    await page.mouse.click(720, 320)
    await expect(windowElement).toHaveAttribute('data-tone', 'taken')
    await page.getByRole('button', { name: 'Start again' }).click()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(windowElement).toHaveAttribute('data-tone', 'held')
    await page.getByRole('button', { name: 'Resume' }).click()
    await windowElement.getByRole('button', { name: 'Cancel' }).click()
    await expect(windowElement).toHaveAttribute('data-tone', 'stopped')
    await page.getByRole('button', { name: 'Start again' }).click()
    await walkThePageClock(page, 7000)

    // Assert
    await expect(windowElement).toHaveAttribute('data-tone', 'finished')
  },
)

test('on a touch screen the take-over hint stands at the page foot as a chip, and a tap on the page takes control @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, 'visibility-of-system-status--agent-takeover-cues')
  const windowElement = page.getByRole('region', {
    name: 'Browser window the assistant is working in',
  })

  // Act
  const isChipShown = await windowElement
    .getByText('A tap takes over')
    .isVisible()
  const isFollowingHintShown = await windowElement
    .getByText('A click takes over')
    .isVisible()
  await windowElement
    .locator('[role="presentation"]')
    .tap({ position: { x: 100, y: 60 } })
  const tone = await windowElement.getAttribute('data-tone')
  await browser.close()

  // Assert
  expect(isChipShown).toBe(true)
  expect(isFollowingHintShown).toBe(false)
  expect(tone).toBe('taken')
})
