import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { builtAddresses } from './built-pages.ts'

/** The decision pages whose reading part stands beside the column "On this page" from 64rem. */
const DECISION_ADDRESSES = [
  '/decisions/contents-beside-or-sections-folded',
  '/decisions/drawer-over-or-beside',
  '/decisions/skeleton-or-spinner',
] as const

/** The decision page's own column "On this page". */
const DECISION_COLUMN = '.decision-contents'

/** Blume's column "On this page" of a documentation page (`RootLayout.astro`'s aside), which also holds the page's actions. */
const BLUMES_COLUMN = '[data-blume-toc]'

/** Windows at which the decision page's column stands beside the article: 64rem and wider, short and tall. */
const WINDOWS = [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1280, height: 900 },
] as const

/**
 * The same windows for Blume's column, which Blume draws from 1280px (Tailwind's `xl`): below it the contents are a
 * disclosure above the title, which does not stick. Each window says where the column stands when the page arrives and
 * what it may be at the page's end.
 */
const WINDOWS_OF_BLUMES_COLUMN = [
  {
    width: 1024,
    height: 768,
    atTheStart: 'not drawn',
    atTheEnd: /^not drawn$/u,
  },
  {
    width: 1280,
    height: 720,
    atTheStart: 'whole under the top bar',
    atTheEnd: /^(whole under the top bar|cut at the bar’s foot)$/u,
  },
  {
    width: 1280,
    height: 900,
    atTheStart: 'whole under the top bar',
    atTheEnd: /^(whole under the top bar|cut at the bar’s foot)$/u,
  },
] as const

/** The folder the build writes its pages into (`pnpm build`). */
const BUILD = new URL('../../dist/', import.meta.url)

/** What a page's file holds where Blume draws the column "On this page": the aside, and the list of the page's headings. */
const MARKS_OF_BLUMES_COLUMN = ['data-blume-toc', '<blume-toc'] as const

/**
 * Says whether a page of the build draws Blume's column "On this page": a documentation page with headings, whose aside
 * holds the list. Read from the page's file, so that a page that gains headings is read by the tests below as well.
 *
 * @param address - The page's address, as {@link builtAddresses} lists it.
 * @returns Whether the page's file holds the aside and the list.
 */
function drawsBlumesColumn(address: string): boolean {
  const file = new URL(`.${address.replace(/\/$/u, '')}/index.html`, BUILD)
  // A page that stands beside its folder (`404.html`) is no documentation page of Blume's
  if (!existsSync(file)) {
    return false
  }
  const html = readFileSync(file, 'utf8')
  return MARKS_OF_BLUMES_COLUMN.every((mark) => html.includes(mark))
}

/** The pages of the build that draw Blume's column "On this page". */
const PAGES_WITH_BLUMES_COLUMN =
  builtAddresses('.html').filter(drawsBlumesColumn)

/** Where a column stands against the top bar, as the page draws it. */
interface ColumnReading {
  /** Whether the column has a box at this width. */
  readonly isDrawn: boolean
  /** Whether the column is hidden (`visibility: hidden`). */
  readonly isHidden: boolean
  /** How much of the column is cut from its top at the bar's foot (`clip-path: inset(…)`), in px. */
  readonly cut: number
  /** Whether a link of the column is drawn in part, cut through by the cut's edge. */
  readonly isALinkCut: boolean
  /** Whether the cut hides a link that stands wholly below the bar's foot, which it is never to take. */
  readonly isALinkHiddenBelowTheBar: boolean
  /** The column's top and bottom, in px from the top of the window. */
  readonly top: number
  readonly bottom: number
  /** The top the column sticks to (its `top`), in px. */
  readonly stuckTop: number
  /** The foot of the top bar, in px from the top of the window. */
  readonly barFoot: number
}

/**
 * Says what a hidden column is: a fault wherever it stands, since a hidden column takes its links out of the Tab order and
 * a focus on one of them falls to the page's body (#1065, the third look's `v1-mi-900`).
 *
 * @param reading - Where the column stands.
 * @returns Where the hidden column stands.
 */
