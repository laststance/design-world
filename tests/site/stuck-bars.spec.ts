import { expect, test } from '@playwright/test'

import { pressMoveOf, walkFaultsOf } from './stuck-bars.ts'
import type { StuckBar } from './stuck-bars.ts'

/**
 * The bars stuck over a box of their own that the scan of #929 found on other entries' specimens (#959): a Tab, a
 * Shift+Tab, a press or a tap on a control of the stuck bar scrolled the box in Chromium and WebKit, out of the
 * document's 64px scroll padding, and took the page back under the bar. Each box now takes the bar's own inset as its
 * scroll padding on the bar's side (`DESIGN.md`, "A Tab stop lies whole inside the window"). The floating navbar's bars
 * are read in `floating-navbar.spec.ts`.
 */

/** The hide-on-scroll header, which slides away as the page goes down and comes back at the first move up or a focus. */
const HIDE_ON_SCROLL_HEADER: StuckBar = {
  name: 'hide-on-scroll header',
  address: '/specimens/hide-on-scroll-header--almanac',
  bar: 'header.sticky',
  scroller: 'div:has(> header.sticky)',
  keys: ['on', 'back'],
  press: 'input',
}

/** Each bar stuck over a box of its own, at the box's top or its foot, with the control a mouse presses and a finger taps. */
const STUCK_BARS: readonly StuckBar[] = [
  {
    name: 'bulk action bar toolbar',
    address: '/specimens/bulk-action-bar--sticky-header',
    bar: 'main .sticky.top-0',
    scroller: 'main',
    keys: ['on', 'back'],
    press: 'input',
  },
  {
    name: 'bulk action bar header',
    address: '/specimens/bulk-action-bar--sticky-header',
    bar: 'main .sticky.top-14',
    scroller: 'main',
    keys: ['on', 'back'],
    press: 'button',
  },
  {
    name: 'data grid header',
    address: '/specimens/data-grid--editable-records',
    bar: '[role="grid"] .sticky.top-0',
    scroller: '[role="grid"]',
    // The grid is one Tab stop: Shift+Tab from its rows leaves it, so its header is reached by Tab alone
    keys: ['on'],
    press: 'input',
  },
  HIDE_ON_SCROLL_HEADER,
  {
    name: 'scrollspy rail',
    address: '/specimens/scrollspy--states',
    bar: '.doc > .rail',
    scroller: '.doc',
    keys: ['on', 'back'],
    press: null,
  },
  {
    name: 'site header bar',
    address: '/specimens/site-header--states',
    bar: '.page .stick',
    scroller: '.page',
    keys: ['on', 'back'],
    press: 'a',
  },
  {
    name: 'floating toolbar dock',
    address: '/specimens/floating-toolbar--folding-pill',
    bar: '.stage .dock',
    scroller: '.stage',
    keys: ['on', 'back'],
    press: 'button',
  },
  {
    name: 'landing page dock',
    address: '/specimens/landing-page--phone',
    bar: '.phone .dock',
    scroller: '.phone',
    keys: ['on', 'back'],
    press: 'a',
  },
  {
    name: 'billing period bar',
    address: '/specimens/choice-cards--billing-period-bar',
    bar: 'main .sticky.bottom-0',
    scroller: 'main',
    keys: ['on', 'back'],
    // The pay button: a Tab or a press on it moved the plan list 8px in Chromium and WebKit (#1010)
    press: 'button[aria-busy]',
    // The bar sticks over its sheet alone, whose end a laptop's window shows from 272px down
    place: 200,
  },
]

/** The bars a mouse presses and a finger taps: each but the scrollspy's rail, whose links lead to their sections. */
const PRESSED_BARS = STUCK_BARS.flatMap((stuck) =>
  stuck.press === null ? [] : [{ ...stuck, press: stuck.press }],
)

// Each stuck bar, a test of its own, so that the bar that fails names itself and no test runs near its time limit
for (const stuck of STUCK_BARS) {
  // protects=a keyboard reader who has scrolled a page under a stuck bar, at its top or its foot, reaches the bar's controls and still sees the page where they left it (#959); fails_when=a Tab or Shift+Tab into a stuck bar scrolls the box under it (Chromium and WebKit scrolled a stuck bar's control out of the box's 64px scroll padding: the bulk action bar's list went from 600 to 0, the hide-on-scroll page from 313 to 0); no_claim=a stop the bar could cover, which comes in clear of it by its own scroll margin
  test(
    `with the page scrolled under the ${stuck.name}, a Tab or Shift+Tab into the bar's controls leaves the page where it is, at 1280, 768 and 390 px`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const faults: string[] = []

      // Act
      // A laptop's width, a tablet's and a phone's
      for (const width of [1280, 768, 390]) {
        faults.push(...(await walkFaultsOf(page, stuck, width)))
      }

      // Assert
      expect(faults).toEqual([])
    },
  )
}

// protects=a mouse reader who presses a control of a stuck bar over the scrolled page sees the page stay where it was (#959); fails_when=the focus that the press gives the control scrolls the box under the bar; no_claim=what the press does besides
test(
  'with the page scrolled under a stuck bar, a mouse press on a control of the bar leaves the page where it is, at 1280 px',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    const moves: string[] = []

    // Act
    // Each stuck bar that a press holds still
    for (const stuck of PRESSED_BARS) {
      moves.push(
        await pressMoveOf(page, stuck, async (control) => control.click()),
      )
    }

    // Assert
    expect(moves).toEqual([
      'bulk action bar toolbar: 0px',
      'bulk action bar header: 0px',
      'data grid header: 0px',
      'hide-on-scroll header: 0px',
      'site header bar: 0px',
      'floating toolbar dock: 0px',
      'landing page dock: 0px',
      'billing period bar: 0px',
    ])
  },
)

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=a finger that taps a control of a stuck bar over the scrolled page sees the page stay where it was (#959); fails_when=the focus that the tap gives the control scrolls the box under the bar; no_claim=what the tap does besides
  test('with the page scrolled under a stuck bar, a tap on a control of the bar leaves the page where it is, at 390 px', async ({
    page,
  }) => {
    // Arrange
    const moves: string[] = []

    // Act
    // Each stuck bar that a tap holds still
    for (const stuck of PRESSED_BARS) {
      moves.push(
        await pressMoveOf(page, stuck, async (control) => control.tap()),
      )
    }

    // Assert
    expect(moves).toEqual([
      'bulk action bar toolbar: 0px',
      'bulk action bar header: 0px',
      'data grid header: 0px',
      'hide-on-scroll header: 0px',
      'site header bar: 0px',
      'floating toolbar dock: 0px',
      'landing page dock: 0px',
      'billing period bar: 0px',
    ])
  })
})
