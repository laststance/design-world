import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the Rotating words specimen, which the tests open on its own. */
const HEADLINE_PAGE = '/specimens/rotating-words--headline'

/** How long each word stays, in milliseconds: the interval the specimen's model sets. */
const INTERVAL_MS = 2400

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openHeadline(page: Page): Promise<void> {
  await page.goto(HEADLINE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Gives the word on show in the headline: the one the slot marks current.
 *
 * @param page - The page.
 * @returns A locator of that word.
 */
function wordOnShow(page: Page): Locator {
  return page.locator('h1 [data-position="current"]')
}

/**
 * Gives the name of the state the page shows.
 *
 * @param page - The page.
 * @returns A locator of the state's name.
 */
function stateName(page: Page): Locator {
  return page.locator('[data-effect-phase]')
}

/**
 * Reads what a state paints on a control: its surface, its border and its outline.
 *
 * @param control - The control or its pinned sample.
 * @returns The colours and styles, in a fixed order.
 */
async function paintOf(control: Locator): Promise<string[]> {
  return control.evaluate((element) => {
    const style = getComputedStyle(element)
    return [
      style.backgroundColor,
      style.borderTopColor,
      style.borderTopStyle,
      style.color,
      style.filter,
      style.outlineStyle,
      style.outlineWidth,
      style.outlineColor,
    ]
  })
}

test('the headline swaps its word by itself every 2.4 seconds, and a screen reader reads it once with every word', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  const first = await wordOnShow(page).textContent()
  await expect(wordOnShow(page)).toHaveText('florists', {
    timeout: INTERVAL_MS + 1500,
  })

  // Assert
  expect(first).toBe('cleaners')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Made for cleaners, florists, tutors, bakers and plumbers',
  )
  await expect(stateName(page)).toHaveText('Playing')
})

test('Pause holds the word past a whole interval and says so, and Play lets the words move on while the focus stays on the button', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)
  await page.getByRole('button', { name: 'Pause' }).click()

  // Act
  await page.waitForTimeout(INTERVAL_MS + 400)
  const whilePaused = await wordOnShow(page).textContent()
  await page.getByRole('button', { name: 'Play' }).click()

  // Assert
  expect(whilePaused).toBe('cleaners')
  await expect(page.getByRole('status')).toHaveText(
    'Playing. The word changes every 2.4 seconds.',
  )
  await expect(wordOnShow(page)).toHaveText('florists', {
    timeout: INTERVAL_MS + 1500,
  })
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused()
})

test('a mouse resting on the headline holds the word, and moving away lets it go on', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  await page.locator('[data-rotation-hero]').hover()
  await expect(stateName(page)).toHaveText('Held by pointer')
  await page.waitForTimeout(INTERVAL_MS + 400)
  const whileHeld = await wordOnShow(page).textContent()
  await page.mouse.move(5, 5)

  // Assert
  expect(whileHeld).toBe('cleaners')
  await expect(stateName(page)).toHaveText('Playing')
  await expect(wordOnShow(page)).toHaveText('florists', {
    timeout: INTERVAL_MS + 1500,
  })
})

test('the keyboard focus on a control holds the word, Pause then Play with the keyboard resumes it, and Previous word and Next word step by hand', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  await pressTabToControl(page)
  await expect(
    page.getByRole('button', { name: 'Previous word' }),
  ).toBeFocused()
  await expect(stateName(page)).toHaveText('Held by focus')
  await page.waitForTimeout(INTERVAL_MS + 400)
  const whileHeld = await wordOnShow(page).textContent()
  await page.keyboard.press('Enter')
  const wrapped = await wordOnShow(page).textContent()
  const message = await page.getByRole('status').textContent()
  await pressTab(page)
  await page.keyboard.press('Enter')
  await expect(stateName(page)).toHaveText('Paused')
  await page.keyboard.press('Enter')

  // Assert
  expect(whileHeld).toBe('cleaners')
  expect(wrapped).toBe('plumbers')
  expect(message).toBe('Word 5 of 5: plumbers.')
  await expect(stateName(page)).toHaveText('Playing')
  await expect(wordOnShow(page)).toHaveText('cleaners', {
    timeout: INTERVAL_MS + 1500,
  })
})

