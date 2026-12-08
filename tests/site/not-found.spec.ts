import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { SECTIONS } from '../../lib/site.ts'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * The "Page not found" page: what a reader gets for an address the site does not have. A host answers it with the
 * build's `404.html`; the page is a front door (the eyebrow, the headline, a lead), with a search field that opens the
 * site's search dialog and one pill for each live section. Each test names what breaks when the page does.
 */

/** An address that no page of the site has, so that the answer is the host's 404. */
const MISSING_ADDRESS = '/no-such-page'

/**
 * The screens the page is judged on, with the width the search field has on each: a phone, where it fills the column
 * between the page's two sides of 24px; a tablet and a laptop, where it stands 36rem (576px) wide.
 */
const SCREENS = [
  { width: 390, fieldWidthPx: 342 },
  { width: 768, fieldWidthPx: 576 },
  { width: 1280, fieldWidthPx: 576 },
]

/** The most Tab presses the keyboard needs to reach the field: the top bar's controls come first. */
const MOST_TABS_TO_THE_FIELD = 15

/**
 * Presses Tab until the focus is on the search field, as a reader's keyboard goes from the top of the page.
 *
 * @param page - The page that has the focus.
 */
async function tabToTheSearchField(page: Page): Promise<void> {
  // The controls of the top bar stand before the field, so the field is some stops in
  for (let stop = 0; stop < MOST_TABS_TO_THE_FIELD; stop += 1) {
    await pressTab(page)
    const isOnTheField = await page.evaluate(
      () => document.activeElement?.hasAttribute('data-open-search') ?? false,
    )
    // The field has the focus: the keyboard has arrived
    if (isOnTheField) {
      return
    }
  }
}

// Each screen alone, so that a failure names the width it broke at
for (const { width, fieldWidthPx } of SCREENS) {
  test.describe(`${String(width)} px wide`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(`at ${String(width)}px a missing address answers 404, with the title "Page not found - Design World", out of search engines, and shows one headline, the eyebrow 404 and why the address may fail`, async ({
      page,
    }) => {
      // Arrange
      const address = MISSING_ADDRESS

      // Act
      const response = await page.goto(address)

      // Assert
      expect(response?.status()).toBe(404)
      await expect(page).toHaveTitle('Page not found - Design World')
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        /noindex/u,
      )
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(
        page.getByRole('heading', { level: 1, name: 'Page not found' }),
      ).toBeVisible()
      await expect(page.getByText('404', { exact: true })).toBeVisible()
      await expect(
        page.getByText(
          'The address may have changed when a page was renamed or moved. Search for what you were looking for.',
        ),
      ).toBeVisible()
    })

    test(`at ${String(width)}px a press of the mouse on the search field opens the search dialog with the cursor in its field`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const field = page.locator('[data-not-found-page]').getByRole('button', {
        name: 'Search or describe a UI',
      })

      // Act
      await field.click()

      // Assert
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('combobox')).toBeFocused()
    })

    test(`at ${String(width)}px the keyboard reaches the search field by Tab, Enter opens the dialog, Escape closes it and gives the focus back to the field, and Space opens it again`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const field = page.locator('[data-not-found-page]').getByRole('button', {
        name: 'Search or describe a UI',
      })
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })

      // Act
      await tabToTheSearchField(page)

      // Assert
      await expect(field).toBeFocused()

      // Act
      await page.keyboard.press('Enter')

      // Assert
      await expect(dialog).toBeVisible()

      // Act
      await page.keyboard.press('Escape')

      // Assert
      await expect(dialog).toBeHidden()
      await expect(field).toBeFocused()

      // Act
      await page.keyboard.press('Space')

      // Assert
      await expect(dialog).toBeVisible()
    })

    test(`at ${String(width)}px the page has one pill for each live section, under "Start from a section.", in the order of the top bar and as many as the footer's Browse column, each leading to the section; About has no pill, since its pages stand in the footer's About column`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const pills = page
        .getByRole('list', { name: 'Start from a section.' })
        .getByRole('link')
      const browseLinks = page
        .locator('footer .footer-column')
        .filter({ has: page.getByRole('heading', { name: 'Browse' }) })
        .getByRole('link')

      // Act
      const pillLabels = await pills.allInnerTexts()
      const pillAddresses = await pills.evaluateAll((links) =>
        links.map((link) => link.getAttribute('href')),
      )
      const browseLabels = await browseLinks.allInnerTexts()
      const placesInTheBar = pillLabels.map((label) =>
        SECTIONS.findIndex((section) => section.label === label),
      )

      // Assert
      await expect(
        page.getByText('Start from a section.', { exact: true }),
      ).toBeVisible()
      expect(pillLabels).toEqual([
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
      ])
      expect(pillAddresses).toContain('/atlas')
      expect(pillAddresses).not.toContain('/about')
      // Each pill is a section of the site, and they stand in the order the sections have
      expect(placesInTheBar.every((place) => place >= 0)).toBe(true)
      expect(placesInTheBar).toEqual(placesInTheBar.toSorted((a, b) => a - b))
      expect(pillLabels).toEqual(browseLabels)
    })

    test(`at ${String(width)}px every address the page links answers 200, so that no pill, link of the top bar or link of the footer is a dead end`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const hrefs = await page
        .locator('a[href^="/"]')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute('href') ?? ''),
        )
      const addressesThatDoNotAnswer: string[] = []

      // Act
      // Each address is asked for once, since a link to a page the build lacks is a dead end
      for (const address of new Set(hrefs)) {
        const answer = await page.request.get(address)
        // An address that answers with the page is no dead end
        if (answer.status() !== 200) {
          addressesThatDoNotAnswer.push(
            `${address}: ${String(answer.status())}`,
          )
        }
      }

      // Assert
      expect(hrefs.length).toBeGreaterThan(10)
      expect(addressesThatDoNotAnswer).toEqual([])
    })

    test(`at ${String(width)}px the page has no white control, since it has no main action, and no list of areas`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)

      // Act
      const whiteControls = await page
        .locator('a, button, summary, input, select, textarea, [role="button"]')
        .evaluateAll((controls) =>
          controls
            .filter(
              (control) =>
                getComputedStyle(control).backgroundColor ===
                'rgb(255, 255, 255)',
            )
            .map((control) => control.textContent.trim()),
        )

      // Assert
      expect(whiteControls).toEqual([])
      await expect(
        page.getByText('Choose an area to find a pattern.'),
      ).toHaveCount(0)
      await expect(page.getByText('Pattern library')).toHaveCount(0)
    })

    test(`at ${String(width)}px the page passes axe and does not scroll sideways`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)

      // Act
      const results = await axeResultsOf(page)
      const sidewaysOverflowPx = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )

      // Assert
      expect(results.violations).toEqual([])
      expect(sidewaysOverflowPx).toBe(0)
    })

    test(`at ${String(width)}px the search field is a pill on the third surface, ${String(fieldWidthPx)}px wide, and the headline and the field stand in the middle of the window`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const field = page.locator('[data-not-found-page]').getByRole('button', {
        name: 'Search or describe a UI',
      })

      // Act
      const look = await field.evaluate((element) => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        return {
          ground: style.backgroundColor,
          radius: style.borderRadius,
          widthPx: Math.round(box.width),
          offCentrePx: Math.abs(
            box.left + box.width / 2 - document.documentElement.clientWidth / 2,
          ),
        }
      })
      const headingOffCentrePx = await page
        .getByRole('heading', { level: 1 })
        .evaluate((heading) => {
          const box = heading.getBoundingClientRect()
          return Math.abs(
            box.left + box.width / 2 - document.documentElement.clientWidth / 2,
          )
        })

      // Assert
      expect(look.ground).toBe('rgb(34, 34, 34)')
      expect(look.radius).toBe('999px')
      expect(look.widthPx).toBe(fieldWidthPx)
      expect(look.offCentrePx).toBeLessThanOrEqual(1)
      expect(headingOffCentrePx).toBeLessThanOrEqual(1)
    })
  })
}

