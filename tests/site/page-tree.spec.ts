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
 * Reads where an element is in the window.
 *
 * @param target - A locator for one element that is drawn.
 * @returns The element's top edge and height, in pixels.
 * @throws When the element has no box (it is not drawn).
 */
async function boxOf(
  target: Locator,
): Promise<{ readonly y: number; readonly height: number }> {
  const box = await target.boundingBox()
  // An element that is not drawn has no place to compare
  if (box === null) {
    throw new Error('The element has no box: it is not drawn')
  }
  return { y: box.y, height: box.height }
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
  'the tree’s first level stands in the top bar’s order, with the pages of the About section in a group of their own and no loose row above it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/licence')
    const tree = visibleTreeOf(page)
    const groups = await tree
      .locator('> ul > li > details > summary')
      .evaluateAll((summaries) =>
        summaries.map((summary) => summary.textContent.trim()),
      )
    const looseRows = await tree.locator('> ul > li > a').count()
    const aboutPages = await groupLabelled(page, 'About')
      .getByRole('link')
      .allInnerTexts()

    // Assert
    // The top bar's order: Decisions, Atlas, (Variants has no group), Systems, Galleries, Exhibitions, About
    expect(groups).toEqual([
      'Decisions',
      'Atlas',
      'Systems',
      'Galleries',
      'Exhibitions',
      'About',
    ])
    expect(looseRows).toBe(0)
    // The footer's order of the section's pages, the licence among them
    expect(aboutPages).toEqual([
      'Principles',
      'For agents',
      'Changelog',
      'Licence',
    ])
  },
)

test(
  'the Atlas is open on every page and an area is open only where the page is in it: on an entry of Layout the Atlas and Layout are open, on the licence page the Atlas and the About group',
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
    expect(openOnTheLicencePage).toEqual([ATLAS, 'About'])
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
  'the chevron of a group turns through the angles between its two ends over 150ms for a reader who has not asked for less motion, and is at its end in the first frame for one who has',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    /** Presses a group's name and reads the chevron's `rotate` in each of the next frames. */
    const turnsAfterAPress = async (): Promise<string[]> => {
      await page.goto('/licence')
      return groupLabelled(page, 'Patterns')
        .locator('> summary')
        .evaluate(async (summary) => {
          const chevron = summary.querySelector(':scope > span:last-child')
          const turns: string[] = []
          // A summary is an HTML element: the guard tells the type so
          if (summary instanceof HTMLElement) {
            summary.click()
          }
          // Twenty frames are 330ms at 60 per second: past the end of the 150ms
          for (let frame = 0; frame < 20; frame += 1) {
            await new Promise((done) => {
              requestAnimationFrame(done)
            })
            turns.push(chevron ? getComputedStyle(chevron).rotate : '')
          }
          return turns
        })
    }

    // Act
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const withMotion = await turnsAfterAPress()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const withoutMotion = await turnsAfterAPress()

    // Assert
    const anglesWithMotion = withMotion.map((turn) => Number.parseFloat(turn))
    // Some frame shows the chevron part of the way, and it ends a quarter turn round
    expect(anglesWithMotion.some((angle) => angle > 0 && angle < 90)).toBe(true)
    expect(withMotion.at(-1)).toBe('90deg')
    // No frame shows it part of the way
    expect(new Set(withoutMotion)).toEqual(new Set(['90deg']))
  },
)

// Each window the menu is for, and an entry of two areas: the row stands in the first screen whatever the area's size
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]) {
  // Each entry: one of a small area and one of the largest
  for (const { address, area, entry } of [
    {
      address: '/atlas/layout/flexbox-layout',
      area: 'Layout',
      entry: 'Flexbox layout',
    },
    {
      address: '/atlas/components/drawer',
      area: 'Components',
      entry: 'Drawer',
    },
  ]) {
    test(`at ${String(width)}px the menu of ${entry} opens with every section in view and the page’s row in view under the names of the Atlas and ${area}`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height })
      await page.goto(address)

      // Act
      await page.getByRole('button', { name: 'Menu' }).click()
      const menu = page.locator('#blume-nav-drawer')
      const sections = menu.getByRole('navigation', { name: 'Sections' })
      const row = visibleTreeOf(page).locator('a[aria-current="page"]', {
        hasText: entry,
      })
      await expect(row).toHaveCount(1)
      await expect(row).toBeInViewport({ ratio: 1 })
      const treeBox = await boxOf(menu.locator('[data-menu-tree]'))
      const atlasBox = await boxOf(
        groupLabelled(page, ATLAS).locator('> summary'),
      )
      const areaBox = await boxOf(
        groupLabelled(page, area).locator('> summary'),
      )
      const rowBox = await boxOf(row)

      // Assert
      // Every section is a press away, whatever the tree has scrolled to
      for (const name of [
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
      ]) {
        await expect(
          sections.getByRole('link', { name, exact: true }),
        ).toBeInViewport({ ratio: 1 })
      }
      // The Atlas's name is stuck at the tree box's top, the area's name under it, and the page's row under both
      expect(atlasBox.y).toBeCloseTo(treeBox.y, 0)
      expect(areaBox.y).toBeCloseTo(atlasBox.y + atlasBox.height, 0)
      expect(rowBox.y).toBeGreaterThanOrEqual(areaBox.y + areaBox.height)
      expect(await openGroupsOf(page)).toEqual([ATLAS, area])
    })
  }
}

