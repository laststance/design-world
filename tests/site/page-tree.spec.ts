import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { builtAddresses } from './built-pages.ts'
import { hitAreaOf } from './hit-area.ts'
import { pageHasAnswered } from './page-clock.ts'
import { PAGE_TREE_SELECTOR } from './page-tree.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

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
 * @returns The element's top left corner, width and height, in pixels.
 * @throws When the element has no box (it is not drawn).
 */
async function boxOf(target: Locator): Promise<{
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}> {
  const box = await target.boundingBox()
  // An element that is not drawn has no place to compare
  if (box === null) {
    throw new Error('The element has no box: it is not drawn')
  }
  return box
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
    // The Atlas index lists the same areas in the same order, then Systems, whose tile leads to its own section (#482),
    // which the tree shows at its first level and not among the areas
    expect(rowsOfTheAtlasIndex.at(-1)).toBe('Systems')
    expect(areasOfTheTree).toEqual(rowsOfTheAtlasIndex.slice(0, -1))
    expect(areasOfTheTree.slice(0, 4)).toEqual([
      'Components',
      'Patterns',
      'Interactions',
      'Layout',
    ])
  },
)

test(
  'the tree’s first level stands in the top bar’s order, with Variants among them, About in a group of its own, Decisions overview and A to Z present, and no loose row above Decisions',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/licence')
    const tree = visibleTreeOf(page)
    const firstLevel = await tree.locator('> ul > li').evaluateAll((items) =>
      items.map((item) => {
        const summary = item.querySelector(':scope > details > summary')
        const link = item.querySelector(':scope > a')
        return (summary ?? link)?.textContent.trim() ?? ''
      }),
    )
    const topLevelLinks = await tree
      .locator('> ul > li > a')
      .evaluateAll((links) =>
        links.map((link) => ({
          label: link.textContent.trim(),
          href: link.getAttribute('href'),
        })),
      )
    const aboutPages = await groupLabelled(page, 'About')
      .getByRole('link')
      .allInnerTexts()
    await groupLabelled(page, 'Decisions').locator('> summary').click()
    await expect(
      groupLabelled(page, 'Decisions').getByRole('link', {
        name: 'A drawer over the page or beside it?',
      }),
    ).toBeVisible()
    const decisionsLinks = await groupLabelled(page, 'Decisions')
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => ({
          label: link.textContent.trim(),
          href: link.getAttribute('href'),
        })),
      )
    await groupLabelled(page, ATLAS).locator('> summary').click()
    await expect(
      groupLabelled(page, ATLAS).getByRole('link', { name: 'A to Z' }),
    ).toBeVisible()
    const atlasFirstLinks = await groupLabelled(page, ATLAS)
      .locator('> div > ul > li > a')
      .evaluateAll((links) =>
        links.map((link) => ({
          label: link.textContent.trim(),
          href: link.getAttribute('href'),
        })),
      )

    // Assert
    expect(firstLevel).toEqual([
      'Decisions',
      'Atlas',
      'Variants',
      'Systems',
      'Galleries',
      'Exhibitions',
      'About',
    ])
    expect(topLevelLinks).toEqual([{ label: 'Variants', href: '/variants' }])
    // Each decision once, by title, and no row for the later layout of a page decision, which is unlisted
    expect(decisionsLinks).toEqual([
      { label: 'Overview', href: '/decisions' },
      {
        label: 'A drawer over the page or beside it?',
        href: '/decisions/drawer-over-or-beside',
      },
      {
        label: 'A long article: contents beside it, or its sections folded?',
        href: '/decisions/contents-beside-or-sections-folded',
      },
      {
        label: 'A skeleton or a spinner?',
        href: '/decisions/skeleton-or-spinner',
      },
    ])
    expect(atlasFirstLinks).toEqual([
      { label: 'Overview', href: '/atlas' },
      { label: 'A to Z', href: '/atlas/a-z' },
    ])
    // The footer's order of the section's pages, the licence among them
    expect(aboutPages).toEqual([
      'Principles',
      'For agents',
      'Changelog',
      'Licence',
    ])
  },
)

// A card: protects = a group of the tree is open where the page is in it and closed elsewhere, the Atlas as every other, so
// that a page outside the Atlas opens on its own group (the review's FD3: with the Atlas held open on every page, the tree of
// /about opened in the middle of fourteen areas); fails_when = the Atlas is held open on a page that is no part of it, or an
// area is open where the page is not in it; no_claim = where the tree has scrolled to, which the next tests measure.
test(
  'the Atlas is open only where the page is in it, and an area only where the page is in the area: on an entry of Layout the Atlas and Layout are open, on the licence page only the About group',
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
    expect(openOnTheLicencePage).toEqual(['About'])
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

// A card: protects = a group is one control, with no control inside it (a link inside the summary made one on every page);
// fails_when = a link stands inside a summary again; no_claim = the other controls of the tree.
test('a group’s summary holds no link, with an area opened', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/layout/flexbox-layout')
  await groupLabelled(page, 'Patterns').locator('> summary').click()
  await expect(
    groupLabelled(page, 'Patterns')
      .locator('a[href^="/atlas/patterns/"]')
      .first(),
  ).toBeVisible()

  // Act
  const linksInSummaries = await page.locator('summary a').count()

  // Assert
  expect(linksInSummaries).toBe(0)
})

