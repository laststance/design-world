import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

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
 * The pages ended by a list in parts of four, one test each: a page is read once its arrival has ended, about a second
 * after it loads, and the sixteen pages in one test ran past its 30s in Firefox.
 */
const PARTS_OF_PAGES_ENDED_BY_A_LIST = Array.from(
  { length: Math.ceil(PAGES_ENDED_BY_A_LIST.length / 4) },
  (_, index) => PAGES_ENDED_BY_A_LIST.slice(index * 4, index * 4 + 4),
)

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

/**
 * Reads the rules (a drawn border of 1px or more) that lie between the last row of the page's list and the top of its
 * pager, the pager's own included, each named by its element and its distance below the last row's top; on the home page,
 * whose panel for agents follows its list (#483), the distance below the panel's foot.
 *
 * Called by the test of the foot of the pages ended by a list, once the page is at rest, and by the proof that the read
 * counts a rule too many and a rule too few.
 *
 * @param page - The page, loaded.
 * @returns The rules from the top to the pager's, or `null` when the page has no pager or no list.
 *
 * @example
 * ```ts
 * await rulesAboveThePager(page) // => ['nav top at 224']
 * ```
 */
async function rulesAboveThePager(page: Page): Promise<string[] | null> {
  return page.evaluate(() => {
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
}

// One test for each of the three windows
for (const width of WIDTHS) {
  // One test for each part of the pages
  for (const part of PARTS_OF_PAGES_ENDED_BY_A_LIST) {
    test(`at ${width}px one rule stands between the last row of a list and the pager, and it is the pager's, on ${part.join(', ')}`, async ({
      browser,
    }) => {
      // Arrange
      const page = await pageAt(browser, width)
      const crowded: string[] = []

      // Act
      // Each page is read for the rules (a border of 1px) that lie between its last row and the pager's top, at rest: the
      // pager rises 28px as the page arrives, and WebKit on Linux moved it by up to 1.2px within one read, so that its own
      // rule fell outside the read and a page gave none (#715)
      for (const address of part) {
        await page.goto(address)
        await waitForArrivalToEnd(page)
        const rules = await rulesAboveThePager(page)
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
}

// protects=the read of the foot counts every rule between a list's last row and the pager, so that a page that draws a
// second rule or none fails in every engine (#715); fails_when=the read finds one rule on a page that draws two or none;
// no_claim=the site's own pages, which the tests above read at rest
test("the read of the foot finds two rules where the last row keeps its rule above the pager, none where the pager draws none, and the pager's alone where only it draws one", async ({
  page,
}) => {
  // Arrange
  const footOf = (lastRowRule: string, pagerRule: string): string =>
    `<body style="margin: 0"><main><ul class="link-rows" style="margin: 0; padding: 0; list-style: none">${[
      'One',
      'Two',
      'Three',
    ]
      .map(
        (word, index, words) =>
          `<li style="height: 44px; border-bottom: ${index === words.length - 1 ? lastRowRule : '1px solid rgb(38, 38, 38)'}">${word}</li>`,
      )
      .join(
        '',
      )}</ul><nav aria-label="Pagination" style="height: 60px; margin-top: 48px; border-top: ${pagerRule}">Next</nav></main></body>`
  const found: (string[] | null)[] = []

  // Act
  // A page that draws two rules, one that draws none, and one that draws the pager's alone
  for (const [lastRowRule, pagerRule] of [
    ['1px solid rgb(38, 38, 38)', '1px solid rgb(38, 38, 38)'],
    ['0', '0'],
    ['0', '1px solid rgb(38, 38, 38)'],
  ] as const) {
    await page.setContent(footOf(lastRowRule, pagerRule))
    found.push(await rulesAboveThePager(page))
  }

  // Assert
  expect(found).toEqual([
    ['li bottom at 44', 'nav top at 92'],
    [],
    ['nav top at 91'],
  ])
})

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

/**
 * Reads the elements that draw a rule (a border of 1px or more) between the bottom of a heading and the top of the first
 * row of the list under it. The row's own top edge counts to the half pixel: the rule under a heading stands on the row's
 * top, and Firefox places the two edges a fraction of a pixel apart, so that a read with no allowance found none (#715).
 *
 * Called by the test of a pick's "In the Atlas", once the page is at rest, and by the proof that the read counts one rule
 * and a double.
 *
 * @param page - The page, loaded.
 * @param heading - The selector of the heading.
 * @returns Each rule's element by its class or its tag, or `null` when the page has no such heading or no row.
 *
 * @example
 * ```ts
 * await rulesUnderHeading(page, '#in-the-atlas') // => ['entry-section-head']
 * ```
 */
async function rulesUnderHeading(
  page: Page,
  heading: string,
): Promise<string[] | null> {
  return page.evaluate((selector) => {
    const headingElement = document.querySelector(selector)
    const firstRow = document.querySelector('.link-rows > li')
    // A page without both has nothing to read
    if (!headingElement || !firstRow) {
      return null
    }
    const from = headingElement.getBoundingClientRect().bottom + scrollY
    const to = firstRow.getBoundingClientRect().top + scrollY
    const isBetween = (edge: number): boolean =>
      edge >= from && edge <= to + 0.5
    return [...document.querySelectorAll('main *')]
      .filter((element) => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        return (
          (parseFloat(style.borderTopWidth) >= 1 &&
            isBetween(box.top + scrollY)) ||
          (parseFloat(style.borderBottomWidth) >= 1 &&
            isBetween(box.bottom + scrollY))
        )
      })
      .map((element) => element.className || element.tagName)
  }, heading)
}

test('on a pick, "In the Atlas" has one rule under its heading, where a second 24px under it made a double', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/galleries/picks/command-palettes')
  // The heading and the rows rise into place one after the other as the page arrives, so they are read at rest (#715)
  await waitForArrivalToEnd(page)

  // Act
  const rules = await rulesUnderHeading(page, '#in-the-atlas')

  // Assert
  expect(rules).toHaveLength(1)
})

// protects=the read under a heading counts the rule that stands on the first row's top edge, and a second rule under it
// (#715); fails_when=the read finds no rule where the heading's rule meets the first row, or one where there are two;
// no_claim=the picks themselves, which the test above reads
test("the read under a heading finds the heading's rule on the first row's top edge, and two rules where the row draws a second 24px under it", async ({
  page,
}) => {
  // Arrange
  const pageOf = (rowRule: string): string =>
    `<body style="margin: 0"><main><h2 id="heading" style="margin: 0; font: 20px/28px sans-serif">In the Atlas</h2><div style="height: 8px; border-bottom: 1px solid rgb(38, 38, 38)"></div><ul class="link-rows" style="margin: ${rowRule === '0' ? '0' : '24px 0 0'}; padding: 0; list-style: none"><li style="height: 44px; border-top: ${rowRule}">One</li></ul></main></body>`
  const found: (string[] | null)[] = []

  // Act
  // A heading whose rule meets the first row, and one whose first row draws a second rule 24px under it
  for (const rowRule of ['0', '1px solid rgb(38, 38, 38)']) {
    await page.setContent(pageOf(rowRule))
    found.push(await rulesUnderHeading(page, '#heading'))
  }

  // Assert
  expect(found).toEqual([['DIV'], ['DIV', 'LI']])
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
