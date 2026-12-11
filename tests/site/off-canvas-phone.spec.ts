import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the four visual reviews of batch 10 (#133) measured on the phone variant of Off canvas (L9 of #199): it
 * started with the panel open, so the first screen of its stage was a dimmed page with the panel over it and the Menu
 * button was out of reach until Close. It starts closed now, as the action sheet and the modal bottom sheet do (V18 of
 * #143), and the open panel stays one press away: each test takes the measure the review took, or holds a promise the
 * panel made before and still has to keep.
 */

/** The page of the phone variant, which the tests open on its own. */
const PHONE_PAGE = '/specimens/off-canvas--phone'

/** The same page, asked for the state the panel starts in when it is open. */
const PHONE_PAGE_OPEN = `${PHONE_PAGE}?state=open`

/** The length of a slide in the page's script, in ms: the timer that ends `opening` and `closing`. */
const SLIDE_MS = 250

/** How long the held timer of the closing test is, in ms: far longer than the test, so that the phase stays. */
const HELD_MS = 600_000

/** How many presses of Tab the trap tests make: more than the controls of the panel, so that the wrap shows. */
const TAB_PRESSES = 7

/**
 * Opens a page of the phone variant and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The address to open.
 */
async function openPhone(page: Page, address = PHONE_PAGE): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('[data-off-canvas-state]')).toBeVisible()
}

/**
 * Finds the state name that the status line shows, as its `data-off-canvas-state` key.
 *
 * @param page - The page.
 * @returns The status line's element.
 */
function stateLine(page: Page): Locator {
  return page.locator('[data-off-canvas-state]')
}

/**
 * Finds the Menu button of the made-up app's top bar.
 *
 * @param page - The page.
 * @returns The button, which names the panel it controls.
 */
function menuButton(page: Page): Locator {
  return page.locator('button[aria-controls="off-canvas-panel"]')
}

/**
 * Finds the scrim that dims the page while the panel is in.
 *
 * @param page - The page.
 * @returns The scrim, a button that is a picture for the pointer only.
 */
function scrim(page: Page): Locator {
  return page.locator('button[aria-hidden="true"][data-phase]')
}

/**
 * Finds the panel of the narrow window.
 *
 * @param page - The page.
 * @returns The panel, a dialog while it is open.
 */
function panel(page: Page): Locator {
  return page.locator('#off-canvas-panel')
}

/**
 * Tells whether the element with the focus is inside the panel.
 *
 * @param page - The page.
 * @returns Whether the focus is in the panel.
 */
async function isFocusInPanel(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    Boolean(document.activeElement?.closest('#off-canvas-panel')),
  )
}