test(
  'each level of the tree has a rank: the Atlas at weight 600, an area at 500, an entry at 400, and each level’s words start further in',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/layout/flexbox-layout')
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
    /**
     * Presses a group's name and reads its chevron's `rotate` on the turn's own timeline: in the task of the press each
     * transition the press starts is held at its first frame, and then the chevron's are set to every 40 ms of their
     * length and finished. Twenty frames counted after the press drew none in the 150 ms of the turn on a loaded runner
     * (WebKit, #887).
     */
    const turnsAfterAPress = async (): Promise<string[]> => {
      await page.goto('/atlas/layout/flexbox-layout')
      const summary = groupLabelled(page, 'Patterns').locator('> summary')
      await summary.evaluate((pressed: HTMLElement) => {
        pressed.click()
        // Asking for the animations resolves the style, which starts the turn at once: each is held at its first frame
        for (const animation of pressed.getAnimations({ subtree: true })) {
          animation.pause()
        }
      })
      return summary.locator(':scope > span:last-child').evaluate((chevron) => {
        const turns = chevron.getAnimations()
        const endsAt = Math.max(
          0,
          ...turns.map((turn) =>
            Number(turn.effect?.getComputedTiming().endTime),
          ),
        )
        const angles: string[] = []
        // One read for each 40 ms of the turn
        for (let at = 0; at < endsAt; at += 40) {
          // Every transition of the turn stands at that moment
          for (const turn of turns) {
            turn.currentTime = at
          }
          angles.push(getComputedStyle(chevron).rotate)
        }
        // The turn goes on to its end, as the page would have taken it
        for (const turn of turns) {
          turn.finish()
        }
        angles.push(getComputedStyle(chevron).rotate)
        return angles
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

/**
 * Reads the colour of the pixels at some places of a picture of the page.
 *
 * @param page - The browser's page, which decodes the picture.
 * @param picture - The bytes of a PNG file, as `screenshot` gives them.
 * @param places - The places to read, in pixels from the picture's top left corner.
 * @returns The red, green and blue of each place, in the order asked.
 */
async function coloursAt(
  page: Page,
  picture: Buffer,
  places: readonly { x: number; y: number }[],
): Promise<number[][]> {
  return page.evaluate(
    async ({ base64, spots }) => {
      const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob()
      const bitmap = await createImageBitmap(blob)
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const context = canvas.getContext('2d', { willReadFrequently: true })
      // A page without a canvas cannot read a picture: the test says so, and does not pass on nothing
      if (context === null) {
        throw new Error('The page has no 2D canvas.')
      }
      context.drawImage(bitmap, 0, 0)
      return spots.map(({ x, y }) => [
        ...context.getImageData(x, y, 1, 1).data.subarray(0, 3),
      ])
    },
    { base64: picture.toString('base64'), spots: places },
  )
}

// A card: protects = the double ring of the keyboard is whole on a row that stands between two group names, above and below
// (the review's FD2: the opaque grounds of the names painted over the ring's top and bottom, leaving two arcs); fails_when =
// a name's ground covers an edge of the ring, so that the pixels 3px outside the row, where the ring's white lies, are the
// ground's black; no_claim = the ring's width and gap, which `site-rules.spec.ts` holds on every Tab stop.
for (const { label, linkName } of [
  {
    label: 'Overview of the Atlas, between the Atlas’s name and Components’',
    linkName: 'Overview of Atlas',
  },
  {
    label: 'Overview of Components, under its name',
    linkName: 'Overview of Components',
  },
]) {
  test(
    `the keyboard’s ring on the row ${label} shows on all four sides, in pixels`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/atlas/components/drawer')
      // The keyboard is what has the focus last, so that the page draws the mark
      await pressTab(page)
      // A group's own page is a link whose words are "Overview" and whose name says whose overview it is
      const row = visibleTreeOf(page).getByRole('link', {
        name: linkName,
        exact: true,
      })
      await row.focus()
      const box = await row.boundingBox()
      // A row that is not drawn has no ring
      if (box === null) {
        throw new Error('The row has no box')
      }
      const margin = 12
      const picture = await page.screenshot({
        clip: {
          x: box.x - margin,
          y: box.y - margin,
          width: box.width + 2 * margin,
          height: box.height + 2 * margin,
        },
        scale: 'css',
      })

      // Act
      // The ring's white lies from 2 to 4px outside the row: the middle of each side, 3px out
      const middleX = Math.round(margin + box.width / 2)
      const middleY = Math.round(margin + box.height / 2)
      const [top, bottom, left, right] = await coloursAt(page, picture, [
        { x: middleX, y: margin - 3 },
        { x: middleX, y: margin + Math.round(box.height) + 2 },
        { x: margin - 3, y: middleY },
        { x: margin + Math.round(box.width) + 2, y: middleY },
      ])

      // Assert
      expect({ top, bottom, left, right }).toEqual({
        top: [255, 255, 255],
        bottom: [255, 255, 255],
        left: [255, 255, 255],
        right: [255, 255, 255],
      })
    },
  )
}

// A card: protects = a group's name answers a hovering pointer as the rows under it do (the review's FD2: the name's opaque
// ground left 0 differing pixels at rest and under the pointer); fails_when = the name looks the same under the pointer as at
// rest; no_claim = the colour of the shade, which `feedback-rules.test.ts` holds for every hover rule.
test(
  'a group’s name that stays in view looks different under a hovering pointer than at rest, as a row does',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/layout/flexbox-layout')
    // The name of the group the page is in: its row is far down the group, so that the name stays at the top of the tree
    const name = groupLabelled(page, 'Layout').locator('> summary')
    const box = await boxOf(name)
    const clip = { x: 0, y: box.y, width: 280, height: box.height }
    await page.mouse.move(2, 2)
    // React draws what a pointer's move brings in a task of its own: the read waits for the page's answer (#1081)
    await pageHasAnswered(page)
    const atRest = await page.screenshot({ clip })

    // Act
    await name.hover()
    // React draws what a pointer's move brings in a task of its own: the read waits for the page's answer (#1081)
    await pageHasAnswered(page)
    const underPointer = await page.screenshot({ clip })

    // Assert
    expect(underPointer.equals(atRest)).toBe(false)
  },
)

// A card: protects = the tree of a page outside the Atlas opens on its own group with its row in view, the Atlas closed above
// it (the review's FD3); fails_when = the Atlas is open on /about, or the About group's name or its row is out of view in the
// sidebar at 1280 by 800 or in the menu at 390 by 844; no_claim = the order of the groups, which an earlier test reads.
test(
  'on the About page the sidebar shows the About group with its row in view and the Atlas closed',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/about')

    // Assert
    expect(await openGroupsOf(page)).toEqual(['About'])
    await expect(
      groupLabelled(page, ATLAS).locator('> summary'),
    ).toBeInViewport({ ratio: 1 })
    await expect(
      groupLabelled(page, 'About').locator('> summary'),
    ).toBeInViewport({ ratio: 1 })
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]', {
        hasText: 'Principles',
      }),
    ).toBeInViewport({ ratio: 1 })
    // Nothing of the tree scrolled: the top of the panel is the top of the tree
    expect(
      await page
        .locator('#blume-nav-drawer')
        .evaluate((panel) => panel.scrollTop),
    ).toBe(0)
  },
)

test('on the About page the menu at 390px shows the groups of the first level, the About group open and its row in view', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/about')

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()

  // Assert
  expect(await openGroupsOf(page)).toEqual(['About'])
  // Each group of the first level, the Atlas closed among them
  for (const group of ['Decisions', ATLAS, 'Systems', 'Galleries', 'About']) {
    await expect(
      groupLabelled(page, group).locator('> summary'),
    ).toBeInViewport({ ratio: 1 })
  }
  await expect(
    visibleTreeOf(page).locator('a[aria-current="page"]', {
      hasText: 'Principles',
    }),
  ).toBeInViewport({ ratio: 1 })
})

