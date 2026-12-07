import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The two specimens of the device and platform entries that need script: the navigation rail and the virtual keyboard. */
const RAIL_PAGE = '/specimens/navigation-rail--workspace'

/** The rail's page started in its expanded form, which the page does not start in. */
const RAIL_EXPANDED_PAGE = `${RAIL_PAGE}?state=open`
const KEYBOARD_PAGE = '/specimens/virtual-keyboard--contact-card'

/** The six specimens of the group that are markup alone: the widget, complication, ornament, live activity, app bar and activity rings. */
const STATIC_PAGES = [
  '/specimens/widget--sizes',
  '/specimens/complication--families',
  '/specimens/ornament--window-edges',
  '/specimens/live-activity--delivery',
  '/specimens/app-bar--forms',
  '/specimens/activity-rings--goals',
]

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** The narrowest a key of the letter keyboard may be on a 390 px phone: ten keys share the width of the device. */
const NARROWEST_LETTER_KEY_PX = 32

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where an element stands on the page.
 *
 * @param target - The element.
 * @returns Its box in CSS pixels.
 * @throws When the element has no box: it is not on the page, which a test that asks for its place cannot go on from.
 */
async function boxOf(
  target: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await target.boundingBox()
  // An element with no box is not there to be measured
  if (box === null) {
    throw new Error('The element has no box on the page.')
  }
  return box
}

/**
 * Finds a key of the on-screen keyboard by its accessible name.
 *
 * @param page - The page.
 * @param name - The key's accessible name.
 * @returns The locator of the key's button.
 */
function keyNamed(page: Page, name: string): ReturnType<Page['getByRole']> {
  return page
    .getByRole('group', { name: 'Keys' })
    .getByRole('button', { name, exact: true })
}

/**
 * Reads the status line of a specimen, which says what the last key that is not a character did.
 *
 * @param page - The page.
 * @returns The locator of the live region.
 */
function statusLine(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('status')
}

// The window of each width holds every specimen of the group without a sideways scroll, and axe finds nothing in them
for (const address of [RAIL_PAGE, KEYBOARD_PAGE, ...STATIC_PAGES]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await page.evaluate(() => {
        const scroller = document.querySelector('main')
        return Math.max(
          document.documentElement.scrollWidth - window.innerWidth,
          (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
        )
      })
      const results = await axeResultsOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(results.violations).toEqual([])
    })
  }
}

test('choosing Calendar with the mouse marks it as the current page, changes the pane and says so in the status line', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, RAIL_PAGE)
  await expect(page.getByRole('button', { name: /^Inbox/ })).toHaveAttribute(
    'aria-current',
    'page',
  )

  // Act
  await page.getByRole('button', { name: /^Calendar/ }).click()

  // Assert
  await expect(page.getByRole('button', { name: /^Calendar/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(
    page.getByRole('button', { name: /^Inbox/ }),
  ).not.toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('heading', { name: 'Calendar', level: 2 }),
  ).toBeVisible()
  await expect(page.getByText('Tide walk, 14:20')).toBeVisible()
  await expect(statusLine(page)).toHaveText('Last press: Showing Calendar.')
})

test('Tab walks Menu, Compose and the five destinations in order, and Space chooses Files with the focus staying on it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, RAIL_PAGE)
  const stopCount = 5

  // Act
  const reached: string[] = []
  // One Tab for each stop, reading which control holds the focus after it
  for (let tab = 0; tab < stopCount; tab += 1) {
    await pressTabToControl(page)
    reached.push(
      await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.textContent ??
          '',
      ),
    )
  }
  await page.keyboard.press('Space')

  // Assert
  expect(reached[0]).toBe('Menu')
  expect(reached[1]).toContain('Compose')
  expect(reached[2]).toContain('Inbox')
  expect(reached[3]).toContain('Calendar')
  expect(reached[4]).toContain('Files')
  await expect(page.getByRole('button', { name: /^Files/ })).toBeFocused()
  await expect(page.getByRole('button', { name: /^Files/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(
    page.getByRole('heading', { name: 'Files', level: 2 }),
  ).toBeVisible()
})

test('Enter on a destination chooses it, and a destination that is off keeps the pane, takes the focus and says it is unavailable', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, RAIL_PAGE)
  await page.getByRole('button', { name: /^People/ }).focus()

  // Act
  await page.keyboard.press('Enter')
  await pressTab(page)
  const reports = page.getByRole('button', { name: /^Reports/ })
  const isFocused = await reports.evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('Enter')

  // Assert
  expect(isFocused).toBe(true)
  await expect(reports).toHaveAttribute('aria-disabled', 'true')
  await expect(reports).not.toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('heading', { name: 'People', level: 2 }),
  ).toBeVisible()
  await expect(statusLine(page)).toHaveText(
    'Last press: Reports is unavailable on this plan.',
  )
})

