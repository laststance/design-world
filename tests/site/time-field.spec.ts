import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** The page of the Time field specimen, which the tests open on their own. */
const FIELD_PAGE = '/specimens/time-field--segments'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openField(page: Page): Promise<void> {
  await page.goto(FIELD_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds a segment of the visit field by its part.
 *
 * @param page - The page.
 * @param part - `hour`, `minute` or `AM/PM`.
 * @returns The segment.
 */
function segment(page: Page, part: 'hour' | 'minute' | 'AM/PM'): Locator {
  return page.getByRole('spinbutton', {
    name: `Visit time ${part}`,
    exact: true,
  })
}

/**
 * Reads what the segments of the visit field show, in order.
 *
 * @param page - The page.
 * @returns The texts.
 */
async function visitTexts(page: Page): Promise<string[]> {
  return page
    .locator('[data-time-field="visit"] [role="spinbutton"]')
    .allTextContents()
}

test('a keyboard types a whole time: 0 and 9 fill the hour, 4 and 5 the minute, and P sets PM, with focus moving on by itself', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await segment(page, 'hour').focus()

  // Act
  await page.keyboard.type('09')
  const afterHour = await segment(page, 'minute').evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.type('45')
  const afterMinute = await segment(page, 'AM/PM').evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('p')

  // Assert
  expect(afterHour).toBe(true)
  expect(afterMinute).toBe(true)
  expect(await visitTexts(page)).toEqual(['09', '45', 'PM'])
  await expect(page.locator('[data-time-value]')).toHaveText('21:45')
  await expect(page.locator('[data-time-phase]')).toHaveText('Invalid')
  await expect(page.locator('[data-time-error]')).toHaveText(
    'Choose a time from 9:00 AM to 5:30 PM.',
  )
})

test('a mouse click puts the keyboard in a segment, the arrows change only that segment, and the minute wraps from 59 to 0 without touching the hour', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await segment(page, 'minute').click()

  // Act
  await page.keyboard.press('ArrowUp')
  const afterUp = await visitTexts(page)
  await page.keyboard.press('End')
  const atEnd = await visitTexts(page)
  await page.keyboard.press('ArrowUp')
  const wrapped = await visitTexts(page)
  await page.keyboard.press('PageUp')
  const afterPage = await visitTexts(page)

  // Assert
  expect(afterUp).toEqual(['02', '31', 'PM'])
  expect(atEnd).toEqual(['02', '59', 'PM'])
  expect(wrapped).toEqual(['02', '00', 'PM'])
  expect(afterPage).toEqual(['02', '15', 'PM'])
  await expect(segment(page, 'minute')).toBeFocused()
})

test('the AM/PM segment flips with the arrows and sets with the letters A and P', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await segment(page, 'AM/PM').focus()

  // Act
  await page.keyboard.press('ArrowDown')
  const flipped = await visitTexts(page)
  await page.keyboard.press('p')
  const typedP = await visitTexts(page)
  await page.keyboard.press('a')

  // Assert
  expect(flipped).toEqual(['02', '30', 'AM'])
  expect(typedP).toEqual(['02', '30', 'PM'])
  expect(await visitTexts(page)).toEqual(['02', '30', 'AM'])
})

test('Tab and Shift+Tab move between the three segments, and ArrowLeft and ArrowRight move the same way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await segment(page, 'hour').focus()

  // Act
  await pressTab(page)
  const afterTab = await segment(page, 'minute').evaluate(
    (element) => element === document.activeElement,
  )
  await pressTab(page)
  await pressTab(page, 'back')
  await page.keyboard.press('ArrowLeft')
  const afterLeft = await segment(page, 'hour').evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')

  // Assert
  expect(afterTab).toBe(true)
  expect(afterLeft).toBe(true)
  await expect(segment(page, 'AM/PM')).toBeFocused()
})

test('Backspace empties the focused segment: the state says Partly filled, no value is written, and the status names what is empty', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await segment(page, 'minute').focus()

  // Act
  await page.keyboard.press('Backspace')

  // Assert
  expect(await visitTexts(page)).toEqual(['02', '--', 'PM'])
  await expect(segment(page, 'minute')).toHaveAttribute(
    'aria-valuetext',
    'Empty',
  )
  await expect(segment(page, 'minute')).not.toHaveAttribute('aria-valuenow')
  await expect(page.locator('[data-time-phase]')).toHaveText('Partly filled')
  await expect(page.locator('[data-time-value]')).toHaveText('none yet')
  await expect(page.getByRole('status')).toHaveText(
    'Visit time is not finished: the minute still empty.',
  )
})

