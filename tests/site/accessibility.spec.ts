import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { axeResultsOf } from './axe-results.ts'
import { withOpenStates } from './built-pages.ts'
import { recordedVariants } from './recorded-variants.ts'

/** The folder of the specimens' sources. */
const SPECIMENS_FOLDER = new URL('../../specimens/', import.meta.url).pathname

/**
 * Makes a page that plays an iPhone or an iPad report the platform that device reports.
 *
 * Playwright's iPhone and iPad take the device's user agent and keep the machine's `navigator.platform`, which is
 * `Linux x86_64` on CI. Base UI reads that platform to know it may be on VoiceOver, and only then gives its focus guards a
 * `button` role and the name the site's patch adds; on Linux they stay `aria-hidden` and focusable, which axe reports
 * (`aria-hidden-focus`) on an open menu in the iPad's tall window, where its test for an open modal finds none. A real
 * iPhone says `iPhone` and a real iPad `iPad` (`MacIntel` since iPadOS 13, with touch points), so this is the device's
 * own answer and no change to the page.
 *
 * @param page - The page, before its first address is opened.
 */
async function reportTheDevicesOwnPlatform(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const device = /iPad|iPhone/u.exec(navigator.userAgent)?.[0]
    // A browser that does not play an Apple device keeps the platform it has
    if (device !== undefined) {
      Object.defineProperty(Navigator.prototype, 'platform', {
        configurable: true,
        get: () => device,
      })
    }
  })
}

test('the home page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Components index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Decisions index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Variants index has no accessibility violations that axe finds, plain and with a filter chosen', async ({
  page,
}) => {
  // Arrange
  const violations: unknown[] = []

  // Act
  // The plain page, then the page with a filter chosen, which shows the pressed toggle and the "Clear filters" pill
  for (const address of [
    '/variants',
    '/variants?origin=original&area=layout',
  ]) {
    await page.goto(address)
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
    await waitForArrivalToEnd(page)
    violations.push(...(await axeResultsOf(page)).violations)
  }

  // Assert
  expect(violations).toEqual([])
})

test('the A to Z index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/a-z')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Atlas index with its "Browse all entries" link has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas')
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Galleries page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Data tables pick page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries/picks/data-tables')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page with the menu open has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page with the accessibility tree on the stage has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const treeButton = page.getByRole('button', { name: 'Accessibility tree' })
  await treeButton.click()
  await expect(treeButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Accessibility tree of Overlay')).toBeVisible()
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Principles page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/about')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the For agents page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/agents')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Changelog page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Changelog page with its filter in use has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  await page.getByRole('button', { name: 'Components', exact: true }).click()
  await page.getByLabel('Name').fill('dra')
  await expect(page.locator('[data-changelog-status]')).toHaveText(
    'Showing 1 name in 1 version.',
  )
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

// The index of the exhibitions and each exhibition, in a laptop window and in a phone's, with every piece running
for (const [name, address] of [
  ['the Exhibitions index', '/exhibitions'],
  ['the Liquid Glass exhibition', '/exhibitions/liquid-glass-layer-by-layer'],
  ['the Easing exhibition', '/exhibitions/easing-twelve-curves'],
  ['the Five ways to wait exhibition', '/exhibitions/five-ways-to-wait'],
] as const) {
  // Each window's width is a test of its own
  for (const width of [1280, 390]) {
    test(`${name} has no accessibility violations that axe finds in a window ${String(width)} px wide`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await page.goto(address)
      // Every piece of an exhibition runs once its island has hydrated and the piece's script has loaded, and axe has to
      // read the running pieces
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
      await expect(
        page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
      ).toHaveCount(0)
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      await waitForArrivalToEnd(page)

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  }
}

test('the systems’ index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await waitForArrivalToEnd(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

// Every system's page, in a laptop window and in a phone's, where the floating navigation scrolls inside itself
for (const slug of [
  'airbnb',
  'apple-hig',
  'astryx',
  'atlassian-design-system',
  'bootstrap',
  'liquid-glass',
  'material-design',
  'primer',
]) {
  // Each of the two windows
  for (const size of [
    { name: 'a laptop window', width: 1280, height: 720 },
    { name: 'a phone window', width: 390, height: 844 },
  ]) {
    test(`the page of the system ${slug} in ${size.name} has no accessibility violations that axe finds`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: size.width, height: size.height })
      await page.goto(`/systems/${slug}`)
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      await waitForArrivalToEnd(page)

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  }
}

// Every variant that has a file, at the address it arrives at, and again at the `?state=open` address of a variant that
// arrives at rest but has an open state that a reader's presses make (`withOpenStates`)
for (const address of withOpenStates(
  recordedVariants().map(({ id }) => `/specimens/${id}`),
)) {
  test(`the specimen page of ${address.replace('/specimens/', '')} has no accessibility violations that axe finds`, async ({
    page,
  }) => {
    // Arrange
    await reportTheDevicesOwnPlatform(page)
    await page.goto(address)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
}

/**
 * The variants whose specimen holds a popup of Base UI (a menu, a dialog, a popover, a select, a combobox, a drawer and the
 * like), read from the files of their folder: the focus guards of these popups are what the iPad's window shows to axe.
 *
 * @returns The variants' ids.
 */
function variantsWithABaseUiPopup(): string[] {
  const popup =
    /@base-ui\/react\/(?:menu|context-menu|menubar|select|popover|dialog|alert-dialog|navigation-menu|preview-card|combobox|autocomplete|drawer|tooltip|toast)\b/u
  return recordedVariants()
    .filter(({ specimen }) => {
      const folder = dirname(join(SPECIMENS_FOLDER, specimen))
      // Each source file of the specimen's folder, a React file or a static page
      return readdirSync(folder)
        .filter((name) => name.endsWith('.tsx') || name.endsWith('.ts'))
        .some((name) => popup.test(readFileSync(join(folder, name), 'utf8')))
    })
    .map(({ id }) => id)
}

// The iPhone and the iPad take the device's own platform above, which gives Base UI's focus guards the role and the name
// of VoiceOver's; a desktop project keeps the machine's platform, which leaves them `aria-hidden` and focusable. In the
// iPad's tall window axe finds no open modal to excuse them (`aria-hidden-focus`, `focusable-not-tabbable`), so the
// pages with a popup of Base UI are read again in that window with the platform the machine has
for (const specimenId of variantsWithABaseUiPopup()) {
  test(
    `the specimen page of ${specimenId} has no accessibility violations that axe finds in the iPad's window with the machine's own platform`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 834, height: 1194 })
      await page.goto(`/specimens/${specimenId}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    },
  )
}
