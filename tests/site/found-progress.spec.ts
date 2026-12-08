import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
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
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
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

/**
 * Lets the page's fake clock run for a time in short steps. A specimen schedules its next step of the clock after it has
 * drawn the one before, so a single long run would fire one step and leave the rest unfired; a short step lets the page
 * draw between two steps.
 *
 * @param page - The page, with its clock installed.
 * @param totalMs - How long to run, in milliseconds.
 * @param stepMs - How long each step is, no longer than the shortest delay of the specimen's clock.
 */
async function runClockFor(
  page: Page,
  totalMs: number,
  stepMs: number,
): Promise<void> {
  // Each step is its own run of the clock, so that every step of the specimen is drawn before the next is due
  for (let elapsed = 0; elapsed < totalMs; elapsed += stepMs) {
    await page.clock.runFor(stepMs)
  }
}

// Each specimen holds in each window: no sideways scroll, no axe violation, and a mouse's 40 by 40 px for every control
for (const variantId of VARIANTS) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${variantId} fits a ${String(size.width)} px window without a sideways scroll, has no accessibility violation and offers 40 by 40 px for a mouse`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, variantId)
      const overflowPx = await sidewaysOverflow(page)
      const violations = await violationsIn(page, 'arrived')
      const areas = await measureHitAreas(page.locator('html'), {
        minimum: 40,
      })

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(violations).toEqual([])
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

// Each specimen also holds with reduced motion, where it arrives standing still
for (const variantId of VARIANTS) {
  test(`${variantId} arrives standing still for a reader who asked for reduced motion, and has no accessibility violation`, async ({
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
    const violations = await violationsIn(page, 'reduced motion')

    // Assert
    expect(after).toBe(before)
    expect(violations).toEqual([])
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

test('the working pill stops by the keyboard alone: Stop says Stopping, then Resume stands in the same place, and axe finds nothing in any of the three states', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await openSpecimen(page, 'live-activity--agent-working-pill')
  const pill = page.getByRole('group', { name: 'Brindle status' })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'working')))
  const stop = pill.getByRole('button', { name: 'Stop' })
  const stopBox = await stop.boundingBox()
  await stop.focus()
  await page.keyboard.press('Enter')
  await expect(pill.getByRole('button', { name: 'Stopping' })).toBeFocused()
  found.push(...(await violationsIn(page, 'stopping')))
  await page.clock.runFor(1200)
  const resume = pill.getByRole('button', { name: 'Resume' })
  await expect(resume).toBeFocused()
  found.push(...(await violationsIn(page, 'stopped')))
  const resumeBox = await resume.boundingBox()
  await page.keyboard.press('Enter')

  // Assert
  expect(found).toEqual([])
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
  const bar = page
    .getByRole('progressbar', { name: 'Upgrade progress' })
    .first()
  const found: string[] = []

  // Act
  await page.clock.runFor(2000)
  const whileRunning = await bar.innerText()
  found.push(...(await violationsIn(page, 'running')))
  await page.getByRole('button', { name: 'Pause' }).click()
  found.push(...(await violationsIn(page, 'paused')))
  await page.getByRole('button', { name: 'Play' }).click()
  await runClockFor(page, 30000, 200)
  const afterTheEnd = await page
    .getByRole('log', { name: 'Upgrade output' })
    .first()
    .innerText()
  found.push(...(await violationsIn(page, 'finished')))

  // Assert
  expect(whileRunning).toMatch(/^Upgrade: \[ \d\d%\] \[#+\.*\]$/u)
  expect(found).toEqual([])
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

test('the setup wait starts a third full and creeps, and axe finds nothing when it finishes, fails and starts again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await openSpecimen(page, 'progress-bar--setup-wait-with-tip')
  const bar = page.getByRole('progressbar', { name: 'Saving setup' })
  const found: string[] = []

  // Act
  const first = await bar.getAttribute('aria-valuenow')
  await runClockFor(page, 20000, 100)
  const later = await bar.getAttribute('aria-valuenow')
  await page.getByRole('button', { name: 'Finish now' }).click()
  found.push(...(await violationsIn(page, 'finished')))
  await page.getByRole('button', { name: 'Restart' }).click()
  await page.getByRole('button', { name: 'Fail', exact: true }).click()
  await expect(page.getByText('Could not save setup of')).toBeVisible()
  found.push(...(await violationsIn(page, 'failed')))
  await page.getByRole('button', { name: 'Try again' }).click()

  // Assert
  expect(first).toBe('30')
  expect(Number(later)).toBeGreaterThan(60)
  expect(found).toEqual([])
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused()
})

test('the glyph status line pauses, stops with its final figures and runs again, and the focus stays on a control', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await openSpecimen(page, 'spinner--breathing-glyph-status')
  const label = page.getByRole('status').first()
  const found: string[] = []

  // Act
  await page.clock.runFor(3000)
  await expect(page.getByText('(16s')).toBeVisible()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(label).toHaveText('Indexing notes, paused')
  found.push(...(await violationsIn(page, 'paused')))
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(label).toHaveText('Indexed notes')
  found.push(...(await violationsIn(page, 'done')))
  await page.getByRole('button', { name: 'Run again' }).click()

  // Assert
  expect(found).toEqual([])
  await expect(label).toHaveText('Indexing notes…')
  await expect(page.getByText('(0s')).toBeVisible()
})

test('the task card moves one row along on Advance by the keyboard, says each change, and axe finds nothing when it is done, failed or started over', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'steps--task-steps-with-results')
  const found: string[] = []

  // Act
  await page.getByRole('button', { name: 'Advance' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText(
    'Step 4 of 4 is running: Sending the highlights to #studio, 2 of 5 highlights.',
  )
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('All 4 steps are done.')
  found.push(...(await violationsIn(page, 'all done')))
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Fail this step' }).click()
  await expect(page.getByText('Not run').first()).toBeVisible()
  found.push(...(await violationsIn(page, 'failed row')))

  // Assert
  expect(found).toEqual([])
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
  'the take-over cues hand the page over: the hint follows the mouse, a click takes control, and axe finds nothing in any mode',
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
    const found: string[] = []

    // Act
    await page.clock.runFor(1500)
    found.push(...(await violationsIn(page, 'agent working')))
    await page.mouse.move(700, 300)
    await page.mouse.move(720, 320)
    const hint = windowElement.getByText('A click takes over')
    await expect(hint).toBeVisible()
    await page.mouse.click(720, 320)
    await expect(windowElement).toHaveAttribute('data-tone', 'taken')
    found.push(...(await violationsIn(page, 'taken')))
    await page.getByRole('button', { name: 'Start again' }).click()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(windowElement).toHaveAttribute('data-tone', 'held')
    found.push(...(await violationsIn(page, 'paused')))
    await page.getByRole('button', { name: 'Resume' }).click()
    await windowElement.getByRole('button', { name: 'Cancel' }).click()
    await expect(windowElement).toHaveAttribute('data-tone', 'stopped')
    found.push(...(await violationsIn(page, 'stopped')))
    await page.getByRole('button', { name: 'Start again' }).click()
    await runClockFor(page, 7000, 100)
    await expect(windowElement).toHaveAttribute('data-tone', 'finished')
    found.push(...(await violationsIn(page, 'finished')))

    // Assert
    expect(found).toEqual([])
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
