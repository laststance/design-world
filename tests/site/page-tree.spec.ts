import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { builtAddresses } from './built-pages.ts'
import { hitAreaOf } from './hit-area.ts'
import { PAGE_TREE_SELECTOR } from './page-tree.ts'

/** The first level of the tree is the Atlas; its areas are the groups inside it. */
const ATLAS = 'Atlas'

/**
 * Reads the page tree's own HTML out of a built page: the first `<aside>` of the page, which is Blume's navigation panel
 * (the contents column's `<aside>` follows it).
 *
 * @param address - A page's address.
 * @returns The panel's markup.
 */
function treeOfBuiltPage(address: string): string {
  const folder = address === '/' ? '' : address
  const folderFile = new URL(`../../dist${folder}/index.html`, import.meta.url)
  // A page is the index of its folder, or a file of its name (the 404)
  const html = readFileSync(
    existsSync(folderFile)
      ? folderFile
      : new URL(`../../dist${folder}.html`, import.meta.url),
    'utf8',
  )
  const start = html.indexOf('<aside')
  return html.slice(start, html.indexOf('</aside>', start))
}

/**
 * Finds the copy of the page tree that the window shows. The page carries two, one for the menu below 64rem and one for
 * the sidebar from it, and the style sheet hides the one that does not belong.
 *
 * @param page - The browser's page.
 * @returns A locator for the tree's visible copy.
 */
function visibleTreeOf(page: Page): Locator {
  return page.locator(
    `${PAGE_TREE_SELECTOR} [data-blume-nav-tree] > div:visible`,
  )
}

/**
 * Finds the group of the page tree that a label names: its `<details>`, whose summary is the label and a chevron.
 *
 * @param page - The browser's page.
 * @param label - The group's label.
 * @returns A locator for the group in the tree's visible copy.
 */
function groupLabelled(page: Page, label: string): Locator {
  return visibleTreeOf(page)
    .locator('details')
    .filter({
      has: page
        .locator('> summary')
        .filter({ hasText: new RegExp(`^\\s*${label}\\s*$`, 'u') }),
    })
}

/**
 * Lists the labels of the tree's summaries that are open: the groups holding the page on screen.
 *
 * @param page - The browser's page, on a page of the site.
 * @returns The open groups' labels, outermost first.
 */
async function openGroupsOf(page: Page): Promise<string[]> {
  return visibleTreeOf(page)
    .locator('details[open] > summary')
    .evaluateAll((summaries) =>
      summaries.map((summary) => summary.textContent.trim()),
    )
}

// A card: protects = a page carries the rows of its own area and no other, whatever the catalog's size; fails_when = a
// page renders a group in full (Blume keeps rendered groups in one cache for the build, so a page of `pages/` that
// named no fragment base once put the whole tree of 788 links into 34 pages); no_claim = how a closed group's rows are
// fetched (the next tests open one in a browser).
test('no page carries the rows of an area it is not in: an entry link of the tree belongs to the page’s own area, and a page outside the Atlas has none', () => {
  // Arrange
  const pages = builtAddresses('.html').filter(
    (address) =>
      !address.startsWith('/specimens/') && !address.startsWith('/blume-nav/'),
  )

  // Act
  const strangers: string[] = []
  // Each page of the build
  for (const address of pages) {
    const ownArea = /^\/atlas\/([^/]+)/u.exec(address)?.[1]
    const entryLinks = [
      ...treeOfBuiltPage(address).matchAll(
        /href="\/atlas\/([^/"]+)\/[^/"]+"/gu,
      ),
    ]
    // An entry link of another area is a row that the page does not need
    for (const [link, area] of entryLinks) {
      // A link to another area's entry is a row the page does not need
      if (area !== ownArea) {
        strangers.push(`${address}: ${link}`)
      }
    }
  }

  // Assert
  // A scan that read no page would pass on nothing
  expect(pages.length).toBeGreaterThan(300)
  expect(strangers).toEqual([])
})

test('every closed group of the tree has its rows in a fragment that the build wrote, which opening the group fetches', () => {
  // Arrange
  const tree = treeOfBuiltPage('/atlas/layout/flexbox-layout')

  // Act
  // The page carries the tree twice, once for the menu and once for the sidebar: each fragment is named by both
  const fragments = [
    ...new Set(
      [...tree.matchAll(/data-nav-src="(?<path>\/blume-nav\/[^"]+)"/gu)].map(
        (match) => match.groups?.path ?? '',
      ),
    ),
  ]
  const fragmentFiles = fragments.map((path) =>
    readFileSync(
      new URL(`../../dist${path}/index.html`, import.meta.url),
      'utf8',
    ),
  )

  // Assert
  // Every group but the Atlas and Layout, which the page is in, is closed: 12 of the 14 areas, Decisions, Exhibitions,
  // Galleries and Systems
  expect(fragments).toHaveLength(16)
  expect(fragmentFiles.every((file) => file.includes('<a '))).toBe(true)
})

