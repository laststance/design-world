import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The nine variants of the cookie consent banner, each with the name of the button that accepts, which a keyboard
 * reader presses to answer. Seven first layers are a card or a bar that stays in the page's flow; two are dialogs
 * (Base UI's). The page hands the focus on for all nine alike.
 */
const VARIANTS = [
  { slug: 'three-button-card', accept: 'Accept all' },
  { slug: 'bottom-bar-manage', accept: 'Accept all cookies' },
  { slug: 'illustrated-three-choice', accept: 'Accept all cookies' },
  { slug: 'three-column-bar', accept: 'Accept all' },
  { slug: 'corner-accept-reject', accept: 'Accept' },
  { slug: 'corner-switch-panel', accept: 'Accept all' },
  { slug: 'ok-only-notice', accept: 'OK' },
  { slug: 'modal-decline-accept', accept: 'Accept' },
  { slug: 'preference-dialog', accept: 'Accept all' },
] as const

/** The windows of a laptop and of a phone. */
const WINDOWS = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
] as const

/**
 * Opens a cookie specimen with its first layer showing and its specimen ready.
 *
 * @param page - The page.
 * @param slug - The variant's slug, after `cookie-consent-banner--`.
 * @param size - The window.
 */
async function openNotice(
  page: Page,
  slug: string,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(`/specimens/cookie-consent-banner--${slug}?state=open`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where the control that has the focus stands: whether it lies wholly inside the window, and whether the browser
 * draws it at its own centre (nothing lies over it), the two rules of a stop of `specimen-keyboard.spec.ts`.
 *
 * @param page - The page.
 * @returns The focused control's words, whether it lies inside the window and whether it is drawn at its centre.
 */
async function readFocusedPlace(page: Page): Promise<{
  words: string
  isInsideWindow: boolean
  isDrawnAtCentre: boolean
}> {
  return page.evaluate(() => {
    const focused = document.activeElement
    const box = focused?.getBoundingClientRect() ?? new DOMRect()
    const atCentre = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    )
    return {
      words: focused?.textContent.trim() ?? '',
      isInsideWindow:
        box.top >= 0 &&
        box.left >= 0 &&
        box.bottom <= window.innerHeight &&
        box.right <= window.innerWidth,
      isDrawnAtCentre:
        focused !== null && atCentre !== null && focused.contains(atCentre),
    }
  })
}

/**
 * Tells whether the browser draws a focus ring on a control: `:focus-visible` is what a keyboard reader sees and a
 * mouse reader does not.
 *
 * @param control - The control.
 * @returns Whether it matches `:focus-visible`.
 */
async function showsFocusRing(control: Locator): Promise<boolean> {
  return control.evaluate((element) => element.matches(':focus-visible'))
}

// Each variant, answered by the keyboard, with the 200ms exit and without any motion
for (const variant of VARIANTS) {
  // With the 200ms exit and without any motion
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`${variant.slug}: a keyboard answer leaves the focus on Cookie settings, in the window and drawn on top, with ${reducedMotion === 'reduce' ? 'reduced' : 'full'} motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion })
      await openNotice(page, variant.slug, WINDOWS[0])
      const answer = page.getByRole('button', {
        name: variant.accept,
        exact: true,
      })
      await answer.focus()
      await expect(answer).toBeFocused()

      // Act
      await page.keyboard.press('Enter')

      // Assert
      const settings = page.getByRole('button', { name: 'Cookie settings' })
      await expect(settings).toBeFocused()
      // The notice has gone from the page once its exit is over, and the focus is still where it went
      await expect(
        page.getByRole('button', { name: variant.accept, exact: true }),
      ).toHaveCount(0)
      await expect(settings).toBeFocused()
      // The footer's button, far under the notice, was brought into the window, where the reader sees its ring
      expect(await readFocusedPlace(page)).toEqual({
        words: 'Cookie settings',
        isInsideWindow: true,
        isDrawnAtCentre: true,
      })
    })
  }
}

// Each variant, answered with a mouse
for (const variant of VARIANTS) {
  test(`${variant.slug}: a mouse answer gives Cookie settings the focus without drawing a focus ring on it`, async ({
    page,
  }) => {
    // Arrange
    await openNotice(page, variant.slug, WINDOWS[0])
    const answer = page.getByRole('button', {
      name: variant.accept,
      exact: true,
    })

    // Act
    await answer.click()

    // Assert
    const settings = page.getByRole('button', { name: 'Cookie settings' })
    await expect(settings).toBeFocused()
    expect(await showsFocusRing(settings)).toBe(false)
  })
}

/**
 * Reads how far the app screen's scrolling area stands from its top, the page a reader of the specimen sees.
 *
 * @param page - The page.
 * @returns The `scrollTop` of the specimen's `main`, in px.
 */
async function readPagePlace(page: Page): Promise<number> {
  return page.locator('main').evaluate((main) => Math.round(main.scrollTop))
}

// Each variant, answered with a mouse on the answer that already holds the focus with its ring
for (const variant of VARIANTS) {
  test(`${variant.slug}: a mouse press on the answer that holds the focus gives Cookie settings the focus without a ring`, async ({
    page,
  }) => {
    // Arrange
    await openNotice(page, variant.slug, WINDOWS[0])
    const answer = page.getByRole('button', {
      name: variant.accept,
      exact: true,
    })
    await answer.focus()
    expect(await showsFocusRing(answer)).toBe(true)

    // Act
    await answer.click()

    // Assert
    const settings = page.getByRole('button', { name: 'Cookie settings' })
    await expect(settings).toBeFocused()
    // Chromium and Firefox copied the pressed answer's ring onto Cookie settings, which then scrolled itself into view
    expect(await showsFocusRing(settings)).toBe(false)
  })
}

// The two dialogs whose first control holds the focus with a ring on arrival, pressed there by a finger and by a mouse
for (const arrival of [
  { slug: 'modal-decline-accept', start: 'Decline' },
  { slug: 'preference-dialog', start: 'Close without changing the answer' },
] as const) {
  test.describe(`${arrival.slug} on a touch screen`, () => {
    test.use({ hasTouch: true })

    test(`${arrival.slug}: a tap on ${arrival.start}, which holds the focus on arrival, leaves the page where it was`, async ({
      page,
    }) => {
      // Arrange
      await openNotice(page, arrival.slug, WINDOWS[1])
      const start = page.getByRole('button', {
        name: arrival.start,
        exact: true,
      })
      await expect(start).toBeFocused()
      const placeBefore = await readPagePlace(page)

      // Act
      await start.tap()

      // Assert
      const settings = page.getByRole('button', { name: 'Cookie settings' })
      await expect(settings).toBeFocused()
      expect(await showsFocusRing(settings)).toBe(false)
      // The tap jumped 582 px down to the footer's Cookie settings (565 px from the dialog of choices)
      expect(await readPagePlace(page)).toBe(placeBefore)
    })
  })

  test(`${arrival.slug}: a click on ${arrival.start}, which holds the focus on arrival, leaves the page where it was`, async ({
    page,
  }) => {
    // Arrange
    await openNotice(page, arrival.slug, WINDOWS[0])
    const start = page.getByRole('button', {
      name: arrival.start,
      exact: true,
    })
    await expect(start).toBeFocused()
    const placeBefore = await readPagePlace(page)

    // Act
    await start.click()

    // Assert
    const settings = page.getByRole('button', { name: 'Cookie settings' })
    await expect(settings).toBeFocused()
    expect(await showsFocusRing(settings)).toBe(false)
    // The click jumped 525 px down to the footer's Cookie settings
    expect(await readPagePlace(page)).toBe(placeBefore)
  })
}

// Each variant, brought back by Cookie settings, in a laptop's and in a phone's window
for (const variant of VARIANTS) {
  // A laptop's window and a phone's
  for (const size of WINDOWS) {
    test(`${variant.slug} at ${String(size.width)} px: Cookie settings brings the notice back with the focus on its first control`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNotice(page, variant.slug, size)
      await page
        .getByRole('button', { name: variant.accept, exact: true })
        .click()
      const settings = page.getByRole('button', { name: 'Cookie settings' })
      await expect(settings).toBeFocused()

      // Act
      await settings.press('Enter')

      // Assert
      const firstControl = page.locator('[data-specimen-start]')
      await expect(firstControl).toBeVisible()
      await expect(firstControl).toBeFocused()
      // The control that has the focus is in the window, though the reader pressed Cookie settings far below it
      await expect(firstControl).toBeInViewport()
    })
  }
}

// The notices whose Customise button opens the dialog of choices over the first layer that stays behind it
for (const slug of ['three-button-card', 'three-column-bar'] as const) {
  test(`${slug}: an answer given by the keyboard in the dialog of choices leaves the focus on Cookie settings, in the window`, async ({
    page,
  }) => {
    // Arrange
    await openNotice(page, slug, WINDOWS[0])
    const opener = page
      .getByRole('button', { name: /^(Customise|More options)$/u })
      .first()
    // A keyboard reader opens it: Firefox draws no ring on a focus that a script moves after a mouse's press
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()

    // Act
    await page.getByRole('button', { name: 'Reject all' }).focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Cookie settings' }),
    ).toBeFocused()
    // The dialog's own return of the focus scrolls nothing: the footer's button brings itself into the window
    expect(await readFocusedPlace(page)).toEqual({
      words: 'Cookie settings',
      isInsideWindow: true,
      isDrawnAtCentre: true,
    })
  })

  test(`${slug}: the dialog of choices closed without an answer returns the focus to the button that opened it`, async ({
    page,
  }) => {
    // Arrange
    await openNotice(page, slug, WINDOWS[0])
    const opener = page
      .getByRole('button', { name: /^(Customise|More options)$/u })
      .first()
    // A keyboard reader opens it: Safari's buttons take no focus from a mouse, so a click leaves nothing to return to
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(opener).toBeFocused()
  })
}