function hiddenColumnVerdict(reading: ColumnReading): string {
  return `hidden, its links out of the Tab order: the column at ${String(Math.round(reading.top))}px, its place at ${String(reading.stuckTop)}px`
}

/**
 * Says what a shown column is: whole under the top bar; cut at the bar's foot, line by line, while the end of its
 * container pushes it up (nothing of it drawn above the bar's foot, no link drawn in part); or with a part behind the bar,
 * which a reader sees through the bar's glass and cannot press.
 *
 * @param reading - Where the column stands.
 * @returns "whole under the top bar", "cut at the bar’s foot", or where the column and the bar stand.
 */
function shownColumnVerdict(reading: ColumnReading): string {
  const drawnTop = reading.top + reading.cut
  // A column that starts at the bar's foot or below it stands whole under the bar
  if (reading.cut < 0.5 && reading.top >= reading.barFoot - 0.5) {
    return 'whole under the top bar'
  }
  // A column whose drawn part starts at the bar's foot or below it, or that is cut whole, shows nothing behind the bar
  if (
    (drawnTop >= reading.barFoot - 0.5 || drawnTop >= reading.bottom - 0.5) &&
    !reading.isALinkCut &&
    !reading.isALinkHiddenBelowTheBar
  ) {
    return 'cut at the bar’s foot'
  }
  return `part behind the top bar: the column at ${String(Math.round(reading.top))}..${String(Math.round(reading.bottom))}px, drawn from ${String(Math.round(drawnTop))}px, the bar to ${String(Math.round(reading.barFoot))}px`
}

/**
 * Says where a column "On this page" stands against the top bar: not drawn at this width, whole under the bar, cut at
 * the bar's foot while pushed up from its place, or a fault (a part behind the bar, a link drawn in part, or hidden).
 *
 * @param page - The page.
 * @param column - The column's selector.
 * @returns "not drawn", "whole under the top bar", "cut at the bar’s foot", or what is wrong.
 */
async function columnAgainstTheTopBar(
  page: Page,
  column: string,
): Promise<string> {
  // The page holds the column at every width (Blume's aside is in the markup below 1280px too, undrawn) and one top bar
  const barFoot = await page
    .locator('.site-header')
    .evaluate((bar) => bar.getBoundingClientRect().bottom)
  const reading = await page
    .locator(column)
    .evaluate((box, foot): ColumnReading => {
      const place = box.getBoundingClientRect()
      const style = getComputedStyle(box)
      const cut = style.clipPath.startsWith('inset(')
        ? Number.parseFloat(style.clipPath.slice('inset('.length))
        : 0
      const drawnTop = place.top + cut
      const isALinkCut = [...box.querySelectorAll('a[href], button')].some(
        (link) => {
          const linkPlace = link.getBoundingClientRect()
          return (
            linkPlace.height > 0 &&
            linkPlace.top < drawnTop - 0.5 &&
            linkPlace.bottom > drawnTop + 0.5 &&
            drawnTop < place.bottom - 0.5
          )
        },
      )
      const isALinkHiddenBelowTheBar = [
        ...box.querySelectorAll('a[href], button'),
      ].some((link) => {
        const linkPlace = link.getBoundingClientRect()
        return (
          linkPlace.height > 0 &&
          linkPlace.top >= foot - 0.5 &&
          linkPlace.top < drawnTop - 0.5
        )
      })
      return {
        isDrawn: place.height > 0,
        isHidden: style.visibility === 'hidden',
        cut,
        isALinkCut,
        isALinkHiddenBelowTheBar,
        top: place.top,
        bottom: place.bottom,
        stuckTop: Number.parseFloat(style.top),
        barFoot: foot,
      }
    }, barFoot)
  // A column that is not drawn at this width stands nowhere
  if (!reading.isDrawn) {
    return 'not drawn'
  }
  return reading.isHidden
    ? hiddenColumnVerdict(reading)
    : shownColumnVerdict(reading)
}