test(
  'the page tree’s areas stand in the order of AREA_IDS, the order of the Atlas index’s rows, in the sidebar',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas')
    // The Atlas index names each area once, in a tile, in the order of the areas
    const rowsOfTheAtlasIndex = await page
      .locator('#blume-content a.atlas-tile-link')
      .allInnerTexts()
    await page.goto('/atlas/layout/flexbox-layout')

    // Act
    const areasOfTheTree = await visibleTreeOf(page)
      .locator('details > div > ul > li > details > summary')
      .evaluateAll((summaries) =>
        summaries.map((summary) => summary.textContent.trim()),
      )

    // Assert
    // The order of the fourteen areas, as every list of them has it; an area with no entry has no row
    const orderOfTheAreas = [
      'Components',
      'Patterns',
      'Interactions',
      'Layout',
      'Typography',
      'Colour',
      'Motion',
      'Effects',
      'Styles',
      'Pages',
      'UX',
      'Accessibility',
      'Devices',
      'Systems',
    ]
    const positions = areasOfTheTree.map((area) =>
      orderOfTheAreas.indexOf(area),
    )
    expect(positions).not.toContain(-1)
    expect(positions).toEqual(
      positions.toSorted((first, second) => first - second),
    )
    // The Atlas index lists the same areas in the same order
    expect(areasOfTheTree).toEqual(rowsOfTheAtlasIndex)
    expect(areasOfTheTree.slice(0, 4)).toEqual([
      'Components',
      'Patterns',
      'Interactions',
      'Layout',
    ])
  },
)

test(
  'the Atlas is open on every page and an area is open only where the page is in it: on an entry of Layout the Atlas and Layout are open, on the licence page the Atlas alone',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/atlas/layout/flexbox-layout')
    const openOnAnEntry = await openGroupsOf(page)
    await page.goto('/licence')
    const openOnTheLicencePage = await openGroupsOf(page)

    // Assert
    expect(openOnAnEntry).toEqual([ATLAS, 'Layout'])
    expect(openOnTheLicencePage).toEqual([ATLAS])
  },
)

test(
  'a press on an area’s row opens it and loads its rows, with the area’s own page first, and a second press closes it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/layout/flexbox-layout')
    const patterns = groupLabelled(page, 'Patterns')
    const row = patterns.locator('> summary')
    await expect(patterns).not.toHaveAttribute('open', '')

    // Act
    await row.click()

    // Assert
    await expect(patterns).toHaveAttribute('open', '')
    // The area's own page is the first row; the others come from the group's fragment
    await expect(patterns.getByRole('link').first()).toHaveText('Overview')
    await expect(patterns.getByRole('link').first()).toHaveAttribute(
      'href',
      '/atlas/patterns',
    )
    await expect(
      patterns.locator('a[href^="/atlas/patterns/"]').first(),
    ).toBeVisible()
    await row.click()
    await expect(patterns).not.toHaveAttribute('open', '')
    // The reader stayed on the page: a press on the row opens and closes, and goes nowhere
    await expect(page).toHaveURL('/atlas/layout/flexbox-layout')
  },
)

test(
  'Enter opens a focused summary and Space closes it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/layout/flexbox-layout')
    const typography = groupLabelled(page, 'Typography')
    await typography.locator('> summary').focus()

    // Act
    await page.keyboard.press('Enter')
    const openAfterEnter = await typography.evaluate(
      (details: HTMLDetailsElement) => details.open,
    )
    await page.keyboard.press('Space')

    // Assert
    expect(openAfterEnter).toBe(true)
    await expect(typography).not.toHaveAttribute('open', '')
    await expect(page).toHaveURL('/atlas/layout/flexbox-layout')
  },
)