// A card: protects = what a reader on a phone on its side needs of the menu (the review's FD1): the page's row in view under
// the stuck names, nothing of a row between the menu's top and the first name, every section one press away and standing
// still while the tree scrolls; fails_when = the menu is one box that scrolls with the sections 8,000px above the first
// screen, a row shows in a band above the names, or a section is out of reach; no_claim = the look of the two columns.
for (const { width, height, address, area, entry } of [
  {
    width: 844,
    height: 390,
    address: '/atlas/components/tooltip',
    area: 'Components',
    entry: 'Tooltip',
  },
  {
    width: 667,
    height: 375,
    address: '/atlas/layout/flexbox-layout',
    area: 'Layout',
    entry: 'Flexbox layout',
  },
]) {
  test(`at ${String(width)} by ${String(height)} the menu has the sections in a column that stands still beside a tree whose stuck names are at its very top, with the page’s row of ${entry} in view under them`, async ({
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
    const tree = menu.locator('[data-menu-tree]')
    const atlasName = groupLabelled(page, ATLAS).locator('> summary')
    const areaName = groupLabelled(page, area).locator('> summary')
    const row = visibleTreeOf(page).locator('a[aria-current="page"]', {
      hasText: entry,
    })
    await expect(row).toBeInViewport({ ratio: 1 })
    const treeBox = await boxOf(tree)
    const atlasBox = await boxOf(atlasName)
    const areaBox = await boxOf(areaName)
    const rowBox = await boxOf(row)
    const sectionsBox = await boxOf(sections)
    const decisions = sections.getByRole('link', {
      name: 'Decisions',
      exact: true,
    })
    const decisionsBefore = await boxOf(decisions)
    // Each point of the band between the tree's top and the foot of the first name is read: what stands there
    const bandAt = async (offset: number): Promise<string | undefined> =>
      page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest('summary')
            ?.textContent.trim(),
        { x: treeBox.x + 100, y: treeBox.y + offset },
      )
    const band = [
      await bandAt(2),
      await bandAt(10),
      await bandAt(18),
      await bandAt(atlasBox.height - 2),
    ]
    const scrollBefore = await tree.evaluate((element) => element.scrollTop)
    // Scroll within the Atlas group so its sticky summary stays pinned (scrolling past the end of Atlas unsticks it by design)
    await tree.evaluate((element) => {
      element.scrollBy(0, 240)
    })
    const scrollAfter = await tree.evaluate((element) => element.scrollTop)
    const decisionsAfter = await boxOf(decisions)
    const atlasAfter = await boxOf(atlasName)

    // Assert
    // The Atlas's name is at the tree's top and the area's under it, with nothing of a row above them
    expect(atlasBox.y).toBeCloseTo(treeBox.y, 0)
    expect(areaBox.y).toBeCloseTo(atlasBox.y + atlasBox.height, 0)
    expect(rowBox.y).toBeGreaterThanOrEqual(areaBox.y + areaBox.height)
    expect(band).toEqual([ATLAS, ATLAS, ATLAS, ATLAS])
    // The sections are a column at the menu's start, beside the tree and not above it
    expect(sectionsBox.x + sectionsBox.width).toBeLessThanOrEqual(treeBox.x)
    expect(sectionsBox.y).toBeLessThan(treeBox.y + treeBox.height)
    // The sections and the names stand still while the tree scrolls, and the menu's own box does not scroll
    expect(scrollAfter).toBeGreaterThan(scrollBefore)
    expect(decisionsAfter).toEqual(decisionsBefore)
    expect(atlasAfter.y).toBe(atlasBox.y)
    expect(await menu.evaluate((element) => element.scrollTop)).toBe(0)
    expect(await openGroupsOf(page)).toEqual([ATLAS, area])
    // Every section is one press away: in the window, or one scroll of the column away where the window is lower than the seven rows
    for (const name of [
      'Decisions',
      ATLAS,
      'Variants',
      'Systems',
      'Galleries',
      'Exhibitions',
      'About',
    ]) {
      const link = sections.getByRole('link', { name, exact: true })
      await link.scrollIntoViewIfNeeded()
      await expect(link).toBeInViewport({ ratio: 1 })
    }
  })
}

test('at 844 by 390 all seven sections are in the window when the menu opens, with no scroll of the column', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/atlas/components/tooltip')

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  const sections = page
    .locator('#blume-nav-drawer')
    .getByRole('navigation', { name: 'Sections' })

  // Assert
  for (const name of [
    'Decisions',
    ATLAS,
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
})

/** What the menu's sections column shows of more beyond its edges: whether it holds more than it shows, and its fades. */
interface SectionsColumnCue {
  /** Whether the column's rows reach past its foot. */
  readonly holdsMore: boolean
  /** Whether the fade at the column's top is drawn: a gradient, seen, that takes no press. */
  readonly topFade: boolean
  /** Whether the fade at the column's foot is drawn. */
  readonly footFade: boolean
  /** The words of each row that stand in the band of the foot's fade, wholly or in part. */
  readonly wordsUnderFootFade: readonly string[]
}

/**
 * Reads the menu's sections column (`components/MobileNav.astro`): whether it holds more than it shows, and which of its
 * two fades are drawn. A fade is its `::before` (top) or `::after` (foot), drawn when it is a gradient at an opacity above
 * nothing that no press reaches.
 *
 * @param page - The page, with the menu open.
 * @returns What the column shows of more beyond its edges.
 */
async function sectionsColumnCue(page: Page): Promise<SectionsColumnCue> {
  return page.locator('#blume-nav-drawer .menu-top').evaluate((column) => {
    const drawn = (pseudo: '::before' | '::after'): boolean => {
      const fade = getComputedStyle(column, pseudo)
      return (
        fade.content !== 'none' &&
        /gradient/u.test(fade.backgroundImage) &&
        Number(fade.opacity) > 0 &&
        fade.pointerEvents === 'none'
      )
    }
    const footFade = drawn('::after')
    const foot = column.getBoundingClientRect().bottom
    // A fade that is not drawn covers nothing
    const fadeTop = footFade
      ? foot - Number.parseFloat(getComputedStyle(column, '::after').height)
      : foot
    const wordsUnderFootFade = [...column.querySelectorAll('a')]
      .filter((link) => {
        const range = document.createRange()
        range.selectNodeContents(link)
        const words = range.getBoundingClientRect()
        return words.bottom > fadeTop && words.top < foot
      })
      .map((link) => link.textContent.trim())
    return {
      holdsMore: column.scrollHeight - column.clientHeight > 1,
      topFade: drawn('::before'),
      footFade,
      wordsUnderFootFade,
    }
  })
}

// protects=a reader of a phone on its side sees that the menu's sections column holds more below its foot, where "Connect
// your agent" waits wholly out of the window (#952, `v1-vl-103`, `v1-wd-104`), and once the column is at its end the fade
// leaves its foot for its top, over the rows that went up; fails_when=the column ends flush on a whole row with nothing to
// say it scrolls, or a fade stands at an edge that holds nothing more; no_claim=the fade's colour
test('at 844 by 390 the menu’s sections column fades out at its foot over the words of its last row in view, and at its end fades at its top instead, with "Connect your agent" in the window', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/atlas/components/tooltip')
  await page.getByRole('button', { name: 'Menu' }).click()
  const column = page.locator('#blume-nav-drawer .menu-top')
  const agent = column.getByRole('link', { name: 'Connect your agent' })
  // The fades follow the column's own scroll once the menu has laid it out
  await expect
    .poll(async () => (await sectionsColumnCue(page)).footFade)
    .toBe(true)
  const atRest = await sectionsColumnCue(page)

  // Act
  await column.evaluate((element) => {
    element.scrollTo({ top: element.scrollHeight, behavior: 'instant' })
  })
  await expect
    .poll(async () => (await sectionsColumnCue(page)).topFade)
    .toBe(true)
  const atEnd = await sectionsColumnCue(page)

  // Assert
  expect(atRest.holdsMore).toBe(true)
  expect(atRest.topFade).toBe(false)
  expect(atRest.wordsUnderFootFade.length).toBeGreaterThan(0)
  expect(atEnd.footFade).toBe(false)
  await expect(agent).toBeInViewport({ ratio: 1 })
})

// protects=the menu draws its sections column's fades only where the column scrolls: upright on a phone and on a phone on
// its side whose window holds every row, the sections stand as they did before #952; fails_when=a fade stands over a column
// that holds nothing more; no_claim=the windows in which the column scrolls, which the test above reads
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1000, height: 440 },
]) {
  test(`at ${String(width)} by ${String(height)} the menu’s sections column holds nothing more than it shows and draws no fade`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto('/atlas/components/tooltip')

    // Act
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(
      page
        .locator('#blume-nav-drawer')
        .getByRole('navigation', { name: 'Sections' }),
    ).toBeVisible()
    const cue = await sectionsColumnCue(page)

    // Assert
    expect(cue).toEqual({
      holdsMore: false,
      topFade: false,
      footFade: false,
      wordsUnderFootFade: [],
    })
  })
}

test('in a window that is short and too narrow for two columns (390 by 420) the whole menu scrolls, and nothing of a row shows between its top and the first stuck name', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 420 })
  await page.goto('/atlas/components/tooltip')

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.locator('#blume-nav-drawer')
  await expect(
    visibleTreeOf(page).locator('a[aria-current="page"]'),
  ).toBeInViewport({ ratio: 1 })
  const menuBox = await boxOf(menu)
  const atlasBox = await boxOf(groupLabelled(page, ATLAS).locator('> summary'))
  const scrollTop = await menu.evaluate((element) => element.scrollTop)
  const bandAt = async (offset: number): Promise<string | undefined> =>
    page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('summary')?.textContent.trim(),
      { x: 100, y: menuBox.y + offset },
    )
  const band = [await bandAt(2), await bandAt(10), await bandAt(18)]

  // Assert
  // The box itself scrolls, and the tree has gone up in it: the Atlas's name is stuck at the box's very top
  expect(scrollTop).toBeGreaterThan(0)
  expect(atlasBox.y).toBeCloseTo(menuBox.y, 0)
  expect(band).toEqual([ATLAS, ATLAS, ATLAS])
})