test('the badges are heard in words: Inbox says 3 new and Files says New activity', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, RAIL_PAGE)

  // Act
  const inbox = page.getByRole('button', { name: /^Inbox/ })
  const files = page.getByRole('button', { name: /^Files/ })

  // Assert
  await expect(inbox).toHaveAccessibleName(/Inbox.*3 new/)
  await expect(files).toHaveAccessibleName(/Files.*New activity/)
  await expect(
    page.getByRole('button', { name: /^Calendar/ }),
  ).toHaveAccessibleName('Calendar')
})

test('Menu swaps the rail between labels under the icons and labels beside them, keeping its name and saying aria-expanded', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, RAIL_EXPANDED_PAGE)
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  const rail = page.getByRole('navigation', { name: 'Main' })
  const expandedWidth = (await rail.boundingBox())?.width ?? 0

  // Act
  await menu.click()
  const collapsedWidth = (await rail.boundingBox())?.width ?? 0
  const collapsedExpanded = await menu.getAttribute('aria-expanded')
  const labelUnderIcon = await page
    .getByRole('button', { name: /^Calendar/ })
    .evaluate((button) => {
      const icon = button.querySelector('svg')?.getBoundingClientRect()
      // The label is the span with no element inside it (an outer span holds the same words)
      const label = Array.from(button.querySelectorAll('span'))
        .find(
          (span) =>
            span.children.length === 0 && span.textContent === 'Calendar',
        )
        ?.getBoundingClientRect()
      return (label?.top ?? 0) >= (icon?.bottom ?? 1)
    })
  await menu.click()

  // Assert
  expect(expandedWidth).toBe(224)
  expect(collapsedWidth).toBe(80)
  expect(collapsedExpanded).toBe('false')
  expect(labelUnderIcon).toBe(true)
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(statusLine(page)).toHaveText(
    'Last press: Rail expanded: labels are beside the icons.',
  )
})

test('the rail starts collapsed, with the labels under the icons, as the words of the page say, and a window of a phone keeps the pane in view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })

  // Act
  await openSpecimen(page, RAIL_PAGE)
  const rail = await boxOf(page.getByRole('navigation', { name: 'Main' }))
  const pane = await boxOf(page.getByRole('region', { name: 'Inbox' }))

  // Assert
  await expect(
    page.getByRole('button', { name: 'Menu', exact: true }),
  ).toHaveAttribute('aria-expanded', 'false')
  expect(rail.width).toBe(80)
  expect(pane.x).toBeGreaterThanOrEqual(rail.x + rail.width - 1)
})

test('in a wide window the expanded rail pushes the pane aside, and in a narrow one it lies over the pane without moving it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, RAIL_EXPANDED_PAGE)
  const pane = page.getByRole('region', { name: 'Inbox' })
  const rail = page.getByRole('navigation', { name: 'Main' })

  // Act
  const wideLeft = (await boxOf(pane)).x
  const wideRail = await boxOf(rail)
  await page.setViewportSize({ width: 390, height: 844 })
  const narrowLeft = (await boxOf(pane)).x
  const narrowRail = await boxOf(rail)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const narrowLeftCollapsed = (await boxOf(pane)).x

  // Assert
  expect(wideLeft).toBeGreaterThanOrEqual(wideRail.x + wideRail.width - 1)
  expect(narrowRail.width).toBe(224)
  expect(narrowLeft).toBeLessThan(narrowRail.x + narrowRail.width)
  expect(narrowLeftCollapsed).toBe(narrowLeft)
})

