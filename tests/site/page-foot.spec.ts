import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

// The foot of a page and what stands after an article: one rule between a list and the pager, the actions of a page with
// no headings in the page's column, one rule under a section's heading, and the exhibitions' closing sections in the
// article's column (DESIGN.md, "The foot of a page", "The exhibitions", "Link rows").

/** A phone's window. */
const PHONE = { width: 390, height: 844 }

/** The widths the foot is read at. */
const WIDTHS = [390, 768, 1280] as const

/**
 * The pages that a list of rows ends above the pager: the five area indexes the scan named twice over, three more, the
 * Changelog, the Atlas index, whose list of decisions ends it above the pager it now carries, and the home page, whose
 * list of decisions the panel for agents follows (#483): there the read starts under the panel, a box of its own.
 * The Decisions index has no pager (DESIGN.md, "The pager"): its last row keeps its rule, which
 * `tests/site/decisions-index.spec.ts` reads.
 */
const PAGES_ENDED_BY_A_LIST = [
  '/',
  '/atlas',
  '/atlas/a-z',
  '/atlas/devices',
  '/atlas/effects',
  '/atlas/interactions',
  '/atlas/layout',
  '/atlas/motion',
  '/atlas/pages',
  '/atlas/patterns',
  '/atlas/styles',
  '/atlas/typography',
  '/atlas/ux',
  '/licence',
  '/galleries',
  '/changelog',
] as const

/**
 * Opens a page in a window of a width, as a phone at 390 and as a desktop window otherwise.
 *
 * @param browser - The project's browser.
 * @param width - The window's width.
 * @returns A page in a new context, which the caller closes with its context.
 */
async function pageAt(browser: Browser, width: number): Promise<Page> {
  const context = await browser.newContext({
    viewport: width === PHONE.width ? PHONE : { width, height: 900 },
    hasTouch: width === PHONE.width,
  })
  return context.newPage()
}

// One test for each of the three windows
for (const width of WIDTHS) {
  test(`at ${width}px one rule stands between the last row of a list and the pager, and it is the pager's`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)
    const crowded: string[] = []

    // Act
    // Each page is read for the rules (a border of 1px) that lie between its last row and the pager's top
    for (const address of PAGES_ENDED_BY_A_LIST) {
      await page.goto(address)
      const rules = await page.evaluate(() => {
        const pager = document.querySelector('nav[aria-label="Pagination"]')
        const rows = [
          ...document.querySelectorAll(
            '.link-rows > li, .versions > li:not([hidden]), .decisions-row, .a-to-z-group:last-child .a-to-z-link, [data-home-agents]',
          ),
        ]
        const lastRow = rows.at(-1)
        // A page that is not ended by a list has nothing to measure
        if (!pager || !lastRow) {
          return null
        }
        // The rule under the row before the last one lies on the last row's top edge, so the read starts a pixel inside
        // it; a closing panel is a box whose border is its own, so the read starts a pixel under the panel
        const lastEdge = lastRow.matches('[data-home-agents]')
          ? lastRow.getBoundingClientRect().bottom
          : lastRow.getBoundingClientRect().top
        const from = lastEdge + scrollY + 1
        const to = pager.getBoundingClientRect().top + scrollY
        // A rule is a visible border of at least 1px that is drawn
        const isRule = (width: string, style: string, color: string): boolean =>
          parseFloat(width) >= 1 &&
          style === 'solid' &&
          color !== 'rgba(0, 0, 0, 0)' &&
          color !== 'transparent'
        const isBetween = (edge: number): boolean =>
          edge >= from && edge <= to + 0.5
        // The rules an element draws at its top and its bottom edge between the last row and the pager
        const rulesOf = (element: Element): string[] => {
          const style = getComputedStyle(element)
          const box = element.getBoundingClientRect()
          const name = element.tagName.toLowerCase()
          const topEdge = box.top + scrollY
          const bottomEdge = box.bottom + scrollY
          return [
            ...(isRule(
              style.borderTopWidth,
              style.borderTopStyle,
              style.borderTopColor,
            ) && isBetween(topEdge)
              ? [`${name} top at ${Math.round(topEdge - from)}`]
              : []),
            ...(isRule(
              style.borderBottomWidth,
              style.borderBottomStyle,
              style.borderBottomColor,
            ) && isBetween(bottomEdge)
              ? [`${name} bottom at ${Math.round(bottomEdge - from)}`]
              : []),
          ]
        }
        return [...document.querySelectorAll('main *')].flatMap(rulesOf)
      })
      // The pager's own rule is the one that stands
      if (rules !== null && rules.length !== 1) {
        crowded.push(`${address}: ${rules.join('; ')}`)
      }
    }
    await page.context().close()

    // Assert
    expect(crowded).toEqual([])
  })
}