// A card: protects = a row that the keyboard brings into view in the menu stops under the two stuck names and not behind
// them, in portrait and on a phone's side (the tree's box, and not the drawer, is the scroller there); fails_when = the
// focused row stays at 10px under the box's top, where the names cover it; no_claim = the sidebar's own case, which the test
// above reads.
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`at ${String(width)} by ${String(height)} a row that the keyboard reaches under the stuck names of the menu is scrolled out from under them`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto('/atlas/components/drawer')
    await page.getByRole('button', { name: 'Menu' }).click()
    const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
    const modal = visibleTreeOf(page).getByRole('link', {
      name: 'Modal',
      exact: true,
    })
    // Scrolled so that the row lies 10px under the box's top, where the two names are
    const treeTop = (await boxOf(tree)).y
    const rowTop = (await boxOf(modal)).y
    await tree.evaluate(
      (element, offset) => {
        element.scrollBy(0, offset)
      },
      rowTop - treeTop - 10,
    )

    // Act
    await modal.focus()
    const areaName = await boxOf(
      groupLabelled(page, 'Components').locator('> summary'),
    )
    const modalBox = await boxOf(modal)

    // Assert
    expect(modalBox.y).toBeGreaterThanOrEqual(areaName.y + areaName.height)
  })
}

/**
 * Scrolls the box that scrolls a tree by a number of pixels and reads, in the first frame after the scroll and before any
 * script of that frame runs, the rows that the foot of its stuck names crosses through their words, and whether each is
 * drawn there: a row is drawn when a press just under the names' foot, where its words are, reaches the row; the cover
 * that the name of its group draws under itself takes it there instead (`components/page-tree.css`). A script that hid
 * such a row ran later in the frame (`pr564-mi-102`), so what this reads is what the browser itself decided for the
 * frame of the scroll. The names stuck at the top of the box are those whose top stands at their own `top` from the
 * box's top, and their foot is the lowest of them. A row's words are its text's box (a group's name holds them in its
 * first part). Runs in the page.
 *
 * @param scroller - The box that scrolls the tree.
 * @param by - How far to scroll it.
 * @returns The words of the drawn rows that the foot crosses, and how many rows it crosses that are not drawn.
 */
async function rowsCrossedInTheFrameAfterAScroll(
  scroller: Element,
  by: number,
): Promise<{ drawn: string[]; hidden: number }> {
  const readRows = (): { drawn: string[]; hidden: number } => {
    const top = scroller.getBoundingClientRect().top
    const names = [
      ...scroller.querySelectorAll<HTMLElement>(
        '[data-blume-nav-tree] details[open] > summary.blume-nav-summary',
      ),
    ].filter((name) => {
      const style = getComputedStyle(name)
      const box = name.getBoundingClientRect()
      return (
        style.position === 'sticky' &&
        box.height > 0 &&
        Math.abs(box.top - top - Number.parseFloat(style.top)) < 0.5
      )
    })
    const foot = Math.max(
      top,
      ...names.map((name) => name.getBoundingClientRect().bottom),
    )
    const crossed = [
      ...scroller.querySelectorAll<HTMLElement>(
        '[data-blume-nav-tree] a.blume-nav-link, [data-blume-nav-tree] summary.blume-nav-summary',
      ),
    ].flatMap((row) => {
      const words = row.tagName === 'SUMMARY' ? row.firstElementChild : row
      const range = document.createRange()
      range.selectNodeContents(words ?? row)
      const box = range.getBoundingClientRect()
      const isCrossed =
        !names.includes(row) &&
        box.height > 0 &&
        box.top < foot - 0.5 &&
        box.bottom > foot + 0.5
      const hit = document.elementFromPoint(box.left + 2, foot + 1)
      return isCrossed ? [{ row, isDrawn: row.contains(hit) }] : []
    })
    return {
      drawn: crossed
        .filter(({ isDrawn }) => isDrawn)
        .map(({ row }) => (row.textContent ?? '').trim()),
      hidden: crossed.filter(({ isDrawn }) => !isDrawn).length,
    }
  }
  // Asked for before the scroll, so that it runs first among the callbacks of the next frame
  const reading = new Promise<{ drawn: string[]; hidden: number }>(
    (resolve) => {
      requestAnimationFrame(() => {
        resolve(readRows())
      })
    },
  )
  scroller.scrollBy(0, by)
  return reading
}

// protects=no row of the sidebar is drawn cut through its letters under the stuck names of the Atlas and its area, in any
// frame of a scroll (v1-dr-12, #526: "Comment" under "Components"; pr564-mi-102: each row drawn cut for the frame of the
// scroll, then gone); fails_when=a row whose words the names' foot crosses is drawn in the frame after a scroll, at any of
// the places a scroll can stop within two rows; no_claim=the menu below 64rem, which the next test reads, and the frames
// a browser paints on its own while it scrolls, which the films below read
test(
  'the sidebar draws no row cut through its words under the stuck names of the Atlas and Components, in the very frame of a scroll',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/data-grid')
    const panel = page.locator('#blume-nav-drawer')
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toBeVisible()

    // Act
    const steps: { drawn: string[]; hidden: number }[] = []
    // Two rows' height in steps of 3px: every way a row can stand under the names' foot
    for (let step = 0; step < 28; step += 1) {
      steps.push(await panel.evaluate(rowsCrossedInTheFrameAfterAScroll, 3))
    }

    // Assert
    expect(steps.flatMap(({ drawn }) => drawn)).toEqual([])
    // The scroll stopped where the names' foot crossed a row's words, and that row was not drawn
    expect(steps.some(({ hidden }) => hidden > 0)).toBe(true)
  },
)

// protects=no row of the phone's menu is drawn cut through its letters under its stuck names, in any frame of a scroll
// (v1-dr-12, #526; pr564-mi-102); fails_when=a row whose words the names' foot crosses is drawn in the menu's tree in the
// frame after a scroll; no_claim=the sidebar, which the test above reads
test('at 390px the menu’s tree draws no row cut through its words under the stuck names of the Atlas and Components, in the very frame of a scroll', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas/components/data-grid')
  await page.getByRole('button', { name: 'Menu' }).click()
  const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
  await expect(
    visibleTreeOf(page).locator('a[aria-current="page"]'),
  ).toBeVisible()

  // Act
  const steps: { drawn: string[]; hidden: number }[] = []
  // Two rows' height in steps of 3px: every way a row can stand under the names' foot
  for (let step = 0; step < 34; step += 1) {
    steps.push(await tree.evaluate(rowsCrossedInTheFrameAfterAScroll, 3))
  }

  // Assert
  expect(steps.flatMap(({ drawn }) => drawn)).toEqual([])
  // The scroll stopped where the names' foot crossed a row's words, and that row was not drawn
  expect(steps.some(({ hidden }) => hidden > 0)).toBe(true)
})