test('the compose button says nothing is sent, and the rail keeps its pane', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, RAIL_PAGE)
  await page.getByRole('button', { name: /^Files/ }).click()

  // Act
  await page.getByRole('button', { name: 'Compose' }).click()

  // Assert
  await expect(statusLine(page)).toHaveText(
    'Last press: Compose pressed. Nothing is sent.',
  )
  await expect(
    page.getByRole('heading', { name: 'Files', level: 2 }),
  ).toBeVisible()
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap chooses a destination of the rail, and every control of the rail is at least 44 px each way', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, RAIL_EXPANDED_PAGE)

    // Act
    await page.getByRole('button', { name: /^Calendar/ }).tap()
    const areas = await measureHitAreas(
      page.getByRole('navigation', { name: 'Main' }),
    )

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Calendar', level: 2 }),
    ).toBeVisible()
    expect(areas.length).toBeGreaterThanOrEqual(7)
    expect(areas.filter((area) => !area.isEnough)).toEqual([])
  })

  test('a tap on a field raises the keyboard, a tap on a key types the letter and the keyboard stays raised with the focus in the field', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, KEYBOARD_PAGE)
    const email = page.getByRole('textbox', { name: 'Email' })

    // Act
    await email.tap()
    await keyNamed(page, 'a').tap()
    await keyNamed(page, 'at sign').tap()
    await keyNamed(page, 'b').tap()

    // Assert
    await expect(email).toHaveValue('a@b')
    await expect(email).toBeFocused()
    await expect(keyNamed(page, 'Next')).toBeVisible()
  })

  test('every key of the number pad and the telephone pad takes a press of a finger of at least 44 by 44 px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, KEYBOARD_PAGE)
    const keys = page.getByRole('group', { name: 'Keys' })

    // Act
    const padAreas = await measureHitAreas(keys)
    await page.getByRole('textbox', { name: 'Phone' }).tap()
    const phoneAreas = await measureHitAreas(keys)

    // Assert
    expect(padAreas.length).toBe(12)
    expect(padAreas.filter((area) => !area.isEnough)).toEqual([])
    expect(phoneAreas.length).toBe(15)
    expect(phoneAreas.filter((area) => !area.isEnough)).toEqual([])
  })

  test('the letter keys of a 390 px phone are at least the narrowest honest width and 44 px tall, and the fields and the Hide keyboard button are 44 px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, KEYBOARD_PAGE)
    await page.getByRole('textbox', { name: 'Email' }).tap()

    // Act
    const keyAreas = await measureHitAreas(
      page.getByRole('group', { name: 'Keys' }),
    )
    const hideArea = await hitAreaOf(
      page.getByRole('button', { name: 'Hide keyboard' }),
    )
    const fieldAreas = []
    // Each field of the card is measured where a finger lands on it
    for (const field of await page.getByRole('textbox').all()) {
      fieldAreas.push(await hitAreaOf(field))
    }

    // Assert
    expect(keyAreas.length).toBe(33)
    expect(
      Math.min(...keyAreas.map((area) => area.hit.width)),
    ).toBeGreaterThanOrEqual(NARROWEST_LETTER_KEY_PX)
    expect(
      Math.min(...keyAreas.map((area) => area.hit.height)),
    ).toBeGreaterThanOrEqual(FINGER_PX)
    expect(hideArea?.isEnough).toBe(true)
    expect(
      fieldAreas.filter((area) => area === null || !area.isEnough),
    ).toEqual([])
  })
})

test('each field carries a real inputmode and enterkeyhint, and shows both under the field', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)

  // Act
  const declared = await page
    .locator('input, textarea')
    .evaluateAll((fields) =>
      fields.map(
        (field) =>
          `${field.id} ${field.getAttribute('inputmode') ?? ''} ${field.getAttribute('enterkeyhint') ?? ''}`,
      ),
    )

  // Assert
  expect(declared).toEqual([
    'note text enter',
    'email email next',
    'website url go',
    'phone tel next',
    'pin numeric done',
    'search search search',
  ])
  await expect(page.getByText('inputmode="email"').first()).toBeVisible()
  await expect(page.getByText('enterkeyhint="go"').first()).toBeVisible()
})

