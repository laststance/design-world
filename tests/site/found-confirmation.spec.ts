import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The nine specimens of the Confirmation page entry: seven that are markup and style, two that run with script. */
const PAGES = [
  '/specimens/confirmation-page--order-confirmation-with-share',
  '/specimens/confirmation-page--printed-receipt-confirmation',
  '/specimens/confirmation-page--confirmed-dialog-pending-step',
  '/specimens/confirmation-page--authorization-return-button',
  '/specimens/confirmation-page--return-to-terminal-card',
  '/specimens/confirmation-page--full-colour-success',
  '/specimens/confirmation-page--download-starts-by-itself',
  '/specimens/confirmation-page--download-with-demo-loop',
  '/specimens/confirmation-page--post-download-steps',
] as const

/** The receipt specimen's page, whose wait ends by itself after six seconds. */
const PENDING_PAGE = PAGES[2]

/** The demo specimen's page, a loop that a control pauses. */
const DEMO_PAGE = PAGES[7]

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
 * Opens a specimen and waits until its island has run. A static specimen has no island of its own to wait for, but the
 * host marks the page ready for it as well.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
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
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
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

// Every specimen holds in each window without a sideways scroll, and axe finds nothing in it
for (const address of PAGES) {
  // Each window gets a test of its own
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

  test(
    `${address} gives every control a 44 px target on a touch screen`,
    { tag: '@chromium' },
    async ({ baseURL }) => {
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
    },
  )

  test(`${address} draws a focus mark on every control the keyboard reaches`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, address)
    const marks: boolean[] = []

    // Act
    // Each stop of the page in turn, with a guard against a page that holds the focus in a loop
    for (let stop = 0; stop < 12; stop += 1) {
      await pressTab(page)
      const mark = await page.evaluate(() => {
        const element = document.activeElement
        // A stop that is the page itself or a scrolling area is no control of the specimen
        if (
          element === null ||
          element === document.body ||
          !element.matches('a[href], button')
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
    expect(marks.every(Boolean)).toBe(true)
  })
}

test.describe('the receipt step, Paid next step pending', () => {
  test('at the start the button names the wait in words, is dimmed and still takes the keyboard', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PENDING_PAGE)

    // Act
    await page.getByRole('button', { name: 'Preparing your receipt…' }).focus()

    // Assert
    const button = page.getByRole('button', {
      name: 'Preparing your receipt…',
    })
    await expect(button).toBeFocused()
    await expect(button).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('status').last()).toHaveText(
      'Preparing your receipt. This takes a few seconds.',
    )
  })

  test('a press on the dimmed button changes nothing, so no receipt is opened before it exists', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PENDING_PAGE)
    const button = page.getByRole('button', { name: 'Preparing your receipt…' })

    // Act
    // A press made on purpose on the dimmed button: Playwright would otherwise wait for it to light
    await button.click({ force: true })

    // Assert
    await expect(button).toBeVisible()
    await expect(page.getByRole('status').last()).toHaveText(
      'Preparing your receipt. This takes a few seconds.',
    )
  })

  test('the wait ends by itself: the button lights, names the next step, and the line under it says the receipt is ready', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PENDING_PAGE)

    // Act
    const ready = page.getByRole('button', { name: 'Open your receipt' })

    // Assert
    await expect(ready).toBeVisible({ timeout: 15_000 })
    await expect(ready).not.toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('status').last()).toHaveText(
      'Your receipt is ready.',
    )
  })

  test('with the keyboard a ready button opens the receipt, and the control that runs the wait again then puts the focus on the card', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PENDING_PAGE}?state=closed`)
    const ready = page.getByRole('button', { name: 'Open your receipt' })
    await ready.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status').last()).toHaveText(
      'A real page opens the receipt here.',
    )
    await page.getByRole('button', { name: 'Run the wait again' }).click()

    // Assert
    await expect(
      page.getByRole('button', { name: 'Preparing your receipt…' }),
    ).toBeFocused()
  })

  test(
    'on a touch screen a tap on the ready button opens the receipt',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, `${PENDING_PAGE}?state=closed`)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Open your receipt' }).tap()

      // Assert
      await expect(page.getByRole('status').last()).toHaveText(
        'A real page opens the receipt here.',
      )
      await phone.close()
    },
  )
})

test.describe('the download page with a demo loop', () => {
  test('a reader who allows motion sees the demo play, and its control offers to pause it', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, DEMO_PAGE)

    // Act
    const pause = page.getByRole('button', { name: 'Pause the demo' })

    // Assert
    await expect(pause).toBeVisible()
    await expect(page.locator('figcaption')).toContainText(
      'Scene 1 of 3: A request is typed',
    )
    await expect(page.locator('figcaption')).toContainText(
      'Scene 2 of 3: The agent answers',
      { timeout: 10_000 },
    )
  })

  test('pausing holds the scene on show, and the control then offers to play it', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, DEMO_PAGE)
    const caption = page.locator('figcaption')

    // Act
    await page.getByRole('button', { name: 'Pause the demo' }).click()
    const held = await caption.textContent()
    await page.waitForTimeout(1500)

    // Assert
    await expect(
      page.getByRole('button', { name: 'Play the demo' }),
    ).toBeVisible()
    await expect(caption).toHaveText(held ?? '')
  })

  test('a reader who asked for less motion is given the last scene standing still, and the control offers to play', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, DEMO_PAGE)
    const caption = page.locator('figcaption')

    // Act
    await page.waitForTimeout(1500)

    // Assert
    await expect(caption).toContainText(
      'Scene 3 of 3: A change waits for approval',
    )
    await expect(
      page.getByRole('button', { name: 'Play the demo' }),
    ).toBeVisible()
  })

  test('with the keyboard the manual link says what a real link would do and the page stays where it is', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, DEMO_PAGE)
    const link = page.getByRole('link', { name: 'Download it by hand' })
    await link.focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(
      page.getByText('In a real page the file starts downloading again here.'),
    ).toBeVisible()
    await expect(link).toBeFocused()
    expect(new URL(page.url()).hash).toBe('')
  })

  test(
    'on a touch screen a tap on the control pauses the demo',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, DEMO_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Pause the demo' }).tap()

      // Assert
      await expect(
        page.getByRole('button', { name: 'Play the demo' }),
      ).toBeVisible()
      await phone.close()
    },
  )
})