// protects=the covers follow the tree when a group opens under a press: its rows arrive from a fragment, the tree's lists
// change size, and the covers' keyframes are written again (components/tree-covers.ts); fails_when=a row of the opened
// area whose words its stuck name crosses is drawn in the frame after a scroll; no_claim=the area of the page itself,
// which the test of the very frame of a scroll reads
test(
  'after a press opens another area, the sidebar draws no row of it cut through its words under its stuck name, in the very frame of a scroll',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/data-grid')
    const panel = page.locator('#blume-nav-drawer')
    const patterns = groupLabelled(page, 'Patterns')
    await patterns.locator('> summary').click()
    const fifthRow = patterns.locator('a.blume-nav-link').nth(5)
    await expect(fifthRow).toBeVisible()
    // The fifth row of Patterns stands 20px below the foot of the Atlas's and Patterns' names, which stick once it is there
    await panel.evaluate(
      (box, rowTop) => {
        box.scrollBy(0, rowTop - (box.getBoundingClientRect().top + 80) - 20)
      },
      (await boxOf(fifthRow)).y,
    )

    // Act
    const steps: { drawn: string[]; hidden: number }[] = []
    // Two rows' height in steps of 3px: every way a row can stand under the names' foot
    for (let step = 0; step < 28; step += 1) {
      steps.push(await panel.evaluate(rowsCrossedInTheFrameAfterAScroll, 3))
    }

    // Assert
    expect(steps.flatMap(({ drawn }) => drawn)).toEqual([])
    // The scroll stopped where the names' foot crossed a row's words, and that row was not drawn
    expect(steps.some(({ hidden }) => hidden > 0)).toBe(true)
  },
)

// protects=the covers follow the tree across a change of page: the router swaps in a new tree, and the covers' keyframes
// are written for it (components/tree-covers.ts, after the swap); fails_when=a row whose words the names' foot crosses is
// drawn in the frame after a scroll on the page the router brought; no_claim=a page loaded anew, which the tests above read
test(
  'after the router changes the page, the sidebar draws no row cut through its words under the stuck names, in the very frame of a scroll',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    const panel = page.locator('#blume-nav-drawer')
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toHaveText('Modal')

    // Act
    const steps: { drawn: string[]; hidden: number }[] = []
    // Two rows' height in steps of 3px: every way a row can stand under the names' foot
    for (let step = 0; step < 28; step += 1) {
      steps.push(await panel.evaluate(rowsCrossedInTheFrameAfterAScroll, 3))
    }

    // Assert
    expect(steps.flatMap(({ drawn }) => drawn)).toEqual([])
    // The scroll stopped where the names' foot crossed a row's words, and that row was not drawn
    expect(steps.some(({ hidden }) => hidden > 0)).toBe(true)
  },
)

// protects=the covers follow the box that scrolls the tree when a change of the window's height alone hands the scroll to
// another box (theme.css: under 36rem wide and 30rem high the whole menu scrolls, above it the tree's own box), which
// changes the size of no list of the tree (the pre-landing review of #585: rows drawn cut at 156 to 163 places of 600 in
// three engines); fails_when=a row of the menu whose words the names' foot crosses is drawn in the frame after a scroll,
// once the window has grown from 460 to 844px high; no_claim=the width's changes, which change the lists' sizes too
test('at 390px the menu’s tree draws no row cut under its stuck names after the window grows taller and its own box takes the scroll from the menu', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 460 })
  await page.goto('/atlas/components/data-grid')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(
    visibleTreeOf(page).locator('a[aria-current="page"]'),
  ).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
  await expect(tree).toHaveCSS('overflow-y', 'auto')
  // The page's row 200px under the box's top, deep in Components, under the Atlas's and Components' stuck names
  await tree.evaluate((box) => {
    const row = [
      ...box.querySelectorAll<HTMLElement>('a[aria-current="page"]'),
    ].find((link) => link.getClientRects().length > 0)
    box.scrollTop +=
      (row?.getBoundingClientRect().top ?? 0) -
      box.getBoundingClientRect().top -
      200
  })

  // Act
  const steps: { drawn: string[]; hidden: number }[] = []
  // Two rows' height in steps of 3px: every way a row can stand under the names' foot
  for (let step = 0; step < 34; step += 1) {
    steps.push(await tree.evaluate(rowsCrossedInTheFrameAfterAScroll, 3))
  }

  // Assert
  expect(steps.flatMap(({ drawn }) => drawn)).toEqual([])
  // The scroll stopped where the names' foot crossed a row's words, and that row was not drawn
  expect(steps.some(({ hidden }) => hidden > 0)).toBe(true)
})

/** What a film of the tree found: how many frames it held, how far the tree scrolled, and the frames with a cut row. */
interface TreeFilm {
  readonly frames: number
  readonly scrolled: number
  readonly cut: readonly string[]
}

/** How light a pixel of the film must be, of 255, to be part of a row's words on the panel's black ground. */
const LIGHT_OF_WORDS = 90

/** How many light pixels under the names' foot make a cut row: the 2px bar of "you are here" makes 4, and is no word. */
const LIGHT_PIXELS_OF_A_CUT_ROW = 6

/**
 * Films the window while a scroll moves the tree, frame by frame as the browser paints them (Chromium's screencast,
 * which a recorded film is made of: the reviews of #610 found the cut rows in such films, `pr610-dr-102`), and reads in
 * each frame the two rows of pixels right under the stuck names' foot, from where the rows' words begin to the box's
 * right edge, measured once the box has stopped moving. A row drawn cut by the names puts its words there; a row drawn
 * whole has its room above its words there, and a row the names cut is under its cover. The browser scrolls under a wheel or a finger on a thread of its own and
 * paints frames there that no script of the page sees, so only a film can tell what such a frame showed.
 *
 * @param page - The page, with the tree in view.
 * @param scroller - The box that scrolls the tree.
 * @param scroll - The reader's scroll of the tree.
 * @param edge - What cuts the rows the film watches: the foot of the stuck names, or, for the rows of the first level,
 *   which stand under no name, the top edge of the box itself.
 * @returns What the film found.
 */
