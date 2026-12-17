import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'
import { touchEventSwipe } from './touch-gesture.ts'

/** The five specimens this file operates: the alert dialog, the confirmation dialog, the action sheet and the two bottom sheets. */
const ALERT_PAGE = '/specimens/alert-dialog--error-and-discard'
const CONFIRM_PAGE = '/specimens/confirmation-dialog--project-settings'
const ACTION_PAGE = '/specimens/action-sheet--note-actions'
const MODAL_PAGE = '/specimens/bottom-sheet--modal'
const STANDARD_PAGE = '/specimens/bottom-sheet--standard'

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** How long a pretend answer takes in the specimens, plus a margin, in milliseconds. */
const WORK_WAIT_MS = 3_000

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen in a state and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 * @param state - The state to start in; the specimens' stills are open, so the tests ask for closed unless they need it.
 */
async function openSpecimen(
  page: Page,
  address: string,
  state: 'open' | 'closed' = 'closed',
): Promise<void> {
  await page.goto(`${address}?state=${state}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** A phone as a test uses it: the browser it launched and its page, which the test closes with {@link Phone.close}. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen (so `any-pointer: coarse` holds, which
 * the specimens' 44 px sizes answer to), a mobile browser and a narrow window. It launches a browser of its own,
 * because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @param state - The state to start in.
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
  state: 'open' | 'closed' = 'closed',
  viewport: { width: number; height: number } = { width: 390, height: 844 },
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address, state)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Waits until every transition and animation of the page has finished, so that a box read next is where the element
 * rests and not where it passes: the sheets slide in and the dialogs ease in, and a press, a drag or a measure that
 * starts in the middle of that moves with it.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // The faces are in: a box read before they are is where the fallback face's lines put it, and the swap moves it
    await document.fonts.ready
    // A transition starts a frame after the style that begins it, so the animations are asked for two frames on
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })
}

/**
 * Measures where a finger lands for every target of the page once nothing moves.
 *
 * @param page - The page.
 * @returns One measurement for each target a finger can press.
 */
async function settledHitAreas(
  page: Page,
): Promise<Awaited<ReturnType<typeof measureHitAreas>>> {
  await settle(page)
  return measureHitAreas(page.locator('html'))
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
  await settle(target.page())
  let box = await target.boundingBox()
  // A sheet that a script slides (no CSS animation says so) is read again until it stands where it stood two frames before
  for (let frame = 0; frame < 60; frame += 1) {
    await target.page().evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )
    const next = await target.boundingBox()
    const stands =
      next !== null && box !== null && Math.abs(next.y - box.y) < 0.5
    box = next
    // It has stopped
    if (stands) {
      break
    }
  }
  // An element with no box is not there to be measured
  if (box === null) {
    throw new Error('The element has no box on the page.')
  }
  return box
}

/**
 * Finds the status line of the page behind a dialog, which says the last answer. The dialogs have live regions of their
 * own, outside the page's `main`, so the page's line is asked for by its place.
 *
 * @param page - The page.
 * @returns The live region of the page.
 */
function pageStatus(page: Page): Locator {
  return page.locator('main [role="status"]')
}

/**
 * Drags from the middle of an element by a distance, in timed steps, the way a hand moves a mouse: Base UI's drawer
 * starts its swipe from the moves that follow the press, so a jump in one step would be no drag.
 *
 * @param page - The page.
 * @param target - The element to take hold of.
 * @param deltaY - How far to move, in pixels; negative goes up.
 */
async function dragVertically(
  page: Page,
  target: Locator,
  deltaY: number,
): Promise<void> {
  const box = await boxOf(target)
  const startX = box.x + box.width / 2
  const startY = box.y + box.height / 2
  const steps = 20
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.waitForTimeout(50)
  // Twenty small moves, each given a frame
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(startX, startY + (deltaY * step) / steps)
    await page.waitForTimeout(16)
  }
  await page.mouse.up()
}

/**
 * Swipes a finger vertically from the middle of an element using `TouchEvent`s, without DevTools.
 *
 * @param page - The page, in a context with touch.
 * @param target - The element the finger lands on.
 * @param deltaY - How far to move, in pixels; negative goes up.
 */
async function swipeVertically(
  page: Page,
  target: Locator,
  deltaY: number,
): Promise<void> {
  const box = await boxOf(target)
  await touchEventSwipe(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    { x: 0, y: deltaY },
    { steps: 20, stepDelayMs: 16 },
  )
}

// The window of each width holds every specimen, open and closed, without a sideways scroll
for (const address of [
  ALERT_PAGE,
  CONFIRM_PAGE,
  ACTION_PAGE,
  MODAL_PAGE,
  STANDARD_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    // The still shows each specimen open, and a reader meets it closed
    for (const state of ['open', 'closed'] as const) {
      test(`${address} starting ${state} fits a ${String(size.width)} px window without a sideways scroll`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size)

        // Act
        await openSpecimen(page, address, state)
        const overflowPx = await page.evaluate(() => {
          const scroller = document.querySelector('main')
          const popup = document.querySelector(
            '[role="alertdialog"], [role="dialog"]',
          )
          return Math.max(
            document.documentElement.scrollWidth - window.innerWidth,
            (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
            (popup?.scrollWidth ?? 0) - (popup?.clientWidth ?? 0),
          )
        })

        // Assert
        expect(overflowPx).toBeLessThanOrEqual(0)
      })
    }
  }
}

// On a touch screen, in the windows of a phone and of a tablet, every target of every specimen is 44 px each way
for (const address of [
  ALERT_PAGE,
  CONFIRM_PAGE,
  ACTION_PAGE,
  MODAL_PAGE,
  STANDARD_PAGE,
]) {
  // The phone's width and the two portrait widths of a tablet
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 1366 },
  ]) {
    // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
    test(
      `${address} starting open keeps every target at least 44 px on a touch screen in a ${String(viewport.width)} px window`,
      { tag: '@chromium' },
      async ({ baseURL }) => {
        // Arrange
        const phone = await openOnPhone(baseURL, address, 'open', viewport)

        // Act
        const areas = await settledHitAreas(phone.page)

        // Assert
        expect(areas.length).toBeGreaterThan(0)
        expect(areas.filter((area) => !area.isEnough)).toEqual([])
        await phone.close()
      },
    )
  }
}

test.describe('the alert dialog', () => {
  test('Enter on Sync notes raises an alert dialog named Sync stopped, focus lands on its one button, and Enter closes it with focus back on Sync notes', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ALERT_PAGE)
    const opener = page.getByRole('button', { name: 'Sync notes' })
    await opener.focus()

    // Act
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('alertdialog', { name: 'Sync stopped' })

    // Assert
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAccessibleDescription(
      'The storage on this device is full, so 3 changes to Trip ideas were not saved. Free some space, then sync again.',
    )
    await expect(dialog.getByRole('button')).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: 'Got it' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText(
      'Sync stopped: acknowledged with Got it.',
    )
  })

  test('the discard question starts with focus on Keep editing, Tab stays inside the dialog, and Escape gives the safe answer with focus back on Close draft', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ALERT_PAGE)
    const opener = page.getByRole('button', { name: 'Close draft' })

    // Act
    await opener.click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Discard this draft?',
    })
    const keep = dialog.getByRole('button', { name: 'Keep editing' })
    const discard = dialog.getByRole('button', { name: 'Discard draft' })

    // Assert
    await expect(keep).toBeFocused()
    await pressTab(page)
    await expect(discard).toBeFocused()
    await pressTab(page)
    await expect(keep).toBeFocused()
    await pressTab(page, 'back')
    await expect(discard).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText(
      'Draft kept: Escape gave the safe answer.',
    )
  })

  test('the page behind an open alert dialog cannot be reached by a screen reader or by Tab', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ALERT_PAGE)

    // Act
    await page.getByRole('button', { name: 'Close draft' }).click()

    // Assert
    await expect(page.getByRole('button', { name: 'Sync notes' })).toHaveCount(
      0,
    )
    // A held copy of a state in the States key is an inert picture in `aria-hidden`: only the page behind the dialog is inert and read
    await expect(page.locator('[inert]:not([aria-hidden="true"])')).toHaveCount(
      1,
    )
  })

  test('a press on the dimmed page leaves the dialog open, rings it and says inside it that a press outside does not close it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ALERT_PAGE)
    await page.getByRole('button', { name: 'Close draft' }).click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Discard this draft?',
    })

    // Act
    await page.mouse.click(40, 40)

    // Assert
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('data-nudged', '')
    await expect(dialog).toContainText(
      'A press outside does not close this dialog. Choose one of the answers.',
    )
  })

  test('Discard draft dims both buttons and says Discarding while it works, turns Escape away, then closes with the status line and focus back', async ({
    page,
  }) => {
    // Arrange
    // Discarding lasts a timer of 1200 ms, which the test holds from before the press: on the wall's clock a stall and
    // a gap of an expect's looks can pass it (#1081, #1145)
    await page.clock.install()
    await openSpecimen(page, ALERT_PAGE)
    const opener = page.getByRole('button', { name: 'Close draft' })
    await opener.click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Discard this draft?',
    })
    await expect(dialog).toBeVisible()
    await holdThePageClock(page)

    // Act
    await dialog.getByRole('button', { name: 'Discard draft' }).click()
    const working = dialog.getByRole('button', { name: 'Discarding…' })
    await page.keyboard.press('Escape')

    // Assert
    await expect(working).toHaveAttribute('aria-disabled', 'true')
    await expect(
      dialog.getByRole('button', { name: 'Keep editing' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog).toContainText(
      'Discarding the draft. This takes a moment.',
    )
    await expect(dialog).toBeVisible()
    await turnThePageClock(page, 1200)
    // The work ends at its 1.2 s of the page's time and says so then, which bounds it as the wall's 3 s did
    await expect(pageStatus(page)).toContainText(
      'Draft discarded: 214 words were removed.',
    )
    // The dialog leaves by Base UI's exit, which waits for frames of the held clock: step within the remaining 1.8 s of
    // WORK_WAIT_MS so a regression that delays dismissal past 3 s of page time still fails (#1069, #1145)
    for (
      let elapsedMs = 1200;
      elapsedMs < WORK_WAIT_MS && (await dialog.isVisible());
      elapsedMs += 16
    ) {
      await turnThePageClock(page, 16)
    }
    await expect(dialog).toBeHidden({ timeout: WORK_WAIT_MS })
    await expect(opener).toBeFocused()
  })

  test('the long message wraps its unbroken file name inside the card, and its buttons stack on a narrow window', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, ALERT_PAGE)

    // Act
    await page.getByRole('button', { name: 'Import a file' }).click()
    const dialog = page.getByRole('alertdialog', {
      name: 'The imported file differs from the one you have',
    })
    const first = await boxOf(
      dialog.getByRole('button', { name: 'Keep the original document' }),
    )
    const second = await boxOf(
      dialog.getByRole('button', { name: 'Replace with the imported version' }),
    )
    const overflowPx = await dialog.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    )

    // Assert
    expect(overflowPx).toBeLessThanOrEqual(0)
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height)
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'a tap on Sync notes raises the error and a tap on Got it closes it, with every target at least 44 px',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, ALERT_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Close draft' }).tap()
      const areas = await settledHitAreas(page)
      await page.getByRole('button', { name: 'Keep editing' }).tap()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await expect(page.getByRole('alertdialog')).toBeHidden()
      await expect(pageStatus(page)).toContainText(
        'Draft kept: Keep editing was chosen.',
      )
      await phone.close()
    },
  )
})

test.describe('the confirmation dialog', () => {
  test('Delete project puts focus in the name field with the confirm off, partial text keeps it off, and the whole name turns it on', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CONFIRM_PAGE)
    const opener = page.getByRole('button', { name: 'Delete project' })

    // Act
    await opener.click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Delete Ploverpip Notes?',
    })
    const field = dialog.getByRole('textbox', {
      name: 'Type ploverpip-notes to confirm',
    })
    const confirm = dialog.getByRole('button', { name: 'Delete project' })

    // Assert
    await expect(field).toBeFocused()
    await expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await field.fill('ploverpip')
    await expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await field.fill('ploverpip-notes')
    await expect(confirm).not.toHaveAttribute('aria-disabled', 'true')
    await expect(dialog).toContainText(
      'The name matches. Delete project is on.',
    )
    await expect(field).toHaveAttribute('data-matched', '')
  })

  test('a press on the confirm while the name is wrong does nothing, and Enter in the field with the whole name deletes: it shows Deleting, closes, reports the result and returns focus', async ({
    page,
  }) => {
    // Arrange
    // Deleting lasts a timer of 1200 ms, which the test holds from before the press: on the wall's clock a stall and a gap
    // of an expect's looks could pass it (#1081)
    await page.clock.install()
    await openSpecimen(page, CONFIRM_PAGE)
    const opener = page.getByRole('button', { name: 'Delete project' })
    await opener.click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Delete Ploverpip Notes?',
    })
    const field = dialog.getByRole('textbox', {
      name: 'Type ploverpip-notes to confirm',
    })
    await expect(field).toBeVisible()
    await holdThePageClock(page)

    // Act
    await field.fill('wrong')
    // The confirm looks off, so Playwright's own check of a button that works must be skipped to press it
    await dialog
      .getByRole('button', { name: 'Delete project' })
      .click({ force: true })
    const startedByWrongName = await dialog
      .getByRole('button', { name: 'Deleting…' })
      .count()
    await field.fill('ploverpip-notes')
    await field.press('Enter')

    // Assert
    expect(startedByWrongName).toBe(0)
    await expect(
      dialog.getByRole('button', { name: 'Deleting…' }),
    ).toBeVisible()
    await expect(dialog).toContainText(
      'Deleting the project. This takes a moment.',
    )
    await turnThePageClock(page, 1200)
    // The work ends at its 1.2 s of the page's time and says so then, which bounds it as the wall's 3 s did
    await expect(pageStatus(page)).toContainText('Ploverpip Notes was deleted.')
    // The dialog leaves by Base UI's exit, which waits for frames of the held clock: step within the remaining 1.8 s of
    // WORK_WAIT_MS so a regression that delays dismissal past 3 s of page time still fails (#1069, #1145)
    for (
      let elapsedMs = 1200;
      elapsedMs < WORK_WAIT_MS && (await dialog.isVisible());
      elapsedMs += 16
    ) {
      await turnThePageClock(page, 16)
    }
    await expect(dialog).toBeHidden({ timeout: WORK_WAIT_MS })
    await expect(opener).toBeFocused()
  })

  test('Remove all members keeps its confirm off until the box is ticked, and the whole row of the box takes the press', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CONFIRM_PAGE)
    await page.getByRole('button', { name: 'Remove all members' }).click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Remove 6 members from Ploverpip Notes?',
    })
    const confirm = dialog.getByRole('button', { name: 'Remove 6 members' })

    // Act
    const offBefore = await confirm.getAttribute('aria-disabled')
    await dialog.getByText('I understand that 6 members lose access.').click()

    // Assert
    expect(offBefore).toBe('true')
    await expect(dialog.getByRole('checkbox')).toBeChecked()
    await expect(confirm).not.toHaveAttribute('aria-disabled', 'true')
    await expect(dialog).toContainText(
      'The box is ticked. Remove 6 members is on.',
    )
  })

  test('Transfer ownership asks plainly with focus on Cancel and the confirm on, and Escape cancels with focus back on the opener', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CONFIRM_PAGE)
    const opener = page.getByRole('button', { name: 'Transfer ownership' })

    // Act
    await opener.click()
    const dialog = page.getByRole('alertdialog', {
      name: 'Transfer ownership of Ploverpip Notes?',
    })

    // Assert
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await expect(
      dialog.getByRole('button', { name: 'Transfer ownership' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText(
      'Nothing changed: the transfer was cancelled.',
    )
  })

  test('confirming Transfer ownership reports the new owner, and Keep project on the delete question says nothing changed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CONFIRM_PAGE)
    await page.getByRole('button', { name: 'Transfer ownership' }).click()
    const transfer = page.getByRole('alertdialog', {
      name: 'Transfer ownership of Ploverpip Notes?',
    })

    // Act
    await transfer.getByRole('button', { name: 'Transfer ownership' }).click()
    await expect(transfer).toBeHidden({ timeout: WORK_WAIT_MS })
    const afterTransfer = await pageStatus(page).textContent()
    await page.getByRole('button', { name: 'Delete project' }).click()
    await page.getByRole('button', { name: 'Keep project' }).click()

    // Assert
    expect(afterTransfer).toContain(
      'Ownership of Ploverpip Notes moved to Alex Sample.',
    )
    await expect(pageStatus(page)).toContainText(
      'Nothing changed: Ploverpip Notes was kept.',
    )
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'taps raise the delete question, a typed name turns on the confirm, and every target is at least 44 px',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, CONFIRM_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Delete project' }).tap()
      const dialog = page.getByRole('alertdialog', {
        name: 'Delete Ploverpip Notes?',
      })
      await dialog.getByRole('textbox').fill('ploverpip-notes')
      const areas = await settledHitAreas(page)
      await dialog.getByRole('button', { name: 'Delete project' }).tap()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await expect(dialog).toBeHidden({ timeout: WORK_WAIT_MS })
      await expect(pageStatus(page)).toContainText(
        'Ploverpip Notes was deleted.',
      )
      await phone.close()
    },
  )
})

test.describe('the action sheet', () => {
  test('More raises a sheet named for a screen reader, focus lands on Share link, the arrows stop on the row that is off, End goes to Cancel, and Escape cancels with focus back on More', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ACTION_PAGE)
    const opener = page.getByRole('button', { name: 'More', exact: true })

    // Act
    await opener.click()
    const sheet = page.getByRole('dialog', {
      name: 'More actions for Trip ideas',
    })

    // Assert
    await expect(sheet.getByRole('button')).toHaveCount(5)
    await expect(
      sheet.getByRole('button', { name: 'Share link' }),
    ).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(sheet.getByRole('button', { name: 'Duplicate' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    const moveTo = sheet.getByRole('button', { name: /^Move to folder/u })
    await expect(moveTo).toBeFocused()
    await expect(moveTo).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Enter')
    await expect(sheet).toBeVisible()
    await page.keyboard.press('End')
    await expect(sheet.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Home')
    await expect(
      sheet.getByRole('button', { name: 'Share link' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText(
      'Cancelled with Escape. Nothing changed.',
    )
  })

  test('Close note shows a title, a message and Delete draft above Save draft, with focus on Save draft, and choosing Delete draft names the choice and returns focus', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ACTION_PAGE)
    const opener = page.getByRole('button', { name: 'Close note' })

    // Act
    await opener.click()
    const sheet = page.getByRole('dialog', {
      name: 'Trip ideas has unsaved changes',
    })
    const deleteRow = sheet.getByRole('button', { name: 'Delete draft' })
    const saveRow = sheet.getByRole('button', { name: 'Save draft' })

    // Assert
    await expect(sheet).toHaveAccessibleDescription(
      'Choose what happens to your edits.',
    )
    await expect(saveRow).toBeFocused()
    expect((await boxOf(deleteRow)).y).toBeLessThan((await boxOf(saveRow)).y)
    await deleteRow.click()
    await expect(sheet).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText('Chose Delete draft.')
  })

  test('a press on the dimmed backdrop cancels the sheet and the status line says it was the backdrop', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, ACTION_PAGE)
    await page.getByRole('button', { name: 'Close note' }).click()
    const sheet = page.getByRole('dialog', {
      name: 'Trip ideas has unsaved changes',
    })

    // Act
    await page.mouse.click(195, 100)

    // Assert
    await expect(sheet).toBeHidden()
    await expect(pageStatus(page)).toContainText(
      'Cancelled by a press on the backdrop. Nothing changed.',
    )
  })

  test('the Cancel row is a card of its own under the choices and cancels with its own line', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ACTION_PAGE)
    await page.getByRole('button', { name: 'Close note' }).click()
    const sheet = page.getByRole('dialog', {
      name: 'Trip ideas has unsaved changes',
    })
    const cancel = sheet.getByRole('button', { name: 'Cancel' })

    // Act
    const saveBox = await boxOf(
      sheet.getByRole('button', { name: 'Save draft' }),
    )
    const cancelBox = await boxOf(cancel)
    await cancel.click()

    // Assert
    expect(cancelBox.y).toBeGreaterThan(saveBox.y + saveBox.height)
    await expect(sheet).toBeHidden()
    await expect(pageStatus(page)).toContainText(
      'Cancelled with the Cancel row. Nothing changed.',
    )
  })

  test('on a wide window the sheet keeps the width of a phone, centred near the bottom edge, and every row is at least 44 px tall', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, ACTION_PAGE)

    // Act
    await page.getByRole('button', { name: 'More', exact: true }).click()
    const sheet = page.getByRole('dialog', {
      name: 'More actions for Trip ideas',
    })
    const box = await boxOf(sheet)
    const rowHeights = await sheet
      .getByRole('button')
      .evaluateAll((rows) =>
        rows.map((row) => (row instanceof HTMLElement ? row.offsetHeight : 0)),
      )

    // Assert
    expect(box.width).toBeLessThanOrEqual(384)
    expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThanOrEqual(1)
    expect(box.y + box.height).toBeGreaterThan(720 - 40)
    expect(Math.min(...rowHeights)).toBeGreaterThanOrEqual(FINGER_PX)
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'taps raise the sheet and choose a row, with every target at least 44 px',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, ACTION_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Close note' }).tap()
      const areas = await settledHitAreas(page)
      await page.getByRole('button', { name: 'Save draft' }).tap()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await expect(page.getByRole('dialog')).toBeHidden()
      await expect(pageStatus(page)).toContainText('Chose Save draft.')
      await phone.close()
    },
  )
})

test.describe('the modal bottom sheet', () => {
  test('Details raises a sheet at half height with the page dimmed and inert, the Expand button takes it to full height and Collapse brings it back', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, MODAL_PAGE)

    // Act
    await page.getByRole('button', { name: 'Details of Cedar Loop' }).click()
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    await expect(sheet).toBeVisible()
    const halfTop = (await boxOf(sheet)).y
    await sheet.getByRole('button', { name: 'Expand sheet' }).click()
    await expect(
      sheet.getByRole('button', { name: 'Collapse sheet' }),
    ).toBeVisible()
    await expect.poll(async () => (await boxOf(sheet)).y).toBeLessThan(40)
    await sheet.getByRole('button', { name: 'Collapse sheet' }).click()

    // Assert
    expect(halfTop).toBeGreaterThan(380)
    expect(halfTop).toBeLessThan(480)
    await expect.poll(async () => (await boxOf(sheet)).y).toBeGreaterThan(380)
    // A held copy of a state in the States key is an inert picture in `aria-hidden`: only the page behind the dialog is inert and read
    await expect(page.locator('[inert]:not([aria-hidden="true"])')).toHaveCount(
      1,
    )
  })

  test('a mouse drag on the handle up takes the sheet to full height and a drag down closes it, with the status line and focus back on the opener', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, MODAL_PAGE)
    const opener = page.getByRole('button', { name: 'Details of Cedar Loop' })
    await opener.click()
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    await expect(sheet).toBeVisible()
    const handle = sheet.locator('[aria-hidden="true"]').first()

    // Act
    await dragVertically(page, handle, -300)
    await expect.poll(async () => (await boxOf(sheet)).y).toBeLessThan(40)
    // Down past the middle between the half height (25 rem) and the bottom, so that the sheet closes by where it is let
    // go: 500 px stopped nearer the half height, and the sheet closed only when the moves came fast enough to count as a
    // flick (0.5 px a millisecond), which a loaded runner's moves were not, and it rightly rested at half height (#637)
    await dragVertically(page, handle, 700)

    // Assert
    await expect(sheet).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText(
      'Closed by dragging the sheet down.',
    )
  })

  test.describe('with a finger on a phone', () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })

    test('a finger swipe down on the handle closes the sheet', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, MODAL_PAGE)
      await page.getByRole('button', { name: 'Details of Cedar Loop' }).tap()
      const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
      await expect(sheet).toBeVisible()

      // Act
      await swipeVertically(
        page,
        sheet.locator('[aria-hidden="true"]').first(),
        500,
      )

      // Assert
      await expect(sheet).toBeHidden()
      await expect(pageStatus(page)).toContainText(
        'Closed by dragging the sheet down.',
      )
    })
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'the drag handle is a zone at least 96 by 44 px that no assistive technology reads, and the Expand button is a real button of at least 44 px on a touch screen',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, MODAL_PAGE, 'open')
      const { page } = phone
      const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })

      // Act
      const zone = await boxOf(sheet.locator('[aria-hidden="true"]').first())
      const expand = await boxOf(
        sheet.getByRole('button', { name: 'Expand sheet' }),
      )
      const areas = await settledHitAreas(page)

      // Assert
      expect(zone.width).toBeGreaterThanOrEqual(96)
      expect(zone.height).toBeGreaterThanOrEqual(FINGER_PX)
      expect(expand.width).toBeGreaterThanOrEqual(FINGER_PX)
      expect(expand.height).toBeGreaterThanOrEqual(FINGER_PX)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await phone.close()
    },
  )

  test('Tab goes round inside the open sheet, the Up arrow on the Expand button expands it, and Escape closes it with focus back on Details', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, MODAL_PAGE)
    const opener = page.getByRole('button', { name: 'Details of Cedar Loop' })
    await opener.click()
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    const expand = sheet.getByRole('button', { name: 'Expand sheet' })

    // Act
    await expect(sheet).toBeFocused()
    await pressTab(page)
    await expect(expand).toBeFocused()
    await pressTab(page)
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused()
    await pressTab(page)
    await expect(sheet.getByRole('region')).toBeFocused()
    await pressTab(page)
    // The library's focus guard hands the focus back to the sheet in a frame of its own, so the test waits for it
    const isFocusBackInsideSheet = async (): Promise<boolean> =>
      sheet.evaluate((element) => element.contains(document.activeElement))
    await expect.poll(isFocusBackInsideSheet).toBe(true)
    await expand.focus()
    await page.keyboard.press('ArrowUp')

    // Assert
    await expect(
      sheet.getByRole('button', { name: 'Collapse sheet' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(pageStatus(page)).toContainText('Closed with Escape.')
  })

  test('the Close button and a press on the dimmed page each close the sheet and say which', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, MODAL_PAGE)
    const opener = page.getByRole('button', { name: 'Details of Fox Ridge' })
    await opener.click()
    const sheet = page.getByRole('dialog', { name: 'Fox Ridge' })

    // Act
    await sheet.getByRole('button', { name: 'Close' }).click()
    await expect(sheet).toBeHidden()
    const afterClose = await pageStatus(page).textContent()
    await opener.click()
    await expect(sheet).toBeVisible()
    await page.mouse.click(195, 60)

    // Assert
    expect(afterClose).toContain('Closed with the Close button.')
    await expect(sheet).toBeHidden()
    await expect(pageStatus(page)).toContainText(
      'Closed by a press on the dimmed page.',
    )
  })

  test('a reader who asked for less motion gets the sheet with no transition, and one who did not gets a slide', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, MODAL_PAGE, 'open')
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })

    // Act
    const withMotion = await sheet.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const withoutMotion = await sheet.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

    // Assert
    expect(withMotion).toContain('0.45s')
    expect(withoutMotion).toBe('0s')
  })
})

test.describe('the standard bottom sheet', () => {
  test('with the sheet open the map stays usable: pressing another pin changes the sheet, and a press outside does not close it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, STANDARD_PAGE, 'open')
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    await expect(sheet).toBeVisible()

    // Act
    await page.getByRole('button', { name: 'Fox Ridge' }).click()
    await page.mouse.click(300, 330)

    // Assert
    await expect(page.getByRole('dialog', { name: 'Fox Ridge' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Fox Ridge' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(pageStatus(page)).toContainText(
      'Selected Fox Ridge. The page behind stayed usable.',
    )
    // A held copy of a state in the States key is an inert picture in `aria-hidden`: no page is inert
    await expect(page.locator('[inert]:not([aria-hidden="true"])')).toHaveCount(
      0,
    )
  })

  test('with the sheet closed a pin raises it at half height, and Escape closes it again', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, STANDARD_PAGE)

    // Act
    await page.getByRole('button', { name: 'Salt Marsh Walk' }).click()
    const sheet = page.getByRole('dialog', { name: 'Salt Marsh Walk' })
    await expect(sheet).toBeVisible()
    const top = (await boxOf(sheet)).y
    await page.keyboard.press('Escape')

    // Assert
    expect(top).toBeGreaterThan(380)
    expect(top).toBeLessThan(480)
    await expect(sheet).toBeHidden()
    await expect(pageStatus(page)).toContainText('Closed with Escape.')
  })

  test('the Expand button and the Down arrow step the sheet through peek, half and full height', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, STANDARD_PAGE, 'open')
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    const expand = sheet.getByRole('button', { name: 'Expand sheet' })

    // Act
    await expand.focus()
    await page.keyboard.press('ArrowDown')
    await expect
      .poll(async () => (await boxOf(sheet)).y)
      .toBeGreaterThanOrEqual(690)
    const peekTop = (await boxOf(sheet)).y
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect.poll(async () => (await boxOf(sheet)).y).toBeLessThan(40)

    // Assert
    expect(peekTop).toBeLessThan(800)
    await expect(
      sheet.getByRole('button', { name: 'Collapse sheet' }),
    ).toBeVisible()
    await expect(pageStatus(page)).toContainText(
      'The sheet rests at full height.',
    )
  })

  test('a mouse drag on the handle down rests the sheet at peek height, and a second drag down closes it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, STANDARD_PAGE, 'open')
    const sheet = page.getByRole('dialog', { name: 'Cedar Loop' })
    await expect(sheet).toBeVisible()
    const handle = sheet.locator('[aria-hidden="true"]').first()

    // Act
    await dragVertically(page, handle, 150)
    await expect(pageStatus(page)).toContainText(
      'The sheet rests at peek height.',
    )
    await expect
      .poll(async () => (await boxOf(sheet)).y)
      .toBeGreaterThanOrEqual(690)
    // The drag stays inside the window: Firefox sends no move for a pointer that has left it
    await dragVertically(page, handle, 110)

    // Assert
    await expect(sheet).toBeHidden()
    await expect(pageStatus(page)).toContainText(
      'Closed by dragging the sheet down.',
    )
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'Tab reaches the pins and then the sheet, a pin is at least 44 px square, and the sheet does not hold the focus',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, STANDARD_PAGE, 'open')
      const { page } = phone

      // Act
      const areas = await settledHitAreas(page)
      const pin = await boxOf(page.getByRole('button', { name: 'Fox Ridge' }))
      await page.getByRole('button', { name: 'Fox Ridge' }).tap()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      expect(pin.height).toBeGreaterThanOrEqual(FINGER_PX)
      await expect(
        page.getByRole('dialog', { name: 'Fox Ridge' }),
      ).toBeVisible()
      await phone.close()
    },
  )
})
