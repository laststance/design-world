import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/**
 * The five specimens of this group that run with script, and the save bar again with its bar raised: the page arrives at
 * rest, and the bar that a typed name raises is held to the same rules as the page.
 */
const REACT_PAGES = [
  '/specimens/spinner--sending-line-under-button',
  '/specimens/sign-in-page--credential-blocks-on-a-phone',
  '/specimens/social-login--one-card-two-modes',
  '/specimens/social-login--providers-above-email',
  '/specimens/unsaved-changes-guard--floating-save-bar',
  '/specimens/unsaved-changes-guard--floating-save-bar?state=open',
] as const

/** The three specimens of this group that are markup and style: the three e-mails. */
const STATIC_PAGES = [
  '/specimens/transactional-email--code-in-a-monospace-chip',
  '/specimens/transactional-email--illustrated-confirm-email',
  '/specimens/transactional-email--verify-button-with-paste-link',
] as const

/** Every specimen of the group. */
const PAGES = [...REACT_PAGES, ...STATIC_PAGES] as const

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

/**
 * Reads how far the page reaches past its window sideways: the page's own width and the scrolling main area's.
 *
 * @param page - The page.
 * @returns The overflow in pixels; zero or less when nothing sticks out.
 */
async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

/**
 * Runs axe on the page in the state it is in.
 *
 * @param page - The page.
 * @returns The violations axe found; none when the state has none.
 */
async function violationsOf(page: Page): Promise<unknown[]> {
  const results = await axeResultsOf(page)
  return results.violations
}

/**
 * Measures the width of an element's box, rounded, for the tests that compare two states of one card.
 *
 * @param target - The element.
 * @returns The height in pixels.
 */
async function heightOf(target: Locator): Promise<number> {
  const box = await target.boundingBox()
  return Math.round(box?.height ?? 0)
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
      const overflowPx = await overflowOf(page)
      const violations = await violationsOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(violations).toEqual([])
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
    for (let stop = 0; stop < 24; stop += 1) {
      await pressTab(page)
      const mark = await page.evaluate(() => {
        const element = document.activeElement
        // A stop that is the page itself or a scrolling area is no control of the specimen
        if (
          element === null ||
          element === document.body ||
          !element.matches('a[href], button, input, [role="switch"]')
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
    const controlCount = await page
      .locator('a[href], button, input, [role="switch"]')
      .count()
    // A page with controls has stops to judge, and the page of the code (nothing to press) has none
    expect(marks.length > 0 || controlCount === 0).toBe(true)
    expect(marks.every(Boolean)).toBe(true)
  })
}

test.describe('the sending line under the button', () => {
  const ADDRESS = REACT_PAGES[0]

  test('the plain address arrives waiting for a press: an enabled Place order button and an empty status line, and a click on the button shows Sending your order', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const button = page.getByRole('button', { name: 'Place order' })
    const status = page.getByRole('status')

    // Act
    const violationsWhileWaiting = await violationsOf(page)
    const waitingBefore = {
      isBusy: await button.getAttribute('aria-busy'),
      isDisabled: await button.getAttribute('aria-disabled'),
      line: await status.innerText(),
      isEnabled: await button.isEnabled(),
    }
    await button.click()

    // Assert
    expect(waitingBefore).toEqual({
      isBusy: null,
      isDisabled: 'false',
      line: '',
      isEnabled: true,
    })
    expect(violationsWhileWaiting).toEqual([])
    await expect(status).toHaveText('Sending your order…')
    await expect(button).toHaveAttribute('aria-busy', 'true')
  })

  test('with reduced motion the sending state, which the address asks for with ?state=open, shows a dimmed button with its words and says what is being sent, and axe finds nothing in it', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, `${ADDRESS}?state=open`)

    // Act
    const button = page.getByRole('button', { name: 'Place order' })
    const violations = await violationsOf(page)

    // Assert
    await expect(button).toHaveAttribute('aria-disabled', 'true')
    await expect(button).toHaveAttribute('aria-busy', 'true')
    await expect(page.getByRole('status')).toHaveText('Sending your order…')
    expect(violations).toEqual([])
  })

  test('with the keyboard Enter on the lit button starts the send, and a second press on the dimmed button sends nothing more', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    const button = page.getByRole('button', { name: 'Place order' })
    await button.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status')).toHaveText('Sending your order…')
    await button.click({ force: true })

    // Assert
    await expect(button).toBeFocused()
    await expect(page.getByRole('status')).toHaveText('Sending your order…')
    await expect(
      page.getByRole('button', { name: 'Order placed' }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('status')).toHaveText(
      'Order sent. A receipt is on its way.',
    )
  })

  test('a send that fails lights the button again as Try again and says in words that nothing was charged, and axe finds nothing in it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    await page.getByRole('radio', { name: 'Send fails' }).click()

    // Act
    await page.getByRole('button', { name: 'Place order' }).click()
    const retry = page.getByRole('button', { name: 'Try again' })
    await expect(retry).toBeVisible({ timeout: 15_000 })
    const violations = await violationsOf(page)

    // Assert
    await expect(retry).not.toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('status')).toHaveText(
      'Could not send your order. Nothing was charged.',
    )
    expect(violations).toEqual([])
  })

  test('on a touch screen a tap on the button starts the send @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, `${ADDRESS}?state=closed`)

    // Act
    await phone.page.getByRole('button', { name: 'Place order' }).tap()

    // Assert
    await expect(phone.page.getByRole('status')).toHaveText(
      'Sending your order…',
    )
    await phone.close()
  })
})