async function filmOfTheTree(
  page: Page,
  scroller: Locator,
  scroll: () => Promise<void>,
  edge: 'the names' | 'the box' = 'the names',
): Promise<TreeFilm> {
  const band = await scroller.evaluate(async (box, cutBy) => {
    // The box is measured where it rests: the menu's tree box rises 8px as the menu opens, and a band measured during
    // the rise stood a pixel above the box's edge, on the line that ends the sections (#901)
    await Promise.all(box.getAnimations().map(async ({ finished }) => finished))
    const names = [
      ...box.querySelectorAll<HTMLElement>(
        'details[open] > summary.blume-nav-summary',
      ),
    ]
    // The foot of the deepest stuck name, or the box's own top edge, which cuts a row of the first level
    const foot =
      cutBy === 'the box'
        ? 0
        : Math.max(
            ...names.map(
              (name) =>
                Number.parseFloat(getComputedStyle(name).top) +
                name.offsetHeight,
            ),
          )
    const rowsCut =
      cutBy === 'the box'
        ? 'a.blume-nav-link, summary.blume-nav-summary'
        : 'details details a.blume-nav-link'
    const wordsLeft = Math.min(
      ...[...box.querySelectorAll(rowsCut)]
        .filter((link) => link.getClientRects().length > 0)
        .map((link) => {
          const range = document.createRange()
          range.selectNodeContents(link)
          return range.getBoundingClientRect().left
        }),
    )
    const { top, right } = box.getBoundingClientRect()
    return {
      top: Math.round(top + foot),
      left: Math.ceil(wordsLeft),
      right: Math.floor(right) - 8,
      scrollTop: box.scrollTop,
    }
  }, edge)
  const devtools = await page.context().newCDPSession(page)
  const frames: string[] = []
  const acks: Promise<unknown>[] = []
  const takeFrame = ({
    data,
    sessionId,
  }: {
    data: string
    sessionId: number
  }): void => {
    frames.push(data)
    acks.push(devtools.send('Page.screencastFrameAck', { sessionId }))
  }
  devtools.on('Page.screencastFrame', takeFrame)
  await devtools.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 90,
    everyNthFrame: 1,
  })
  await scroll()
  await devtools.send('Page.stopScreencast')
  // The film takes no frame more, and every frame it took is answered before the session goes: an answer sent to a
  // session already detached failed the test once the film was whole (#864's Chromium job 20 of 40)
  devtools.off('Page.screencastFrame', takeFrame)
  await Promise.all(acks)
  await devtools.detach()
  const scrolled =
    (await scroller.evaluate((box) => box.scrollTop)) - band.scrollTop
  const light = await page.evaluate(
    async ({ films, rows, threshold }) =>
      Promise.all(
        films.map(async (film) => {
          const picture = await createImageBitmap(
            await (await fetch(`data:image/jpeg;base64,${film}`)).blob(),
          )
          const scale = picture.width / innerWidth
          const canvas = new OffscreenCanvas(picture.width, picture.height)
          const context = canvas.getContext('2d')
          context?.drawImage(picture, 0, 0)
          const { data } = context?.getImageData(
            Math.round(rows.left * scale),
            Math.round(rows.top * scale),
            Math.round((rows.right - rows.left) * scale),
            Math.round(2 * scale),
          ) ?? { data: new Uint8ClampedArray() }
          let count = 0
          // Each pixel of the two rows: a light one is part of a word
          for (let index = 0; index < data.length; index += 4) {
            const lightness =
              ((data[index] ?? 0) +
                (data[index + 1] ?? 0) +
                (data[index + 2] ?? 0)) /
              3
            count += lightness > threshold ? 1 : 0
          }
          return count
        }),
      ),
    { films: frames, rows: band, threshold: LIGHT_OF_WORDS },
  )
  return {
    frames: frames.length,
    scrolled,
    cut: light.flatMap((count, index) =>
      count >= LIGHT_PIXELS_OF_A_CUT_ROW
        ? [`frame ${String(index)}: ${String(count)} light pixels`]
        : [],
    ),
  }
}

/**
 * Waits for the browser to paint twice: a wheel's step lands, and the browser paints it, before the next.
 *
 * @param page - The page.
 */
async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

// protects=no frame the browser paints while a wheel scrolls the sidebar shows a row cut through its letters under the
// stuck names, with motion and without (pr610-dr-102, pr610-mi-102, pr610-vl-101, pr610-wd-102: films of the deployed
// site showed "Disclosure", "Dock" and "Floating action button" cut under "Components" for a frame, which no script of
// the page saw); fails_when=a frame of the film holds the words of a row right under the names' foot; no_claim=Firefox and
// WebKit, whose painted frames no protocol of theirs hands a test (the pull request of #585 holds their films)
for (const motion of ['no-preference', 'reduce'] as const) {
  test(
    `a film of the sidebar under a wheel, with reduced motion ${motion === 'reduce' ? 'asked for' : 'not asked for'}, shows no row cut under the stuck names in any frame`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: motion })
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.goto('/atlas/components/drawer')
      const panel = page.locator('#blume-nav-drawer')
      await expect(
        visibleTreeOf(page).locator('a[aria-current="page"]'),
      ).toBeVisible()
      const box = await boxOf(panel)
      await page.mouse.move(box.x + box.width / 2, box.y + box.height - 120)

      // Act
      const film = await filmOfTheTree(page, panel, async () => {
        // Seventy small steps of a wheel, each painted before the next: every way a row can stand under the names
        for (let step = 0; step < 70; step += 1) {
          await page.mouse.wheel(0, 7)
          await twoFrames(page)
        }
      })

      // Assert
      expect(film.frames).toBeGreaterThan(20)
      expect(film.scrolled).toBeGreaterThan(400)
      expect(film.cut).toEqual([])
    },
  )
}

test.describe('on a phone, with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 1 })

  // protects=no frame the browser paints while a finger scrolls the menu's tree shows a row cut through its letters
  // under the stuck names (pr610-mi-102: after a finger's scroll of the menu at 390 the cut row stayed drawn until the next
  // scroll); fails_when=a frame of the film holds the words of a row right under the names' foot; no_claim=Firefox and
  // WebKit (as above)
  test(
    'a film of the menu’s tree at 390px under a finger shows no row cut under the stuck names in any frame',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto('/atlas/components/drawer')
      await page.getByRole('button', { name: 'Menu' }).click()
      const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
      await expect(
        visibleTreeOf(page).locator('a[aria-current="page"]'),
      ).toBeVisible()
      const box = await boxOf(tree)
      const from = { x: box.x + box.width / 2, y: box.y + box.height - 100 }

      // Act
      const film = await filmOfTheTree(page, tree, async () => {
        // Six swipes of different lengths up the screen, each left to rest: the tree stops in six places
        for (const travel of [-120, -150, -170, -190, -210, -230]) {
          await swipe(page, from, { x: 0, y: travel })
          await twoFrames(page)
        }
      })

      // Assert
      expect(film.frames).toBeGreaterThan(20)
      expect(film.scrolled).toBeGreaterThan(400)
      expect(film.cut).toEqual([])
    },
  )
})

// protects=no frame the browser paints while a wheel scrolls the top of the sidebar shows a row of the first level cut
// through its letters at the box's top edge, under the top bar (#708: such a row was hidden by a view timeline of its
// own, which the browsers draw a frame late); fails_when=a frame of the film holds the words of a row right under the
// box's top edge; no_claim=Firefox and WebKit (as above)
test(
  'a film of the top of the sidebar under a wheel shows no row of the first level cut at the edge of its box in any frame',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    const panel = page.locator('#blume-nav-drawer')
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toBeVisible()
    await panel.evaluate((box) => {
      box.scrollTop = 0
    })
    const box = await boxOf(panel)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 120)

    // Act
    const film = await filmOfTheTree(
      page,
      panel,
      async () => {
        // Down and up through the first rows, five times, in steps of 11px each painted before the next: Decisions
        // goes out at the edge and comes back, before the Atlas's name sticks
        for (const direction of [1, -1, 1, -1, 1]) {
          // Eight steps of 11px, past the 58px where the Atlas's name sticks
          for (let step = 0; step < 8; step += 1) {
            await page.mouse.wheel(0, 11 * direction)
            await twoFrames(page)
          }
        }
      },
      'the box',
    )

    // Assert
    expect(film.frames).toBeGreaterThan(20)
    expect(film.scrolled).toBeGreaterThan(70)
    expect(film.cut).toEqual([])
  },
)

test.describe('on a phone, with a finger, at the top of the menu', () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 1 })

  // protects=no frame the browser paints while a finger scrolls the top of the menu's tree shows a row of the first level
  // cut through its letters at the box's top edge, under the sections (#708); fails_when=a frame of the film holds the
  // words of a row right under the box's top edge; no_claim=Firefox and WebKit (as above)
  test(
    'a film of the top of the menu’s tree at 390px under a finger shows no row of the first level cut at the edge of its box in any frame',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto('/atlas/components/drawer')
      await page.getByRole('button', { name: 'Menu' }).click()
      const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
      await expect(
        visibleTreeOf(page).locator('a[aria-current="page"]'),
      ).toBeVisible()
      await tree.evaluate((box) => {
        box.scrollTop = 0
      })
      const box = await boxOf(tree)
      const from = { x: box.x + box.width / 2, y: box.y + box.height - 100 }

      // Act
      const film = await filmOfTheTree(
        page,
        tree,
        async () => {
          // Short swipes up, down and up again over the first rows, each left to rest
          for (const travel of [-40, -50, 45, 40, -45, -60]) {
            await swipe(page, from, { x: 0, y: travel })
            await twoFrames(page)
          }
        },
        'the box',
      )

      // Assert
      expect(film.frames).toBeGreaterThan(20)
      expect(film.scrolled).toBeGreaterThan(40)
      expect(film.cut).toEqual([])
    },
  )
})