// One test for each of the two windows below 1280px
for (const width of [390, 768] as const) {
  test(`at ${width}px the actions at the end of a page with no headings stand in the page's column with no rule above them`, async ({
    browser,
  }) => {
    // Arrange
    const page = await pageAt(browser, width)

    // Act
    await page.goto('/atlas/effects')
    const foot = await page.evaluate(() => {
      const actions = document.querySelector('[data-blume-page-actions]')
      const pager = document.querySelector('nav[aria-label="Pagination"]')
      const copy = document.querySelector('[data-blume-copy-page]')
      return {
        hasActions: actions !== null,
        ruleAboveActions: actions
          ? getComputedStyle(actions).borderTopWidth
          : null,
        actionsLeft: actions
          ? Math.round(actions.getBoundingClientRect().left)
          : null,
        copyLeft: copy ? Math.round(copy.getBoundingClientRect().left) : null,
        pagerLeft: pager
          ? Math.round(pager.getBoundingClientRect().left)
          : null,
      }
    })
    await page.context().close()

    // Assert
    expect(foot.hasActions).toBe(true)
    expect(foot.ruleAboveActions).toBe('0px')
    expect(foot.actionsLeft).toBe(foot.pagerLeft)
    expect(foot.copyLeft).toBe(foot.pagerLeft)
  })
}

test('on a pick, "In the Atlas" has one rule under its heading, where a second 24px under it made a double', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/galleries/picks/command-palettes')

  // Act
  const rules = await page.evaluate(() => {
    const heading = document.querySelector('#in-the-atlas')
    const firstRow = document.querySelector('.link-rows > li')
    // Both stand on every pick that lists parts
    if (!heading || !firstRow) {
      return null
    }
    const from = heading.getBoundingClientRect().bottom + scrollY
    const to = firstRow.getBoundingClientRect().top + scrollY
    return [...document.querySelectorAll('main *')]
      .filter((element) => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        const top = box.top + scrollY
        const bottom = box.bottom + scrollY
        return (
          (parseFloat(style.borderTopWidth) >= 1 && top >= from && top <= to) ||
          (parseFloat(style.borderBottomWidth) >= 1 &&
            bottom >= from &&
            bottom <= to)
        )
      })
      .map((element) => element.className || element.tagName)
  })

  // Assert
  expect(rules).toHaveLength(1)
})

// One test for each of the three exhibitions
for (const slug of [
  'easing-twelve-curves',
  'five-ways-to-wait',
  'liquid-glass-layer-by-layer',
] as const) {
  test(`on the exhibition ${slug}, "In the Atlas" and "Read" start where the article's words start, as wide as the measure (512px) in the middle of the body`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(`/exhibitions/${slug}`)

    // Act
    const edges = await page.evaluate(() => {
      const left = (selector: string): number | null => {
        const element = document.querySelector(selector)
        return element ? Math.round(element.getBoundingClientRect().left) : null
      }
      const articleHeading = document.querySelector('.exhibition-article > h2')
      const sections = ['#in-the-atlas', '#read'].map((id) =>
        document.querySelector(id)?.closest('section'),
      )
      return {
        article: articleHeading
          ? Math.round(articleHeading.getBoundingClientRect().left)
          : null,
        sections: sections.map((section) =>
          section ? Math.round(section.getBoundingClientRect().left) : null,
        ),
        widths: sections.map((section) =>
          section ? Math.round(section.getBoundingClientRect().width) : null,
        ),
        keepLooking: left('#keep-looking'),
      }
    })

    // Assert
    expect(edges.sections).toEqual([edges.article, edges.article])
    expect(edges.widths).toEqual([512, 512])
    // The tiles of "Keep looking" are as wide as the body, as a piece is: they start at the body's edge
    expect(edges.keepLooking).toBeLessThan(edges.article ?? 0)
  })
}