test('a time outside the range marks every segment invalid, points them to the sentence that gives the range, and the sentence is on screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)

  // Act
  await page.getByRole('button', { name: 'Too early', exact: true }).click()
  const errorId = await page.locator('[data-time-error]').getAttribute('id')

  // Assert
  await expect(page.locator('[data-time-error]')).toBeVisible()
  await expect(page.locator('[data-time-error]')).toHaveText(
    'Choose a time from 9:00 AM to 5:30 PM.',
  )
  // Every segment is marked and points to the sentence
  for (const part of ['hour', 'minute', 'AM/PM'] as const) {
    await expect(segment(page, part)).toHaveAttribute('aria-invalid', 'true')
    expect(
      (await segment(page, part).getAttribute('aria-describedby')) ?? '',
    ).toContain(errorId ?? 'missing')
  }
  await expect(page.locator('[data-time-phase]')).toHaveText('Invalid')
  await segment(page, 'hour').focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('[data-time-error]')).toHaveCount(0)
  await expect(segment(page, 'hour')).toHaveAttribute('aria-invalid', 'false')
})

test('the 24-hour switch keeps the time, takes AM/PM away and writes the same value; Space toggles it from the keyboard', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  const clock = page.getByRole('switch', { name: '24-hour clock' })

  // Act
  await clock.click()
  const afterClick = await visitTexts(page)
  const valueAfterClick = await page.locator('[data-time-value]').textContent()
  await clock.focus()
  await page.keyboard.press('Space')

  // Assert
  expect(afterClick).toEqual(['14', '30'])
  expect(valueAfterClick).toBe('14:30')
  expect(await visitTexts(page)).toEqual(['02', '30', 'PM'])
  await expect(page.locator('[data-time-value]')).toHaveText('14:30')
  await expect(clock).not.toBeChecked()
})

test('a switch while an hour has no AM or PM empties the hour and says why', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await page.getByRole('button', { name: 'Hour only', exact: true }).click()

  // Act
  await page.getByRole('switch', { name: '24-hour clock' }).click()

  // Assert
  expect(await visitTexts(page)).toEqual(['--', '--'])
  await expect(page.getByRole('status')).toContainText(
    'The hour was cleared: it had no AM or PM to place it on a 24-hour clock.',
  )
})

test('on the 24-hour clock the hour is 0 to 23: typing 2 then 3 gives 23, and ArrowDown from 00 wraps to 23', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  await page.getByRole('switch', { name: '24-hour clock' }).click()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await segment(page, 'hour').focus()

  // Act
  await page.keyboard.type('23')
  await segment(page, 'hour').focus()
  await page.keyboard.press('Home')
  const atHome = await visitTexts(page)
  await page.keyboard.press('ArrowDown')

  // Assert
  expect(atHome).toEqual(['00', '--'])
  expect(await visitTexts(page)).toEqual(['23', '--'])
  await expect(segment(page, 'hour')).toHaveAttribute('aria-valuemax', '23')
})

test('the keyboard of a phone types through beforeinput: text fills segments in turn and a delete empties one', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openField(page)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await segment(page, 'hour').focus()

  // Act
  const tookText = await segment(page, 'hour').evaluate((element) => {
    const event = new InputEvent('beforeinput', {
      data: '0930',
      inputType: 'insertText',
      bubbles: true,
      cancelable: true,
    })
    element.dispatchEvent(event)
    return event.defaultPrevented
  })
  const afterText = await visitTexts(page)
  const tookDelete = await segment(page, 'minute').evaluate((element) => {
    const event = new InputEvent('beforeinput', {
      data: null,
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    element.dispatchEvent(event)
    return event.defaultPrevented
  })

  // Assert
  expect(tookText).toBe(true)
  expect(afterText).toEqual(['09', '30', '--'])
  expect(tookDelete).toBe(true)
  expect(await visitTexts(page)).toEqual(['09', '--', '--'])
})

test('the read-only field takes focus and the arrows between its segments but no edit, and the disabled field takes no focus at all', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  const readOnlyHour = page.getByRole('spinbutton', {
    name: 'Check-in opens hour',
  })
  const disabledHour = page.getByRole('spinbutton', {
    name: 'Last entry hour',
  })

  // Act
  await readOnlyHour.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('5')
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(readOnlyHour).toHaveAttribute('aria-readonly', 'true')
  await expect(readOnlyHour).toHaveText('08')
  await expect(
    page.getByRole('spinbutton', { name: 'Check-in opens minute' }),
  ).toBeFocused()
  await expect(disabledHour).toHaveAttribute('aria-disabled', 'true')
  await expect(disabledHour).not.toHaveAttribute('tabindex')
  // A script that asks for focus on a disabled segment does not get it
  const tookFocus = await disabledHour.evaluate((element) => {
    element.focus()
    return element === document.activeElement
  })
  expect(tookFocus).toBe(false)
})