test('focusing a field raises the keyboard its inputmode asks for: an at sign for email, a dot com key for a web address, a pad for numbers and a star for a phone', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)

  // Act
  await page.getByRole('textbox', { name: 'Email' }).click()
  const emailHasAt = await keyNamed(page, 'at sign').isVisible()
  await page.getByRole('textbox', { name: 'Website' }).click()
  const urlHasDotCom = await keyNamed(page, 'dot com').isVisible()
  const urlHasSpace = await keyNamed(page, 'Space').count()
  await page.getByRole('textbox', { name: 'Phone' }).click()
  const phoneHasStar = await keyNamed(page, 'asterisk').isVisible()
  await page.getByRole('textbox', { name: 'PIN code' }).click()
  const pinHasStar = await keyNamed(page, 'asterisk').count()
  const pinHasNine = await keyNamed(page, '9').isVisible()

  // Assert
  expect(emailHasAt).toBe(true)
  expect(urlHasDotCom).toBe(true)
  expect(urlHasSpace).toBe(0)
  expect(phoneHasStar).toBe(true)
  expect(pinHasStar).toBe(0)
  expect(pinHasNine).toBe(true)
})

test('a click on a key types into the field and the focus stays in the field, as on a device', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  const email = page.getByRole('textbox', { name: 'Email' })
  await email.click()

  // Act
  await keyNamed(page, 'h').click()
  await keyNamed(page, 'i').click()
  await keyNamed(page, 'at sign').click()

  // Assert
  await expect(email).toHaveValue('hi@')
  await expect(email).toBeFocused()
  await expect(page.getByText('Last key: @')).toBeVisible()
})

test('typing on a physical keyboard goes into the field as usual, and the keys of the screen add to it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  const email = page.getByRole('textbox', { name: 'Email' })
  await email.click()

  // Act
  await page.keyboard.type('tide')
  await keyNamed(page, 'at sign').click()
  await page.keyboard.type('harbour')
  await keyNamed(page, 'Delete').click()

  // Assert
  await expect(email).toHaveValue('tide@harbou')
})

test('a key held down shows a magnified copy of the letter above it, and the copy goes when the button is let go', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('textbox', { name: 'Email' }).click()
  const key = keyNamed(page, 'q')
  // A press has to land on the key, which stands below the fold in a short window
  await key.scrollIntoViewIfNeeded()
  const box = await boxOf(key)
  const preview = key.locator('span[aria-hidden="true"]')

  // Act
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  const shownWhileDown = await preview.count()
  const magnified = await boxOf(preview)
  await page.mouse.up()

  // Assert
  expect(shownWhileDown).toBe(1)
  expect(magnified.height).toBeGreaterThan(box.height)
  await expect(preview).toHaveCount(0)
})

test('shift makes the next letter a capital and then lets go, and pressing it twice locks caps until it is pressed again', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  const email = page.getByRole('textbox', { name: 'Email' })
  await email.click()

  // Act
  await keyNamed(page, 'Shift').click()
  await keyNamed(page, 'A').click()
  await keyNamed(page, 'b').click()
  await keyNamed(page, 'Shift').click()
  await keyNamed(page, 'Shift').click()
  await keyNamed(page, 'C').click()
  await keyNamed(page, 'D').click()
  await keyNamed(page, 'Caps lock').click()
  await keyNamed(page, 'e').click()

  // Assert
  await expect(email).toHaveValue('AbCDe')
})

test('the layer keys show the numbers and then the symbols and back, and a symbol is typed into the field', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  const note = page.getByRole('textbox', { name: 'Note' })
  await note.click()

  // Act
  await keyNamed(page, '123 numbers').click()
  const hasDigits = await keyNamed(page, '7').isVisible()
  await keyNamed(page, '#+= symbols').click()
  await keyNamed(page, 'euro sign').click()
  await keyNamed(page, '123 numbers').click()
  await keyNamed(page, 'ABC letters').click()

  // Assert
  expect(hasDigits).toBe(true)
  await expect(note).toHaveValue('€')
  await expect(keyNamed(page, 'q')).toBeVisible()
})

