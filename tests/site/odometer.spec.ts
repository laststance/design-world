import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the odometer specimen, which the tests open on its own. */
const ODOMETER_PAGE = '/specimens/odometer--counter'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(ODOMETER_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds a button by its exact name.
 *
 * @param page - The specimen page.
 * @param name - The button's words.
 * @returns The button.
 */
function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true })
}

/**
 * Finds the number field.
 *
 * @param page - The specimen page.
 * @returns The field's input.
 */
function valueField(page: Page): Locator {
  return page.getByLabel('Set the value')
}

/**
 * Finds the text the odometer gives a screen reader: the whole value, once.
 *
 * @param page - The specimen page.
 * @returns The status element.
 */
function spokenValue(page: Page): Locator {
  return page.getByRole('status')
}

/**
 * Types a number into the field.
 *
 * @param page - The specimen page.
 * @param text - What to type.
 */
async function typeValue(page: Page, text: string): Promise<void> {
  await valueField(page).fill(text)
}

/**
 * Waits until the odometer is at rest: no reel is moving and the state is not a roll.
 *
 * @param page - The specimen page.
 */
async function waitForRest(page: Page): Promise<void> {
  await expect
    .poll(async () => page.locator('[data-odometer-phase]').textContent())
    .not.toMatch(/Rolling|Digit/u)
}

/**
 * Counts the reels that have an animation running.
 *
 * @param page - The specimen page.
 * @returns How many strips are moving.
 */
async function movingReels(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('[data-strip]')).filter(
        (strip) => strip.getAnimations().length > 0,
      ).length,
  )
}

/**
 * Holds every roll of the reels at the moment it would reach after some milliseconds, so that a test measures the reels in
 * the middle of a roll without racing the clock.
 *
 * @param page - The specimen page.
 * @param timeMs - How far into its run each roll is held, delay included.
 */
async function freezeRolls(page: Page, timeMs: number): Promise<void> {
  await expect.poll(async () => movingReels(page)).toBeGreaterThan(0)
  await page.evaluate((time) => {
    // Each animation of the reels stops where it would be after the time
    for (const animation of document.getAnimations()) {
      const target =
        animation.effect instanceof KeyframeEffect
          ? animation.effect.target
          : null
      // Only the animations of the reels are held
      if (
        target instanceof Element &&
        target.closest('[data-reels]') !== null
      ) {
        animation.pause()
        animation.currentTime = time
      }
    }
  }, timeMs)
}

/**
 * Lets the rolls that {@link freezeRolls} held run to their end.
 *
 * @param page - The specimen page.
 */
async function resumeRolls(page: Page): Promise<void> {
  await page.evaluate(() => {
    // Each held animation plays on
    for (const animation of document.getAnimations()) {
      // Only an animation that is held needs to play
      if (animation.playState === 'paused') {
        animation.play()
      }
    }
  })
}

/**
 * Starts writing down every name the status panel shows for the odometer's state, in order, from the one it shows now.
 *
 * @param page - The specimen page.
 */
async function recordPhases(page: Page): Promise<void> {
  await page.evaluate(() => {
    const phases: string[] = []
    const target = document.querySelector('[data-odometer-phase]')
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
 * Reads the width of the row of reels.
 *
 * @param page - The specimen page.
 * @returns The width in px.
 */
async function reelsWidth(page: Page): Promise<number> {
  return page
    .locator('[data-reels]')
    .evaluate((element) => element.getBoundingClientRect().width)
}

test('the odometer starts at 1,248 at rest, with the value as text for a screen reader and the reels hidden from it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  const reels = page.locator('[data-reels]')
  const focusableInReels = await reels
    .locator('button, input, a, [tabindex]')
    .count()

  // Assert
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 1,248')
  await expect(reels).toHaveAttribute('aria-hidden', 'true')
  await expect(reels).toHaveText('1,248')
  expect(focusableInReels).toBe(0)
  await expect(page.locator('[data-odometer-phase]')).toHaveText('Idle')
  expect(await movingReels(page)).toBe(0)
})

test('plus one rolls the ones reel up from 8 to 9, through Rolling up, and rests on 1,249', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, '+1').click()
  const moving = await movingReels(page)
  await waitForRest(page)

  // Assert
  expect(moving).toBe(1)
  expect(await phasesSeen(page)).toEqual(['Idle', 'Rolling up', 'Idle'])
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 1,249')
  await expect(page.locator('[data-reels]')).toHaveText('1,249')
  expect(await movingReels(page)).toBe(0)
})