test('at 390px the sections stand still and the Atlas’s name stays at the top of the tree while the tree scrolls under them', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.locator('#blume-nav-drawer')
  const decisions = menu
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Decisions', exact: true })
  const atlasName = groupLabelled(page, ATLAS).locator('> summary')
  const sectionBefore = await boxOf(decisions)
  const atlasBefore = await boxOf(atlasName)

  // Act
  await menu
    .locator('[data-menu-tree]')
    .evaluate((tree) => tree.scrollBy(0, 2500))
  const sectionAfter = await boxOf(decisions)
  const atlasAfter = await boxOf(atlasName)

  // Assert
  expect(sectionAfter).toEqual(sectionBefore)
  expect(atlasAfter.y).toBe(atlasBefore.y)
  // The menu's own box does not scroll: only the tree does
  expect(await menu.evaluate((element) => element.scrollTop)).toBe(0)
})

test(
  'deep in a long area the sidebar keeps the names of the Atlas and Components at its top, with the page’s row in view under them, and keeps them after it scrolls on',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/components/ornament')
    const panel = page.locator('#blume-nav-drawer')
    const atlasName = groupLabelled(page, ATLAS).locator('> summary')
    const componentsName = groupLabelled(page, 'Components').locator(
      '> summary',
    )
    const row = visibleTreeOf(page).locator('a[aria-current="page"]')

    // Act
    const panelBox = await boxOf(panel)
    const atlasBox = await boxOf(atlasName)
    const componentsBox = await boxOf(componentsName)
    const rowBox = await boxOf(row)
    await panel.evaluate((element) => element.scrollBy(0, 1500))
    const atlasAfter = await boxOf(atlasName)
    const componentsAfter = await boxOf(componentsName)

    // Assert
    // The names stand at the panel's top edge, one under the other, and the row (the page's own, in the middle of a
    // list of 178) is whole under them
    expect(atlasBox.y).toBe(panelBox.y)
    expect(componentsBox.y).toBe(panelBox.y + 40)
    expect(rowBox.y).toBeGreaterThanOrEqual(componentsBox.y + 40)
    expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(
      panelBox.y + panelBox.height,
    )
    // They stay while the rows go on scrolling under them
    expect(atlasAfter.y).toBe(atlasBox.y)
    expect(componentsAfter.y).toBe(componentsBox.y)
  },
)

test(
  'a press on the stuck name of an area deep in its list closes the area and leaves the name in view with the other areas under it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/components/ornament')
    const panel = page.locator('#blume-nav-drawer')
    const components = groupLabelled(page, 'Components')

    // Act
    await components.locator('> summary').click()
    await expect(components).not.toHaveAttribute('open', '')
    const panelBox = await boxOf(panel)
    const nameBox = await boxOf(components.locator('> summary'))
    const patternsBox = await boxOf(
      groupLabelled(page, 'Patterns').locator('> summary'),
    )

    // Assert
    expect(nameBox.y).toBeGreaterThanOrEqual(panelBox.y)
    expect(nameBox.y + nameBox.height).toBeLessThanOrEqual(
      panelBox.y + panelBox.height,
    )
    // The next area is in view too, 2px under the name (the gap Blume puts between the rows of a list): the reader can go
    // on to it at once
    expect(patternsBox.y).toBe(nameBox.y + nameBox.height + 2)
  },
)

test(
  'a row that the keyboard reaches under the stuck names is scrolled out from under them',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/components/ornament')
    const panel = page.locator('#blume-nav-drawer')
    const modal = visibleTreeOf(page).getByRole('link', {
      name: 'Modal',
      exact: true,
    })
    // Scrolled so that the row lies under the names, 10px under the panel's top edge
    const rowBeforeScroll = await boxOf(modal)
    const panelTop = (await boxOf(panel)).y
    await panel.evaluate(
      (element, offset) => {
        element.scrollBy(0, offset)
      },
      rowBeforeScroll.y - panelTop - 10,
    )

    // Act
    await modal.focus()
    const panelBox = await boxOf(panel)
    const modalBox = await boxOf(modal)

    // Assert
    // Under the two names (80px), not behind them
    expect(modalBox.y).toBeGreaterThanOrEqual(panelBox.y + 80)
  },
)

test('the rows of the tree are targets of 40px each way where a mouse presses them: a section’s row, the Atlas’s row, an area’s row, an area’s own page and a page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/layout/flexbox-layout')
  const tree = visibleTreeOf(page)
  const targets = [
    groupLabelled(page, 'Decisions').locator('> summary'),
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