test.describe('with a mouse and a keyboard, in a laptop window', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    hasTouch: false,
    isMobile: false,
  })

  test('the search field names the key that opens the dialog at its end, ⌘K or Ctrl K', async ({
    page,
  }) => {
    // Arrange
    await page.goto(MISSING_ADDRESS)
    const field = page
      .locator('[data-not-found-page]')
      .getByRole('button', { name: 'Search or describe a UI' })

    // Act
    const hint = (await field.locator('kbd').innerText()).trim()

    // Assert
    await expect(field.locator('kbd')).toBeVisible()
    expect(['⌘K', 'Ctrl K']).toContain(hint)
  })
})

// The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
]) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} a tap on the search field opens the search dialog, and the field names no key, since a finger has none`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(MISSING_ADDRESS)
      const field = page.locator('[data-not-found-page]').getByRole('button', {
        name: 'Search or describe a UI',
      })

      // Act
      await field.tap()

      // Assert
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('combobox')).toBeFocused()
      await dialog.getByRole('button', { name: 'Close' }).tap()
      await expect(dialog).toBeHidden()
      await expect(field.locator('kbd')).toBeHidden()
    })
  })
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  // protects=the pills of the sections fill their rows on a phone, two to a row, so that no pill stands alone in a row
  // of its own; fails_when=the row wraps three, three and one again, as seven pills did, or a pill is too narrow to
  // press; no_claim=the number of sections on a wider window and the words of the pills
  test('the pills stand two to a row at 390px, each as wide as half the column, with none alone', async ({
    page,
  }) => {
    // Arrange
    await page.goto(MISSING_ADDRESS)
    const pills = page
      .getByRole('list', { name: 'Start from a section.' })
      .getByRole('link')

    // Act
    const places = await pills.evaluateAll((links) =>
      links.map((link) => {
        const box = link.getBoundingClientRect()
        return { top: Math.round(box.top), width: Math.round(box.width) }
      }),
    )
    const pillsInRow = new Map<number, number>()
    // Each pill counts toward the row it stands in
    for (const { top } of places) {
      pillsInRow.set(top, (pillsInRow.get(top) ?? 0) + 1)
    }

    // Assert
    expect([...pillsInRow.values()]).toEqual([2, 2, 2])
    expect(places.map(({ width }) => width)).toEqual([
      165, 165, 165, 165, 165, 165,
    ])
  })
})
