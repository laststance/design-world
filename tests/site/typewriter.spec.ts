import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import {
  holdThePageClock,
  turnThePageClock,
  walkThePageClock,
} from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the Typewriter specimen, which the tests open on its own. */
const TYPEWRITER_PAGE = '/specimens/typewriter--headline'

/** The first line, which the typewriter types first. */
const FIRST_LINE = 'Plan the week in one place.'

/** The last line, which stays on show once it is typed. */
const LAST_LINE = 'Ship it before Friday.'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openTypewriter(page: Page): Promise<void> {
  await page.goto(TYPEWRITER_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Gives the text typed so far on the headline.
 *
 * @param page - The page.
 * @returns A locator of the typed text.
 */
function typedText(page: Page): Locator {
  return page.locator('h1 [data-typed-text]')
}

/**
 * Gives the caret of the headline.
 *
 * @param page - The page.
 * @returns A locator of the caret.
 */
function caretOf(page: Page): Locator {
  return page.locator('h1 [data-caret]')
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
 * Reads what a state paints on a control: its surface, its border, its text and its outline.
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
      style.outlineStyle,
      style.outlineWidth,
      style.outlineColor,
      style.filter,
    ]
  })
}

test('the headline is read once with all three lines, and the typed copy is hidden from assistive technology', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)

  // Act
  const heading = page.getByRole('heading', { level: 1 })

  // Assert
  await expect(heading).toHaveAccessibleName(
    'Plan the week in one place. Share the list with the whole crew. Ship it before Friday.',
  )
  await expect(page.locator('h1 [data-typed-line]')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
})

test('the caret blinks with a hard on and off while the text waits, and is solid while the typewriter types by itself', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)
  /** What the caret says of itself and what the stylesheet gives it. */
  const caretNow = async (): Promise<{
    blinking: string | null
    animation: string
  }> =>
    caretOf(page).evaluate((element) => ({
      blinking: element.getAttribute('data-blinking'),
      animation: getComputedStyle(element).animationName,
    }))

  // Act
  await page.getByRole('button', { name: 'Skip to end' }).click()
  const atRest = await caretNow()
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(stateName(page)).toHaveText('Typing', { timeout: 2000 })
  const whileTyping = await caretNow()

  // Assert
  expect(atRest).toEqual({ blinking: 'true', animation: 'tw-caret-blink' })
  expect(whileTyping).toEqual({ blinking: 'false', animation: 'none' })
  await expect
    .poll(async () => (await typedText(page).textContent())?.length ?? 0)
    .toBeGreaterThan(2)
})

test('nothing below the headline moves while it types: the room for the tallest line is kept from the start', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await openTypewriter(page)
  const statusTop = async (): Promise<number> =>
    page
      .locator('[data-effect-phase]')
      .evaluate((element) => element.getBoundingClientRect().top)
  const before = await statusTop()

  // Act
  await expect
    .poll(async () => (await typedText(page).textContent())?.length ?? 0)
    .toBeGreaterThan(20)
  const whileTyping = await statusTop()

  // Assert
  expect(whileTyping).toBe(before)
})

/** How long the typewriter takes for one typed character, which its model waits (`TYPING_MS`), in ms. */
const TYPING_TICK_MS = 70

/** The most turns of the clock that {@link typeUntil} makes: the first character comes after a rest of 450 ms. */
const MOST_TURNS = 100

/**
 * Lets the page draw what its last timer brought: its next timer is set once it has drawn the one before, so a turn of
 * the clock must not come before the page has settled. A message through a channel of the page runs after the page's own
 * queue of work, and the page's clock does not stop it.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel()
        channel.port1.onmessage = (): void => {
          resolve()
        }
        channel.port2.postMessage(null)
      }),
  )
}

/**
 * Turns the page's held clock one typed character at a time until the headline shows at least `length` characters.
 *
 * @param page - The page, opened on a clock held by {@link holdThePageClock}.
 * @param length - How many characters to type at least.
 * @throws When the headline does not show that many within {@link MOST_TURNS} turns.
 */