// A card: protects = a group is one control, and axe finds no control inside a control (`nested-interactive`, which a link
// inside the summary made on every page); fails_when = a link stands inside a summary again; no_claim = axe's other rules.
test('a group’s summary holds no link, and the page’s axe run, with an area opened and the menu closed, finds nothing', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/licence')
  await groupLabelled(page, 'Patterns').locator('> summary').click()
  await expect(
    groupLabelled(page, 'Patterns')
      .locator('a[href^="/atlas/patterns/"]')
      .first(),
  ).toBeVisible()

  // Act
  const linksInSummaries = await page.locator('summary a').count()
  const results = await axeResultsOf(page)

  // Assert
  expect(linksInSummaries).toBe(0)
  expect(results.violations).toEqual([])
})

test(
  'each level of the tree has a rank: the Atlas at weight 600, an area at 500, an entry at 400, and each level’s words start further in',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/licence')
    // An entry link is in the page only for the area on screen: open an area from its row
    await groupLabelled(page, 'Patterns').locator('> summary').click()
    const entry = visibleTreeOf(page)
      .locator('a[href^="/atlas/patterns/"]')
      .first()
    await expect(entry).toBeVisible()

    // Act
    const rank = async (
      label: string,
    ): Promise<{ weight: string; left: number }> =>
      groupLabelled(page, label)
        .locator('> summary')
        .evaluate((summary) => {
          const range = document.createRange()
          range.selectNodeContents(summary.querySelector('span') ?? summary)
          return {
            weight: getComputedStyle(summary).fontWeight,
            left: Math.round(range.getBoundingClientRect().left),
          }
        })
    const group = await rank(ATLAS)
    const area = await rank('Patterns')
    const entryRank = await entry.evaluate((link) => {
      const range = document.createRange()
      range.selectNodeContents(link)
      return {
        weight: getComputedStyle(link).fontWeight,
        left: Math.round(range.getBoundingClientRect().left),
      }
    })

    // Assert
    expect([group.weight, area.weight, entryRank.weight]).toEqual([
      '600',
      '500',
      '400',
    ])
    expect(group.left).toBeLessThan(area.left)
    expect(area.left).toBeLessThan(entryRank.left)
  },
)

test(
  'the chevron of a group turns over 150ms for a reader who has not asked for less motion, and does not move for one who has',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/licence')
    const chevron = visibleTreeOf(page)
      .locator('summary > span:last-child')
      .first()

    // Act
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const timeWithMotion = await chevron.evaluate((element) =>
      [
        ...new Set(getComputedStyle(element).transitionDuration.split(', ')),
      ].join(),
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const timeWithoutMotion = await chevron.evaluate((element) =>
      [
        ...new Set(getComputedStyle(element).transitionDuration.split(', ')),
      ].join(),
    )

    // Assert
    expect([timeWithMotion, timeWithoutMotion]).toEqual(['0.15s', '0s'])
  },
)

// Each window the menu is for: a phone and a half-width window
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]) {
  test(`at ${String(width)}px the menu opens at its top, with the sections in view, though the page tree behind them was scrolled to the current row`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto('/atlas/layout/flexbox-layout')

    // Act
    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.locator('#blume-nav-drawer')
    await expect(
      menu
        .getByRole('navigation', { name: 'Sections' })
        .getByRole('link', { name: 'Decisions' }),
    ).toBeInViewport()

    // Assert
    expect(await menu.evaluate((element) => element.scrollTop)).toBe(0)
    // The area of the page is open below the sections, with its row marked
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]', {
        hasText: 'Flexbox layout',
      }),
    ).toHaveCount(1)
    expect(await openGroupsOf(page)).toEqual([ATLAS, 'Layout'])
  })
}

test('the rows of the tree are targets of 40px each way where a mouse presses them: a page, a group’s row and an area’s own page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/layout/flexbox-layout')
  const tree = visibleTreeOf(page)
  const targets = [
    tree.getByRole('link', { name: 'Licence', exact: true }),
    groupLabelled(page, ATLAS).locator('> summary'),
    groupLabelled(page, 'Patterns').locator('> summary'),
    groupLabelled(page, 'Layout').getByRole('link', { name: 'Overview' }),
    tree.getByRole('link', { name: 'Flexbox layout', exact: true }),
  ]

  // Act
  const areas = []
  // Each row is measured where a press lands on it
  for (const target of targets) {
    areas.push(await hitAreaOf(target.first()))
  }

  // Assert
  // A row that no press can reach has no area, and would pass the height check by being left out
  expect(areas).toHaveLength(5)
  expect(areas.filter((area) => area === null)).toEqual([])
  expect(
    areas
      .filter((area) => area !== null)
      .filter((area) => area.hit.height < 40)
      .map((area) => area.target),
  ).toEqual([])
})