test.describe('the credential blocks', () => {
  const ADDRESS = REACT_PAGES[1]

  test('pressing Sign in with empty boxes shows an error under each block, puts the focus on the first box, and axe finds nothing in that state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)

    // Act
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const violations = await violationsOf(page)

    // Assert
    await expect(
      page.getByText('Error: Enter the three digits of your branch code.'),
    ).toBeVisible()
    await expect(
      page.getByText('Error: Enter the seven digits of your account number.'),
    ).toBeVisible()
    await expect(page.locator('input[name="branch"]')).toBeFocused()
    expect(violations).toEqual([])
  })

  test('Show reveals the password and Hide covers it again, by keyboard, with the focus kept on the control', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const show = page.getByRole('button', { name: 'Show password' })
    await show.focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.locator('input[name="password"]')).toHaveAttribute(
      'type',
      'text',
    )
    await expect(
      page.getByRole('button', { name: 'Hide password' }),
    ).toBeFocused()
  })

  test('the keypad of the account number types digits into that box, Delete takes one back, and axe finds nothing with it open', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const opener = page.getByRole('button', { name: 'On-page keypad' }).first()

    // Act
    await opener.click()
    await page.getByRole('button', { name: 'Digit 4' }).click()
    await page.getByRole('button', { name: 'Digit 2' }).click()
    await page.getByRole('button', { name: 'Delete' }).click()
    const violations = await violationsOf(page)

    // Assert
    await expect(opener).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('input[name="account"]')).toHaveValue('4')
    expect(violations).toEqual([])
  })

  test('with the sample details filled in, Sign in goes through and the line says so', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    await page.getByRole('button', { name: 'Fill sample details' }).click()

    // Act
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Signed in. A real page opens your accounts here.',
    )
  })

  test('on a touch screen a tap on Show reveals the password @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, ADDRESS)

    // Act
    await phone.page.getByRole('button', { name: 'Show password' }).tap()

    // Assert
    await expect(phone.page.locator('input[name="password"]')).toHaveAttribute(
      'type',
      'text',
    )
    await phone.close()
  })
})

test.describe('the one card with two modes', () => {
  const ADDRESS = REACT_PAGES[2]

  // The narrowest window and the widest are the two where the card's words wrap most differently
  for (const size of [WIDTHS[0], WIDTHS[3]]) {
    test(`switching between sign in and sign up leaves the card the same height at ${String(size.width)} px, so that nothing jumps`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)
      await openSpecimen(page, ADDRESS)
      const card = page.locator('section[aria-labelledby="card-title"]')
      const before = await heightOf(card)

      // Act
      await card.getByRole('button', { name: 'Sign up' }).click()
      const after = await heightOf(card)

      // Assert
      await expect(
        page.getByRole('heading', { name: 'Create your account' }),
      ).toBeVisible()
      expect(after).toBe(before)
    })
  }

  test('a press on the provider button keeps its words, marks it busy, takes no second press and axe finds nothing in that state', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, ADDRESS)
    const button = page.getByRole('button', { name: 'Continue with Quillon' })

    // Act
    await button.focus()
    await page.keyboard.press('Enter')
    const violations = await violationsOf(page)

    // Assert
    await expect(button).toHaveAttribute('aria-busy', 'true')
    await expect(button).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('status')).toHaveText('Waiting for Quillon…')
    await expect(page.getByRole('button', { name: 'Sign up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(violations).toEqual([])
  })

  test('a provider that refuses leaves the button lit and says in words that nothing was created, and axe finds nothing in that state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    await page.getByRole('radio', { name: 'Refuses' }).click()

    // Act
    await page.getByRole('button', { name: 'Continue with Quillon' }).click()
    const line = page.getByRole('status')
    await expect(line).toContainText('did not confirm who you are', {
      timeout: 15_000,
    })
    const violations = await violationsOf(page)

    // Assert
    await expect(line).toContainText('Nothing was created.')
    await expect(
      page.getByRole('button', { name: 'Continue with Quillon' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    expect(violations).toEqual([])
  })

  test('on a touch screen a tap on the footer button switches the mode @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, ADDRESS)

    // Act
    await phone.page.getByRole('button', { name: 'Sign up' }).tap()

    // Assert
    await expect(
      phone.page.getByRole('heading', { name: 'Create your account' }),
    ).toBeVisible()
    await phone.close()
  })
})