test('the page loads the code of its own specimen and no other', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only scripts say which specimen's code the page loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openField(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|DropAndPaste|Overlay|Push|Inline|Confirmation|StaticSpecimen|FormAndQueryLine|RuleEditor)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(scripts.some((path) => /\/TimeField\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
  expect(otherSpecimens).toEqual([])
})

test('the key names the ten states under the fields, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Empty',
    'Partly filled',
    'Filled',
    'Hover',
    'Focus on a segment',
    'Pressed',
    'Invalid',
    'Read-only',
    'Disabled',
    '24-hour clock',
  ])
  await expect(page.getByRole('heading', { name: 'Read-only' })).toBeVisible()
})

test(
  'the pinned samples of the key look like a real segment in the same state: hover, press, focus and invalid',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openField(page)
    /** What a state paints on a segment: the surface, the colour of the text and the outline. */
    const paintOf = async (locator: Locator): Promise<string[]> =>
      locator.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.backgroundColor,
          style.color,
          style.outlineStyle,
          style.outlineWidth,
          style.outlineColor,
        ]
      })
    const sample = (name: string): Locator =>
      page.locator(`[data-sample="${name}"]`)
    const minute = segment(page, 'minute')
    const hour = segment(page, 'hour')

    // Act
    await page.mouse.move(5, 5)
    await minute.hover()
    const hover = await paintOf(minute)
    await page.mouse.down()
    const press = await paintOf(minute)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await hour.focus()
    const focus = await paintOf(hour)
    await page.getByRole('button', { name: 'Too early', exact: true }).click()
    await page.mouse.move(5, 5)
    const invalid = await paintOf(segment(page, 'AM/PM'))

    // Assert
    expect((await paintOf(sample('hover'))).slice(0, 2)).toEqual(
      hover.slice(0, 2),
    )
    expect((await paintOf(sample('press'))).slice(0, 2)).toEqual(
      press.slice(0, 2),
    )
    expect(await paintOf(sample('focus'))).toEqual(focus)
    expect((await paintOf(sample('invalid'))).slice(0, 2)).not.toEqual(
      hover.slice(0, 2),
    )
    expect(invalid[1]).toBe(
      (await paintOf(sample('invalid').locator('span').last()))[1],
    )
  },
)

test('a segment changes colour with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)
  const durationOf = async (): Promise<string> =>
    segment(page, 'minute').evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.15s')
  expect(withReducedMotion).toBe('0s')
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, and every segment, switch and button is a target of at least 44 by 44 px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openField(page)

    // Act
    const layout = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll(
          '[data-fields] [role="spinbutton"]:not([aria-disabled]), [data-fields] button, [data-fields] [role="switch"]',
        ),
      )
      const sizes = controls.map((control) => {
        const box = control.getBoundingClientRect()
        return Math.min(box.width, box.height)
      })
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        controlCount: controls.length,
        smallest: Math.min(...sizes),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.controlCount).toBe(11)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the page has no accessibility violations that axe finds at rest, with a segment focused, with an invalid time, and on the 24-hour clock', async ({
  page,
}) => {
  // Arrange
  // Colours change at once, so that no analysis reads a colour half way through its transition
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openField(page)

  // Act
  const atRest = await axeResultsOf(page)
  await segment(page, 'minute').focus()
  const withFocus = await axeResultsOf(page)
  await page.getByRole('button', { name: 'Too early', exact: true }).click()
  const withInvalid = await axeResultsOf(page)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  const withEmpty = await axeResultsOf(page)
  await page.getByRole('switch', { name: '24-hour clock' }).click()
  const withTwentyFour = await axeResultsOf(page)

  // Assert
  expect(atRest.violations).toEqual([])
  expect(withFocus.violations).toEqual([])
  expect(withInvalid.violations).toEqual([])
  expect(withEmpty.violations).toEqual([])
  expect(withTwentyFour.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a finger taps a segment to put the keyboard in it, taps the switch and taps a fill button', async ({
    page,
  }) => {
    // Arrange
    await openField(page)

    // Act
    await page.getByRole('button', { name: 'Clear', exact: true }).tap()
    await segment(page, 'hour').tap()
    const focused = await segment(page, 'hour').evaluate(
      (element) => element === document.activeElement,
    )
    await page.keyboard.type('0830')
    await page.keyboard.press('a')
    const typed = await visitTexts(page)
    await page.getByRole('switch', { name: '24-hour clock' }).tap()

    // Assert
    expect(focused).toBe(true)
    expect(typed).toEqual(['08', '30', 'AM'])
    expect(await visitTexts(page)).toEqual(['08', '30'])
    await expect(page.locator('[data-time-value]')).toHaveText('08:30')
  })
})