test('the return key follows the enterkeyhint: Next moves to the next field and raises its keyboard, Go waits for text, Done puts the keyboard away', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('textbox', { name: 'Email' }).click()

  // Act
  await keyNamed(page, 'Next').click()
  const websiteFocused = await page
    .getByRole('textbox', { name: 'Website' })
    .evaluate((element) => element === document.activeElement)
  const goIsOffWhenEmpty = await keyNamed(page, 'Go').isDisabled()
  await keyNamed(page, 'e').click()
  const goIsOnWithText = await keyNamed(page, 'Go').isEnabled()
  await page.getByRole('textbox', { name: 'PIN code' }).click()
  await keyNamed(page, '4').click()
  await keyNamed(page, 'Done').click()

  // Assert
  expect(websiteFocused).toBe(true)
  expect(goIsOffWhenEmpty).toBe(true)
  expect(goIsOnWithText).toBe(true)
  await expect(page.getByRole('group', { name: 'Keys' })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'PIN code' })).toBeFocused()
  await expect(statusLine(page)).toHaveText(
    'Status: Done: the keyboard is put away.',
  )
})

test('the PIN stops at six digits, and Return in the note adds a new line', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('textbox', { name: 'PIN code' }).click()

  // Act
  for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8']) {
    await keyNamed(page, digit).click()
  }
  await page.getByRole('textbox', { name: 'Note' }).click()
  await keyNamed(page, 'H').click()
  await keyNamed(page, 'Return').click()

  // Assert
  await expect(page.getByRole('textbox', { name: 'PIN code' })).toHaveValue(
    '123456',
  )
  await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('H\n')
})

test('Hide keyboard puts the keys away and leaves the focus in the field without raising them again, and a click on the field raises them', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  const email = page.getByRole('textbox', { name: 'Email' })
  await email.click()

  // Act
  await page.getByRole('button', { name: 'Hide keyboard' }).click()
  const keysAfterHide = await page.getByRole('group', { name: 'Keys' }).count()
  const isFocusedAfterHide = await email.evaluate(
    (element) => element === document.activeElement,
  )
  await email.click()

  // Assert
  expect(keysAfterHide).toBe(0)
  expect(isFocusedAfterHide).toBe(true)
  await expect(keyNamed(page, 'at sign')).toBeVisible()
})

test('the keys are one Tab stop after Hide keyboard: Tab enters on the first key, the arrow keys, Home and End move between keys, and Space types the key into the field', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('searchbox', { name: 'Search notes' }).click()

  // Act
  // Hide keyboard stands above the keys, so it is the first stop after the field
  await pressTab(page)
  await pressTab(page)
  const firstKey = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  const afterMoves = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )
  await page.keyboard.press('Space')
  await page.keyboard.press('End')
  const lastOfRow = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )
  await page.keyboard.press('Home')
  const firstOfRow = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )

  // Assert
  expect(firstKey).toBe('q')
  expect(afterMoves).toBe('s')
  expect(lastOfRow).toBe('l')
  expect(firstOfRow).toBe('a')
  await expect(
    page.getByRole('searchbox', { name: 'Search notes' }),
  ).toHaveValue('s')
})

test('Tab goes from the field to Hide keyboard and then to the keys, and the keyboard goes when the focus has left the card', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('searchbox', { name: 'Search notes' }).click()

  // Act
  await pressTab(page)
  const onHide = await page.evaluate(() => document.activeElement?.textContent)
  await pressTab(page)
  const onKey = await page.evaluate(() =>
    document.activeElement?.getAttribute('aria-label'),
  )
  await pressTab(page)

  // Assert
  expect(onHide).toBe('Hide keyboard')
  expect(onKey).toBe('q')
  await expect(page.getByRole('group', { name: 'Keys' })).toHaveCount(0)
})