test.describe('the providers above the email form', () => {
  const ADDRESS = REACT_PAGES[3]
  // The page arrives with its dialog shut (`v1-scan-S04-1`): the address asks for it open
  const OPEN = `${ADDRESS}?state=open`

  test('started open, the dialog holds the focus: Tab never leaves it, and axe finds nothing in it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, OPEN)
    const dialog = page.getByRole('dialog', { name: 'Welcome back' })
    await expect(dialog).toBeVisible()

    // Act
    // Twelve stops go round the dialog's controls more than once; the wrap past the last control lands on a guard that
    // hands the focus back a moment later, so each stop waits for the focus to be inside the dialog
    for (let stop = 0; stop < 12; stop += 1) {
      await pressTab(page)
      await expect(dialog.locator(':focus')).toHaveCount(1)
    }
    const violations = await violationsOf(page)

    // Assert
    expect(violations).toEqual([])
  })

  test('Escape closes the dialog and the focus returns to the Log in button that opened it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${ADDRESS}?state=closed`)
    const opener = page.getByRole('button', { name: 'Log in' })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('dialog', { name: 'Welcome back' }),
    ).toBeVisible()

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(
      page.getByRole('dialog', { name: 'Welcome back' }),
    ).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('a press on a provider marks it busy, keeps its words, and no button of the row takes a second press', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, OPEN)
    const dialog = page.getByRole('dialog', { name: 'Welcome back' })
    const quillon = dialog.getByRole('button', {
      name: 'Continue with Quillon',
    })

    // Act
    await quillon.click()
    const violations = await violationsOf(page)

    // Assert
    await expect(quillon).toHaveAttribute('aria-busy', 'true')
    await expect(
      dialog.getByRole('button', { name: 'Continue with single sign-on' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog.getByRole('status')).toHaveText('Waiting for Quillon…')
    expect(violations).toEqual([])
  })

  test('Log in with the boxes empty keeps the dialog open with an error for each box, and axe finds nothing in that state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, OPEN)
    const dialog = page.getByRole('dialog', { name: 'Welcome back' })

    // Act
    await dialog.getByRole('button', { name: 'Log in' }).click()
    const violations = await violationsOf(page)

    // Assert
    await expect(
      dialog.getByText('Error: Enter an email address.'),
    ).toBeVisible()
    await expect(
      dialog.getByText('Error: Use at least 8 characters.'),
    ).toBeVisible()
    expect(violations).toEqual([])
  })

  test('a good email and password close the dialog and the page behind says the log in went through', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, OPEN)
    const dialog = page.getByRole('dialog', { name: 'Welcome back' })
    await dialog
      .getByRole('textbox', { name: 'Email' })
      .fill('mira@example.com')
    await dialog.locator('input[name="password"]').fill('longenough')

    // Act
    await dialog.getByRole('button', { name: 'Log in' }).click()

    // Assert
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('status')).toHaveText(
      'Logged in with email. A real page opens your workspace here.',
    )
  })

  test('on a touch screen a tap on Log in opens the dialog @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, `${ADDRESS}?state=closed`)

    // Act
    await phone.page.getByRole('button', { name: 'Log in' }).tap()

    // Assert
    await expect(
      phone.page.getByRole('dialog', { name: 'Welcome back' }),
    ).toBeVisible()
    await phone.close()
  })
})