test.describe('on a phone with a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // protects=a reader who opens the phone variant meets the page with its Menu button, not a scrim; fails_when=the variant
  // starts open (the review's finding: `stillState` was `open`, and the panel and the scrim filled the first screen);
  // no_claim=the look of the page (the stills record it)
  test('the phone variant opens on the page with its Menu button in reach and nothing dimmed', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)

    // Act
    const scrimLook = await scrim(page).evaluate((element) => ({
      opacity: getComputedStyle(element).opacity,
      pointerEvents: getComputedStyle(element).pointerEvents,
      phase: element.getAttribute('data-phase'),
    }))
    const menuReach = await menuButton(page).evaluate((button) => {
      const box = button.getBoundingClientRect()
      return {
        bottom: box.bottom,
        windowHeight: window.innerHeight,
        // The element a finger lands on at the centre of the Menu button
        isHitAtCentre:
          document
            .elementFromPoint(
              box.left + box.width / 2,
              box.top + box.height / 2,
            )
            ?.closest('button') === button,
      }
    })
    const isCardHit = await page
      .getByText('Bed 1: beans, sown last week')
      .evaluate((card) => {
        const box = card.getBoundingClientRect()
        // The element a finger lands on inside the first card of the page
        return document.elementFromPoint(box.left + 20, box.top + 10) === card
      })

    // Assert
    await expect(stateLine(page)).toHaveText('Closed')
    await expect(menuButton(page)).toBeVisible()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(scrimLook).toEqual({
      opacity: '0',
      pointerEvents: 'none',
      phase: 'closed',
    })
    expect(menuReach.bottom).toBeLessThan(menuReach.windowHeight)
    expect(menuReach.isHitAtCentre).toBe(true)
    expect(isCardHit).toBe(true)
  })

  // protects=a reader who taps Menu gets the panel, with focus on Close and the page behind out of reach; fails_when=the
  // panel does not open, focus stays on Menu, or the page behind it stays reachable; no_claim=the slide's look
  test('a tap on Menu opens the panel and puts focus on Close', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)

    // Act
    await menuButton(page).tap()

    // Assert
    await expect(stateLine(page)).toHaveText('Open')
    await expect(panel(page)).toBeVisible()
    await expect(
      panel(page).getByRole('button', { name: 'Close' }),
    ).toBeFocused()
    await expect(scrim(page)).toHaveCSS('opacity', '1')
    expect(
      await menuButton(page).evaluate(
        (button) => button.closest('[inert]') !== null,
      ),
    ).toBe(true)
  })

  // protects=a keyboard reader inside the open panel stays inside it however many times Tab or Shift+Tab is pressed; fails_when=
  // Tab leaves the panel for the page behind it; no_claim=the order of the panel's controls
  test('Tab and Shift+Tab keep the focus inside the open panel', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    await menuButton(page).tap()
    await expect(stateLine(page)).toHaveText('Open')
    const insideAfterTab: boolean[] = []
    const insideAfterShiftTab: boolean[] = []

    // Act
    // Seven presses forward go round a panel of five controls, and seven back go round it again
    for (let press = 0; press < TAB_PRESSES; press += 1) {
      await pressTab(page)
      insideAfterTab.push(await isFocusInPanel(page))
    }
    // Press Tab as often as the panel and the page hold stops, and note where the focus is each time
    for (let press = 0; press < TAB_PRESSES; press += 1) {
      await pressTab(page, 'back')
      insideAfterShiftTab.push(await isFocusInPanel(page))
    }

    // Assert
    expect(insideAfterTab).toEqual(Array<boolean>(TAB_PRESSES).fill(true))
    expect(insideAfterShiftTab).toEqual(Array<boolean>(TAB_PRESSES).fill(true))
  })

  // protects=Escape shuts the open panel and gives focus back to Menu; fails_when=Escape does nothing or focus lands on the
  // page's body; no_claim=none
  test('Escape shuts the open panel and returns the focus to Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    await menuButton(page).tap()
    await expect(stateLine(page)).toHaveText('Open')

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // protects=a tap on the dimmed page shuts the open panel and gives focus back to Menu; fails_when=the scrim takes no
  // press, or focus is lost; no_claim=none
  test('a tap on the scrim shuts the open panel and returns the focus to Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    await menuButton(page).tap()
    await expect(stateLine(page)).toHaveText('Open')
    const scrimBox = (await scrim(page).boundingBox()) ?? {
      width: 0,
      height: 0,
    }

    // Act
    // The right edge of the scrim, which the 256 px panel leaves free
    await scrim(page).tap({
      position: { x: scrimBox.width - 20, y: scrimBox.height / 2 },
    })

    // Assert
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
  })

  // protects=the Close button shuts the open panel and gives focus back to Menu; fails_when=Close does nothing or focus is
  // lost; no_claim=none
  test('a tap on Close shuts the open panel and returns the focus to Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    await menuButton(page).tap()
    await expect(stateLine(page)).toHaveText('Open')

    // Act
    await panel(page).getByRole('button', { name: 'Close' }).tap()

    // Assert
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
  })

  // protects=a reader who asks for the open state by its address gets the panel open at once; fails_when=`?state=open` is
  // ignored now that the variant starts closed; no_claim=none
  test('the address ?state=open starts the panel open, and Close from there returns the focus to Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page, PHONE_PAGE_OPEN)

    // Act
    const stateAtArrival = await stateLine(page).textContent()
    await panel(page).getByRole('button', { name: 'Close' }).tap()

    // Assert
    expect(stateAtArrival).toBe('Open')
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
  })

  // protects=the panel keeps its accessibility in each state a reader sees: closed on arrival and open; fails_when=axe finds a
  // violation in the closed page or in the open panel; no_claim=anything axe does not check (the order of the focus)
  test('the closed page and the open panel have no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)

    // Act
    const closed = await axeResultsOf(page)
    await menuButton(page).tap()
    await expect(stateLine(page)).toHaveText('Open')
    const open = await axeResultsOf(page)

    // Assert
    expect(closed.violations).toEqual([])
    expect(open.violations).toEqual([])
  })

  // protects=the panel on its way out has no accessibility violation; fails_when=axe finds one while the closing phase
  // holds; no_claim=the slide itself (the timer that ends it is held for the scan, as the test's own setup says)
  test('the panel on its way out has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    // The slide's timer is held, so that the closing phase is still there when axe has waited for the animations to end
    await page.addInitScript(
      ({ slideMs, heldMs }) => {
        const nativeSetTimeout = window.setTimeout.bind(window)
        Object.defineProperty(window, 'setTimeout', {
          configurable: true,
          value: (
            handler: TimerHandler,
            delay?: number,
            ...args: unknown[]
          ): number =>
            nativeSetTimeout(
              handler,
              delay === slideMs ? heldMs : delay,
              ...args,
            ),
        })
      },
      { slideMs: SLIDE_MS, heldMs: HELD_MS },
    )
    await openPhone(page, PHONE_PAGE_OPEN)
    await panel(page).getByRole('button', { name: 'Close' }).tap()
    await expect(stateLine(page)).toHaveText('Closing')

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
})

