import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'
import { pressTab } from './tab-key.ts'

/**
 * The hamburger menu's live Menu, where version 1's round of the four reviews found it breaking three of the checks its
 * entry page states (#931, `v1-dr-15`): Enter did not open it, and neither Escape nor a press outside closed it. The
 * Menu is a button that opens its drawer as a popover, so the browser gives it every key and press the checks name.
 */

/** The page of the hamburger menu's specimen. */
const HAMBURGER_PAGE = '/specimens/hamburger-menu--states'

/**
 * Finds the live Menu of the Closed frame and the drawer it opens.
 *
 * @param page - The specimen page.
 * @returns The Menu button and its drawer.
 */
function liveMenu(page: Page): {
  readonly menu: Locator
  readonly drawer: Locator
} {
  return {
    menu: page
      .locator('.fr.live')
      .getByRole('button', { name: 'Menu', exact: true }),
    drawer: page.locator('#hb-drawer'),
  }
}

/**
 * Reads where the open drawer stands in its frame: how far its left edge stands from the frame's, its top from the
 * bar's foot, and its foot from the frame's, in whole pixels: the Open picture draws its drawer 1px from each.
 *
 * @param page - The specimen page.
 * @returns The three distances.
 */
async function drawerPlace(
  page: Page,
): Promise<{ left: number; top: number; bottom: number }> {
  return page.evaluate(() => {
    const boxOf = (selector: string): DOMRect =>
      document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect()
    const drawer = boxOf('#hb-drawer')
    const frame = boxOf('.fr.live')
    const bar = boxOf('.fr.live > .bar')
    return {
      left: Math.round(drawer.left - frame.left),
      top: Math.round(drawer.top - bar.bottom),
      bottom: Math.round(frame.bottom - drawer.bottom),
    }
  })
}

/**
 * Says whether the drawer is open, once the page has drawn a frame since the last key or press.
 *
 * @param drawer - The drawer.
 * @returns `'open'` or `'closed'`.
 */
async function drawerState(drawer: Locator): Promise<'open' | 'closed'> {
  const isOpen = await drawer.evaluate(
    async (element) =>
      new Promise<boolean>((resolve) => {
        requestAnimationFrame(() => {
          resolve(element.matches(':popover-open'))
        })
      }),
  )
  return isOpen ? 'open' : 'closed'
}

// protects=a keyboard reader opens and closes the hamburger menu as its entry page's checks say: Enter and Space open and close it, Escape closes it with the focus back on Menu (#931, v1-dr-15); fails_when=Menu is a hidden check box again (Space alone toggles it, Enter does nothing) or the drawer no longer closes on Escape; no_claim=the drawer's look, which the stills hold
test(
  "the hamburger menu's live Menu opens and closes on Enter and on Space, and Escape closes it with the focus back on Menu",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, HAMBURGER_PAGE)
    const { menu, drawer } = liveMenu(page)
    await menu.focus()
    const states: string[] = []

    // Act
    // Each key twice: the first opens the drawer, the second closes it
    for (const key of ['Enter', 'Enter', 'Space', 'Space']) {
      await page.keyboard.press(key)
      states.push(`${key}: ${await drawerState(drawer)}`)
    }
    await page.keyboard.press('Enter')
    await pressTab(page)
    await expect(drawer.getByRole('link', { name: 'Projects' })).toBeFocused()
    await page.keyboard.press('Escape')
    states.push(`Escape from Projects: ${await drawerState(drawer)}`)

    // Assert
    expect(states).toEqual([
      'Enter: open',
      'Enter: closed',
      'Space: open',
      'Space: closed',
      'Escape from Projects: closed',
    ])
    await expect(menu).toBeFocused()
  },
)

// protects=a mouse reader opens the hamburger menu's drawer where its Open picture draws it, and closes it by a press outside or on Menu again (#931, v1-dr-15); fails_when=a press outside leaves the drawer open, or the drawer stands anywhere but under the bar along the frame's left side down to its foot; no_claim=the drawer's colours, which the stills hold
test(
  "a press on the hamburger menu's Menu opens the drawer under the bar inside its frame, and a press outside it or on Menu again closes it",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, HAMBURGER_PAGE)
    const { menu, drawer } = liveMenu(page)
    const states: string[] = []

    // Act
    await menu.click()
    states.push(`Menu: ${await drawerState(drawer)}`)
    const place = await drawerPlace(page)
    await page.getByRole('heading', { name: 'Hamburger menu' }).click()
    states.push(`outside: ${await drawerState(drawer)}`)
    await menu.click()
    await menu.click()
    states.push(`Menu twice: ${await drawerState(drawer)}`)

    // Assert
    expect(states).toEqual([
      'Menu: open',
      'outside: closed',
      'Menu twice: closed',
    ])
    expect(place).toEqual({ left: 1, top: 1, bottom: 1 })
  },
)

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=a finger opens the hamburger menu's drawer with a tap on Menu, and closes it with a tap outside or on Menu again, as the entry page's checks say (#931, v1-dr-15: in WebKit at 390px a tap outside left it open); fails_when=a tap outside or a second tap on Menu leaves the drawer open; no_claim=the keys, which the test above holds
  test("a tap on the hamburger menu's Menu opens the drawer, and a tap outside it or on Menu again closes it", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, HAMBURGER_PAGE)
    const { menu, drawer } = liveMenu(page)
    const states: string[] = []

    // Act
    await menu.tap()
    states.push(`Menu: ${await drawerState(drawer)}`)
    await page.getByRole('heading', { name: 'Hamburger menu' }).tap()
    states.push(`outside: ${await drawerState(drawer)}`)
    await menu.tap()
    await menu.tap()
    states.push(`Menu twice: ${await drawerState(drawer)}`)

    // Assert
    expect(states).toEqual([
      'Menu: open',
      'outside: closed',
      'Menu twice: closed',
    ])
  })
})