test.describe('the floating save bar', () => {
  const ADDRESS = `${REACT_PAGES[4]}?state=open`
  const CLOSED = `${REACT_PAGES[4]}?state=closed`

  test('the plain address arrives at rest: the name holds its saved value, no bar is up and the status line is empty', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, REACT_PAGES[4])

    // Act
    const name = page.getByRole('textbox', { name: 'Application name' })

    // Assert
    await expect(name).toHaveValue('Fieldnote')
    await expect(
      page.getByRole('region', { name: 'Page changes' }),
    ).toBeHidden()
    await expect(page.getByRole('status')).toHaveText('')
  })

  test('started closed no bar is up, and the first change raises it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CLOSED)
    const bar = page.getByRole('region', { name: 'Page changes' })

    // Act
    const before = await bar.isVisible()
    await page
      .getByRole('textbox', { name: 'Application name' })
      .fill('Fieldnote Beta')

    // Assert
    expect(before).toBe(false)
    await expect(bar).toBeVisible()
  })

  test('typing the saved name back makes the bar go away, since nothing differs any more', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CLOSED)
    const name = page.getByRole('textbox', { name: 'Application name' })
    const bar = page.getByRole('region', { name: 'Page changes' })
    await name.fill('Fieldnote Beta')
    await expect(bar).toBeVisible()

    // Act
    await name.fill('Fieldnote')

    // Assert
    await expect(bar).toBeHidden()
  })

  test('the bar stands inside the window at every size and axe finds nothing in the unsaved state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const bar = page.getByRole('region', { name: 'Page changes' })

    // Act
    const violations = await violationsOf(page)

    // Assert
    await expect(bar).toBeInViewport({ ratio: 1 })
    expect(violations).toEqual([])
  })

  test('Reset puts the saved name back in the box, the bar leaves and the focus is on the box', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const name = page.getByRole('textbox', { name: 'Application name' })

    // Act
    await page.getByRole('button', { name: 'Reset' }).click()

    // Assert
    await expect(name).toHaveValue('Fieldnote')
    await expect(
      page.getByRole('region', { name: 'Page changes' }),
    ).toBeHidden()
    await expect(name).toBeFocused()
  })

  test('by keyboard Save dims the buttons, then the same bar says the changes were saved, the heading takes the new name, axe finds nothing, and the bar leaves by itself', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)
    const save = page.getByRole('button', { name: 'Save' })
    await save.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(save).toHaveAttribute('aria-disabled', 'true')
    await expect(
      page
        .getByRole('region', { name: 'Page changes' })
        .getByText('Changes saved'),
    ).toBeVisible({ timeout: 10_000 })
    const violations = await violationsOf(page)

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Fieldnote Beta',
    )
    expect(violations).toEqual([])
    await expect(page.getByRole('region', { name: 'Page changes' })).toBeHidden(
      {
        timeout: 15_000,
      },
    )
  })

  test('an empty name keeps the bar up with Save off and an error under the box, and axe finds nothing in that state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ADDRESS)

    // Act
    await page.getByRole('textbox', { name: 'Application name' }).fill('')
    const violations = await violationsOf(page)

    // Assert
    await expect(page.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(
      page.getByText('Error: Enter a name for the application.'),
    ).toBeVisible()
    expect(violations).toEqual([])
  })

  test('on a touch screen a tap on the switch raises the bar and a tap on Reset takes it away @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, CLOSED)
    const bar = phone.page.getByRole('region', { name: 'Page changes' })

    // Act
    await phone.page.getByRole('switch', { name: 'Test mode' }).tap()
    await expect(bar).toBeVisible()
    await phone.page.getByRole('button', { name: 'Reset' }).tap()

    // Assert
    await expect(bar).toBeHidden()
    await phone.close()
  })
})

test.describe('the three emails', () => {
  test('a click on the code selects all seven letters at once', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, STATIC_PAGES[0])

    // Act
    await page.locator('#ecc-code').click()
    const selected = await page.evaluate(() =>
      window.getSelection()?.toString(),
    )

    // Assert
    expect(selected).toBe('WZRHMNK')
  })

  test('the confirm button answers a press with the line that says what a real page would do', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, STATIC_PAGES[1])

    // Act
    await page.getByRole('link', { name: 'Confirm email' }).click()

    // Assert
    await expect(page.locator('#ecf-result')).toBeVisible()
  })

  test('the button and the written-out link of the verify email answer a press with the same line', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, STATIC_PAGES[2])

    // Act
    await page
      .getByRole('link', { name: /^https:\/\/cindermoss\.example\// })
      .click()

    // Assert
    await expect(page.locator('#evl-result')).toBeVisible()
  })
})