test('the reel is part way between two digits while it rolls, and ends exactly on the new digit', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const ones = page.locator('[data-reels] [data-column="0"] [data-strip]')

  // Act
  await buttonNamed(page, '+1').click()
  await freezeRolls(page, 150)
  const midway = await ones.evaluate((strip) => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(strip).transform)
    return matrix.m42 / parseFloat(getComputedStyle(strip).fontSize)
  })
  await resumeRolls(page)
  await waitForRest(page)
  const atRest = await ones.evaluate((strip) =>
    Math.abs(new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42),
  )

  // Assert
  expect(midway).toBeLessThan(-0.05)
  expect(midway).toBeGreaterThan(-1.1)
  expect(atRest).toBe(0)
})

test('minus one rolls the ones reel down, so that the new digit comes from above', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, '−1').click()
  await waitForRest(page)

  // Assert
  expect(await phasesSeen(page)).toEqual(['Idle', 'Rolling down', 'Idle'])
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 1,247')
})

test('plus ten rolls the tens reel and leaves the other reels still', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  await buttonNamed(page, '+10').click()
  const moving = await movingReels(page)
  await waitForRest(page)

  // Assert
  expect(moving).toBe(1)
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 1,258')
})

test('a carry from 1,999 to 2,000 rolls all four reels, each from 9 up to 0 or from 1 up to 2', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await typeValue(page, '1999')
  await waitForRest(page)

  // Act
  await buttonNamed(page, '+1').click()
  const moving = await movingReels(page)
  await waitForRest(page)

  // Assert
  expect(moving).toBe(4)
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 2,000')
  await expect(page.locator('[data-reels]')).toHaveText('2,000')
})

test('the number grows by a digit at 1,000, with the new reel opening as the others roll, and it is as wide as it should be after', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await typeValue(page, '999')
  await waitForRest(page)
  const widthBefore = await reelsWidth(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, '+1').click()
  await freezeRolls(page, 300)
  const widthWhileOpening = await reelsWidth(page)
  await resumeRolls(page)
  await waitForRest(page)
  const widthAfter = await reelsWidth(page)

  // Assert
  expect(await phasesSeen(page)).toEqual(['Idle', 'Digit added', 'Idle'])
  expect(widthWhileOpening).toBeGreaterThan(widthBefore)
  expect(widthWhileOpening).toBeLessThan(widthAfter)
  expect(widthAfter).toBeGreaterThan(widthBefore + 40)
  await expect(page.locator('[data-reels] [data-column]')).toHaveCount(4)
})

test('the number shrinks by a digit below 1,000, with the leftmost reel closing as the others roll', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await typeValue(page, '1000')
  await waitForRest(page)
  const widthBefore = await reelsWidth(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, '−1').click()
  await freezeRolls(page, 300)
  const widthWhileClosing = await reelsWidth(page)
  await resumeRolls(page)
  await waitForRest(page)
  const widthAfter = await reelsWidth(page)

  // Assert
  expect(await phasesSeen(page)).toEqual(['Idle', 'Digit removed', 'Idle'])
  expect(widthWhileClosing).toBeLessThan(widthBefore)
  expect(widthWhileClosing).toBeGreaterThan(widthAfter)
  await expect(page.locator('[data-reels] [data-column]')).toHaveCount(3)
})

test('reset rolls the number down to 0 and removes its digits, ends At zero, and minus one is then disabled but stays in the tab order', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, 'Reset to 0').click()
  await waitForRest(page)
  const minusOne = buttonNamed(page, '−1')
  await minusOne.focus()

  // Assert
  expect(await phasesSeen(page)).toEqual(['Idle', 'Digit removed', 'At zero'])
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 0')
  await expect(page.locator('[data-reels]')).toHaveText('0')
  await expect(minusOne).toHaveAttribute('aria-disabled', 'true')
  await expect(minusOne).toBeFocused()
})

test('Random sets the value to a draw and rolls to it', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await page.evaluate(() => {
    const draws = [0.5, 0.5]
    Math.random = () => draws.shift() ?? 0
  })

  // Act
  await buttonNamed(page, 'Random').click()
  await waitForRest(page)

  // Assert
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 5,000')
  await expect(page.locator('[data-odometer-message]')).toHaveText(
    'Rolled up to 5,000.',
  )
})

test('the arrow keys in the number field step the value by one and roll the reels, and typing sets any value', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  await valueField(page).focus()

  // Act
  await page.keyboard.press('ArrowUp')
  await waitForRest(page)
  const afterUp = await spokenValue(page).textContent()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await waitForRest(page)
  const afterDown = await spokenValue(page).textContent()
  await typeValue(page, '504')
  await waitForRest(page)

  // Assert
  expect(afterUp).toBe('Parcels shipped this week: 1,249')
  expect(afterDown).toBe('Parcels shipped this week: 1,247')
  await expect(spokenValue(page)).toHaveText('Parcels shipped this week: 504')
})