async function typeUntil(page: Page, length: number): Promise<void> {
  // Each turn of the clock is one tick of the typewriter
  for (let turn = 0; turn < MOST_TURNS; turn += 1) {
    await settle(page)
    // The headline shows enough
    if (((await typedText(page).textContent())?.length ?? 0) >= length) {
      return
    }
    await turnThePageClock(page, TYPING_TICK_MS)
  }
  throw new Error(`The headline did not type ${String(length)} characters`)
}

test('Pause holds the text where it is with a solid caret and says so, and Play goes on from there', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  // The typing is the page's timers' to do: the clock is held and turned by the test, since a pause that the machine's
  // own speed put at the end of the first line (27 characters, on a phone's engine) is followed by a deleting and not by
  // more text
  await page.clock.install()
  await openTypewriter(page)
  await holdThePageClock(page)
  await typeUntil(page, 4)

  // Act
  await page.getByRole('button', { name: 'Pause' }).click()
  const atPause = await typedText(page).textContent()
  await turnThePageClock(page, 600)
  const later = await typedText(page).textContent()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await typeUntil(page, (atPause?.length ?? 0) + 1)

  // Assert
  expect(later).toBe(atPause)
  await expect(stateName(page)).not.toHaveText('Paused')
  expect((await typedText(page).textContent())?.length).toBeGreaterThan(
    atPause?.length ?? 0,
  )
  await expect(page.getByRole('status')).toHaveText('Playing.')
})

test('the keyboard reaches Pause, Replay and Skip to end in turn, and Space on Pause pauses and says so', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)

  // Act
  await pressTabToControl(page)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(stateName(page)).toHaveText('Paused')
  await pressTab(page)
  await expect(page.getByRole('button', { name: 'Replay' })).toBeFocused()
  await pressTab(page)

  // Assert
  await expect(page.getByRole('button', { name: 'Skip to end' })).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Paused.')
})

test('Skip to end shows the last line whole at once and keeps the focus, and Replay starts the first line again', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  // Replay empties the line for the 520 ms of the page's timers (the gap and the first character), which the test holds:
  // an expect that retries on the wall's clock can miss a state that short on a loaded runner (#1081)
  await page.clock.install()
  await openTypewriter(page)
  await holdThePageClock(page)
  const skip = page.getByRole('button', { name: 'Skip to end' })

  // Act
  await skip.click()

  // Assert
  await expect(typedText(page)).toHaveText(LAST_LINE)
  await expect(stateName(page)).toHaveText('Finished')
  await expect(page.getByRole('status')).toHaveText(
    `Skipped to the end: ${LAST_LINE}`,
  )
  await expect(skip).toBeFocused()
  await expect(skip).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(caretOf(page)).toHaveAttribute('data-blinking', 'true')
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(typedText(page)).toHaveText('')
  await expect(page.getByRole('status')).toHaveText(
    'Replaying from the first line.',
  )
})

test('a finished line rests, is deleted, and the next line is typed in its place', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  // A whole line rests for 1.6 s and is deleted in 945 ms, on the page's timers, which the test holds from before the
  // page opens and turns: on the wall's clock a loaded runner read past the rest and the deleting, and the next of each
  // came seconds later. The clock is held before the typing starts, so that it types only as far as the test turns it
  // (#1081)
  await page.clock.install()
  await holdThePageClock(page)
  await page.goto(TYPEWRITER_PAGE)
  // React reveals the specimen from its Suspense boundary on a timer, which a held clock fires only as far as it is
  // turned: a frame's 16 ms at a time until the state's name shows, so that the typewriter has moved no further than its
  // first gap. The island's code comes on the wall's time, which no count of turns stands for, so only the test's limit
  // bounds the loop (#1069)
  while (!(await stateName(page).isVisible())) {
    await turnThePageClock(page, 16)
  }

  // Act
  await typeUntil(page, FIRST_LINE.length)
  const lineWhenWhole = await typedText(page).textContent()
  const whenWhole = await stateName(page).textContent()
  await turnThePageClock(page, 1_600)
  await expect(stateName(page)).toHaveText('Deleting')
  // Each deleted character, the gap and each typed one arm the next a task after they are drawn: one walk runs them
  await walkThePageClock(page, 2_000)

  // Assert
  expect(lineWhenWhole).toBe(FIRST_LINE)
  expect(whenWhole).toBe('Caret at rest')
  await expect(page.locator('[data-effect-detail]')).toHaveText('Line 2 of 3')
  await expect
    .poll(async () => (await typedText(page).textContent())?.startsWith('S'))
    .toBe(true)
})

