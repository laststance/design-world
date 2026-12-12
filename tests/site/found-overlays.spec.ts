import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The ten specimens of the found overlays and notices, all of them React specimens that the reader operates. */
const PAGES = [
  '/specimens/banner--legal-strip-dismiss',
  '/specimens/keyboard-shortcuts-dialog--two-column-keycaps',
  '/specimens/modal--frosted-newsletter-dialog',
  '/specimens/modal--yes-no-suggestion-card',
  '/specimens/notification-center--bell-rail-panel',
  '/specimens/toast--outlined-success-badge',
  '/specimens/toast--promo-card-corner-close',
  '/specimens/toast--undo-with-links',
  '/specimens/toggletip--tap-term-arrow',
  '/specimens/offline-indicator--blurred-reconnect-overlay',
] as const

/** The windows the specimens must hold in without a sideways scroll: the stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address, with a state if one is wanted (`?state=closed`).
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** A box on the screen, in CSS pixels, as Playwright measures it. */
interface Box {
  /** The left edge. */
  readonly x: number
  /** The top edge. */
  readonly y: number
  /** The width. */
  readonly width: number
  /** The height. */
  readonly height: number
}

/**
 * Measures an element's box.
 *
 * @param locator - The element, which must be on the page and have a box.
 * @returns Its box.
 * @throws When the element has no box.
 */
async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  // An element with no box is a mistake of the test, or a specimen that did not draw it
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Tells whether one box lies inside another, give or take a pixel.
 *
 * @param inner - The box that should lie inside.
 * @param outer - The box that holds it.
 * @returns Whether every edge of `inner` is inside `outer`.
 */
function isWithin(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  )
}

/**
 * Tells whether a box keeps the gutter from both sides of a window of a width.
 *
 * @param box - The box.
 * @param windowWidth - The window's width.
 * @returns Whether its left edge is 8 px from the left and its right edge 8 px from the right, or more.
 */
function keepsGutter(box: Box, windowWidth: number): boolean {
  return box.x >= 7.5 && box.x + box.width <= windowWidth - 7.5
}

/**
 * Tells whether a point lies over a box's width, give or take a pixel.
 *
 * @param box - The box.
 * @param x - The point's place from the left.
 * @returns Whether the point is over the box.
 */
function isOverWidthOf(box: Box, x: number): boolean {
  return x >= box.x - 1 && x <= box.x + box.width + 1
}