test('a value typed past the highest value stops at 9,999,999, which names the state At the maximum and disables plus one and plus ten', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page)

  // Act
  await typeValue(page, '99999999')
  await waitForRest(page)
  const reels = await page.locator('[data-reels]').boundingBox()

  // Assert
  await expect(page.locator('[data-odometer-phase]')).toHaveText(
    'At the maximum',
  )
  await expect(spokenValue(page)).toHaveText(
    'Parcels shipped this week: 9,999,999',
  )
  await expect(buttonNamed(page, '+1')).toHaveAttribute('aria-disabled', 'true')
  await expect(buttonNamed(page, '+10')).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(buttonNamed(page, '−1')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  expect((reels?.x ?? 0) + (reels?.width ?? 0)).toBeLessThanOrEqual(390)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0)
})

test('with less motion asked for, the digits change at once, nothing rolls, and the panel says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page)
  await recordPhases(page)

  // Act
  await buttonNamed(page, '+1').click()
  const moving = await movingReels(page)

  // Assert
  expect(moving).toBe(0)
  await expect(page.locator('[data-reels]')).toHaveText('1,249')
  await expect(page.locator('[data-odometer-message]')).toHaveText(
    'Changed to 1,249 at once, with no roll.',
  )
  expect(await phasesSeen(page)).toEqual(['Idle'])
  await expect(
    page.locator('[data-odometer-phase]').locator('xpath=..'),
  ).toContainText('Digits change at once')
})

test('every control takes the keyboard in order, and each shows a ring while the keyboard is on it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)
  const stops: { name: string; outline: string }[] = []

  // Act
  // Six controls hold the focus one after another
  for (let tab = 0; tab < 6; tab += 1) {
    // The first press is the one that reaches the first control: Firefox stops at the scrolling area before it
    await (tab === 0 ? pressTabToControl(page) : pressTab(page))
    stops.push(
      await page.evaluate(() => {
        const active = document.activeElement
        return {
          name:
            active?.getAttribute('aria-label') ??
            active?.textContent ??
            active?.getAttribute('id') ??
            '',
          outline: active
            ? `${getComputedStyle(active).outlineStyle} ${getComputedStyle(active).outlineWidth}`
            : 'none',
        }
      }),
    )
  }

  // Assert
  expect(stops.map((stop) => stop.name)).toEqual([
    '−1',
    '+1',
    '+10',
    'Random',
    'Reset to 0',
    '',
  ])
  expect(stops.map((stop) => stop.outline)).toEqual(
    Array.from({ length: 6 }, () => 'solid 2px'),
  )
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
      const heights = Array.from(document.querySelectorAll('button, input'))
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
    expect(layout.controls).toBe(6)
  })
}

test('the key names every state of the odometer, with a picture of each that is hidden from assistive technology', async ({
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
    'Idle',
    'Rolling up',
    'Rolling down',
    'Digit added',
    'Digit removed',
    'At zero',
    'At the maximum',
    'Reduced motion',
    'Hover',
    'Focus',
    'Press',
  ])
  expect(visibleSamples).toBe(0)
})

test('the page has no accessibility violations that axe finds, at rest, in the middle of a roll, at zero and at the maximum', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page)

  // Act
  const atRest = await axeResultsOf(page)
  await buttonNamed(page, '+10').click()
  const rolling = await axeResultsOf(page)
  await waitForRest(page)
  await buttonNamed(page, 'Reset to 0').click()
  await waitForRest(page)
  const atZero = await axeResultsOf(page)
  await typeValue(page, '99999999')
  await waitForRest(page)
  const atMaximum = await axeResultsOf(page)

  // Assert
  expect(atRest.violations).toEqual([])
  expect(rolling.violations).toEqual([])
  expect(atZero.violations).toEqual([])
  expect(atMaximum.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on plus ten and a tap on minus one roll the tens and the ones reels, and a tap on Reset ends At zero', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await buttonNamed(page, '+10').tap()
    await waitForRest(page)
    await buttonNamed(page, '−1').tap()
    await waitForRest(page)
    const value = await spokenValue(page).textContent()
    await buttonNamed(page, 'Reset to 0').tap()
    await waitForRest(page)

    // Assert
    expect(value).toBe('Parcels shipped this week: 1,257')
    await expect(page.locator('[data-odometer-phase]')).toHaveText('At zero')
  })
})