/**
 * Counts the light pixels a picture of the window holds in a rectangle: the words of a row on the panel's black ground.
 * The picture is the one the browser paints for a screenshot, read in the page.
 *
 * @param page - The page.
 * @param area - The rectangle, in the window.
 * @returns How many pixels in it are lighter than {@link LIGHT_OF_WORDS}.
 */
async function lightPixelsIn(
  page: Page,
  area: { x: number; y: number; width: number; height: number },
): Promise<number> {
  const picture = (await page.screenshot({ clip: area })).toString('base64')
  return page.evaluate(
    async ({ data, threshold }) => {
      const bitmap = await createImageBitmap(
        await (await fetch(`data:image/png;base64,${data}`)).blob(),
      )
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d')
      context?.drawImage(bitmap, 0, 0)
      const pixels =
        context?.getImageData(0, 0, bitmap.width, bitmap.height).data ??
        new Uint8ClampedArray()
      let count = 0
      // Each pixel: a light one is part of a word
      for (let index = 0; index < pixels.length; index += 4) {
        const lightness =
          ((pixels[index] ?? 0) +
            (pixels[index + 1] ?? 0) +
            (pixels[index + 2] ?? 0)) /
          3
        count += lightness > threshold ? 1 : 0
      }
      return count
    },
    { data: picture, threshold: LIGHT_OF_WORDS },
  )
}

// protects=a link of the first level, which stands under no name, is not drawn cut through its words at the top edge of
// the box that scrolls the tree (the review of #708: Blume's `truncate` made the link a box that scrolls, so its cover
// followed its own scroll and never came, and "Variants" stood cut under the menu's sections); fails_when=the part of
// "Variants" that the edge leaves holds light pixels while the edge crosses its words; no_claim=a group's name, which the
// films of the top of the tree read
// On the About page the Atlas is closed, so Variants stands near the top of the tree, and a short window lets the tree
// scroll it past the box's top edge
for (const screen of [
  { name: 'the menu at 390px', width: 390, height: 600, menu: true },
  { name: 'the sidebar at 1280px', width: 1280, height: 400, menu: false },
]) {
  test(`in ${screen.name} the link Variants of the first level draws none of its words while the top edge of its box cuts them`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: screen.width, height: screen.height })
    await page.goto('/about')
    // The menu below 64rem holds the tree there
    if (screen.menu) {
      await page.getByRole('button', { name: 'Menu' }).click()
    }
    const box = page.locator(
      screen.menu ? '#blume-nav-drawer [data-menu-tree]' : '#blume-nav-drawer',
    )
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toBeVisible()

    // Act
    // Scrolled so that the box's top edge runs 6px into the words of Variants, then left for two frames
    const visible = await box.evaluate((scroller) => {
      const link = [
        ...scroller.querySelectorAll<HTMLElement>('a.blume-nav-link'),
      ].find(
        (row) =>
          row.getClientRects().length > 0 &&
          (row.textContent ?? '').trim() === 'Variants',
      )
      const range = document.createRange()
      range.selectNodeContents(link ?? scroller)
      const edge = scroller.getBoundingClientRect().top + scroller.clientTop
      scroller.scrollTop += range.getBoundingClientRect().top + 6 - edge
      const row = link?.getBoundingClientRect()
      return {
        found: link !== undefined,
        wordsAboveTheEdge: edge - range.getBoundingClientRect().top,
        x: Math.ceil(row?.left ?? 0),
        y: Math.ceil(edge),
        width: Math.floor(row?.width ?? 0),
        height: Math.floor((row?.bottom ?? edge) - edge),
      }
    })
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )
    const light = await lightPixelsIn(page, {
      x: visible.x,
      y: visible.y,
      width: visible.width,
      height: visible.height,
    })

    // Assert
    expect(visible.found).toBe(true)
    // The edge runs through the words: about their top 6px lie above it (WebKit scrolls to whole pixels)
    expect(visible.wordsAboveTheEdge).toBeGreaterThanOrEqual(3)
    expect(visible.wordsAboveTheEdge).toBeLessThanOrEqual(10)
    expect(light).toBe(0)
  })
}

/**
 * Scrolls a tree so that a row lies with the top half of its height under the foot of the two stuck names, where its
 * group's cover leaves an empty band under them, and says where the middle of that band is. Runs in the page.
 *
 * The row is the one the window draws: the panel holds the menu's copy of the tree too, which is not drawn at 1280px,
 * and a band worked out from that copy's empty box lay at the panel's left edge, on no row (#773: a mouse there read
 * as a press that reached nothing in every engine, and a finger's tap on a part that takes no press sent no click).
 *
 * @param scroller - The box that scrolls the tree.
 * @param label - The words of a row of the area that holds the page.
 * @returns The middle of the empty band under the names, in the window.
 * @throws When the tree draws no such row.
 */
function middleOfTheBandAbove(
  scroller: Element,
  label: string,
): { x: number; y: number } {
  const row = [
    ...scroller.querySelectorAll<HTMLElement>(
      'details details a.blume-nav-link',
    ),
  ].find(
    (link) =>
      link.getClientRects().length > 0 &&
      (link.textContent ?? '').trim() === label,
  )
  // A tree that draws no such row has no band to press
  if (row === undefined) {
    throw new Error(`The tree draws no row "${label}"`)
  }
  const names = [
    ...scroller.querySelectorAll<HTMLElement>(
      'details[open] > summary.blume-nav-summary',
    ),
  ]
  const foot = Math.max(
    ...names.map(
      (name) =>
        Number.parseFloat(getComputedStyle(name).top) + name.offsetHeight,
    ),
  )
  const height = row.getBoundingClientRect().height
  scroller.scrollBy(
    0,
    row.getBoundingClientRect().top -
      (scroller.getBoundingClientRect().top + foot) +
      height / 2,
  )
  const { left, width, bottom } = row.getBoundingClientRect()
  return {
    x: left + width / 2,
    y: (scroller.getBoundingClientRect().top + foot + bottom) / 2,
  }
}