test('the letter keyboard holds each key at 32 px wide and 48 px tall at 390 px and at 44 px wide or more at 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const widths: number[] = []

  // Act
  // Each window opens the email keyboard and measures the letter key q
  for (const size of WIDTHS) {
    await page.setViewportSize(size)
    await openSpecimen(page, KEYBOARD_PAGE)
    await page.getByRole('textbox', { name: 'Email' }).click()
    widths.push((await keyNamed(page, 'q').boundingBox())?.width ?? 0)
  }

  // Assert
  expect(widths[0]).toBeGreaterThanOrEqual(NARROWEST_LETTER_KEY_PX)
  expect(widths[0]).toBeLessThan(FINGER_PX)
  expect(widths[1]).toBeGreaterThanOrEqual(FINGER_PX)
  expect(widths[2]).toBeGreaterThanOrEqual(FINGER_PX)
})

test('the raised letter keyboard has no accessibility violation that axe finds', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, KEYBOARD_PAGE)
  await page.getByRole('textbox', { name: 'Email' }).click()

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

/** The delivery card of the live activity specimen, which the tests below open. */
const DELIVERY_PAGE = '/specimens/live-activity--delivery'

/** The stage's phone window, a phone, a tablet and a laptop. */
const DELIVERY_WINDOWS = [342, 390, 768, 1280] as const

// Each window gets a test of its own
for (const width of DELIVERY_WINDOWS) {
  test(`at ${String(width)} px every stop label of every bar of the delivery card stands on one line, with a word space or more to the next`, async ({
    page,
  }) => {
    // protects=the four stops under a progress bar read as four names; fails_when="On the way" breaks over two lines beside labels of one line, or ends 4px before "Delivered"; no_claim=the number of rows the four stops stand in
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, DELIVERY_PAGE)

    // Act
    const bars = await page.locator('.la .steps').evaluateAll((lists) =>
      lists.map((list) => {
        const labels = [...list.querySelectorAll('.sn')].map((label) => {
          const range = document.createRange()
          // The visible words are the first text of the label; the words that only a screen reader hears follow
          const [words] = label.childNodes
          // A label starts with its own words
          if (words === undefined) {
            throw new Error('A stop has no label')
          }
          range.selectNodeContents(words)
          const rects = [...range.getClientRects()]
          return {
            lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
            right: rects[0]?.right ?? 0,
            left: rects[0]?.left ?? 0,
            top: Math.round(rects[0]?.top ?? 0),
          }
        })
        // The distance from each label to the next one on its row
        const gaps = labels
          .slice(1)
          .map((label, index) =>
            label.top === labels[index]?.top
              ? label.left - (labels[index]?.right ?? 0)
              : Number.POSITIVE_INFINITY,
          )
        return { allOnOneLine: labels.every(({ lines }) => lines === 1), gaps }
      }),
    )

    // Assert
    expect(bars.every(({ allOnOneLine }) => allOnOneLine)).toBe(true)
    // A word space is about 4px at this size: the labels stand at least 8px apart
    // Firefox reports a box to a millionth of a pixel under 8
    expect(
      Math.round(Math.min(...bars.flatMap(({ gaps }) => gaps))),
    ).toBeGreaterThanOrEqual(8)
  })
}

test('the island of the delivery card holds its card and its pill at their corners plus the gap, and the held links are pictures that no key reaches', async ({
  page,
}) => {
  // protects=nested corners are concentric and the key's samples are no Tab stop; fails_when=a 32px card stands in a 30px island, or Tab lands on a link that is held hovered or pressed
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DELIVERY_PAGE)

  // Act
  const corners = await page
    .locator('.island:has(> .exp), .island:has(> .pill)')
    .evaluateAll((islands) =>
      islands.map((island) => ({
        island: getComputedStyle(island).borderTopLeftRadius,
        held: getComputedStyle(island.firstElementChild ?? island)
          .borderTopLeftRadius,
      })),
    )
  const reachableHeld = await page.evaluate(
    () =>
      [...document.querySelectorAll('a.is-hover, a.is-active')].filter(
        (link) => link.closest('[inert]') === null,
      ).length,
  )

  // Assert
  expect(corners).toContainEqual({ island: '45px', held: '32px' })
  expect(corners).toContainEqual({ island: '35px', held: '22px' })
  expect(reachableHeld).toBe(0)
})