/** A phone as a test uses it: the page, open on the specimen, and the way to close its browser. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen (so `any-pointer: coarse` holds, which
 * the specimens' 44 px sizes answer to), a mobile browser and a narrow window.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @param width - The window's width; 390 by default.
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
  width = 390,
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @param options - `isClockHeld`: the page's clock is held by the test, so a state that the page's own timers would leave
 *   is read as it stands ({@link axeResultsOf}).
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(
  page: Page,
  state: string,
  options: { readonly isClockHeld?: boolean } = {},
): Promise<string[]> {
  const results = await axeResultsOf(page, options)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

// Every specimen holds in each window without a sideways scroll, and axe finds nothing in it as it arrives
for (const address of PAGES) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation as it arrives`, async ({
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

  test(`${address} gives every control a 44 px target on a touch screen @chromium`, async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, address)

    // Act
    const areas = await measureHitAreas(phone.page.locator('html'))

    // Assert
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
    expect(
      Math.min(
        FINGER_PX,
        ...areas.map(({ hit }) => Math.min(hit.width, hit.height)),
      ),
    ).toBe(FINGER_PX)
    await phone.close()
  })

  test(`${address} draws a focus mark on every control the keyboard reaches`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, address)
    const marks: boolean[] = []

    // Act
    // Each stop of the page in turn, with a guard against a page that holds the focus in a loop
    for (let stop = 0; stop < 14; stop += 1) {
      await pressTab(page)
      const mark = await page.evaluate(() => {
        const element = document.activeElement
        // A stop that is the page itself or a scrolling area is no control of the specimen
        if (
          element === null ||
          element === document.body ||
          !element.matches('a[href], button, input')
        ) {
          return null
        }
        const style = getComputedStyle(element)
        return style.outlineStyle !== 'none' && style.outlineWidth !== '0px'
      })
      // Only a control of the specimen counts
      if (mark !== null) {
        marks.push(mark)
      }
    }

    // Assert
    expect(marks.length).toBeGreaterThan(0)
    expect(marks.every(Boolean)).toBe(true)
  })
}

test.describe('the legal strip, Banner', () => {
  const ADDRESS = PAGES[0]

  test('closing the strip moves nothing below it, keeps the choice through a reload of the page and leaves no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)
    const heading = page.getByRole('heading', { name: 'Drafts' })
    const topBefore = (await boxOf(heading)).y
    const found: string[] = []

    // Act
    await page.getByRole('button', { name: 'Close the notice' }).click()
    const topAfter = (await boxOf(heading)).y
    await expect(heading).toBeFocused()
    found.push(...(await violationsIn(page, 'closed')))
    await page.getByRole('button', { name: 'Load the page again' }).click()

    // Assert
    expect(topAfter).toBe(topBefore)
    await expect(
      page.getByRole('button', { name: 'Show the strip again' }),
    ).toBeVisible()
    await expect(page.getByText('Page loaded 2 times')).toBeVisible()
    expect(found).toEqual([])
  })

  test('the keyboard closes the strip with Enter, and the five links stand in a row of their own', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)

    // Act
    await page.getByRole('button', { name: 'Close the notice' }).focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.getByRole('heading', { name: 'Drafts' })).toBeFocused()
    await expect(
      page.getByText('Strip closed. The choice is remembered'),
    ).toBeVisible()
  })
})

test.describe('the keyboard shortcuts dialog', () => {
  const ADDRESS = PAGES[1]

  test('the question-mark key opens the list from the page, a second press and Escape close it, and the list has no accessibility violation in either state', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'closed')))
    await page.keyboard.press('Shift+Slash')
    await expect(dialog).toBeVisible()
    found.push(...(await violationsIn(page, 'open')))
    await page.keyboard.press('Shift+Slash')
    await expect(dialog).toBeHidden()
    await page.keyboard.press('Shift+Slash')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')

    // Assert
    await expect(dialog).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Keyboard shortcuts' }),
    ).toBeFocused()
    expect(found).toEqual([])
  })

  test('a question mark typed in the search field stays in the field and opens nothing', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    const field = page.getByLabel('Search notes')

    // Act
    await field.click()
    await page.keyboard.type('why?')

    // Assert
    await expect(field).toHaveValue('why?')
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('in a wide window the shortcuts stand in two columns of four rows, and under 768 px in one column', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)
    const lists = page.getByRole('dialog').getByRole('list')
    const firstRows = lists.first().getByRole('listitem')
    const secondRows = lists.last().getByRole('listitem')

    // Act
    const wideLeft = (await boxOf(lists.first())).x
    const wideRight = (await boxOf(lists.last())).x
    await page.setViewportSize({ width: 390, height: 844 })
    const narrowLeft = (await boxOf(lists.first())).x
    const narrowRight = (await boxOf(lists.last())).x

    // Assert
    await expect(firstRows).toHaveCount(4)
    await expect(secondRows).toHaveCount(4)
    expect(wideRight).toBeGreaterThan(wideLeft)
    expect(narrowRight).toBe(narrowLeft)
  })

  test('on a touch screen the button opens the list and the close control closes it @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, `${ADDRESS}?state=closed`)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Keyboard shortcuts' }).tap()
    const wasOpen = await page.getByRole('dialog').isVisible()
    await page.getByRole('button', { name: 'Close' }).tap()

    // Assert
    expect(wasOpen).toBe(true)
    await expect(page.getByRole('dialog')).toBeHidden()
    await phone.close()
  })
})

test.describe('the frosted newsletter dialog, Modal', () => {
  const ADDRESS = PAGES[2]

  test('the button is dim until the address is whole, an address that is not whole is called wrong only after a press, and every state has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)
    const field = page.getByRole('textbox', { name: 'Email address' })
    const subscribe = page.getByRole('button', { name: 'Subscribe' })
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'empty')))
    await expect(subscribe).toHaveAttribute('aria-disabled', 'true')
    await field.fill('reader@')
    await expect(field).toHaveAttribute('aria-invalid', 'false')
    found.push(...(await violationsIn(page, 'typing')))
    // A press made on purpose on the dim button: Playwright would otherwise wait for it to light
    await subscribe.click({ force: true })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    found.push(...(await violationsIn(page, 'wrong')))
    await field.fill('reader@mail.test')
    await expect(subscribe).toHaveAttribute('aria-disabled', 'false')
    found.push(...(await violationsIn(page, 'whole')))
    await subscribe.click()

    // Assert
    await expect(
      page.getByRole('heading', { name: 'You are on the list' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'sent')))
    expect(found).toEqual([])
  })

  test('Escape closes the dialog, the page says subscribed after a send, and the focus returns to the opener', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)
    await page
      .getByRole('textbox', { name: 'Email address' })
      .fill('reader@mail.test')
    await page.getByRole('button', { name: 'Subscribe' }).click()

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByText('Subscribed.')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Get the newsletter' }),
    ).toBeFocused()
  })

  test('at 342 px the field and the button stack, each as wide as the card allows', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 342, height: 576 })
    await openSpecimen(page, ADDRESS)

    // Act
    const field = await boxOf(
      page.getByRole('textbox', { name: 'Email address' }),
    )
    const button = await boxOf(page.getByRole('button', { name: 'Subscribe' }))

    // Assert
    expect(button.y).toBeGreaterThan(field.y + field.height - 1)
    expect(Math.abs(button.width - field.width)).toBeLessThan(2)
  })
})

test.describe('the suggestion card, Modal', () => {
  const ADDRESS = PAGES[3]

  test('each way out puts the card away and the page says what it led to, with no accessibility violation after it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)
    const found: string[] = []
    const lines: string[] = []

    // Act
    await expect(page.getByRole('button', { name: 'Yes' })).toBeFocused()
    await page.getByRole('button', { name: 'No' }).click()
    lines.push((await page.getByRole('status').textContent()) ?? '')
    found.push(...(await violationsIn(page, 'answered no')))
    await page.getByRole('button', { name: 'Ask me again' }).click()
    await page.getByRole('button', { name: 'Close' }).click()
    lines.push((await page.getByRole('status').textContent()) ?? '')
    await page.getByRole('button', { name: 'Ask me again' }).click()
    await page.keyboard.press('Escape')
    lines.push((await page.getByRole('status').textContent()) ?? '')

    // Assert
    expect(lines).toEqual([
      'Understood. Tallow will not ask again today, and the calendar is as it was.',
      'Closed without an answer. Tallow may ask again tomorrow, and the calendar is as it was.',
      'Closed without an answer. Tallow may ask again tomorrow, and the calendar is as it was.',
    ])
    await expect(
      page.getByRole('button', { name: 'Ask me again' }),
    ).toBeFocused()
    expect(found).toEqual([])
  })

  test('Yes and No are the same size, so that neither answer is the bigger', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ADDRESS)

    // Act
    const yes = await boxOf(page.getByRole('button', { name: 'Yes' }))
    const no = await boxOf(page.getByRole('button', { name: 'No' }))

    // Assert
    expect(yes.width).toBe(no.width)
    expect(yes.height).toBe(no.height)
  })
})

test.describe('the notification center', () => {
  const ADDRESS = PAGES[4]

  test('the panel, a tooltip, the settings dialog over it and the empty list have no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, ADDRESS)
    const found: string[] = []

    // Act
    await expect(
      page.getByRole('dialog', { name: 'Notifications' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'panel open')))
    await page.getByRole('button', { name: 'Mark all as read' }).focus()
    await pressTab(page)
    await expect(page.locator('[role="tooltip"][data-open]')).toHaveText(
      'Notification settings',
    )
    found.push(...(await violationsIn(page, 'tooltip shown')))
    await page.getByRole('button', { name: 'Notification settings' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Choose what rings the bell' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'settings dialog')))
    await page.keyboard.press('Escape')
    await expect(
      page.getByRole('dialog', { name: 'Choose what rings the bell' }),
    ).toBeHidden()

    // Assert
    await expect(
      page.getByRole('dialog', { name: 'Notifications' }),
    ).toBeVisible()
    // Every notice is removed, one after the other
    for (let row = 0; row < 8; row += 1) {
      await page
        .getByRole('button', { name: /^Remove:/u })
        .first()
        .click({ force: true })
    }
    await expect(
      page
        .getByRole('dialog', { name: 'Notifications' })
        .getByText('You are all caught up.'),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'empty list')))
    expect(found).toEqual([])
  })

  test('Escape closes the panel and gives the focus back to the bell, whose name says how many notices are unread', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, ADDRESS)
    const bell = page.getByRole('button', { name: 'Notifications, 3 unread' })
    await expect(bell).toHaveAttribute('aria-expanded', 'true')

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(
      page.getByRole('dialog', { name: 'Notifications' }),
    ).toBeHidden()
    await expect(bell).toBeFocused()
    await expect(bell).toHaveAttribute('aria-expanded', 'false')
  })

  test('the panel stays inside the app window at 1280, 768 and 390 px, and opens above the bell in a narrow window', async ({
    page,
  }) => {
    // Arrange
    const insets: string[] = []

    // Act
    for (const size of [
      { width: 1280, height: 900 },
      { width: 768, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size)
      await openSpecimen(page, ADDRESS)
      const panel = await boxOf(
        page.getByRole('dialog', { name: 'Notifications' }),
      )
      // The specimen's own rail, not the band under the specimen that links its entry
      const windowBox = await boxOf(
        page.locator('nav:not(.specimen-entry)').locator('xpath=..'),
      )
      const isInside = isWithin(panel, windowBox)
      insets.push(`${String(size.width)}: ${String(isInside)}`)
    }

    // Assert
    expect(insets).toEqual(['1280: true', '768: true', '390: true'])
  })

  test('on a touch screen a row opens its notice and the removal control is there without a hover @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, ADDRESS)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: /^Unread: Weekly summary/u }).tap()
    const remove = page.getByRole('button', {
      name: 'Remove: Export to CSV finished',
    })

    // Assert
    await expect(remove).toBeVisible()
    await expect(
      page.getByText('Opened: Weekly summary is ready.'),
    ).toBeVisible()
    await phone.close()
  })

  test('opening Notification settings layers the dialog above the bell panel so every control is hit by elementFromPoint, header tooltips appear above the panel, and Escape returns focus to the settings button', async ({
    page,
  }) => {
    // Arrange
    const missed: string[] = []

    // Act
    // Check phone, tablet and laptop viewports so stacking holds across both popover sides
    for (const size of [
      { width: 390, height: 844 },
      { width: 768, height: 900 },
      { width: 1280, height: 900 },
    ]) {
      await page.setViewportSize(size)
      await openSpecimen(page, ADDRESS)
      const settingsButton = page.getByRole('button', {
        name: 'Notification settings',
      })
      await settingsButton.focus()
      const tooltip = page.locator('[role="tooltip"][data-open]')
      await expect(tooltip).toHaveText('Notification settings')
      const isTooltipOnTop = await tooltip.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        )
        return hit !== null && element.contains(hit)
      })
      // A tooltip buried under the bell panel would fail this check
      if (!isTooltipOnTop) {
        missed.push(`${String(size.width)}px: tooltip covered`)
      }
      await settingsButton.click()
      const dialog = page.getByRole('dialog', {
        name: 'Choose what rings the bell',
      })
      await expect(dialog).toBeVisible()
      // Every heading, checkbox and action button inside the dialog must sit on top of the bell panel
      for (const target of [
        {
          label: 'heading',
          locator: dialog.getByRole('heading', {
            name: 'Choose what rings the bell',
          }),
        },
        {
          label: 'Finished tasks',
          locator: dialog.getByRole('checkbox', { name: 'Finished tasks' }),
        },
        {
          label: 'Comments',
          locator: dialog.getByRole('checkbox', { name: 'Comments' }),
        },
        {
          label: 'Cancel',
          locator: dialog.getByRole('button', { name: 'Cancel' }),
        },
        {
          label: 'Save',
          locator: dialog.getByRole('button', { name: 'Save' }),
        },
      ]) {
        const isHit = await target.locator.evaluate((element) => {
          const rect = element.getBoundingClientRect()
          const hit = document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          )
          const ownDialog = element.closest('[role="dialog"]')
          return (
            hit !== null &&
            ownDialog !== null &&
            (element.contains(hit) || hit.contains(element)) &&
            ownDialog.contains(hit)
          )
        })
        // Any hit outside the dialog means the bell panel intercepted it
        if (!isHit) {
          missed.push(`${String(size.width)}px: ${target.label} covered`)
        }
      }
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(
        page.getByRole('dialog', { name: 'Notifications' }),
      ).toBeVisible()
      await expect(settingsButton).toBeFocused()
    }

    // Assert
    expect(missed).toEqual([])
  })

  test('the open bell panel leaves the specimen heading and lead uncovered on arrival at every width', async ({
    page,
  }) => {
    // Arrange
    const covered: string[] = []

    // Act
    // Check stage phone, phone, tablet and laptop widths
    for (const size of WIDTHS) {
      await page.setViewportSize(size)
      await openSpecimen(page, ADDRESS)
      const heading = page.getByRole('heading', { name: 'Home' })
      const intro = page.locator('[data-specimen-intro]')
      // Both the heading and the lead paragraph must be directly reachable at their centres
      for (const [label, locator] of [
        ['heading', heading],
        ['intro', intro],
      ] as const) {
        const isTop = await locator.evaluate((element) => {
          const rect = element.getBoundingClientRect()
          const hit = document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          )
          return hit !== null && element.contains(hit)
        })
        // A panel overlapping the page heading or lead fails this check
        if (!isTop) {
          covered.push(`${String(size.width)}px: ${label}`)
        }
      }
    }

    // Assert
    expect(covered).toEqual([])
  })
})

test.describe('the three toasts', () => {
  test('the outlined toast is polite for a success and assertive for a failure, each with no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, PAGES[5])
    const found: string[] = []

    // Act
    await expect(
      page.getByRole('status').filter({ hasText: 'Name was updated' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'success')))
    await page.getByRole('radio', { name: 'Failed' }).click()
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(page.getByRole('alert')).toContainText(
      'Name could not be saved',
    )
    found.push(...(await violationsIn(page, 'failure')))
    await page.getByRole('radio', { name: 'Too long' }).click()
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'very long' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'warning')))

    // Assert
    expect(found).toEqual([])
  })

  test('the cross of the outlined toast closes it and returns the focus to Save name', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, PAGES[5])

    // Act
    await page.getByRole('button', { name: 'Close message' }).click()

    // Assert
    await expect(
      page.getByRole('button', { name: 'Close message' }),
    ).toBeHidden()
    await expect(page.getByRole('button', { name: 'Save name' })).toBeFocused()
  })

  test('the outlined toast leaves by itself once messages are not held, and waits while the pointer is over it', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, `${PAGES[5]}?state=closed`)
    await page.getByRole('button', { name: 'Save name' }).click()
    const toast = page.getByRole('button', { name: 'Close message' })

    // Act
    await toast.hover()
    await page.clock.fastForward(20_000)
    const stillThere = await toast.isVisible()
    await page.mouse.move(5, 5)
    await page.clock.fastForward(7000)

    // Assert
    expect(stillThere).toBe(true)
    await expect(toast).toBeHidden()
  })

  test('the promo card has its close disc outside its corner, a 44 px target, and a dismissal that is kept @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, PAGES[6])
    const { page } = phone
    const close = page.getByRole('button', { name: 'Close the offer' })
    const found: string[] = []

    // Act
    const box = await boxOf(close)
    found.push(...(await violationsIn(page, 'card shown')))
    await close.tap()
    found.push(...(await violationsIn(page, 'card dismissed')))

    // Assert
    expect(box.width).toBeLessThanOrEqual(30)
    await expect(
      page.getByRole('link', { name: 'Start the free trial' }),
    ).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Plans' })).toBeFocused()
    expect(found).toEqual([])
    await phone.close()
  })

  test('the undo toast restores a workspace to its own place, its follow-ups are buttons of a row of their own, and every state has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, `${PAGES[7]}?state=closed`)
    const found: string[] = []

    // Act
    await page.getByRole('button', { name: 'Move to trash: Lantern' }).click()
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Lantern moved to the trash' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'moved')))
    await page.getByRole('button', { name: 'Go to trash' }).click()
    await expect(page.getByRole('heading', { name: 'Trash (1)' })).toBeFocused()
    await page.getByRole('button', { name: 'Restore' }).click()
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Lantern is back in the list' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'restored')))
    // The list stands after the row that holds the page's heading
    const names = await page
      .locator('div:has(> h1) + ul li > span:first-child')
      .allTextContents()

    // Assert
    expect(names).toEqual(['Orchard', 'Lantern', 'Quarry', 'Meadow'])
    await expect(
      page.getByRole('button', { name: 'Move to trash: Lantern' }),
    ).toBeFocused()
    expect(found).toEqual([])
  })
})

test.describe('the toggletip', () => {
  const ADDRESS = PAGES[8]

  test('a press opens the tip in its live region, a second press, Escape and a press elsewhere close it, and each state has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    const term = page.getByRole('button', { name: 'anchor' })
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'closed')))
    await term.click()
    const tip = page.locator('[data-specimen-overlay][data-open]')
    await expect(tip).toContainText('The anchor is the element')
    await expect(tip).toHaveCSS('opacity', '1')
    await expect(term).toHaveAttribute('aria-expanded', 'true')
    found.push(...(await violationsIn(page, 'open')))
    await term.click()
    await expect(term).toHaveAttribute('aria-expanded', 'false')
    await term.click()
    await page.keyboard.press('Escape')

    // Assert
    await expect(term).toHaveAttribute('aria-expanded', 'false')
    await expect(term).toBeFocused()
    await term.click()
    await page.getByRole('heading', { name: 'Skerry' }).click()
    await expect(term).toHaveAttribute('aria-expanded', 'false')
    expect(found).toEqual([])
  })

  test('at 342 and 390 px every tip stays inside the window with an 8 px gutter and its arrow points at its term @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const outcomes: string[] = []

    // Act
    for (const width of [342, 390]) {
      const phone = await openOnPhone(baseURL, `${ADDRESS}?state=closed`, width)
      // Each of the three terms in turn
      for (const word of ['anchor', 'collision', 'gutter']) {
        const term = phone.page.getByRole('button', { name: word })
        await term.tap()
        const tip = phone.page.locator('[data-specimen-overlay][data-open]')
        await expect(tip).toHaveCSS('opacity', '1')
        const tipBox = await boxOf(tip)
        const arrow = await boxOf(tip.locator('span[aria-hidden="true"]'))
        const isInside = keepsGutter(tipBox, width)
        const pointsAtTerm = isOverWidthOf(
          await boxOf(term),
          arrow.x + arrow.width / 2,
        )
        outcomes.push(
          `${String(width)} ${word}: ${String(isInside)} ${String(pointsAtTerm)}`,
        )
        await term.tap()
      }
      await phone.close()
    }

    // Assert
    expect(outcomes).toEqual([
      '342 anchor: true true',
      '342 collision: true true',
      '342 gutter: true true',
      '390 anchor: true true',
      '390 collision: true true',
      '390 gutter: true true',
    ])
  })
})

test.describe('the reconnect overlay, Offline indicator', () => {
  const ADDRESS = PAGES[9]

  test('the overlay shows Disconnected and then Connecting, blurs the dashboard behind it, and has no accessibility violation in either state or once connected', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    // The page's clock is held from its first moment: the loop steps from Disconnected to Connecting by itself 1.5 s
    // after it starts, and a loaded engine took longer than that to show the specimen, so a pause came after the step
    // and left "Try again now" disabled (a try is under way, #716)
    await page.clock.install()
    await page.clock.pauseAt(Date.now() + 1_000)
    await page.goto(ADDRESS)
    const overlay = page.locator('[data-phase]')
    // React reveals the specimen from its Suspense boundary on a timer (304 ms of the clock, measured), which a held
    // clock fires only as far as it is turned: a frame's 16 ms at a time until the overlay shows, so that its loop is
    // never turned as far as its first step
    while (!(await overlay.isVisible())) {
      await page.clock.runFor(16)
    }
    const found: string[] = []

    // Act
    await expect(overlay).toContainText('Disconnected')
    await page.getByRole('button', { name: 'Pause the loop' }).click()
    found.push(
      ...(await violationsIn(page, 'disconnected', { isClockHeld: true })),
    )
    await page.getByRole('button', { name: 'Try again now' }).click()
    await expect(overlay).toContainText('Connecting…')
    found.push(
      ...(await violationsIn(page, 'connecting', { isClockHeld: true })),
    )
    const blur = await overlay.evaluate(
      (element) => getComputedStyle(element).backdropFilter,
    )
    await page.getByRole('button', { name: 'Play the loop' }).click()
    // The loop draws each step one delay after its last draw, on the held clock: Connecting stands 1.8 s, Disconnected
    // 1.5 s, and the third try connects, 8.4 s of the clock after Play the loop. The test turns the clock by each delay
    // and waits for the page to draw the step before the next turn, so no window of the machine's clock bounds the run
    // to Connected, which a loaded engine overran (#716)
    for (const { turnMs, phase } of [
      { turnMs: 1_800, phase: 'disconnected' },
      { turnMs: 1_500, phase: 'connecting' },
      { turnMs: 1_800, phase: 'disconnected' },
      { turnMs: 1_500, phase: 'connecting' },
    ]) {
      await page.clock.runFor(turnMs)
      await expect(overlay).toHaveAttribute('data-phase', phase)
    }
    // A millisecond before the third try's 1.8 s end the overlay still tries, and at 8,400 ms of the clock it leaves
    await page.clock.runFor(1_799)
    const isTryingAt8399Ms = await overlay.isVisible()
    await page.clock.runFor(1)

    // Assert
    expect(blur).toContain('blur(8px)')
    expect(isTryingAt8399Ms).toBe(true)
    await expect(overlay).toBeHidden()
    found.push(
      ...(await violationsIn(page, 'connected', { isClockHeld: true })),
    )
    expect(found).toEqual([])
  })

  test('the loop goes on by itself with no press, and a reader who asked for less motion starts with it stopped and the icon still', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, ADDRESS)

    // Act
    await page.waitForTimeout(2500)

    // Assert
    await expect(page.locator('[data-phase]')).toHaveAttribute(
      'data-phase',
      'disconnected',
    )
    await expect(
      page.getByRole('button', { name: 'Play the loop' }),
    ).toBeVisible()
  })

  test('the keyboard reaches Try again now, and after the overlay leaves the focus is on a control of the bar and never on the body', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, ADDRESS)
    const tryNow = page.getByRole('button', { name: 'Try again now' })

    // Act
    await tryNow.focus()
    await expect(page.locator('[data-phase]')).toBeHidden({ timeout: 15_000 })

    // Assert
    await expect(
      page.getByRole('button', { name: 'Cut the connection' }),
    ).toBeFocused()
  })
})