test('a reader who asked for less motion gets the first line whole with a steady caret, nothing typed, and the controls off', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)

  // Act
  await page.waitForTimeout(1500)
  const caret = await caretOf(page).evaluate((element) => ({
    blinking: element.getAttribute('data-blinking'),
    animation: getComputedStyle(element).animationName,
  }))

  // Assert
  await expect(typedText(page)).toHaveText(FIRST_LINE)
  await expect(stateName(page)).toHaveText('Reduced motion')
  expect(caret).toEqual({ blinking: 'false', animation: 'none' })
  // Each control that the setting turns off
  for (const name of ['Pause', 'Replay', 'Skip to end']) {
    await expect(page.getByRole('button', { name })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  }
  await expect(page.getByRole('status')).toHaveText(
    'The system asks for less motion, so the first line is shown whole and the controls are off.',
  )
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
  await openTypewriter(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|DropAndPaste|TextScramble|RotatingWords|Overlay|Push|Inline|Confirmation|StaticSpecimen)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/Typewriter\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
  expect(otherSpecimens).toEqual([])
})

test('the key names all nine states under the line, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Typing',
    'Caret at rest',
    'Deleting',
    'Paused',
    'Finished',
    'Reduced motion',
    'Button hover',
    'Button press',
    'Button focus',
  ])
  await expect(page.getByRole('heading', { name: 'Deleting' })).toBeVisible()
})

test(
  'each pinned sample of the key looks like the real control in the same state: rest, hover, press, focus and disabled',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openTypewriter(page)
    // The colours are read as they stand, with no transition on the way to them
    await page.addStyleTag({
      content:
        '*, *::before, *::after { transition: none !important; animation: none !important; }',
    })
    const replay = page.getByRole('button', { name: 'Replay' })
    const pause = page.getByRole('button', { name: 'Pause' })
    /** The pinned face of a sample: the first of that look. */
    const faceOf = (look: string): Locator =>
      page.locator(`[data-sample] [data-face="${look}"]`).first()

    // Act
    await page.mouse.move(5, 5)
    const rest = await paintOf(replay)
    await replay.hover()
    const hover = await paintOf(replay)
    await page.mouse.down()
    const press = await paintOf(replay)
    await page.mouse.move(5, 5)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await pause.focus()
    await pressTab(page)
    const focus = await paintOf(replay)
    await page.getByRole('button', { name: 'Skip to end' }).click()
    await page.mouse.move(5, 5)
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
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTypewriter(page)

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
    await openTypewriter(page)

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
    expect(layout.controlCount).toBe(3)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a finger taps Pause, Skip to end and Replay', async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openTypewriter(page)

    // Act
    await page.getByRole('button', { name: 'Pause' }).tap()
    await expect(stateName(page)).toHaveText('Paused')
    await page.getByRole('button', { name: 'Skip to end' }).tap()

    // Assert
    await expect(typedText(page)).toHaveText(LAST_LINE)
    await expect(stateName(page)).toHaveText('Finished')
    await page.getByRole('button', { name: 'Replay' }).tap()
    await expect(typedText(page)).toHaveText('')
  })
})