// protects=the empty band under the tree's stuck names takes no press (pr564-mi-103: a press under "Atlas" opened the
// Atlas, a page whose row the reader could not see; pr564-wd-103: a hand showed over the band); fails_when=a press on the
// band reaches the hidden row or any other link, opens or closes a group, gives a name or a row the focus, or the pointer
// shows a hand there or shades the name above; no_claim=the rows that are drawn, whose hit areas the test of the rows' targets reads
for (const screen of [
  { name: 'the sidebar at 1280px', width: 1280, height: 720, menu: false },
  { name: 'the menu at 390px', width: 390, height: 844, menu: true },
]) {
  test(`in ${screen.name} a press on the empty band under the stuck names opens nothing`, async ({
    page,
    hasTouch,
  }) => {
    // Arrange
    await page.setViewportSize({ width: screen.width, height: screen.height })
    await page.goto('/atlas/components/data-grid')
    // The menu below 64rem holds the tree there
    if (screen.menu) {
      await page.getByRole('button', { name: 'Menu' }).click()
    }
    const scroller = page.locator(
      screen.menu ? '#blume-nav-drawer [data-menu-tree]' : '#blume-nav-drawer',
    )
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toBeVisible()
    const band = await scroller.evaluate(middleOfTheBandAbove, 'Drawer')
    const openGroups = await openGroupsOf(page)
    await page.evaluate(() => {
      document.addEventListener(
        'click',
        (event) => {
          const target = event.target instanceof Element ? event.target : null
          const isOnTheCover =
            target !== null &&
            target.matches('summary') &&
            event.clientY >= target.getBoundingClientRect().bottom
          Reflect.set(window, 'pressedOn', {
            link: target?.closest('a')?.textContent.trim() ?? null,
            cursor:
              target === null
                ? null
                : getComputedStyle(target, isOnTheCover ? '::after' : null)
                    .cursor,
          })
        },
        { capture: true, once: true },
      )
    })
    // The press lands on the page as the browser has drawn it after the scroll, where a reader sees the band: WebKit moves
    // a cover with a scroll from the next frame on, and a press in the frame of the script's own scroll is judged by
    // `components/tree-covers.test.ts`
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )

    // Act
    // A finger taps where a touch screen is the pointer, a mouse presses elsewhere
    if (hasTouch) {
      await page.touchscreen.tap(band.x, band.y)
    } else {
      await page.mouse.click(band.x, band.y)
    }
    const pressedOn = await page.evaluate(() =>
      Reflect.get(window, 'pressedOn'),
    )
    const shades = await visibleTreeOf(page)
      .locator('details[open] > summary')
      .evaluateAll((names) =>
        names.map((name) => getComputedStyle(name).backgroundColor),
      )

    // Assert
    expect(pressedOn).toEqual({ link: null, cursor: 'auto' })
    expect(new URL(page.url()).pathname).toBe('/atlas/components/data-grid')
    expect(await openGroupsOf(page)).toEqual(openGroups)
    // Nor does the press give the focus to a name or a row of the tree
    expect(
      await page.evaluate(
        () =>
          document.activeElement?.closest(
            '[data-blume-nav-tree] :is(a, summary)',
          ) ?? null,
      ),
    ).toBeNull()
    // The pointer on the band shades no name: each keeps the panel's black ground
    expect(shades).toEqual(['rgb(0, 0, 0)', 'rgb(0, 0, 0)'])
  })
}

// protects=the test above presses where the hidden row lies, so that it sees a page that lets the press reach it (#773:
// in the sidebar the band was worked out from a copy of the tree that is not drawn, and the press fell on no row);
// fails_when=with the covers taken away the press on the band reaches no row; no_claim=what the covers do, which the test
// above reads
for (const screen of [
  { name: 'the sidebar at 1280px', width: 1280, height: 720, menu: false },
  { name: 'the menu at 390px', width: 390, height: 844, menu: true },
]) {
  test(`in ${screen.name} a page built wrong, with no covers under the stuck names, lets a press on the band reach the hidden row "Drawer"`, async ({
    page,
    hasTouch,
  }) => {
    // Arrange
    await page.setViewportSize({ width: screen.width, height: screen.height })
    await page.goto('/atlas/components/data-grid')
    await page.addStyleTag({
      content:
        '[data-blume-nav-tree] details[open] > summary.blume-nav-summary::after { display: none !important; }',
    })
    // The menu below 64rem holds the tree there
    if (screen.menu) {
      await page.getByRole('button', { name: 'Menu' }).click()
    }
    const scroller = page.locator(
      screen.menu ? '#blume-nav-drawer [data-menu-tree]' : '#blume-nav-drawer',
    )
    await expect(
      visibleTreeOf(page).locator('a[aria-current="page"]'),
    ).toBeVisible()
    const band = await scroller.evaluate(middleOfTheBandAbove, 'Drawer')
    await page.evaluate(() => {
      document.addEventListener(
        'click',
        (event) => {
          const target = event.target instanceof Element ? event.target : null
          Reflect.set(
            window,
            'pressedOn',
            target?.closest('a')?.textContent.trim() ?? null,
          )
        },
        { capture: true, once: true },
      )
    })
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )

    // Act
    // A finger taps where a touch screen is the pointer, a mouse presses elsewhere
    if (hasTouch) {
      await page.touchscreen.tap(band.x, band.y)
    } else {
      await page.mouse.click(band.x, band.y)
    }
    const pressedOn = await page.evaluate(() =>
      Reflect.get(window, 'pressedOn'),
    )

    // Assert
    expect(pressedOn).toBe('Drawer')
  })
}

// protects=Shift+Tab brings a row that lies under the stuck names out from under them in every engine (pr610-wd-105:
// Firefox left "Dock" under the names, its ring over the foot of "Components"); fails_when=the row that Shift+Tab reached
// stands, in any engine, with its top above the names' foot; no_claim=a row that a script focuses, which the test of the
// menu's keyboard above reads
test('at 390px Shift+Tab brings a row of the menu that lies under the stuck names out from under them', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  const tree = page.locator('#blume-nav-drawer [data-menu-tree]')
  const dock = visibleTreeOf(page).getByRole('link', {
    name: 'Dock',
    exact: true,
  })
  const next = visibleTreeOf(page).getByRole('link', {
    name: 'Dock badge',
    exact: true,
  })
  await expect(dock).toBeVisible()
  await next.focus()
  // Scrolled so that the top 10px of Dock, the room above its words, lie under the names' foot: Firefox took such a row
  // for one in view and left it there, its ring over the foot of "Components", where a row further under was centred
  const areaNameFoot = await groupLabelled(page, 'Components')
    .locator('> summary')
    .evaluate((name) => {
      const treeTop =
        name.closest('[data-menu-tree]')?.getBoundingClientRect().top ??
        Number.NaN
      return (
        treeTop +
        Number.parseFloat(getComputedStyle(name).top) +
        name.getBoundingClientRect().height
      )
    })
  const dockTop = (await boxOf(dock)).y
  await tree.evaluate(
    (element, offset) => {
      element.scrollBy(0, offset)
    },
    dockTop - (areaNameFoot - 10),
  )

  // Act
  await pressTab(page, 'back')
  await expect(dock).toBeFocused()
  const areaName = await boxOf(
    groupLabelled(page, 'Components').locator('> summary'),
  )
  const dockBox = await boxOf(dock)

  // Assert
  expect(dockBox.y).toBeGreaterThanOrEqual(areaName.y + areaName.height)
})

// protects=the keyboard's double ring on a row of the menu's tree is whole, on both sides of the row (pr610-wd-104: it was
// cut at the tree box's right edge, at about 376px); fails_when=the ring reaches past the edge of the box that clips it;
// no_claim=the sidebar, whose panel leaves 16px beside its rows
test('at 390px the ring of a row of the menu that has the keyboard lies inside the tree’s box, on both sides', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  const modal = visibleTreeOf(page).getByRole('link', {
    name: 'Modal',
    exact: true,
  })
  await expect(modal).toBeVisible()

  // Act
  await modal.focus()
  await pressTab(page)
  await pressTab(page, 'back')
  await expect(modal).toBeFocused()
  const reach = await modal.evaluate((row) => {
    const style = getComputedStyle(row)
    const ring =
      Number.parseFloat(style.outlineOffset) +
      Number.parseFloat(style.outlineWidth)
    const box = row.getBoundingClientRect()
    const tree = row.closest('[data-menu-tree]')?.getBoundingClientRect()
    return {
      ringLeft: box.left - ring,
      ringRight: box.right + ring,
      boxLeft: tree?.left ?? Number.NaN,
      boxRight: tree?.right ?? Number.NaN,
    }
  })

  // Assert
  expect(reach.ringLeft).toBeGreaterThanOrEqual(reach.boxLeft)
  expect(reach.ringRight).toBeLessThanOrEqual(reach.boxRight)
})