test.describe('on a phone with the system asking for less motion', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  })

  // protects=a reader who asked for less motion sees no slide and no fade when the panel opens and shuts; fails_when=a transition
  // or an animation runs on the panel or the scrim under `reduce`; no_claim=that the setting reaches the page (the browser holds it)
  test('no transition runs on the panel or the scrim when Menu opens it and Close shuts it', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    const running: number[] = []
    const durations: string[] = []

    // Act
    await menuButton(page).tap()
    running.push(await page.evaluate(() => document.getAnimations().length))
    durations.push(
      await panel(page).evaluate(
        (element) => getComputedStyle(element).transitionDuration,
      ),
      await scrim(page).evaluate(
        (element) => getComputedStyle(element).transitionDuration,
      ),
    )
    await panel(page).getByRole('button', { name: 'Close' }).tap()
    running.push(await page.evaluate(() => document.getAnimations().length))

    // Assert
    expect(running).toEqual([0, 0])
    expect(durations).toEqual(['0s', '0s'])
    await expect(stateLine(page)).toHaveText('Focus returned')
  })
})

test.describe('on a laptop with a mouse and a keyboard', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  // protects=a reader with a mouse opens the panel with a click, and shuts it with a click on the scrim, with focus back on
  // Menu; fails_when=either click does nothing or focus is lost; no_claim=none
  test('a click on Menu opens the panel and a click on the scrim shuts it with the focus back on Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)

    // Act
    await menuButton(page).click()
    await expect(stateLine(page)).toHaveText('Open')
    const scrimBox = (await scrim(page).boundingBox()) ?? {
      width: 0,
      height: 0,
    }
    await scrim(page).click({
      position: { x: scrimBox.width - 20, y: scrimBox.height / 2 },
    })

    // Assert
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
  })

  // protects=a keyboard reader reaches Menu by Tab, opens the panel with Enter, and Escape gives the focus back to Menu;
  // fails_when=Menu is not a Tab stop, Enter does not open it or Escape loses the focus; no_claim=none
  test('Tab reaches Menu, Enter opens the panel on Close, and Escape returns the focus to Menu', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    await menuButton(page).focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(stateLine(page)).toHaveText('Open')
    const focusWasOnClose = await page.evaluate(
      () => document.activeElement?.textContent === 'Close',
    )
    await page.keyboard.press('Escape')

    // Assert
    expect(focusWasOnClose).toBe(true)
    await expect(stateLine(page)).toHaveText('Focus returned')
    await expect(menuButton(page)).toBeFocused()
  })

  // protects=a keyboard reader who tabs through the closed page never lands in the panel, which is out of the Tab order;
  // fails_when=the closed panel's controls are stops of the page; no_claim=the order of the page's own stops
  test('Tab through the closed page never lands inside the panel', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)
    const insideAfterTab: boolean[] = []

    // Act
    for (let press = 0; press < TAB_PRESSES; press += 1) {
      await pressTab(page)
      insideAfterTab.push(await isFocusInPanel(page))
    }

    // Assert
    expect(insideAfterTab).toEqual(Array<boolean>(TAB_PRESSES).fill(false))
  })

  // protects=a mouse reader who opens and shuts the panel sees it in each state axe checks; fails_when=axe finds a violation
  // in the closed page or the open panel on a laptop window; no_claim=none
  test('the closed page and the open panel have no accessibility violation in a laptop window', async ({
    page,
  }) => {
    // Arrange
    await openPhone(page)

    // Act
    const closed = await axeResultsOf(page)
    await menuButton(page).click()
    await expect(stateLine(page)).toHaveText('Open')
    const open = await axeResultsOf(page)

    // Assert
    expect(closed.violations).toEqual([])
    expect(open.violations).toEqual([])
  })

  // protects=in the entry's stage an Escape inside the open panel shuts the panel and hands the focus to Menu, and only a
  // second Escape leaves the specimen (#667, pr608-dr-102); fails_when=the first Escape also leaves the specimen and puts
  // the focus on "Operate the specimen"; no_claim=the stage's own ways of leaving (the strip, Shift and Tab)
  test("in the entry's stage one Escape shuts the open panel with the focus on Menu, and a second leaves the specimen", async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/devices/off-canvas?variant=off-canvas--phone')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-phase', 'ready', {
      timeout: 15_000,
    })
    await page.getByRole('button', { name: 'Operate the specimen' }).click()
    await expect(view).toHaveAttribute('data-entered', '')
    const frame = page.frameLocator('iframe.stage-frame')
    await frame.getByRole('button', { name: 'Menu' }).click()
    await expect(frame.locator('[data-off-canvas-state]')).toHaveText('Open')

    // Act
    await page.keyboard.press('Escape')
    await expect(frame.locator('[data-off-canvas-state]')).toHaveText(
      'Focus returned',
    )
    const enteredAfterFirst = await view.getAttribute('data-entered')
    const menuFocused = await frame
      .getByRole('button', { name: 'Menu' })
      .evaluate((button) => document.activeElement === button)
    await page.keyboard.press('Escape')

    // Assert
    expect(enteredAfterFirst).toBe('')
    expect(menuFocused).toBe(true)
    await expect(view).not.toHaveAttribute('data-entered')
    await expect(
      page.getByRole('button', { name: 'Operate the specimen' }),
    ).toBeFocused()
  })
})