/**
 * Says whether the page stands at its last scroll position.
 *
 * @param page - The page.
 * @returns Whether the window's foot is at the page's end.
 */
async function isAtThePageEnd(page: Page): Promise<boolean> {
  return page.evaluate(
    () => innerHeight + scrollY >= document.documentElement.scrollHeight - 1,
  )
}

// Each decision page and each window is a test of its own
for (const address of DECISION_ADDRESSES) {
  // Each window at which the column stands beside the article
  for (const { width, height } of WINDOWS) {
    // protects=the column that says where the reader is never hangs part behind the top bar at the page's end (#981,
    // the reviews' v1-mi-403: at 1280px its top stood at -93px under a bar of 0..64px in the three engines, its title and
    // first links under the glass while the reader was at Read and Used for); fails_when=the column's sticky box rides
    // up with the end of the reading part and stops part behind the bar, or is hidden where it stands in its place;
    // no_claim=the phone's row, which scrollspy-row-at-the-end.spec.ts reads
    test(`at the page’s end the column “On this page” is cut at the bar’s foot, never part behind the top bar and never hidden: ${address} at ${String(width)}x${String(height)} (#981, #1065)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await page.goto(address)
      await waitForArrivalToEnd(page)
      // The column is drawn beside the article, so that its cut at the end is the column's own answer
      await expect(page.locator(DECISION_COLUMN)).toBeVisible()

      // Act
      await page.keyboard.press('End')
      await expect.poll(async () => isAtThePageEnd(page)).toBe(true)

      // Assert
      // The column is cut at the bar's foot once the scroll has ended; part behind the bar it never settles
      await expect
        .poll(async () => columnAgainstTheTopBar(page, DECISION_COLUMN))
        .toBe('cut at the bar’s foot')
    })
  }
}

// Each setting of motion is a test of its own
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  // protects=the column stays in view while the reader reads the article, and comes back whole when the reader goes up
  // from the page's end (#981); fails_when=the column is hidden while it stands in its place, or stays hidden once the
  // reader has gone back into the article; no_claim=which link the column marks, which decision-page.spec.ts reads
  test(`the column “On this page” stands whole under the top bar while the reader is in the article, and again after the page’s end: motion ${reducedMotion} (#981)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/decisions/skeleton-or-spinner')
    await waitForArrivalToEnd(page)
    const readingTop = await page.evaluate(
      () =>
        (document.querySelector('.decision-reading')?.getBoundingClientRect()
          .top ?? 0) + scrollY,
    )

    // Act
    await page.evaluate((top) => {
      scrollTo({ top: top + 400, behavior: 'instant' })
    }, readingTop)
    await expect
      .poll(async () => columnAgainstTheTopBar(page, DECISION_COLUMN))
      .toBe('whole under the top bar')
    const inTheArticle = await columnAgainstTheTopBar(page, DECISION_COLUMN)
    await page.keyboard.press('End')
    // The column is read once the page stands at its end: a scroll still on its way moves it a frame before its cut
    await expect.poll(async () => isAtThePageEnd(page)).toBe(true)
    await expect
      .poll(async () => columnAgainstTheTopBar(page, DECISION_COLUMN))
      .toBe('cut at the bar’s foot')
    await page.evaluate((top) => {
      scrollTo({ top: top + 400, behavior: 'instant' })
    }, readingTop)
    await expect
      .poll(async () => columnAgainstTheTopBar(page, DECISION_COLUMN))
      .toBe('whole under the top bar')
    const backInTheArticle = await columnAgainstTheTopBar(page, DECISION_COLUMN)

    // Assert
    expect([inTheArticle, backInTheArticle]).toEqual([
      'whole under the top bar',
      'whole under the top bar',
    ])
  })
}

// protects=the tests below read every page whose column the issue names (#1011: About, For agents, the Licence, and the
// Galleries page, which the build also draws it on); fails_when=the build no longer draws the column there, or the
// pages are not found in it, so that no test reads them; no_claim=where the column stands, which the tests below read
test('the build draws Blume’s column “On this page” on About, For agents, the Galleries page and the Licence (#1011)', () => {
  // Arrange
  const named = ['/about', '/agents', '/galleries', '/licence']

  // Act
  const pages = builtAddresses('.html').filter(drawsBlumesColumn)

  // Assert
  expect(pages).toEqual(expect.arrayContaining(named))
})

// Each page whose build draws Blume's column is a test of its own
for (const address of PAGES_WITH_BLUMES_COLUMN) {
  // Each window, below the width from which Blume draws the column and from it on
  for (const {
    width,
    height,
    atTheStart,
    atTheEnd,
  } of WINDOWS_OF_BLUMES_COLUMN) {
    // protects=the column that says where the reader is never hangs part behind the top bar at the end of a page of the
    // site (#1011, the reviews' v1-wd-600: at 1280x800 its top stood at -111px on About and at -71px on For agents
    // under a bar of 0..64px in the three engines, its title and first links faint through the glass); fails_when=the
    // aside rides up with the end of the grid it sticks in and stops part behind the bar, or is hidden where it stands
    // in its place; no_claim=the disclosure below 1280px, which does not stick, and the page tree (#991)
    test(`at the page’s end Blume’s column “On this page” stands whole under the top bar or is cut at its foot, never part behind it and never hidden: ${address} at ${String(width)}x${String(height)} (#1011, #1065)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await page.goto(address)
      await waitForArrivalToEnd(page)
      const whenThePageArrives = await columnAgainstTheTopBar(
        page,
        BLUMES_COLUMN,
      )

      // Act
      await page.keyboard.press('End')
      await expect.poll(async () => isAtThePageEnd(page)).toBe(true)

      // Assert
      // Once the scroll has ended the column is whole or cut at the bar's foot; part behind the bar it never settles
      await expect
        .poll(async () => columnAgainstTheTopBar(page, BLUMES_COLUMN))
        .toMatch(atTheEnd)
      expect(whenThePageArrives).toBe(atTheStart)
    })
  }
}

// Each setting of motion is a test of its own
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  // protects=Blume's column stays in view while the reader reads, and comes back whole when the reader goes up from the
  // page's end (#1011); fails_when=the column is hidden while it stands in its place, or stays hidden once the reader has
  // gone back into the page; no_claim=which link the column marks, which is Blume's own
  test(`Blume’s column “On this page” stands whole under the top bar while the reader reads About, is cut at the bar’s foot at its end and whole again back in the page: motion ${reducedMotion} (#1011, #1065)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/about')
    await waitForArrivalToEnd(page)

    // Act
    await page.evaluate(() => {
      scrollTo({ top: 400, behavior: 'instant' })
    })
    await expect
      .poll(async () => columnAgainstTheTopBar(page, BLUMES_COLUMN))
      .toBe('whole under the top bar')
    const inThePage = await columnAgainstTheTopBar(page, BLUMES_COLUMN)
    await page.keyboard.press('End')
    // The column is read once the page stands at its end: a scroll still on its way moves it a frame before its cut
    await expect.poll(async () => isAtThePageEnd(page)).toBe(true)
    await expect
      .poll(async () => columnAgainstTheTopBar(page, BLUMES_COLUMN))
      .toBe('cut at the bar’s foot')
    const atTheEnd = await columnAgainstTheTopBar(page, BLUMES_COLUMN)
    await page.evaluate(() => {
      scrollTo({ top: 400, behavior: 'instant' })
    })
    await expect
      .poll(async () => columnAgainstTheTopBar(page, BLUMES_COLUMN))
      .toBe('whole under the top bar')
    const backInThePage = await columnAgainstTheTopBar(page, BLUMES_COLUMN)

    // Assert
    expect([inThePage, atTheEnd, backInThePage]).toEqual([
      'whole under the top bar',
      'cut at the bar’s foot',
      'whole under the top bar',
    ])
  })
}