test('One word only leaves a single word that never moves, disables the three buttons, and the headline is read with that one word', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  await page.getByRole('button', { name: 'One word only' }).click()
  await page.mouse.move(5, 5)
  await page.waitForTimeout(INTERVAL_MS + 400)

  // Assert
  await expect(stateName(page)).toHaveText('Single word')
  await expect(wordOnShow(page)).toHaveText('cleaners')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Made for cleaners',
  )
  await expect(page.getByRole('button', { name: 'Pause' })).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Previous word' }),
  ).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Next word' })).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'One word only' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('a reader who asked for less motion gets the first word held still with no sliding, and Next word still steps', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  await page.waitForTimeout(INTERVAL_MS + 400)
  const stillFirst = await wordOnShow(page).textContent()
  const transition = await wordOnShow(page).evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  )
  await page.getByRole('button', { name: 'Next word' }).click()

  // Assert
  expect(stillFirst).toBe('cleaners')
  expect(transition).toBe('0s')
  await expect(stateName(page)).toHaveText('Reduced motion')
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await expect(wordOnShow(page)).toHaveText('florists')
})

test('a word slides with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)
  const durationOf = async (): Promise<string> =>
    wordOnShow(page).evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.5s')
  expect(withReducedMotion).toBe('0s')
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openHeadline(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|DropAndPaste|Typewriter|TextScramble|Overlay|Push|Inline|Confirmation|StaticSpecimen)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/RotatingWords\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the key names all eight states under the headline, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Playing',
    'Paused',
    'Held by pointer',
    'Held by focus',
    'Single word',
    'Reduced motion',
    'Button hover',
    'Button press',
  ])
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
})

test(
  'each pinned sample of the key looks like a real control in the same state: rest, hover, press, focus and disabled',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openHeadline(page)
    // Under reduced motion the second button reads Play, so the control is found by its place
    const pause = page
      .locator('section[aria-label="Rotating headline"] button')
      .nth(1)
    const next = page.getByRole('button', { name: 'Next word' })
    /** The border, surface and text of a pinned face of a sample: the first of that look. */
    const faceOf = (look: string): Locator =>
      page.locator(`[data-sample] [data-face="${look}"]`).first()

    // Act
    await page.mouse.move(5, 5)
    const rest = await paintOf(next)
    await pause.hover()
    const hover = await paintOf(pause)
    await page.mouse.down()
    const press = await paintOf(pause)
    await page.mouse.move(5, 5)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await page.getByRole('button', { name: 'Previous word' }).focus()
    await pressTab(page)
    const focus = await paintOf(pause)
    await page.getByRole('button', { name: 'One word only' }).click()
    const disabled = await paintOf(pause)

    // Assert
    expect(await paintOf(faceOf('rest'))).toEqual(rest)
    expect(await paintOf(faceOf('hover'))).toEqual(hover)
    expect(await paintOf(faceOf('press'))).toEqual(press)
    expect(await paintOf(faceOf('focus'))).toEqual(focus)
    expect(await paintOf(faceOf('disabled'))).toEqual(disabled)
  },
)

test('no two pinned looks of a control are alike: rest, hover, press, focus and disabled each differ in surface, border or outline', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)

  // Act
  const paints = await Promise.all(
    ['rest', 'hover', 'press', 'focus', 'disabled'].map(async (look) =>
      (await paintOf(page.locator(`[data-face="${look}"]`).first())).join('|'),
    ),
  )

  // Assert
  expect(new Set(paints).size).toBe(5)
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways and every control is a target at least 44 px square`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openHeadline(page)

    // Act
    const layout = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll('main > div > section button'),
      )
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        controlCount: controls.length,
        smallest: Math.min(
          ...controls.flatMap((control) => {
            const box = control.getBoundingClientRect()
            return [box.width, box.height]
          }),
        ),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.controlCount).toBe(4)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the page has no accessibility violations that axe finds, playing, paused, and with one word', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openHeadline(page)
  // The words keep rotating, but each change is made at once, so that axe reads the colours of the word on show and never
  // those of two words half way through their change (a scan on a slow machine fell in one: 1.13 to 1)
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; }',
  })

  // Act
  const playing = await axeResultsOf(page)
  await page.getByRole('button', { name: 'Pause' }).click()
  const paused = await axeResultsOf(page)
  await page.getByRole('button', { name: 'One word only' }).click()
  const single = await axeResultsOf(page)

  // Assert
  expect(playing.violations).toEqual([])
  expect(paused.violations).toEqual([])
  expect(single.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a finger taps Next word and Pause, and a tap on the headline does not hold the words', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openHeadline(page)

    // Act
    await page.getByRole('button', { name: 'Next word' }).tap()
    const afterNext = await wordOnShow(page).textContent()
    await page.locator('[data-rotation-hero]').tap()
    const afterHeadlineTap = await stateName(page).textContent()
    await page.getByRole('button', { name: 'Pause' }).tap()

    // Assert
    expect(afterNext).toBe('florists')
    expect(afterHeadlineTap).not.toBe('Held by pointer')
    await expect(stateName(page)).toHaveText('Paused')
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  })
})
